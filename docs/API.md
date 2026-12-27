# HTTP API Reference

The canonical machine-readable contract is [OpenAPI 3.1](../openapi.yaml).

## Base URL

Local development defaults to `http://127.0.0.1:3000`. The server binds to loopback by default.

## Authentication

When `APP_API_TOKEN` is configured, `GET /v1/capabilities` and `POST /v1/agent/run` require:

```http
Authorization: Bearer <APP_API_TOKEN>
```

The HTTP authentication scheme name is case-insensitive. Unauthorized responses include `WWW-Authenticate: Bearer realm="openai-developer-platform"`.

The token must contain at least 32 characters. Generate it locally with a cryptographically secure random generator. Do not reuse the OpenAI API key as the application token.

For local development without `APP_API_TOKEN`, protected routes are intentionally unauthenticated. Keep the server on loopback; do not expose this mode to a LAN or public network. Production mode and non-loopback binding require the application token.

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health` | Public liveness response |
| GET | `/v1/capabilities` | Reports enabled and unavailable capabilities |
| POST | `/v1/agent/run` | Runs the configured research agent |

All responses are JSON and include an `x-request-id` response header. Error bodies also include `requestId`.

## Run an agent

```bash
curl --fail-with-body http://127.0.0.1:3000/v1/agent/run \
  -H 'content-type: application/json' \
  -H "authorization: Bearer $APP_API_TOKEN" \
  -d '{"input":"Compare REST and RPC API design for a TypeScript service."}'
```

The request body must be a JSON object containing `input` and an optional `response_format` field. The trimmed input must contain 8–4,000 characters. The body limit is 16 KiB. `response_format` accepts `text` (the default) or `structured`.

Successful response:

```json
{
  "id": "3b12f1df-5232-4804-897e-917bf397618a",
  "object": "agent.run",
  "output": "Agent response text",
  "created_at": "2026-12-26T10:00:00.000Z"
}
```

Structured response example (use `"response_format":"structured"`):

```json
{
  "id": "3b12f1df-5232-4804-897e-917bf397618a",
  "object": "agent.run.structured",
  "output": {
    "summary": "A typed API makes request and response contracts explicit.",
    "keyPoints": ["Validate inputs at the API boundary."],
    "assumptions": ["The service is implemented in TypeScript."],
    "openQuestions": ["Which identity provider will be used?"],
    "sources": []
  },
  "created_at": "2026-12-26T10:00:00.000Z"
}
```

Structured output is validated against a strict Zod schema in the application. It contains `summary`, `keyPoints`, `assumptions`, `openQuestions`, and `sources`. Sources must be verifiable URLs; the agent is instructed not to invent citations. If no sources were used, `sources` is an empty array.

## Status codes

| Status | Meaning |
| --- | --- |
| 200 | Request completed |
| 400 | Malformed JSON, invalid request shape, or invalid input |
| 401 | Missing or invalid bearer token when token protection is enabled |
| 404 | Unknown route |
| 413 | Request body exceeds 16 KiB |
| 415 | Content-Type is not `application/json` |
| 429 | More than 30 agent requests per client address in the current 60-second window |
| 500 | Internal error; implementation details are not returned |
| 503 | In-memory rate-limit table is full or all five agent execution slots are occupied |

For 429 responses, use the `Retry-After` header. The current rate limiter is in-memory and per process; its entry table is capped at 10,000 client addresses. Expired entries are pruned before insertion. If capacity remains exhausted, the API returns 503. This is not suitable as the only control for a multi-instance public deployment.

Agent execution is also bounded to five concurrent runs per process. When all slots are occupied, new valid requests receive `503 capacity_exceeded` rather than creating an unbounded queue. The slot is released whether the agent succeeds or throws. This is a per-process safety limit, not a global concurrency quota.

## Cost and capability notes

A successful agent run can incur OpenAI API usage charges. Hosted web search is disabled by default and is enabled only by server configuration (`ENABLE_WEB_SEARCH=1`). API callers cannot enable it per request. CI tests mock the agent and do not call the OpenAI API.

The current API does not provide persistent sessions, user identity, tenant isolation, streaming, file upload, billing metering, or external write actions. The capabilities endpoint reports the implemented feature flags.

## HTTP runtime and capacity behavior

The Node.js server sets a 30-second request timeout, 10-second header timeout, 5-second keep-alive timeout, a 100-header limit, and a 100-request-per-socket limit. `SIGINT` and `SIGTERM` trigger graceful shutdown: idle connections are closed and active requests are allowed to complete. The in-memory rate-limit table is bounded to 10,000 client-address entries, and agent execution is bounded to five concurrent runs per process. These are local process safeguards, not distributed controls; production deployments need an upstream/global rate limiter and capacity management.
