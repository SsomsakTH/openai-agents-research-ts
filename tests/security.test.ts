import test from "node:test";
import assert from "node:assert/strict";
import { redactSecrets, validateResearchQuestion } from "../src/security/input.js";
import { loadConfig } from "../src/config.js";

test("rejects an empty or too-short research question", () => {
  assert.throws(() => validateResearchQuestion("short"));
});

test("accepts a valid research question and trims surrounding whitespace", () => {
  assert.equal(
    validateResearchQuestion("  Compare retrieval-augmented generation approaches.  "),
    "Compare retrieval-augmented generation approaches."
  );
});

test("rejects questions over the configured size limit", () => {
  assert.throws(() => validateResearchQuestion("x".repeat(4001)));
});

test("redacts API-key-shaped values", () => {
  const output = redactSecrets("token sk-abcdefghijklmnopqrstu");
  assert.equal(output, "token [REDACTED_API_KEY]");
});

test("redacts GitHub classic and fine-grained access tokens", () => {
  assert.equal(
    redactSecrets("ghp_abcdefghijklmnopqrstuvwxyz1234567890"),
    "[REDACTED_GITHUB_TOKEN]"
  );
  assert.equal(
    redactSecrets("github_pat_abcdefghijklmnopqrstuvwxyz1234567890"),
    "[REDACTED_GITHUB_TOKEN]"
  );
});

test("redacts API keys in environment-style and JSON-style diagnostics", () => {
  assert.equal(
    redactSecrets("OPENAI_API_KEY=top-secret-value"),
    "OPENAI_API_KEY=[REDACTED]"
  );
  assert.equal(
    redactSecrets('{"OPENAI_API_KEY":"top-secret-value"}'),
    '{"OPENAI_API_KEY":"[REDACTED]"}'
  );
});

test("redacts generic credential assignments without removing their variable names", () => {
  assert.equal(
    redactSecrets("DATABASE_PASSWORD='super-secret-value'"),
    "DATABASE_PASSWORD='[REDACTED]'"
  );
  assert.equal(
    redactSecrets('SERVICE_ACCESS_TOKEN: "sensitive-token"'),
    'SERVICE_ACCESS_TOKEN: "[REDACTED]"'
  );
});

test("redacts bearer authorization tokens", () => {
  assert.equal(
    redactSecrets("Authorization: Bearer abc.def.ghi"),
    "Authorization: Bearer [REDACTED]"
  );
});

test("requires an API key without printing its value", () => {
  assert.throws(() => loadConfig({}), /OPENAI_API_KEY is required/);
});

test("rejects a whitespace-only API key", () => {
  assert.throws(() => loadConfig({ OPENAI_API_KEY: "   " }), /OPENAI_API_KEY is required/);
});

test("rejects unsupported tracing configuration", () => {
  assert.throws(
    () => loadConfig({ OPENAI_API_KEY: "test-key", OPENAI_AGENTS_DISABLE_TRACING: "true" }),
    /Invalid environment configuration/
  );
});

test("loads a valid environment and defaults tracing to disabled", () => {
  const config = loadConfig({ OPENAI_API_KEY: "test-key" });
  assert.equal(config.tracingDisabled, true);
  assert.equal(config.apiKey, "test-key");
});

test("can explicitly enable tracing for reviewed environments", () => {
  const config = loadConfig({
    OPENAI_API_KEY: "test-key",
    OPENAI_AGENTS_DISABLE_TRACING: "0"
  });
  assert.equal(config.tracingDisabled, false);
});

test("normalizes surrounding whitespace from a valid API key", () => {
  const config = loadConfig({ OPENAI_API_KEY: "  test-key  " });
  assert.equal(config.apiKey, "test-key");
});

test("treats blank optional model and application token values as unset", () => {
  const config = loadConfig({
    OPENAI_API_KEY: "test-key",
    OPENAI_MODEL: "",
    APP_API_TOKEN: ""
  });
  assert.equal(config.model, undefined);
  assert.equal(config.apiToken, undefined);
});

test("rejects short application tokens", () => {
  assert.throws(
    () => loadConfig({ OPENAI_API_KEY: "test-key", APP_API_TOKEN: "short" }),
    /Invalid environment configuration/
  );
});

test("requires an application token in production", () => {
  assert.throws(
    () => loadConfig({ OPENAI_API_KEY: "test-key", NODE_ENV: "production" }),
    /APP_API_TOKEN is required in production/
  );
});

test("requires an application token for non-loopback binding", () => {
  assert.throws(
    () => loadConfig({ OPENAI_API_KEY: "test-key", API_HOST: "0.0.0.0" }),
    /APP_API_TOKEN is required when API_HOST is not loopback/
  );
});

test("allows production configuration with a sufficiently long application token", () => {
  const config = loadConfig({
    OPENAI_API_KEY: "test-key",
    NODE_ENV: "production",
    APP_API_TOKEN: "a".repeat(40)
  });
  assert.equal(config.nodeEnv, "production");
  assert.equal(config.apiToken, "a".repeat(40));
});

test("allows non-loopback binding only when an application token is configured", () => {
  const config = loadConfig({
    OPENAI_API_KEY: "test-key",
    API_HOST: "0.0.0.0",
    APP_API_TOKEN: "b".repeat(40)
  });
  assert.equal(config.apiHost, "0.0.0.0");
  assert.equal(config.apiToken, "b".repeat(40));
});

test("rejects API ports outside the valid TCP range", () => {
  assert.throws(
    () => loadConfig({ OPENAI_API_KEY: "test-key", API_PORT: "65536" }),
    /Invalid environment configuration/
  );
});
