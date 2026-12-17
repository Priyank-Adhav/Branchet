# Resume Workspace

A small Spring Boot skeleton for a Git-backed LaTeX resume editor. The local stack now includes an API that queues LaTeX compile jobs through Kafka and a separate worker that compiles each job in a fresh gVisor-backed container. Postgres remains available for the next slice; the API does not use it yet.

Cloud deployment is intentionally deferred while hosting options are being considered.

## Requirements

- Java 21 and Maven 3.9+ to run the API and checks directly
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

Build the ARM-native TeX image (the base is Debian, with a deliberately selected LaTeX/XeLaTeX package set):

```sh
cd /home/priyank/Downloads/Projects/Resume-Git
docker build -f infra/latex/Dockerfile -t resume-texlive-sandbox:local infra/latex
```

## Start the local stack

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

- API: <http://localhost:8080/api/hello>
- Compile API: `POST /api/compiles`, `GET /api/compiles/{id}`, and `GET /api/compiles/{id}/pdf`
- Health: <http://localhost:8080/actuator/health>
- Prometheus metrics: <http://localhost:8080/actuator/prometheus>
- Grafana: <http://localhost:3000> (user `admin`, password `local_dev_only_change_me`)
- Prometheus UI: <http://localhost:9090>
- Postgres: `localhost:5432` (database/user `resume_dev`, password `local_dev_only_change_me`)
- Kafka: `localhost:9094`

Submit a small compile job from another terminal:

```sh
curl -sS -X POST http://localhost:8080/api/compiles \
  -H 'Content-Type: application/json' \
  --data '{"engine":"PDFLATEX","source":"\\documentclass{article}\n\\begin{document}\nHello resume\\end{document}"}'
```

The response includes a job `id`. Poll its status until `SUCCEEDED`, then download the PDF:

```sh
curl -sS http://localhost:8080/api/compiles/ID_FROM_RESPONSE
curl -f http://localhost:8080/api/compiles/ID_FROM_RESPONSE/pdf -o /tmp/resume.pdf
file /tmp/resume.pdf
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
  Browser[Browser or curl] --> API[Spring Boot core API]
  API -->|job ID and engine only| K[Kafka KRaft]
  K --> Worker[Compile worker]
  Worker -->|fresh runsc container, no network| Tex[TeX Live sandbox]
  Worker -->|result event| K
  Worker -->|validated PDF| Volume[(Compile data volume)]
  API -->|PDF/status| Volume
  API -. future connection .-> DB[(Postgres)]
  Prom[Prometheus] --> API
  Grafana[Grafana] --> Prom
```

The API exposes a sample route, Actuator health and metrics, plus compile submit/status/PDF endpoints. Source text is staged in a shared local volume and is not placed in Kafka; the worker deletes it after processing. An interrupted job can leave source behind. Compile status is held in API memory, and generated PDFs remain in the volume until it is removed. There is no authentication, rate limiting, or retention policy, so the API binds to localhost and is for local development only. The provisioned Grafana dashboard shows API availability, request rate, and response-time percentiles once requests have been made.

## Decisions and limits

See [the Phase 0 decision record](docs/decisions/0001-phase-zero.md) and [the Phase 1 compile decision](docs/decisions/0002-compile-sandbox.md). This is not a production deployment: it has no authentication, TLS, external secrets management, durable job status, or per-user quotas.

**Runtime risk:** mounting a rootful Docker socket into the worker gives a compromised worker root-equivalent control over the host. The compiler container is hardened with gVisor, but the current local Compose arrangement is not suitable for a public server. Before any public deployment, move the worker to a dedicated rootless runtime/host boundary and review it again.
