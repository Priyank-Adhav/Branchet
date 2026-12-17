# Decision 0002: Local LaTeX compile pipeline

- **Status:** Implemented for local development; public deployment blocked on runtime isolation review
- **Date:** 2026-12-16

## Decisions

- Use a separate `compile-worker` Compose process. Only that process receives the container runtime socket; the core API publishes job metadata to Kafka and does not control containers.
- Send only job ID and compiler choice through Kafka. The source is staged in a shared local volume and deleted by the worker after processing.
- Build a Debian-based TeX Live image with a selected package subset and both pdfLaTeX and XeLaTeX.
- Run one fresh compiler container per job with gVisor `runsc`, no network, a read-only image filesystem, a non-root user, dropped capabilities, `no-new-privileges`, memory/CPU/PID/time/output bounds, and shell escape disabled.
- Keep compile results in memory in the API and PDFs in a local named volume for this phase. Durable status, authentication, quotas, and retention are later work.
- Include a separate Maven profile for hostile-input integration tests because it requires a working Docker daemon, the built TeX image, and `runsc`.

## Security limits

- TeX engine file restrictions are defense in depth, not isolation. The worker streams only the `.tex` file into the container's per-job tmpfs; no host filesystem path is mounted into it.
- The worker's rootful Docker socket is root-equivalent. gVisor protects the compiler process from many container escape paths, but a compromised worker can still control the host daemon. This local setup must not be exposed publicly.
- The API has no authentication, quotas, or durable job state and binds only to localhost.
- The hostile-input suite is evidence for these specific controls, not proof of complete security.
