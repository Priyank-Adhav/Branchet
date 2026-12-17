# Project instructions

## Working agreement
- Keep the MVP small and ship it in reviewable vertical slices.
- Before starting each phase, present a short plan and wait for Priyank's approval.
- Prefer readable code and explain non-obvious design choices.
- Do not add dependencies, paid services, or large frameworks without approval.
- Keep secrets out of source control, logs, metrics, and prompts.
- Treat resume content and LaTeX compilation as security-sensitive.
- Add tests before changing versioning, concurrent saves, or compile isolation.

## Current decisions
- Backend: Java 21 and Spring Boot, built with Maven.
- Frontend: React and TypeScript; CodeMirror 6 is the planned editor.
- OAuth starts with Google only.
- Git-backed versioning will use embedded JGit and one bare repository per project on disk.
- The API is the only application service in Phase 0. Cloud deployment is deferred.
- Compose infrastructure is for local development only; its default credentials are not production secrets.

## Development
- Run the application checks with `mvn verify` when Maven and Java 21 are available.
- Start the local stack with `docker compose up --build`.
- Do not expose local infrastructure ports to public networks.
- Keep resume text and personal data out of logs and metric labels.
