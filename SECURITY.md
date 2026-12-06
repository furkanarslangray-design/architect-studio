# Security policy

Architect Studio reads repositories, runs generated packages in sandboxes and,
when hosted, handles accounts, plans and API keys. Security reports are welcome
and are taken seriously.

## Supported versions

| Version | Supported |
|---|---|
| 2.4.x | ✅ security fixes |
| < 2.4 | ❌ upgrade to 2.4.x |

Only the latest release line receives fixes. The version is in
[`package.json`](package.json) and at `GET /api/version`.

## Reporting a vulnerability

**Please do not open a public issue.**

1. Use GitHub's private vulnerability reporting on this repository
   (Security → Report a vulnerability), or email
   `security@example.com` *(placeholder — replace with the maintainer address
   before the first public release)*.
2. Include: affected version, the component (CLI, HTTP endpoint, MCP tool,
   sandbox driver, hosted data path), reproduction steps and the impact you
   expect. Redact real keys, tokens and customer data.
3. We aim to acknowledge within **3 business days**, agree on a disclosure date
   with you, and credit you in the advisory unless you prefer otherwise.

Please give us a reasonable window before public disclosure; we will not pursue
good-faith research conducted within this policy.

## In scope

- Authentication and authorization: OAuth 2.1 flow, API keys, tenant scoping in
  `packages/app/src/auth.ts` and `packages/db`.
- Entitlement and billing: quota bypass, `402`/`payment_required` bypass, usage
  or plan manipulation, webhook signature handling in `packages/billing`.
- Path traversal or host-file reads through `/api/reverse`,
  `architect_reverse_engineer` or the MCP output paths.
- Command execution and sandbox escape (`packages/sandbox`).
- Secret exposure in logs, error messages, generated packages or HTTP responses.
- Denial of service that is not merely "a big repository is slow" — the
  documented limits are rate, body size, queue and timeouts.
- Supply-chain issues in a pinned dependency that the pins do not address.

## Out of scope

- Findings that require a compromised host, a malicious local operator or
  physical access.
- Prompt-injection effects on generated *content* (the generated architecture is
  a suggestion; it is never executed here).
- Missing hardening headers on a local-only deployment, self-signed TLS, or
  default bind addresses that are documented as local.
- Reports produced only by an automated scanner without a demonstrated impact.
- Issues in third-party services (GitHub, Polar, S3/R2, LLM or search
  providers); report those to the provider.

## Safe harbour

We will not take legal action against researchers who follow this policy, avoid
privacy violations and data destruction, and give us time to fix the issue
before disclosure. When in doubt, ask first at the address above.

Implementation notes for reviewers: the trust boundaries, mitigations and open
items are listed in [`docs/security/threat-model.md`](docs/security/threat-model.md),
and secret handling is in [`docs/security/secrets.md`](docs/security/secrets.md).
