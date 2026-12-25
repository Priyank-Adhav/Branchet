# Branchet engineering guide

A small Angular and Spring Boot prototype for a Git-backed LaTeX resume editor. The Angular application is in frontend/; the previous React application is retained in frontend-react/ for reference and local comparison. The backend supports Google sign-in, private projects, saved versions, variants, version comparison, applying a saved change to another variant, preview-first variant merges, approximate ATS checks, job-description matching, and review-only AI tailoring with a user-provided provider key. Compile jobs go through Kafka to a separate worker that compiles each job in a fresh gVisor-backed container.

See the [project overview](../README.md) for the live application. This guide covers local development, deployment, testing and operational limits. Run repository commands from the project root unless a step specifies otherwise.

## Requirements

- Java 21 and Maven 3.9+ to run the API and checks directly
- Node.js 22.12+ or 24+ to run the Angular frontend directly
- Docker with the Compose plugin to run the full local stack

## Prepare the compiler sandbox

LaTeX input is untrusted. The compile container is configured with gVisor (`runsc`), no network, a read-only root filesystem, a non-root UID, no Linux capabilities, CPU/memory/process limits, bounded temporary filesystems, shell escape disabled, and a wall-clock timeout. The source is streamed through standard input into the per-job writable tmpfs; the container gets no host filesystem mounts. The PDF is streamed out after the container finishes and size validation passes.

On Linux, register gVisor as a Docker runtime before using compilation. On Arch Linux, if you do not already have `runsc` installed:

```sh
docker compose down
mkdir -p /tmp/gvisor-install
cd /tmp/gvisor-install
curl -fsSLO "https://storage.googleapis.com/gvisor/releases/release/latest/$(uname -m)/gvisor.tar.zstd"
curl -fsSLO "https://storage.googleapis.com/gvisor/releases/release/latest/$(uname -m)/gvisor.tar.zstd.sha512"
sha512sum -c gvisor.tar.zstd.sha512
sudo tar --zstd -xf gvisor.tar.zstd -C /usr/local/bin
sudo /usr/local/bin/runsc install
sudo systemctl restart docker
docker run --rm --runtime=runsc hello-world
```

Restarting Docker stops running containers. The download is verified against the checksum published beside the gVisor archive. See the [gVisor installation guide](https://gvisor.dev/docs/user_guide/install/) and [Docker integration guide](https://gvisor.dev/docs/user_guide/quick_start/docker/).

Build the ARM-native TeX image (Debian's full TeX Live distribution is used for broad package coverage):

```sh
cd /path/to/Branchet
docker build -f infra/latex/Dockerfile -t resume-texlive-sandbox:local infra/latex
```

## Start the local stack

The API uses Google OAuth for sign-in. Create a Google OAuth **Web application** client and add this authorized redirect URI:

```text
http://localhost:8080/login/oauth2/code/google
```

Put the client credentials in the ignored local `.env` file (never commit it):

```dotenv
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
```

The OAuth consent screen may need your Google account added as a test user while the app is in testing mode. Angular is the default sign-in return destination (http://localhost:4200). To test the retained React app, set `FRONTEND_URL=http://localhost:5173` before starting Compose. `FRONTEND_ORIGINS` allows both local app origins by default. For a public HTTPS deployment, set `SESSION_COOKIE_SECURE=true` and update `FRONTEND_URL` and `FRONTEND_ORIGINS` to the HTTPS site origin.

```sh
docker compose up --build
```

The compile worker needs access to the local Docker socket. In fish, provide the socket path and its group ID before starting Compose:

```fish
set -x DOCKER_SOCKET /var/run/docker.sock
set -x DOCKER_GID (stat -c '%g' $DOCKER_SOCKET)
docker compose up --build
```

You can check the runtime with `docker info --format '{{json .Runtimes}}'`; it should list `runsc`. The core API has no Docker socket mount. Only the compile worker has it, and only the worker can start compiler containers.

The first run downloads container images and Maven dependencies. Services bind to localhost only:

- API health: <http://localhost:8080/actuator/health>
- Angular app: <http://localhost:4200>
- Retained React app: <http://localhost:5173>
- Compile API: `POST /api/compiles`, `GET /api/compiles/{id}`, and `GET /api/compiles/{id}/pdf`
- Health: <http://localhost:8080/actuator/health>
- Prometheus metrics: <http://localhost:8080/actuator/prometheus>
- Grafana: <http://localhost:3000> (user `admin`, password `local_dev_only_change_me`)
- Prometheus UI: <http://localhost:9090>
- Postgres: `localhost:5432` (database/user `resume_dev`, password `local_dev_only_change_me`)

Project and compile APIs require a signed-in Google account. The API stores a stable Google subject ID and profile display fields, never the Google password or OAuth client secret. Project records and compile-job records are scoped to the signed-in account.
- Kafka: `localhost:9094`

## Deploy the API on one EC2 instance

`compose.production.yaml` is separate from the local development Compose file. It runs Caddy, the API, PostgreSQL, Kafka, and the compile worker. Only Caddy publishes ports; PostgreSQL and Kafka stay on the private Compose network. The worker connects to a separate rootless Docker daemon, never the rootful daemon used to run this stack.

On the EC2 host, keep the rootless Docker user service enabled across logout and reboot, then verify `docker context show` is `rootless` and `docker info --format '{{json .Runtimes}}'` includes `runsc`. Build the TeX image with that rootless Docker context so it is available to the compiler daemon:

```sh
docker build -f infra/latex/Dockerfile -t resume-texlive-sandbox:production infra/latex
```

Use [the production environment template](../.env.production.example) to create a private settings file outside the repository. The current deployment uses `~/.branchet.env` with permissions set to 600. Generate unique secrets and keep them stable across restarts. Set `ROOTLESS_DOCKER_SOCKET` to the rootless daemon socket and `ROOTLESS_DOCKER_GID` to its group ID (`stat -c '%g' /run/user/1000/docker.sock`).

Set `API_HOST` to a hostname that resolves to the instance and can receive a public TLS certificate. Let's Encrypt rejected the default EC2 hostname in this deployment, so the demo uses an IP-based `sslip.io` hostname. If the public IP changes, update both API_HOST and the Vercel build variable, then redeploy.

- Set `FRONTEND_URL` and `FRONTEND_ORIGINS` to the canonical frontend origin without a trailing slash. Register `https://branchet.vercel.app/login/oauth2/code/google` in Google OAuth for this deployment.
- Vercel production build variable: `BRANCHET_API_BASE_URL=https://<API_HOST>`. Redeploy the frontend after changing this value.

Allow inbound TCP 80 and 443 in the EC2 security group. Restrict SSH to your own IP and keep the API, PostgreSQL and Kafka ports private.

Start the production stack with the rootful Docker CLI. The compiler image build above must use the rootless Docker CLI; the application stack uses rootful Docker but does not mount its socket into the worker:

```sh
sudo docker compose -f compose.production.yaml --env-file ~/.branchet.env up --build -d
sudo docker compose -f compose.production.yaml --env-file ~/.branchet.env ps
sudo docker compose -f compose.production.yaml --env-file ~/.branchet.env logs --tail=100 caddy core-api compile-worker
```

Caddy obtains and renews the HTTPS certificate for `API_HOST` and proxies requests to the API. Vercel forwards the Google sign-in and callback paths and /api requests to Caddy. Start sign-in on the canonical frontend domain so the browser sends the same Secure, SameSite=Lax session cookie on the callback. Preview domains do not share this cookie. Compiler containers still have no network and use gVisor, but the rootless Docker service has aggregate resource limits rather than per-job CPU/memory limits; keep compile concurrency at one and retain the wall-clock timeout. Do not mount the rootful Docker socket into any application container.

## Local load test

The k6 script runs 12 compile jobs and 6 sequential version-save attempts against a local signed-in account by default. `COMPILE_ITERATIONS` can lower compile submissions when fewer than 12 remain in the hourly quota. It uses a chosen workspace/variant, so use a disposable local workspace with fewer than 90 saved versions. The compile workload stays below the default 20-per-hour limit. Install k6 separately; it is not a runtime dependency.

In fish, paste the `Cookie` header value from your authenticated browser session into a hidden prompt, then run the script. Keep that session value local and unset it afterward:

```fish
read -s -P 'Cookie header (hidden): ' SESSION_COOKIE
set -x SESSION_COOKIE $SESSION_COOKIE
set -x PROJECT_ID 'your-local-project-uuid'
set -x VARIANT main
k6 run infra/load/k6-local.js
set -e SESSION_COOKIE
set -e PROJECT_ID
set -e VARIANT
```

## BYOK AI tailoring

The editor can ask OpenAI, Gemini, Anthropic, OpenRouter, Groq, DeepSeek, Mistral, Together AI, Fireworks AI, Cerebras, or xAI to propose a resume tailored to a pasted job description. For providers with a model-list API, choose **Load models** to populate the picker using the supplied key. Cerebras currently uses manual model ID entry. Manual entry remains available if a catalog is unavailable or does not list a model you need. Provider endpoints are fixed in the server; arbitrary URLs are not accepted.

The API key is held in browser memory, sent to the app in the request body, and forwarded to the provider in an authorization header. It is not written to the database, Git, browser storage, logs, or metrics. The resume and job description are sent to the selected provider, so review that provider's data-handling terms before using real personal data. The app does not guarantee that an AI proposal is accurate: it instructs the model to preserve facts, but the user must review the diff. The local app uses localhost; any remote deployment must use HTTPS before users enter keys or resumes.

Generating a proposal does not save or change a variant. After reviewing the diff, choose a new variant name to create a separate variant and save the proposal there. The source variant remains unchanged. Provider-specific model names, availability, request limits, and compatible features are controlled by each provider and may change.

## Career Library

The signed-in user can keep reusable career details in a private library. Each item has a category, a title, and free-form notes, so it can hold experience, projects, education, skills, achievements, and other information that may not belong in the current resume. Items are independent of resume projects and are available across the user's workspaces. Users can select entries to send to the AI provider for an individual chat turn.

## Persistent AI chat

Signed-in users can save multiple AI chats and their messages, rename or delete chats, and save additional personal instructions for future turns. A provider and model are selected from the existing BYOK picker. The API key remains in browser memory and must be supplied again after a reload; it is never stored with chats. The app retains baseline factuality and safety instructions when it adds the user's custom instructions.

For each turn, users can opt in to send the current resume draft and select specific Career Library items. The interface previews the selected content. Those context items are sent to the chosen provider for that turn, but the app does not copy them into the saved chat transcript. Chat messages and assistant replies are persisted in Postgres.

When a workspace is selected, the assistant can list its variants, inspect saved version history and content, and compare versions. It can also prepare a new variant proposal. The proposal card shows the diff and requires an explicit confirmation before it creates a branch and saves a version. The API checks account ownership and verifies the source variant has not changed. The assistant cannot merge, apply changes to an existing variant, or compile documents from chat.

The script reports request latency/failures and compile completion. Grafana shows compile queue depth, active compiles, queue wait and execution percentiles, version-save HTTP latency, and version conflicts. The worker uses two consumers and the API provisions two request-topic partitions, configurable through `COMPILE_WORKER_CONCURRENCY`. Run once as a baseline, make a targeted change only after identifying a bottleneck, then run the same workload again. Do not compare runs with different hardware, resume sizes, service counts, or load parameters.

### Manual compile check

Sign in locally and use the authenticated session cookie from the load test above. In fish, keep `SESSION_COOKIE` set until the check is complete. Fetch the CSRF token using that same session, then submit a small compile job:

```fish
set branchet_csrf (curl -fsS -H "Cookie: $SESSION_COOKIE" http://localhost:8080/api/auth/csrf | python3 -c 'import json, sys; print(json.load(sys.stdin)["token"])')
curl -sS -X POST http://localhost:8080/api/compiles \
  -H "Cookie: $SESSION_COOKIE" \
  -H "X-CSRF-TOKEN: $branchet_csrf" \
  -H 'Content-Type: application/json' \
  --data '{"engine":"PDFLATEX","source":"\\documentclass{article}\n\\begin{document}\nHello resume\\end{document}"}'
```

The response includes a job `id`. Poll its status until `SUCCEEDED`, then download the PDF:

```fish
curl -sS -H "Cookie: $SESSION_COOKIE" http://localhost:8080/api/compiles/ID_FROM_RESPONSE
curl -f -H "Cookie: $SESSION_COOKIE" http://localhost:8080/api/compiles/ID_FROM_RESPONSE/pdf -o /tmp/resume.pdf
file /tmp/resume.pdf
set -e branchet_csrf
set -e SESSION_COOKIE
```

The default credentials are for local development only. To override them, set `POSTGRES_PASSWORD` and `GRAFANA_PASSWORD` in your shell before starting Compose. Do not reuse them outside local development. Persistent Compose volumes hold local database, Kafka, metrics, and Grafana data. Remove them with `docker compose down --volumes` when you want to reset the local stack.

## Run checks without Docker

```sh
mvn verify
```

CI runs the normal Maven verification on pushes and pull requests. That includes unit tests for the container policy and API source-size checks. The hostile-input integration suite needs a running Docker daemon, the TeX sandbox image, and `runsc`; run it manually after the preparation steps:

```sh
mvn -Psandbox-security verify
```

The suite covers ordinary compilation, attempted host-file reads/writes, shell escape, a runaway TeX loop, and oversized temporary output. It is deliberately separate from the fast default test run because it launches real containers.

## Current local shape

```mermaid
flowchart LR
  Browser[Angular browser app] -->|Google session and CSRF token| API[Spring Boot core API]
  API --> DB[(Postgres users, projects, compile ownership)]
  API --> Git[Per-project bare JGit repositories]
  API -->|job ID and engine only| K[Kafka KRaft]
  K --> Worker[Compile worker]
  Worker -->|fresh runsc container, no network| Tex[TeX Live sandbox]
  Worker -->|result event| K
  Worker -->|validated PDF| Volume[(Compile data volume)]
  API -->|PDF/status| Volume
  Prom[Prometheus] --> API
  Grafana[Grafana] --> Prom
```

The user-facing version timeline follows each variant's own changes. A merge creates a two-parent Git commit, while the target timeline stays focused on its first-parent history. Comparing two saved versions returns a highlighted text diff. Applying a saved change previews the resulting target text, then creates a new version only after confirmation; overlapping edits are rejected without changing either variant. Merging variants previews non-overlapping changes and identifies overlapping line ranges for review; the user chooses which text to keep before a new merge version is saved. Both source and target heads are checked against the preview before saving. Reviewer links share one immutable saved version as a compiled PDF, expire within 30 days, and can be revoked by the owner. The owner sees valid link opens, including repeats and automated previews; visitor identifiers are not collected. Restoring an earlier version remains the undo path. The compiler currently accepts a single `main.tex` file and supports pdfLaTeX and XeLaTeX with shell escape disabled.

Source text is staged in a shared local volume and is not placed in Kafka; the worker deletes it after processing. An interrupted job can leave source behind. Compile status is held in API memory, and generated PDFs remain in the volume until it is removed. The local Compose setup binds the API to localhost. Configurable MVP limits are 20 compile submissions per account per hour, 10 workspaces per account, 10 variants and 100 saved versions per workspace; source-size limits are 128 KiB per compile and 512 KiB per saved version. Compile usage counters are stored in Postgres. These caps do not replace deployment-level monitoring or a PDF retention policy. The provisioned Grafana dashboard shows API availability, request rate, and response-time percentiles once requests have been made.

## Decisions and limits

See [the Phase 0 decision record](decisions/0001-phase-zero.md), [the Phase 1 compile decision](decisions/0002-compile-sandbox.md), [the BYOK AI decision](decisions/0003-byok-ai-proposals.md), [the Career Library decision](decisions/0004-career-library.md), [the persistent AI chat decision](decisions/0005-persistent-ai-chat.md), [the AI workspace tools decision](decisions/0006-ai-workspace-tools.md), and [the preview retention and workspace preference decision](decisions/0007-preview-retention-and-workspace-preference.md). The local setup reads OAuth credentials from `.env`. Production uses Caddy for TLS. The app does not yet have a production secrets manager, recovery of in-flight job status after an API restart, or an account deletion flow. Successful PDFs are retained by default. Set `COMPILE_RETAIN_ALL_PREVIEWS=false` to keep only each project's newest successful PDF plus PDFs referenced by active share links. This setting and the following limits are read by the API on startup, so changing `.env` and recreating `core-api` applies them without rebuilding the image: `COMPILE_MAX_PER_USER_PER_HOUR` (20), `COMPILE_MAX_SOURCE_BYTES` (131072), `MAX_PROJECTS_PER_USER` (10), `MAX_VARIANTS_PER_PROJECT` (10), and `MAX_VERSIONS_PER_PROJECT` (100). `SHARE_LINK_ENCRYPTION_SECRET` protects recoverable link tokens at rest. Keep its value stable across restarts and set a strong private value before deployment; if the key changes, existing links still work, but the owner must replace a link to copy it again. Existing PDFs already deleted under latest-only retention cannot be restored by switching retention back on.
