import { loadConfig } from "./config.js";
import { createResearchAgent, answerResearchQuestion } from "./agents/research-agent.js";
import { validateResearchQuestion } from "./security/input.js";

async function main(): Promise<void> {
  try {
    const question = validateResearchQuestion(process.argv.slice(2).join(" "));
    const config = loadConfig();
    const agent = createResearchAgent(config);
    const answer = await answerResearchQuestion(agent, question, config.tracingDisabled);
    process.stdout.write(`${answer}\n`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown application error";
    // Avoid dumping request objects, environment variables, or SDK internals to stdout.
    process.stderr.write(`Research run failed: ${message}\n`);
    process.exitCode = 1;
  }
}

await main();
