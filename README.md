# OpenAI Agents SDK — TypeScript Research Starter

A small, security-conscious research starter built with the official OpenAI Agents SDK for TypeScript.

## Scope

This is a **research assistant scaffold**, not a web-search engine or autonomous browsing agent. It can help analyze a research question and reason over material supplied in the prompt. It does not claim to retrieve or verify external sources.

Security defaults:
- API key is read from `OPENAI_API_KEY` in the server-side environment.
- `.env` is ignored by Git; `.env.example` contains no secret.
- No browser, shell, filesystem, GitHub, or write-action tools are exposed to the agent.
- Research input is validated and length-limited.
- SDK tracing is explicitly disabled by default for sensitive research; change the setting only after reviewing data-handling requirements.
- CI uses read-only repository permissions, tests Node.js 22 and 24, and runs a dependency audit.
- GitHub Actions are pinned to commit SHAs rather than mutable version tags.

## Requirements

- Node.js 22 or later (Node.js 24 LTS is a suitable baseline).
- npm.
- An OpenAI API key created in the intended OpenAI Platform project.

## Install

```bash
npm install
cp .env.example .env
```

Edit `.env` locally and set `OPENAI_API_KEY`. Optionally set `OPENAI_MODEL` to a model enabled for your OpenAI project.

PowerShell alternative:

```powershell
Copy-Item .env.example .env
```

Do not commit `.env`, paste the key into chat, or put it in frontend code.

## Run

```bash
npm run dev -- "Compare two approaches to evaluating retrieval-augmented generation."
```

The command sends the research question to the configured model. API usage may incur charges.

## Validate

```bash
npm run typecheck
npm test
npm run check
npm audit --audit-level=high
```

The repository currently does not commit an npm lockfile. Until a lockfile is added and reviewed, dependency resolution can change between installs; CI audits the dependency tree resolved during each run. Before production use, generate and commit `package-lock.json` with the supported Node/npm toolchain, then change CI installation to `npm ci`.

## Project layout

```text
src/
  agents/research-agent.ts  # Research agent instructions and SDK run
  security/input.ts         # Input validation and log redaction helper
  config.ts                 # Environment validation
  index.ts                  # CLI entry point
tests/
  security.test.ts           # Unit tests for validation and config
.github/workflows/
  ci.yml                     # Read-only CI workflow
  dependabot.yml             # Scheduled dependency update checks
```

## GitHub setup

Create an empty repository (suggested name: `openai-agents-research-ts`) under the intended GitHub owner. Then:

```bash
git init
git add .
git commit -m "chore: bootstrap OpenAI Agents research starter"
git branch -M main
git remote add origin https://github.com/<OWNER>/openai-agents-research-ts.git
git push -u origin main
```

Replace `<OWNER>` with the actual GitHub owner. Do not paste a GitHub token into source files or chat.

For the ChatGPT GitHub connector, grant access only to this repository if possible. The connector is intended for repository reading and analysis; use Codex or your local Git client for code changes and pushes.

## Security checklist before real research data

- Use a dedicated OpenAI Platform project and a project-scoped API key.
- Store production secrets in a secret manager, not in `.env` or Git.
- Rotate a key immediately if it is exposed.
- Set project spend limits/alerts and monitor API usage.
- Avoid sending personal, confidential, regulated, or unpublished data unless the data handling terms and organizational policy permit it.
- Keep tracing disabled for sensitive data unless the data-handling requirements have been reviewed.
- Treat source documents and quoted content as untrusted input (prompt-injection defense).
- Add human approval before introducing tools that write files, send messages, change accounts, or call external services.
- Commit a reviewed npm lockfile and use `npm ci` for reproducible installs.
- Protect `main` with pull requests and required CI checks.

## Research workflow recommendation

1. Define a narrow research question.
2. Record scope, assumptions, and inclusion/exclusion criteria.
3. Supply source excerpts or references.
4. Ask the agent to separate evidence, interpretation, and uncertainty.
5. Verify important claims against primary sources independently.
6. Save a human-reviewed research note with source metadata.

## License

Choose a license before making this repository public. This scaffold does not assign one automatically.
