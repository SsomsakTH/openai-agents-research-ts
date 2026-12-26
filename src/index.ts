import { loadConfig } from "./config.js";
import { createResearchAgent, answerResearchQuestion } from "./agents/research-agent.js";
import { redactSecrets, validateResearchQuestion } from "./security/input.js";

const HELP = `OpenAI Agents SDK — Research Assistant

Usage:
  npm run dev -- "Your research question"
  npm run dev -- --help

Options:
  -h, --help   Show this help message

The question must contain 8–4,000 characters. A valid OpenAI API key is
required. API usage may incur charges. Web browsing and external actions
are not enabled in this starter.
`;

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.includes("--help") || args.includes("-h")) {
    process.stdout.write(HELP);
    return;
  }

  try {
    const rawQuestion = args.join(" ").trim();
    if (rawQuestion.length === 0) {
      throw new Error("Missing research question. Run with --help for usage.");
    }

    const question = validateResearchQuestion(rawQuestion);
    const config = loadConfig();
    const agent = createResearchAgent(config);
    const answer = await answerResearchQuestion(agent, question, config.tracingDisabled);
    process.stdout.write(`${answer}\n`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown application error";
    // Keep diagnostics concise and redact credential-shaped values defensively.
    const safeMessage = redactSecrets(message).slice(0, 1_000);
    process.stderr.write(`Research run failed: ${safeMessage}\n`);
    process.exitCode = 1;
  }
}

await main();
