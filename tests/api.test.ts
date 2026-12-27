import test from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApiServer } from "../src/server.js";
import type { AppConfig } from "../src/config.js";
import type { StructuredResearchOutput } from "../src/agents/research-agent.js";

const baseConfig: AppConfig = {
  apiKey: "test-key",
  tracingDisabled: true,
  apiHost: "127.0.0.1",
  apiPort: 0,
  enableWebSearch: false,
  nodeEnv: "test"
};

async function withServer(
  run: (baseUrl: string) => Promise<void>,
  config: AppConfig = baseConfig,
  execute?: (input: string, appConfig: AppConfig) => Promise<string>,
  executeStructured?: (input: string, appConfig: AppConfig) => Promise<StructuredResearchOutput>
): Promise<void> {
  const server = createApiServer(config, {
    ...(execute ? { runAgent: execute } : {}),
    ...(executeStructured ? { runStructuredAgent: executeStructured } : {})
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

test("HTTP server applies bounded connection timeouts and header limits", () => {
  const server = createApiServer(baseConfig);
  assert.equal(server.requestTimeout, 30_000);
  assert.equal(server.headersTimeout, 10_000);
  assert.equal(server.keepAliveTimeout, 5_000);
  assert.equal(server.maxHeadersCount, 100);
  assert.equal(server.maxRequestsPerSocket, 100);
});

test("health endpoint is public and does not reveal configuration", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/health`);
    assert.equal(response.status, 200);
    const body = await response.json() as Record<string, unknown>;
    assert.equal(body.status, "ok");
    assert.equal("apiKey" in body, false);
  });
});

test("protected endpoints require a bearer token", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/capabilities`);
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("www-authenticate"), 'Bearer realm="openai-developer-platform"');
  }, { ...baseConfig, apiToken: "a".repeat(40) });
});

test("capabilities endpoint reports disabled features honestly", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/capabilities`, {
      headers: { authorization: `Bearer ${"a".repeat(40)}` }
    });
    assert.equal(response.status, 200);
    const body = await response.json() as { capabilities: Record<string, unknown> };
    assert.equal(body.capabilities.structuredOutputs, true);
    assert.equal(body.capabilities.webSearch, false);
    assert.equal(body.capabilities.persistentSessions, false);
  }, { ...baseConfig, apiToken: "a".repeat(40) });
});

test("agent run validates input before invoking the model", async () => {
  let calls = 0;
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/agent/run`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ input: "short" })
    });
    assert.equal(response.status, 400);
    assert.equal(calls, 0);
  }, baseConfig, async () => {
    calls += 1;
    return "unexpected";
  });
});

test("agent runs are capped at five concurrent executions", async () => {
  let calls = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });

  await withServer(async (baseUrl) => {
    const send = () => fetch(`${baseUrl}/v1/agent/run`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ input: "Explain typed API design in TypeScript." })
    });
    const activeRequests = Array.from({ length: 5 }, () => send());

    for (let attempt = 0; attempt < 100 && calls < 5; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    assert.equal(calls, 5);

    const overflow = await send();
    assert.equal(overflow.status, 503);
    const overflowBody = await overflow.json() as { error: { code: string } };
    assert.equal(overflowBody.error.code, "capacity_exceeded");

    release();
    const responses = await Promise.all(activeRequests);
    assert.deepEqual(responses.map((response) => response.status), [200, 200, 200, 200, 200]);
  }, baseConfig, async () => {
    calls += 1;
    await gate;
    return "Mock agent response";
  });
});

test("agent run returns a request-correlated response", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/agent/run`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ input: "Explain typed API design in TypeScript." })
    });
    assert.equal(response.status, 200);
    const body = await response.json() as { id: string; object: string; output: string };
    assert.equal(body.object, "agent.run");
    assert.equal(body.output, "Mock agent response");
    assert.equal(response.headers.get("x-request-id"), body.id);
  }, baseConfig, async () => "Mock agent response");
});

test("agent run rejects unknown request fields", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/agent/run`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ input: "Explain typed API design in TypeScript.", admin: true })
    });
    assert.equal(response.status, 400);
  });
});

test("agent run rejects non-JSON content types including JSON lookalikes", async () => {
  await withServer(async (baseUrl) => {
    for (const contentType of ["text/plain", "application/jsonp"]) {
      const response = await fetch(`${baseUrl}/v1/agent/run`, {
        method: "POST",
        headers: { "content-type": contentType },
        body: "question"
      });
      assert.equal(response.status, 415);
    }
  });
});

test("unknown routes return a stable not-found response", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/unknown`);
    assert.equal(response.status, 404);
  });
});


test("structured agent runs return schema-shaped JSON without calling the text runner", async () => {
  const expected: StructuredResearchOutput = {
    summary: "A typed API makes contracts explicit.",
    keyPoints: ["Validate inputs at the boundary."],
    assumptions: ["The service uses TypeScript."],
    openQuestions: ["Which identity provider will be used?"],
    sources: []
  };
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/agent/run`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        input: "Explain typed API design in TypeScript.",
        response_format: "structured"
      })
    });
    assert.equal(response.status, 200);
    const body = await response.json() as {
      object: string;
      output: StructuredResearchOutput;
    };
    assert.equal(body.object, "agent.run.structured");
    assert.deepEqual(body.output, expected);
  }, baseConfig, async () => {
    throw new Error("Text runner must not be invoked for structured output");
  }, async () => expected);
});

test("agent run rejects unsupported response formats", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/v1/agent/run`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        input: "Explain typed API design in TypeScript.",
        response_format: "xml"
      })
    });
    assert.equal(response.status, 400);
  });
});

test("bearer authentication scheme is case-insensitive", async () => {
  const token = "a".repeat(40);
  await withServer(async (baseUrl) => {
    for (const scheme of ["Bearer", "bearer", "bEaReR"]) {
      const response = await fetch(`${baseUrl}/v1/capabilities`, {
        headers: { authorization: `${scheme} ${token}` }
      });
      assert.equal(response.status, 200);
    }

    const multipleSpaces = await fetch(`${baseUrl}/v1/capabilities`, {
      headers: { authorization: `Bearer     ${token}` }
    });
    assert.equal(multipleSpaces.status, 200);

    const missingToken = await fetch(`${baseUrl}/v1/capabilities`, {
      headers: { authorization: "Bearer     " }
    });
    assert.equal(missingToken.status, 401);

    const invalidScheme = await fetch(`${baseUrl}/v1/capabilities`, {
      headers: { authorization: `Basic ${token}` }
    });
    assert.equal(invalidScheme.status, 401);
  }, { ...baseConfig, apiToken: token });
});

test("agent run rejects request bodies above the configured byte limit", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(baseUrl + "/v1/agent/run", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ input: "x".repeat(20_000) })
    });
    assert.equal(response.status, 413);
    const body = await response.json() as { error: { code: string } };
    assert.equal(body.error.code, "request_error");
  });
});

test("agent run enforces the per-client request rate limit", async () => {
  let calls = 0;
  await withServer(async (baseUrl) => {
    const send = () => fetch(baseUrl + "/v1/agent/run", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ input: "Explain API rate limiting in distributed systems." })
    });

    for (let index = 0; index < 30; index += 1) {
      const response = await send();
      assert.equal(response.status, 200);
    }

    const limited = await send();
    assert.equal(limited.status, 429);
    assert.match(limited.headers.get("retry-after") ?? "", /^\d+$/);
    const body = await limited.json() as { error: { code: string } };
    assert.equal(body.error.code, "rate_limited");
    assert.equal(calls, 30);
  }, baseConfig, async () => {
    calls += 1;
    return "Mock response";
  });
});

