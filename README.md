# OpenAI Agents SDK — TypeScript Research Starter

A security-conscious command-line research assistant built with the official OpenAI Agents SDK for TypeScript.

## Current capabilities and boundaries

- Accepts one research question from the command line and returns a model-generated response.
- Helps structure research, compare hypotheses, and analyze material supplied in the prompt.
- Does **not** browse the web, retrieve external documents, or independently verify citations.
- Does not expose shell, filesystem, browser, GitHub, or write-action tools to the agent.
- Treats quoted and user-supplied source material as untrusted input.
- Requires an OpenAI Platform API key at runtime. API usage may incur charges.

## Security defaults

- The API key is read only from the server-side `OPENAI_API_KEY` environment variable.
- Local `.env` files are ignored by Git; `.env.example` contains placeholders only.
- Research questions are trimmed and limited to 8–4,000 characters.
- Agent tracing is disabled by default through `OPENAI_AGENTS_DISABLE_TRACING=1`.
- CLI error output applies secret redaction and is written to stderr.
- CI uses read-only repository permissions, tests Node.js 22 and 24, installs from the lockfile with `npm ci`, and runs an npm audit.
- GitHub Actions are pinned to full commit SHAs.

## Requirements

- Node.js 22 or later (Node.js 24 is also tested in CI).
- npm.
- An OpenAI API key from the intended OpenAI Platform project.

## Install

Clone the repository, then install the exact dependency versions recorded in the lockfile:

```bash
git clone https://github.com/SsomsakTH/openai-agents-research-ts.git
cd openai-agents-research-ts
npm ci
```

Create a local environment file:

```bash
cp .env.example .env
```

On PowerShell:

```powershell
Copy-Item .env.example .env
```

Edit `.env` locally and set `OPENAI_API_KEY`. Optionally set `OPENAI_MODEL` to a model enabled for your OpenAI project. Never commit `.env`, paste a key into chat, or put a key in frontend code.

## Run

Show command help:

```bash
npm run dev -- --help
```

Ask a research question:

```bash
npm run dev -- "Compare two approaches to evaluating retrieval-augmented generation."
```

The command sends the question to the configured model. It requires a valid API key and may incur API charges.

## Configuration

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `OPENAI_API_KEY` | Yes | — | OpenAI Platform API key; keep it secret |
| `OPENAI_MODEL` | No | SDK default | Model enabled for your project |
| `OPENAI_AGENTS_DISABLE_TRACING` | No | `1` | `1` disables tracing; `0` enables it |

Tracing should remain disabled when handling sensitive research unless the applicable data-handling requirements have been reviewed.

## Validate

```bash
npm run typecheck
npm test
npm run check
npm audit --audit-level=high
```

CI runs `npm ci` and `npm run check` on Node.js 22 and 24, followed by `npm audit --audit-level=high`.

## Project layout

```text
src/
  agents/research-agent.ts  # Agent instructions and SDK execution
  security/input.ts         # Input validation and secret redaction
  config.ts                 # Environment validation
  index.ts                  # CLI entry point
tests/
  security.test.ts           # Input, configuration, and redaction tests
.github/
  workflows/ci.yml           # Read-only CI workflow
  dependabot.yml             # Dependency update checks
SECURITY.md                  # Vulnerability reporting policy
CONTRIBUTING.md              # Contribution and validation guidance
```

## Security checklist before real research data

- Use a dedicated OpenAI Platform project and a project-scoped API key.
- Store production secrets in a secret manager, not in source control or frontend code.
- Rotate a key immediately if it is exposed, and review project usage.
- Configure project spend limits/alerts and monitor API usage.
- Do not submit personal, confidential, regulated, or unpublished data unless applicable terms and organizational policy permit it.
- Keep tracing disabled for sensitive data unless data-handling requirements have been reviewed.
- Treat source documents and quoted content as untrusted input (prompt-injection defense).
- Require human approval before introducing tools that write files, send messages, change accounts, or call external services.
- Protect `main` with pull requests and required CI checks.

## Suggested research workflow

1. Define a narrow research question.
2. Record scope, assumptions, and inclusion/exclusion criteria.
3. Supply source excerpts or references.
4. Ask the agent to separate evidence, interpretation, and uncertainty.
5. Verify important claims against primary sources independently.
6. Save a human-reviewed research note with source metadata.

## License

No license is currently declared. Add an appropriate license before redistributing or making this repository public.
