import test from "node:test";
import assert from "node:assert/strict";
import { redactSecrets, validateResearchQuestion } from "../src/security/input.js";
import { loadConfig } from "../src/config.js";

test("rejects an empty or too-short research question", () => {
  assert.throws(() => validateResearchQuestion("short"));
});

test("accepts a valid research question", () => {
  assert.equal(
    validateResearchQuestion("Compare retrieval-augmented generation approaches."),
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

test("normalizes surrounding whitespace from a valid API key", () => {
  const config = loadConfig({ OPENAI_API_KEY: "  test-key  " });
  assert.equal(config.apiKey, "test-key");
});
