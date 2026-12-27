import { z } from "zod";

export const ResearchQuestionSchema = z.string()
  .trim()
  .min(8, "Research question must contain at least 8 characters")
  .max(4_000, "Research question must be 4,000 characters or fewer");

export function validateResearchQuestion(value: string): string {
  return ResearchQuestionSchema.parse(value);
}

/**
 * Redacts common API-key, access-token, and credential-assignment patterns
 * before diagnostic text is written to logs. This is defense-in-depth, not a
 * substitute for never logging secrets or rotating an exposed credential.
 */
export function redactSecrets(value: string): string {
  return value
    .replace(/\bsk-[A-Za-z0-9_-]{12,}\b/g, "[REDACTED_API_KEY]")
    .replace(/\bgithub_pat_[A-Za-z0-9_]{20,}\b/gi, "[REDACTED_GITHUB_TOKEN]")
    .replace(/\bgh[pousr]_[A-Za-z0-9_]{20,}\b/gi, "[REDACTED_GITHUB_TOKEN]")
    .replace(/\b(Bearer\s+)\S+/gi, "$1[REDACTED]")
    .replace(
      /(\b[A-Z0-9_]*(?:API_KEY|ACCESS_TOKEN|AUTH_TOKEN|CLIENT_SECRET|SECRET_KEY|PASSWORD|PRIVATE_KEY)[A-Z0-9_]*\b["']?\s*[:=]\s*)(["']?)[^"'\s,}]+(["']?)/gi,
      (_match, prefix: string, quote: string, _closingQuote: string) =>
        `${prefix}${quote}[REDACTED]${quote}`
    );
}
