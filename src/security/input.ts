import { z } from "zod";

export const ResearchQuestionSchema = z.string()
  .trim()
  .min(8, "Research question must contain at least 8 characters")
  .max(4_000, "Research question must be 4,000 characters or fewer");

export function validateResearchQuestion(value: string): string {
  return ResearchQuestionSchema.parse(value);
}

/**
 * Redacts common API-key-shaped strings before writing diagnostic text to logs.
 * This is defense-in-depth, not a substitute for never logging secrets.
 */
export function redactSecrets(value: string): string {
  return value
    .replace(/\bsk-[A-Za-z0-9_-]{12,}\b/g, "[REDACTED_API_KEY]")
    .replace(/(OPENAI_API_KEY\s*[:=]\s*)\S+/gi, "$1[REDACTED]");
}
