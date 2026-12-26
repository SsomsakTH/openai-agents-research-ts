# Contributing

Thanks for helping improve this research assistant.

## Before opening a pull request

1. Create a focused branch from `main`.
2. Keep changes small and explain the user-facing or security impact.
3. Never commit `.env`, API keys, access tokens, passwords, private research data, or generated dependency folders.
4. Add or update tests for behavior changes.
5. Update the README when commands, configuration, or project boundaries change.

## Local validation

Use Node.js 22 or 24 and install from the committed lockfile:

```bash
npm ci
npm run check
npm audit --audit-level=high
```

## Pull request expectations

- Describe the problem and the chosen solution.
- List important files and behavior changes.
- Include test results and any remaining limitations.
- Call out dependency, permission, data-handling, or cost implications.
- Do not claim web access, citation verification, or external actions unless they are implemented and tested.

All changes remain subject to review and passing CI before merging.
