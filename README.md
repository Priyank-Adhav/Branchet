<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/branchet-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/branchet-light.svg">
    <img alt="Branchet" src="docs/assets/branchet-light.svg" width="308">
  </picture>
</p>

<p align="center">
  <strong>A LaTeX resume editor with a Git branch for every role.</strong>
</p>

<p align="center">
  <a href="https://branchet.vercel.app/"><strong>Open Branchet ↗</strong></a> &nbsp; · &nbsp;
  <a href="#inside-branchet">Architecture</a> &nbsp; · &nbsp;
  <a href="docs/engineering-guide.md">Engineering guide</a>
</p>

<p align="center">
  <a href="https://github.com/Priyank-Adhav/Branchet/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/Priyank-Adhav/Branchet/actions/workflows/ci.yml/badge.svg?branch=main"></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/variants.svg">
    <img src="docs/assets/branchet-tour.webp" width="880" alt="Anika switches from her backend resume to her machine learning resume. The first bullet changes from Redis latency improvements to search ranking results.">
  </picture>
</p>

For a backend role, you might lead with the latency you cut from a search API. For an ML role, you might lead with the ranking model behind it. Both belong on your resume, but only one gets the first line.

Branchet keeps them in one workspace. Start from a shared draft, create a **variant** for each role, and give each one its own history. You can always get back to the exact wording you sent.

## Working with variants

Start from the LaTeX template, then edit the source and preview the PDF side by side. The resizable editor supports syntax highlighting, search, section shortcuts and light and dark themes.

When you reopen a workspace, Branchet remembers your last variant and looks for a PDF compiled from the same source. If only an older preview is available, it stays visible with an **Out of date** label while you recompile.

**History** lets you pick any two saved versions and see the lines that changed. Here’s how the same project might read in those two resumes.

```diff
- \item Built a search API and reduced p95 latency by caching frequent queries.
+ \item Trained a ranking model and evaluated it against a keyword search baseline.
```

Restoring an earlier version creates a new save. That keeps the intervening edits in your timeline in case you want them back.

## Tailoring a resume

The **Career Library** holds experience, projects and details that didn’t fit on the page. Pick the entries you want to use, attach your draft and ask the assistant a question like this.

> Compare my backend and ML variants. Which one fits this search infrastructure role better? Draft a new version that keeps the API work and adds the ranking experiment from my library.

The assistant uses [workspace tools](src/main/java/dev/resumegit/workspace/ai/AiChatService.java) to list variants, read history and compare saved versions. It shows proposed edits as a diff and waits for your approval before creating a variant. If the source changed while you were reviewing it, Branchet asks for a fresh proposal.

Bring your own API key and choose a model from [11 supported providers](src/main/java/dev/resumegit/workspace/ai/AiProvider.java), including OpenAI, Gemini, Anthropic, Groq and OpenRouter. Conversations and custom instructions persist across sessions. The server forwards the key to the provider for each request. The browser keeps it in memory until you reload.

## Before you send it

| Tool | What you can do |
| --- | --- |
| Job match | Paste a job description to see which skills and keywords appear in your draft and which are missing. |
| ATS readiness | Review six rule-based checks covering structure, contact details, headings, reading order, bullets and measurable results. These checks are approximate and run without an AI key. |
| Export | Download the compiled PDF or take the LaTeX source with you as a ZIP archive. |
| Share links | Share a fixed PDF for up to 30 days. Later edits stay private. Copy or revoke links from the dashboard and track opens, including repeat visits and automated previews. |

## Inside Branchet

### Workspace and storage

![Vercel serves the Angular editor. Caddy routes HTTPS requests to the Spring Boot API on AWS EC2. PostgreSQL stores application data and JGit manages resume history.](docs/assets/workspace.svg)

The **Angular** and **TypeScript** frontend pairs CodeMirror with PDF.js. The **Java 21** REST API uses **Spring Boot** and Spring Security for Google OAuth 2.0 sign-in, session management and CSRF protection. Each request for a private project goes through an ownership check.

**PostgreSQL** holds accounts, project metadata, chats and share links. Flyway manages schema changes. **JGit** stores each project's versions in a bare Git repository, so the API can compare and merge variants without checking files out on the server.

### Asynchronous PDF compilation

![The API and worker exchange requests and results through Apache Kafka. A shared volume holds source files and PDFs. The worker runs TeX Live in a network-isolated gVisor sandbox.](docs/assets/compilation.svg)

Branchet borrows a pattern from event-driven microservices by handing slow compilation jobs to a dedicated worker over a message queue. The API and worker run in separate **Docker** containers built from the same Spring Boot image. Spring profiles select which code runs in each process.

The API checks the user's compile quota, stages the source on disk and sends a job ID and compiler choice through **Apache Kafka**. The worker streams the source into a fresh gVisor sandbox, validates the PDF and publishes a result event. The editor polls for completion while you keep typing.

### Deployment and observability

Vercel serves the frontend. **Docker Compose** runs the backend on **AWS EC2**, with Caddy handling HTTPS. The deployment uses one API writer and stores repositories and PDFs on disk.

The local monitoring stack measures how long a compile waits in the queue separately from how long TeX runs. **Prometheus** scrapes Micrometer metrics through Spring Boot Actuator. **Grafana** plots both timings alongside queue depth, save latency and version conflicts.

<details>
<summary><strong>Git internals</strong> · concurrent saves, retries and merges</summary>

Each save carries the commit the editor started from and an idempotency key. If two tabs edit the same variant, the first save advances the branch. The API rejects the stale save with HTTP 409. Retrying a successful save after a dropped response returns the original commit.

The API also supports applying a single change across variants and merging two branches. Both operations preview a three-way comparison before writing. A merge records both parents, while the timeline follows the first parent to keep each variant’s history readable.

[Version store](src/main/java/dev/resumegit/workspace/versioning/JGitVersionStore.java) · [Concurrency and merge tests](src/test/java/dev/resumegit/workspace/versioning/GitVersionStoreTest.java)

</details>

<details>
<summary><strong>Compiler isolation</strong> · running untrusted LaTeX</summary>

Only the worker has access to the rootless Docker socket. Each compile runs as a non-root user with networking and shell escape disabled, a read-only root filesystem and bounded temporary storage. The worker stops TeX after 12 seconds and rejects PDFs over 20 MiB.

The EC2 deployment runs one compile at a time. The rootless Docker daemon and its sandboxes share a systemd CPU and memory budget. The separate sandbox suite exercises file access, shell escape, runaway jobs and oversized output.

[Container policy](src/main/java/dev/resumegit/workspace/compile/SandboxContainerPolicy.java) · [Compiler](src/main/java/dev/resumegit/workspace/compile/SandboxCompiler.java) · [Sandbox suite](src/test/java/dev/resumegit/workspace/compile/SandboxSecurityTest.java)

</details>

<details>
<summary><strong>Testing and CI</strong> · GitHub Actions, JUnit and k6</summary>

GitHub Actions runs Maven verification on pushes and pull requests. The JUnit and Mockito suites cover project ownership, version conflicts, AI tool calls, sharing and compile quotas. The sandbox suite runs separately against Docker and gVisor.

One local k6 run with three compile clients and one save client completed 12 compilations and six save attempts in 12.6 seconds. All 38 checks passed across 60 HTTP requests.

[CI workflow](.github/workflows/ci.yml) · [Backend tests](src/test/java/dev/resumegit/workspace) · [k6 workload](infra/load/k6-local.js)

</details>

---

[Editor](frontend/src/app/features/editor) · [Backend](src/main/java/dev/resumegit/workspace) · [Production Compose](compose.production.yaml) · [Grafana dashboard](infra/grafana/dashboards/phase-zero.json) · [Design decisions](docs/decisions) · [Engineering guide](docs/engineering-guide.md)
