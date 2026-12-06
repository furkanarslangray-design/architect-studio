# Roadmap

Direction, not commitments: items are ordered by risk and dependency, and dates
are deliberately omitted. The commercial checklist in
[`docs/planning/release-checklist.md`](docs/planning/release-checklist.md) has
the per-task prompts; the shipped history is in [`CHANGELOG.md`](CHANGELOG.md).

## 2.5.0 — close the hosted gaps

- **Remote repository cloning.** `architect_reverse_engineer` and
  `POST /api/reverse` accept an `owner/repo` or `https://github.com/…` target:
  strict URL validation, `--depth 1`, no credentials on the argv, size and
  file-count guards, and a temporary directory removed in `finally`.
- **Remote-mode sandbox isolation.** With `ARCHITECT_REMOTE_MODE=1`, only
  container drivers are eligible (`docker`/`podman`) with `--network none`,
  memory/CPU caps, a read-only root and a non-root user; never fall back to
  `temp-dir`.
- **Audit trail.** An append-only `audit_events` row per tool call (who, what,
  when, from which key) for billing disputes and incident response.
- **API-key scopes.** Read-only vs. write keys, and key management over MCP as
  well as HTTP.
- **Configurable per-tool budgets.** Concurrency and timeout per tool instead of
  process-wide values, so a long reverse cannot starve generate.
- **Rate-limit headers.** `X-RateLimit-Limit/Remaining/Reset` and a per-tenant
  usage summary endpoint.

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

- A bundled web UI (removed in 2.3.0 on purpose; clients are MCP agents, the API
  and the CLI).
- An npm registry package: the workspace packages are private and consumed from
  source.
- Running untrusted code without a container in a multi-tenant deployment.
