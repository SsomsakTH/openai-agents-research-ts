# Developer Platform Roadmap

This roadmap distinguishes implemented foundations from planned capabilities. A feature is not complete until its implementation, tests, documentation, and operational controls are merged.

## Phase 1 — API and agent foundation (implemented)

- [x] Modular agent factory and optional hosted web search (opt-in).
- [x] HTTP health, capability, and agent-run endpoints.
- [x] Server-side OpenAI key handling.
- [x] App bearer-token boundary for production/public binding.
- [x] Request validation, body-size cap, request IDs, bounded in-memory rate limiting.
- [x] HTTP connection timeouts, header limits, and graceful SIGINT/SIGTERM shutdown.
- [x] API/configuration tests without live model calls.
- [x] CI verification and merge.

## Phase 2 — Durable sessions and identity

- Add a database-backed session repository with explicit retention and deletion.
- Add authentication through a standard identity provider; do not treat a shared bearer token as multi-user identity.
- Enforce tenant ownership for sessions, files, and vector stores.
- Add idempotency keys and concurrency limits.

## Phase 3 — Developer APIs and tools

- [x] Add typed structured research output with a strict Zod schema and OpenAPI contract (initial schema version; versioned schema evolution remains planned).
- Add function-tool registry with allowlists, timeouts, and per-tool authorization.
- Add MCP client/server integration only after trust and approval policies are defined.
- Add file upload validation, malware scanning, and OpenAI vector-store lifecycle controls.
- Add streaming and background task APIs with cancellation.

## Phase 4 — Observability and evaluation

- Add structured, redacted logs and metrics.
- Add traces with explicit data handling and retention controls.
- Add offline evaluations, regression datasets, and quality gates.
- Add usage metering, quotas, and cost dashboards.

## Phase 5 — Production operations and developer experience

- Add deployment manifests and environment-specific configuration.
- Add health/readiness probes, backups, alerting, and incident procedures.
- Add OpenAPI contract validation in CI and generated SDK/client examples.
- Add admin console only after identity, role-based access, and audit trails exist.

## Acceptance criteria

- No secret is returned in API responses or logs.
- No tenant can read another tenant's resources.
- Every external action has an explicit authorization and audit trail.
- CI validates type safety, tests, dependency security, and build artifacts.
- Cost-bearing hosted capabilities are opt-in and documented.
- Production deployment has TLS, identity, rate limiting, monitoring, backups, and incident procedures.
