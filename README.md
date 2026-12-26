# OpenAI Developer Platform — TypeScript Foundation

A modular TypeScript platform starter built on the official OpenAI Agents SDK. It currently provides a CLI research assistant and a small authenticated HTTP API. It is a foundation for a larger developer platform, not a hosted production service.

## Implemented capabilities

- TypeScript CLI research assistant using the OpenAI Agents SDK.
- HTTP API with health, capability discovery, and agent-run endpoints.
- Optional Zod-validated structured research output via `response_format: "structured"`.
- Optional hosted web search using the Agents SDK `webSearchTool`; disabled by default.
- Input schema validation, bounded JSON request bodies, request IDs, basic per-process rate limiting, and generic internal errors.
- Bearer-token protection for API routes when configured.
- Production and public-interface binding require an application token.
- Tracing disabled by default; no persistent session storage or external write tools.
- Node.js 22 and 24 CI, lockfile-based installation, and dependency audit.

## Architecture

```text
src/
  agents/research-agent.ts  # Agent definition, optional web search, runner
  security/input.ts         # Input validation and secret redaction
  config.ts                 # Environment and deployment security validation
  index.ts                  # CLI entry point
  server.ts                 # HTTP API boundary and request controls
tests/
  api.test.ts
  security.test.ts
```

The HTTP server uses Node.js built-in modules, so the API layer adds no web framework dependency.

## Requirements and installation

- Node.js 22+
- npm
- An OpenAI Platform API key for live agent runs

```bash
git clone https://github.com/SsomsakTH/openai-agents-research-ts.git
cd openai-agents-research-ts
npm ci
cp .env.example .env
```

Set `OPENAI_API_KEY` in the local `.env` file. Do not commit it, paste it into chat, or expose it in browser/mobile client code. API usage is billed separately from a ChatGPT subscription.

## Run the CLI

```bash
npm run dev -- --help
npm run dev -- "Explain API versioning strategies for TypeScript services."
```

## Run the HTTP API locally

Keep the default loopback host for local development:

```bash
npm run dev:api
```

The API listens on `http://127.0.0.1:3000`.

### Endpoints

| Method | Path | Authentication | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | Liveness check; no secrets/config exposed |
| GET | `/v1/capabilities` | Bearer token when configured | Reports enabled platform capabilities |
| POST | `/v1/agent/run` | Bearer token when configured | Runs the configured research agent |

Example:

```bash
curl http://127.0.0.1:3000/health

curl http://127.0.0.1:3000/v1/agent/run \
  -H "content-type: application/json" \
  -d '{"input":"Explain typed API design in TypeScript."}'
```

When `APP_API_TOKEN` is configured, protected endpoints require:

```http
Authorization: Bearer YOUR_APP_API_TOKEN
```

The API accepts a JSON object with an `input` string (8–4,000 characters) and an optional `response_format` (`text` or `structured`, default `text`). Structured responses are validated against a strict Zod schema. Request bodies are capped at 16 KiB. A basic per-process limit of 30 agent requests per client address per minute is applied. Reverse-proxy deployments must define their trusted proxy/network boundary before using forwarded client-IP headers; this starter deliberately does not trust `X-Forwarded-For`.

## API contract and reference

The machine-readable API contract is [OpenAPI 3.1](openapi.yaml). The [HTTP API guide](docs/API.md) documents authentication behavior, request limits, response codes, examples, and current capability boundaries.

## Hosted web search

The official Agents SDK provides a hosted `webSearchTool`. Enable it explicitly:

```dotenv
ENABLE_WEB_SEARCH=1
```

This can incur additional API usage. The server-side configuration controls whether the tool is available; API callers cannot turn it on per request. When enabled, the agent should use web search for current claims and cite returned sources. See the [official Agents SDK tools guide](https://openai.github.io/openai-agents-js/guides/tools/).

## Environment

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `OPENAI_API_KEY` | Yes | — | Server-side OpenAI Platform key |
| `OPENAI_MODEL` | No | SDK default | Model enabled for the project |
| `OPENAI_AGENTS_DISABLE_TRACING` | No | `1` | Tracing off by default |
| `API_HOST` | No | `127.0.0.1` | Public binding requires app token |
| `API_PORT` | No | `3000` | TCP port |
| `APP_API_TOKEN` | For production/public binding | — | At least 32 characters |
| `ENABLE_WEB_SEARCH` | No | `0` | Explicitly opt in to hosted search usage |
| `NODE_ENV` | No | `development` | Production requires app token |

Generate an app token locally with a secure random generator. Never reuse the OpenAI API key as the app token.

## Validate and build

```bash
npm ci
npm run check
npm run build
npm audit --audit-level=high
```

## Current limitations — not production-complete yet

- No persistent conversation/session database; capability endpoint reports this honestly.
- Rate limiting is in-memory and per process; use a shared store and edge-level controls for multi-instance deployments.
- No user identity, tenant isolation, billing metering, quotas, API key management UI, or admin console.
- No streaming, background jobs, file upload pipeline, vector-store lifecycle management, MCP registry, realtime voice, or deployment automation yet.
- No tools that write to GitHub, files, accounts, or external services.
- Web search is optional and disabled by default.
- No live API integration test runs in CI, so CI does not incur OpenAI usage.

Do not expose this service to the public internet until a production identity provider, durable rate limits, TLS/reverse proxy, monitoring, abuse controls, and operational policies are configured.

## Security

- Keep OpenAI API keys server-side.
- Use a separate app bearer token for this API.
- Keep tracing disabled when processing sensitive data unless data-handling requirements have been reviewed.
- Treat web pages, retrieved files, and user-provided material as untrusted content.
- Never add shell, computer-use, MCP, or external write tools without explicit scope, authorization, sandboxing, and human approval design.
- Rotate exposed credentials immediately and review usage.

See [SECURITY.md](SECURITY.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

## HTTP runtime safeguards

The API server applies bounded Node.js HTTP connection settings: a 30-second request timeout, 10-second header timeout, 5-second keep-alive timeout, at most 100 request headers, and at most 100 requests per socket. The process handles `SIGINT` and `SIGTERM` by stopping new connections, closing idle connections, and allowing active requests to finish. The in-memory rate-limit table is capped at 10,000 client entries; expired entries are pruned before capacity is rejected with HTTP 503. These are defense-in-depth controls, not substitutes for an upstream reverse proxy, distributed rate limiting, or production load testing.
