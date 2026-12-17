# Resume Workspace

A small Phase 0 skeleton for a Git-backed LaTeX resume editor. The current application is a Spring Boot API with health and Prometheus endpoints. Postgres and Kafka are included in the local Compose stack for upcoming slices; the API does not use them yet.

Cloud deployment is intentionally deferred while hosting options are being considered.

## Requirements

- Java 21 and Maven 3.9+ to run the API and checks directly
- Docker with the Compose plugin to run the full local stack

## Start the local stack

```sh
docker compose up --build
```

The first run downloads container images and Maven dependencies. Services bind to localhost only:

- API: <http://localhost:8080/api/hello>
- Health: <http://localhost:8080/actuator/health>
- Prometheus metrics: <http://localhost:8080/actuator/prometheus>
- Grafana: <http://localhost:3000> (user `admin`, password `local_dev_only_change_me`)
- Prometheus UI: <http://localhost:9090>
- Postgres: `localhost:5432` (database/user `resume_dev`, password `local_dev_only_change_me`)
- Kafka: `localhost:9094`

The default credentials are for local development only. To override them, set `POSTGRES_PASSWORD` and `GRAFANA_PASSWORD` in your shell before starting Compose. Do not reuse them outside local development. Persistent Compose volumes hold local database, Kafka, metrics, and Grafana data. Remove them with `docker compose down --volumes` when you want to reset the local stack.

## Run checks without Docker

```sh
mvn verify
```

CI runs the same Maven verification on pushes and pull requests.

## Phase 0 shape

```mermaid
flowchart LR
  Browser[Browser or curl] --> API[Spring Boot core API]
  API -. future connection .-> DB[(Postgres)]
  API -. future connection .-> K[Kafka KRaft]
  Prom[Prometheus] --> API
  Grafana[Grafana] --> Prom
```

The API currently exposes a sample route, Actuator health, and Prometheus metrics. The provisioned Grafana dashboard shows API availability, request rate, and response-time percentiles once requests have been made. Authentication, frontend, database migrations, Kafka consumers, compiling, and cloud deployment are not part of this skeleton yet.

## Decisions and limits

See [the Phase 0 decision record](docs/decisions/0001-phase-zero.md). This is a development skeleton, not a production deployment: it has no authentication, TLS, external secrets management, or production hardening.
