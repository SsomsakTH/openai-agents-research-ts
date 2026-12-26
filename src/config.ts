import "dotenv/config";
import { z } from "zod";

const EnvironmentSchema = z.object({
  OPENAI_API_KEY: z.string().trim().min(1, "OPENAI_API_KEY is required"),
  OPENAI_MODEL: z.string().trim().min(1).optional(),
  OPENAI_AGENTS_DISABLE_TRACING: z.enum(["0", "1"]).default("1")
});

export type AppConfig = {
  apiKey: string;
  model?: string;
  tracingDisabled: boolean;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  // Reject missing and whitespace-only keys without ever echoing their value.
  if (typeof env.OPENAI_API_KEY !== "string" || env.OPENAI_API_KEY.trim().length === 0) {
    throw new Error("Invalid environment configuration: OPENAI_API_KEY is required");
  }

  const parsed = EnvironmentSchema.safeParse(env);
  if (!parsed.success) {
    const messages = parsed.error.issues.map((issue) => issue.message).join("; ");
    throw new Error(`Invalid environment configuration: ${messages}`);
  }

  return {
    apiKey: parsed.data.OPENAI_API_KEY,
    ...(parsed.data.OPENAI_MODEL ? { model: parsed.data.OPENAI_MODEL } : {}),
    tracingDisabled: parsed.data.OPENAI_AGENTS_DISABLE_TRACING === "1"
  };
}
