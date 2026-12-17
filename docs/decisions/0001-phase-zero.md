# Decision 0001: Phase 0 local skeleton

- **Status:** Accepted
- **Date:** 2026-12-16

## Decisions

- Use Java 21, Spring Boot 4.2.0, and Maven. Maven's conventional project file and lifecycle are easy to inspect and explain for a first Spring project.
- Start with one Spring Boot API service. Splitting the API, compiler worker, and analysis service before their responsibilities exist would add operational work without helping this skeleton.
- Use Docker Compose for local Postgres, single-node Kafka in KRaft mode, Prometheus, and Grafana. These are development dependencies for later slices; the API is not wired to Postgres or Kafka yet.
- Bind all published ports to localhost and use conspicuously local-only default credentials. Cloud deployment and production secrets are deferred.
- Use an ARM-capable Java base image and official service images so the local stack can be carried toward an ARM host later. This is not a cloud compatibility test.
- Use a small provisioned Grafana dashboard for API availability, request rate, and response latency.

## Consequences

- A single API keeps the initial build and debugging path small.
- The current stack demonstrates local service startup and metrics collection, but says nothing yet about cloud capacity or total resource needs.
- The Compose defaults must never be used for a public deployment.
