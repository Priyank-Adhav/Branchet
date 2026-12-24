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

For a backend role, you might lead with the latency you cut from a search API. For an ML role, you might lead with the ranking model behind it. Both belong on your resume, but only one gets the first line.

Branchet keeps them in one workspace. Start from a shared draft, create a **variant** for each role, and give each one its own history. You can always get back to the exact wording you sent.

![A draft branches into two resumes. The backend variant highlights API latency and the ML variant highlights ranking results.](docs/assets/variants.svg)

## Working with variants

Write LaTeX on the left and see the compiled PDF on the right. Switch variants without leaving the editor. The preview tells you when the draft has changed since the last compile.

**History** lets you pick any two saved versions and see the lines that changed. Here’s how the same project might read in those two resumes.

```diff
- \item Built a search API and reduced p95 latency by caching frequent queries.
+ \item Trained a ranking model and evaluated it against a keyword search baseline.
```

Restore either version and Branchet records the restoration as a new save. You can undo it the same way. When you’re ready to share, send a link to a specific PDF. You can keep editing without changing what the recipient sees, check how often the link was opened, and revoke it later.

## Tailoring a resume

The **Career Library** holds experience, projects and details that didn’t fit on the page. Pick the entries you want to use, attach your draft and ask the assistant a question like this.

> Compare my backend and ML variants. Which one fits this search infrastructure role better? Draft a new version that keeps the API work and adds the ranking experiment from my library.

The assistant can read saved versions and compare them. It shows proposed edits as a diff and waits for your approval before creating a variant. If the source changed while you were reviewing it, Branchet asks for a fresh proposal.

Chat uses your own key with [11 supported providers](src/main/java/dev/resumegit/workspace/ai/AiProvider.java). The server forwards the key to your chosen provider and saves conversation history separately. You’ll need to enter the key again after a reload.

You can also check keyword coverage against a job description and review approximate ATS readiness without an AI key.

## Inside Branchet

The **Angular** editor uses CodeMirror for LaTeX and PDF.js for previews. A **Java 21 / Spring Boot** API handles Google sign-in, project access and version history. PostgreSQL stores account and project metadata. Each project’s source history lives in a bare Git repository managed by JGit.

PDF compilation runs asynchronously, so you can keep editing while the worker builds the preview.

```mermaid
flowchart LR
    API["Spring Boot API"] -->|Queue job| Q["Kafka"]
    Q --> W["Compile worker"]
    W --> T["TeX Live in gVisor"]
```

The queue carries a job ID and compiler choice. The worker reads the source from a shared volume, streams it into a fresh sandbox and validates the resulting PDF. A Kafka event tells the API when the preview is ready.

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
<summary><strong>Deployment</strong> · hosting, observability and limits</summary>

Vercel serves the Angular app. Caddy terminates HTTPS on a single AWS EC2 instance running the API, worker, PostgreSQL and Kafka under Docker Compose. The API is the sole Git writer. Repositories and PDFs live on disk, and each resume currently consists of one LaTeX file.

The local Grafana dashboard separates queue wait from compile time and tracks save latency and conflicts through Micrometer and Prometheus. One local k6 run with three compile clients and one save client completed 12 compilations and six save attempts in 12.6 seconds. All 38 checks passed across 60 HTTP requests.

[Production Compose](compose.production.yaml) · [Grafana dashboard](infra/grafana/dashboards/phase-zero.json) · [k6 workload](infra/load/k6-local.js)

</details>

---

[Editor](frontend/src/app/features/editor) · [Backend](src/main/java/dev/resumegit/workspace) · [Design decisions](docs/decisions) · [Development and deployment](docs/engineering-guide.md)
