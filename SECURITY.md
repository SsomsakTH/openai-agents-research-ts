# Security Policy

## Supported versions

Security fixes are applied to the latest version on the `main` branch. This repository is an early-stage research starter and does not currently publish supported release branches.

## Reporting a vulnerability

Please do not report exploitable vulnerabilities in a public issue.

Use GitHub's **Report a vulnerability** feature on this repository (Security tab) to submit a private vulnerability report. Include:
- A concise description and potential impact.
- Reproduction steps or a proof of concept that does not expose real credentials or personal data.
- Affected files, versions, and environment details.
- Any suggested mitigation, if known.

Do not include API keys, access tokens, passwords, private user data, or confidential research material in the report.

## Secret exposure

If an OpenAI API key or other credential is exposed, revoke or rotate it immediately in the issuing service, review usage, and remove the secret from active code and deployment configuration. Deleting a committed secret does not invalidate it.
