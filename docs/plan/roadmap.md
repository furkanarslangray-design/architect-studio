# Roadmap

Direction, not commitments: items are ordered by risk and dependency, and dates
are deliberately omitted. The commercial checklist in
[`release-checklist.md`](release-checklist.md) has
the per-task prompts; the shipped history is in [`CHANGELOG.md`](../../CHANGELOG.md).

## Current (2.7.0, hobby release)

Shipped: MCP server and HTTP API, CLI, configurable reverse engineering with content-hash
cache, content-addressed package downloads, accounts/OAuth/API keys, monthly quotas, credit
ledger and `/api/credits`, Paid-path hooks behind `BILLING_ENABLED` (off for the hobby
release), tenant isolation (S2), prompt-injection wrapper + Zod reply validation (S3),
bounded sandbox/scan (S4), pino structured logs and optional Sentry error capture, and the
single-page `/canvas` (state currently in `localStorage`). Legal texts stay archived until a
commercial release.

## Next, only if the project grows

- **Read canvas state from the server** so a refresh restores the same project; keep the
  local draft path as a fallback.
- **Hosted gaps:** append-only audit trail, read-only vs write API-key scopes, configurable
  per-tool budgets, and rate-limit headers with a usage summary.
- **Evaluation and operations:** load-test profile for the reverse queue and meter, alerting
  on 5xx/health, and a documented rollback routine.

## Later

- **Commercial surface:** a site with pricing and a checkout link (the `402`
  body already carries `checkoutUrl`), legal pages (terms, privacy), and
  transactional email for account and billing events.
- **Operations:** error monitoring and alerting, product analytics with explicit
  consent, and a load-test profile for the reverse queue and the meter.
- **Quality evidence:** a full MCP client contract test (`tools/call` → ZIP →
  download) against a real client, OpenAPI/AsyncAPI meta-schema validation,
  sandbox `install + test` verification profiles, and SQL/DDL entity extraction
  in reverse.
- **Adoption:** a deployment guide for common hosts, a client gallery, and a
  documented tool-schema versioning/deprecation policy.

## Non-goals

- A separate React web app package: `/canvas` stays one server-rendered HTML page and the
  main clients remain MCP agents, the API and the CLI.
- Publishing the private workspace packages to npm; the `archstudio` CLI wrapper is the only
  published package.
- Running untrusted code without a container in a multi-tenant deployment.
