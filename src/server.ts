import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { z } from "zod";
import { loadConfig, type AppConfig } from "./config.js";
import { createResearchAgent, answerResearchQuestion, createStructuredResearchAgent, answerStructuredResearchQuestion, type StructuredResearchOutput } from "./agents/research-agent.js";
import { redactSecrets, validateResearchQuestion } from "./security/input.js";

const MAX_BODY_BYTES = 16 * 1024;
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 30;
const MAX_RATE_ENTRIES = 10_000;
const MAX_CONCURRENT_AGENT_RUNS = 5;
const RunRequestSchema = z.object({ input: z.string(), response_format: z.enum(["text", "structured"]).optional() }).strict();

type ApiDependencies = {
  runAgent?: (input: string, config: AppConfig) => Promise<string>;
  runStructuredAgent?: (input: string, config: AppConfig) => Promise<StructuredResearchOutput>;
};

type RateEntry = { count: number; resetAt: number };

function sendJson(response: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  response.end(body);
}

function isAuthorized(request: IncomingMessage, token?: string): boolean {
  if (!token) return true;
  const header = request.headers.authorization;
  if (typeof header !== "string") return false;
  // HTTP authentication scheme names are case-insensitive (RFC 9110).
  if (header.slice(0, 6).toLowerCase() !== "bearer" || header[6] !== " ") return false;
  let tokenStart = 6;
  while (header[tokenStart] === " ") tokenStart += 1;
  const suppliedToken = header.slice(tokenStart);
  if (suppliedToken.length === 0) return false;
  const supplied = Buffer.from(suppliedToken);
  const expected = Buffer.from(token);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

function clientKey(request: IncomingMessage): string {
  return request.socket.remoteAddress ?? "unknown";
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const contentType = request.headers["content-type"] ?? "";
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    throw Object.assign(new Error("Content-Type must be application/json"), { statusCode: 415 });
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > MAX_BODY_BYTES) {
      throw Object.assign(new Error("Request body is too large"), { statusCode: 413 });
    }
    chunks.push(buffer);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw Object.assign(new Error("Request body must contain valid JSON"), { statusCode: 400 });
  }
}

export function createApiServer(config: AppConfig, dependencies: ApiDependencies = {}): Server {
  const rates = new Map<string, RateEntry>();
  let activeAgentRuns = 0;
  const execute = dependencies.runAgent ?? (async (input: string, appConfig: AppConfig) => {
    const agent = createResearchAgent(appConfig);
    return answerResearchQuestion(agent, input, appConfig.tracingDisabled);
  });
  const executeStructured = dependencies.runStructuredAgent ?? (async (input: string, appConfig: AppConfig) => {
    const agent = createStructuredResearchAgent(appConfig);
    return answerStructuredResearchQuestion(agent, input, appConfig.tracingDisabled);
  });

  const server = createServer(async (request, response) => {
    const requestId = randomUUID();
    response.setHeader("x-request-id", requestId);

    try {
      const method = request.method ?? "GET";
      const url = new URL(request.url ?? "/", "http://localhost");

      if (method === "GET" && url.pathname === "/health") {
        sendJson(response, 200, { status: "ok", service: "openai-developer-platform", requestId });
        return;
      }

      if (method === "GET" && url.pathname === "/v1/capabilities") {
        if (!isAuthorized(request, config.apiToken)) {
          response.setHeader("www-authenticate", 'Bearer realm="openai-developer-platform"');
          sendJson(response, 401, { error: { code: "unauthorized", message: "A valid bearer token is required." }, requestId });
          return;
        }
        sendJson(response, 200, {
          service: "openai-developer-platform",
          apiVersion: "v1",
          capabilities: {
            agentRuns: true,
            structuredOutputs: true,
            webSearch: config.enableWebSearch,
            persistentSessions: false,
            externalWriteActions: false
          },
          requestId
        });
        return;
      }

      if (method === "POST" && url.pathname === "/v1/agent/run") {
        if (!isAuthorized(request, config.apiToken)) {
          response.setHeader("www-authenticate", 'Bearer realm="openai-developer-platform"');
          sendJson(response, 401, { error: { code: "unauthorized", message: "A valid bearer token is required." }, requestId });
          return;
        }

        const key = clientKey(request);
        const now = Date.now();
        const current = rates.get(key);
        if (!current || current.resetAt <= now) {
          if (!current && rates.size >= MAX_RATE_ENTRIES) {
            for (const [entryKey, entry] of rates) {
              if (entry.resetAt <= now) rates.delete(entryKey);
            }
            if (rates.size >= MAX_RATE_ENTRIES) {
              sendJson(response, 503, {
                error: { code: "capacity_exceeded", message: "Request capacity is temporarily unavailable." },
                requestId
              });
              return;
            }
          }
          rates.set(key, { count: 1, resetAt: now + WINDOW_MS });
        } else if (current.count >= MAX_REQUESTS_PER_WINDOW) {
          response.setHeader("retry-after", String(Math.ceil((current.resetAt - now) / 1000)));
          sendJson(response, 429, { error: { code: "rate_limited", message: "Request limit exceeded. Retry later." }, requestId });
          return;
        } else {
          current.count += 1;
        }

        const parsedBody = RunRequestSchema.safeParse(await readJson(request));
        if (!parsedBody.success) {
          sendJson(response, 400, {
            error: { code: "invalid_request", message: "Body must be an object containing only a string input field." },
            requestId
          });
          return;
        }

        let input: string;
        try {
          input = validateResearchQuestion(parsedBody.data.input);
        } catch {
          sendJson(response, 400, {
            error: { code: "invalid_input", message: "Input must contain 8 to 4,000 characters." },
            requestId
          });
          return;
        }

        if (activeAgentRuns >= MAX_CONCURRENT_AGENT_RUNS) {
          sendJson(response, 503, {
            error: { code: "capacity_exceeded", message: "Agent execution capacity is temporarily unavailable." },
            requestId
          });
          return;
        }

        activeAgentRuns += 1;
        let output: string | StructuredResearchOutput;
        const structured = parsedBody.data.response_format === "structured";
        try {
          output = structured ? await executeStructured(input, config) : await execute(input, config);
        } finally {
          activeAgentRuns -= 1;
        }

        sendJson(response, 200, {
          id: requestId,
          object: structured ? "agent.run.structured" : "agent.run",
          output,
          created_at: new Date().toISOString()
        });
        return;
      }

      sendJson(response, 404, { error: { code: "not_found", message: "Route not found." }, requestId });
    } catch (error) {
      const status = typeof error === "object" && error !== null && "statusCode" in error
        ? Number((error as { statusCode: unknown }).statusCode)
        : 500;
      const safeStatus = status >= 400 && status < 600 ? status : 500;
      const message = safeStatus < 500 && error instanceof Error
        ? error.message
        : "The request could not be completed.";
      if (!response.headersSent) {
        sendJson(response, safeStatus, {
          error: {
            code: safeStatus === 500 ? "internal_error" : "request_error",
            message: redactSecrets(message).slice(0, 200)
          },
          requestId
        });
      } else {
        response.destroy();
      }
    }
  });

  // Bound connection resource usage; upstream proxies should enforce compatible limits.
  server.requestTimeout = 30_000;
  server.headersTimeout = 10_000;
  server.keepAliveTimeout = 5_000;
  server.maxHeadersCount = 100;
  server.maxRequestsPerSocket = 100;
  return server;
}

async function start(): Promise<void> {
  const config = loadConfig();
  const server = createApiServer(config);
  let shuttingDown = false;

  const shutdown = (signal: NodeJS.Signals): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    process.stdout.write(`Received ${signal}; shutting down HTTP server.\n`);
    server.close((error) => {
      if (error) {
        process.stderr.write(`Graceful shutdown failed: ${redactSecrets(error.message)}\n`);
        process.exitCode = 1;
      }
    });
    server.closeIdleConnections();
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);

  server.listen(config.apiPort, config.apiHost, () => {
    process.stdout.write(`API listening on http://${config.apiHost}:${config.apiPort}\n`);
  });
}

const entry = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : "";
if (entry === import.meta.url) {
  start().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown startup error";
    process.stderr.write(`API startup failed: ${redactSecrets(message)}\n`);
    process.exitCode = 1;
  });
}
