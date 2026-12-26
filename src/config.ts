import "dotenv/config";
import { z } from "zod";

const EnvironmentSchema = z.object({
  OPENAI_API_KEY: z.string().trim().min(1, "OPENAI_API_KEY is required"),
  OPENAI_MODEL: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().min(1).optional()),
  OPENAI_AGENTS_DISABLE_TRACING: z.enum(["0", "1"]).default("1"),
  APP_API_TOKEN: z.preprocess((value) => value === "" ? undefined : value, z.string().trim().min(32).optional()),
  API_HOST: z.string().trim().min(1).default("127.0.0.1"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  ENABLE_WEB_SEARCH: z.enum(["0", "1"]).default("0"),
  NODE_ENV: z.enum(["development", "test", "production"]).optional()
});

export type AppConfig = {
  apiKey: string;
  model?: string;
  tracingDisabled: boolean;
  apiHost: string;
  apiPort: number;
  enableWebSearch: boolean;
  nodeEnv: "development" | "test" | "production";
  apiToken?: string;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  if (typeof env.OPENAI_API_KEY !== "string" || env.OPENAI_API_KEY.trim().length === 0) {
    throw new Error("Invalid environment configuration: OPENAI_API_KEY is required");
  }

  const parsed = EnvironmentSchema.safeParse(env);
  if (!parsed.success) {
    const messages = parsed.error.issues.map((issue) => issue.message).join("; ");
    throw new Error(`Invalid environment configuration: ${messages}`);
  }

  const value = parsed.data;
  const apiToken = value.APP_API_TOKEN;
  const isLoopback = value.API_HOST === "127.0.0.1" ||
    value.API_HOST === "localhost" ||
    value.API_HOST === "::1";

  if (value.NODE_ENV === "production" && !apiToken) {
    throw new Error("Invalid environment configuration: APP_API_TOKEN is required in production");
  }
  if (!isLoopback && !apiToken) {
    throw new Error("Invalid environment configuration: APP_API_TOKEN is required when API_HOST is not loopback");
  }

  return {
    apiKey: value.OPENAI_API_KEY,
    ...(value.OPENAI_MODEL ? { model: value.OPENAI_MODEL } : {}),
    tracingDisabled: value.OPENAI_AGENTS_DISABLE_TRACING === "1",
    apiHost: value.API_HOST,
    apiPort: value.API_PORT,
    enableWebSearch: value.ENABLE_WEB_SEARCH === "1",
    nodeEnv: value.NODE_ENV ?? "development",
    ...(apiToken ? { apiToken } : {})
  };
}
