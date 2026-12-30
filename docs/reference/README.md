# Reference

Look-up pages for the HTTP surface, the MCP tools, the `ArchState` contract and
the environment. Machine-readable HTTP contract: [`openapi.yaml`](openapi.yaml)
(OpenAPI 3.1), also published with the docs site at
<https://furkanarslangray-design.github.io/architect-studio/reference/openapi.yaml>;
human-readable page: `GET /api/docs` on a running server. The long-form prose (payloads, error semantics, examples) stays
in the [README](../../README.md); this folder is the index and the moved
contract documents.

## HTTP endpoints

Every endpoint below is in `packages/app/src/contract.ts`; a test calls each one
on a loopback server and fails if the router stops serving it
(`packages/app/tests/contract-drift.test.ts`).

| Method | Path | Returns |
|---|---|---|
| GET | `/` | `302` to `/giris` for browsers; API clients use `/api/health` and `/api/version` |
| GET | `/api/health` | `{ ok, version }` |
| GET | `/api/version` | Version, tokenizer, languages |
| GET | `/api/docs` | HTML API reference generated from `packages/app/src/api-docs.ts`; the same table produces [`openapi.yaml`](openapi.yaml) |
| GET | `/api/i18n?locale=tr` | Message catalog |
| GET | `/api/sandboxes` | Detected sandbox drivers |
| GET | `/api/rea` | `rea` / `rea-agents` detection |
| POST | `/api/preview` | State, diagram, files, tasks, metrics, validation |
| POST | `/api/generate` | ZIP (`application/zip`) + `X-Package-SHA256` |
| POST | `/api/chat` | Updated state + reply + change list |
| POST | `/api/reverse` | `ArchState`, findings, summary, REA report |
| POST | `/api/reverse/jobs` | `202 { jobId, status, events }` |
| GET | `/api/reverse/jobs` | Retained jobs |
| GET | `/api/reverse/jobs/{id}` | Job state + event history |
| GET | `/api/reverse/jobs/{id}/events` | `text/event-stream` progress |
| GET | `/api/workspaces` | `{ workspaces, count, empty, mode }`; empty response is explicit |
| POST | `/api/workspaces` | `201 { workspace }` |
| GET | `/api/workspaces/{id}` | Workspace, revisions, package count |
| PATCH | `/api/workspaces/{id}` | `200 { workspace }`; `400 invalid_name` |
| DELETE | `/api/workspaces/{id}` | `200 { deleted: true, workspaceId }`; cascades revisions and packages |
| GET | `/api/projects` | Projects with revision counts, `mode: file\|memory\|postgres` (compatibility alias) |
| POST | `/api/projects` | `201 { project }` |
| GET | `/api/projects/{id}` | Project, revisions, package count |
| GET | `/api/projects/{id}/revisions` | Revision history |
| POST | `/api/projects/{id}/revisions` | `201 { revision, droppedEdges? }` |
| GET | `/api/projects/{id}/canvas` | Current canvas state, latest version id, revisions and package count |
| PUT | `/api/projects/{id}/canvas` | `201 { revision, version, revisionId, droppedEdges? }`; stale `version` → `409 version_conflict` with the current state |
| POST | `/api/projects/{id}/drift` | `{ path, state? }` → `{ drift, merged, code }`: canvas ↔ code diff (only-canvas, only-code, changed) plus the merged state; never writes |
| POST | `/api/projects/{id}/restore/{revisionId}` | Restored revision |
| POST | `/api/sandbox` | Sandbox verification result |
| GET | `/api/me` | `{ user, trial, quotas }` for the caller |
| GET | `/api/credits` | `{ balance }` credit balance for the caller (spent after the monthly quota) |
| GET | `/api/quota` | `{ plan, period, resetsAt, quota: {limit, used, remaining}, credits: {balance}, usage: {daily, weekly} }` in one response |
| POST | `/api/trial` | `201 { plan: "pro", trial }`; `409` (`trial_unavailable` / `device_used`) if already claimed |
| POST | `/api/auth/register` | `201 { user, csrfToken }` + `Set-Cookie`; `409 email_taken` |
| POST | `/api/auth/login` | `200 { user, csrfToken }` + `Set-Cookie`; `401 invalid_credentials`, `429 rate_limited` |
| POST | `/api/auth/logout` | `200 { ok: true }`; revokes the session and clears the cookie |
| POST | `/api/guest/session` | `200 { guest: { active, expiresAt } }` + `Set-Cookie architect_guest` (signed, `HttpOnly`, `SameSite=Lax`, 24 h); reuses a valid guest cookie; rate limited by `RATE_LIMIT_GUEST_PER_MIN` |
| GET | `/api/settings/profile` | `{ profile: { id, name, email, plan } }` |
| PATCH | `/api/settings/profile` | `{ name?, email? }` → `200 { profile }`; `400 invalid_profile` / `invalid_email`, `404 not_found`, `409 email_taken` |
| GET | `/api/settings/sessions` | `{ sessions: [{ id, createdAt, expiresAt, revokedAt, current }] }` (never `tokenHash`) |
| DELETE | `/api/settings/sessions/{id}` | `200 { revoked: true, sessionId }`; `404 not_found` for an unknown or foreign session |
| POST | `/api/settings/sessions/revoke-others` | `{ revoked: count }`; keeps the current session, revokes the rest |
| GET | `/api/keys` | `{ keys: [{ id, name, prefix, createdAt, lastUsedAt, revokedAt }] }` |
| POST | `/api/keys` | `201 { token, key }`; the `arch_live_*` token is shown once, later responses carry only `prefix` |
| DELETE | `/api/keys/{id}` | `200 { revoked: true }`; `404 not_found` |
| POST | `/api/billing/checkout` | `{ checkoutUrl }`; `503 billing_disabled` while billing is off |
| POST | `/api/webhooks/polar` | Polar webhook; the signature is verified in-process, a replay answers `200` once |
| GET | `/canvas`, `/workspace`, `/workspace/{id}`, `/workspace/{id}/uret` | the canvas page (one HTML document, no build step) |
| POST | `/mcp` | Streamable HTTP MCP transport |

Accounts sign in with an email and a password (`scrypt$8192$8$1$salt$digest`, the same
shape as an API key). The browser session is a signed `HttpOnly`, `SameSite=Lax` cookie
(`architect_session`, 8 hours, signed with `SESSION_SECRET`); only a SHA-256 of the token
is stored, so a dump cannot be replayed, and a sign-out revokes the row. A cookie session
must send its `csrfToken` (from the sign-in response or `GET /api/me`) in `X-CSRF-Token`
on every write, or the request is `403 csrf_failed`. A bearer token is unchanged. A
project owned by another account answers `403 forbidden`, and only an id nobody owns is
`404`.

A visitor without an account can open `/canvas` on a hosted server. The page gets a signed
guest cookie (`architect_guest`, same secret and attributes as the session cookie, with its
own signature label) and renders `window.__GUEST__ = true`: the canvas works in the browser
(nodes, moves, edges, localStorage) with a banner and a sign-in button, but save, run, chat
and sync stay off and no API request is made. The cookie never authenticates: `/api/me`,
`/api/projects` and every other protected route still answer `401` for a guest.

`GET /api/quota` is the single plan/quota summary: the effective plan, monthly quota per action
with `limit`, `used` and `remaining`, the credit balance beside it, the next UTC month reset
(`resetsAt`) and total usage for the last 24 hours and 7 days. `GET /api/me` keeps its original
shape; the interface can read both and shows credits next to the monthly quota.

`POST /api/trial` takes an optional `email` and an optional client-chosen
`deviceId`. The server keeps only a salted HMAC of the device id, refuses a
second trial for the same account on the same device (`409 device_used`), allows
at most two active trials per digest, frees the digest when every trial on it
expired, and never resets a running window when the id changes. Without
`deviceId` the account and email rules are unchanged. What is stored, and why
the check is a deterrent rather than a boundary:
[`../security/privacy.md`](../security/privacy.md).

The five plans, their monthly allowance per action, the `ARCHITECT_QUOTA_<PLAN>_<ACTION>`
overrides and the plan order `upgradeFor` walks: [`quotas.md`](quotas.md). Credits sit beside
the monthly quota and are spent only after it runs out: [`credits.md`](credits.md).

The seven transactional messages, which event sends each one, the `MAIL_*`
settings and the capture file path: [`mail.md`](mail.md).

Structured JSON logs, `LOG_LEVEL`, request ids, child loggers and secret
redaction: [`logging.md`](logging.md).

Status codes, shared body fields and the state-migration warnings:
[README → HTTP API](../../README.md#http-api). OAuth discovery, `/token`,
`/register` and the Polar webhook are documented in
[`../security/secrets.md`](../security/secrets.md) and
[`mcp.md`](mcp.md).

## MCP tools

| Tool | What it does |
|---|---|
| `architect_generate` | Build, validate and write the ZIP |
| `architect_preview` | Same payload as the Studio preview, no ZIP |
| `architect_validate` | Deterministic validation for files or a state |
| `architect_reverse_engineer` | Derive an `ArchState` from a repository |

Input schemas, the stdio/HTTP transports and the `payment_required` tool result:
[`mcp.md`](mcp.md). Quotas apply to `architect_generate` and
`architect_reverse_engineer`; preview and validate are unlimited.

## Cloning a generated package into an existing project

`cloneProject` takes an `ArchState` and adapts the package the packager would
generate onto a project that already exists, without overwriting its files
unless `force` is set. Inputs, the `created` / `changed` / `unchanged` /
`skipped` result, the determinism digest and the stable error codes:
[`clone.md`](clone.md).

## Observability

Error capture beyond logs — `captureError`, the zero-dependency Sentry envelope
transport, optional `SENTRY_*` variables, redaction and the process/mail/reverse
bindings: [`observability.md`](observability.md).

## `ArchState`

The versioned contract, migration rules and what `validateState` enforces:
[`state-versioning.md`](state-versioning.md). The schema itself is
`packages/core/src/state.ts`; `examples/architecture.json` is a valid sample.

## Environment variables

Local defaults are safe: with nothing set, the server binds loopback, keeps
history in memory and calls no vendor. Under `NODE_ENV=production` the required
set is enforced at boot — see
[`../operations/deployment.md`](../operations/deployment.md).

| Variable | Default | Purpose |
|---|---|---|
| `HOST` | `127.0.0.1` | Bind address; a wide bind with empty `REVERSE_ROOTS` disables reverse |
| `PORT` | `3000` | HTTP port |
| `ARCHITECT_DB` | memory; `.architect/architect.db` for `pnpm dev` / `pnpm start` | SQLite file for projects |
| `ARCHITECT_CACHE_DIR` | `.architect/cache` | Reverse cache directory |
| `REVERSE_CACHE` | enabled | `0` disables the reverse cache |
| `REVERSE_ROOTS` | empty | Colon-separated allowlist for `/api/reverse` |
| `REVERSE_CONCURRENCY` | `2` | Parallel reverse jobs |
| `REVERSE_QUEUE_TIMEOUT_MS` | `30000` | Queue budget before `429 reverse_busy` |
| `REVERSE_TIMEOUT_MS` | `120000` | Job budget before `504 reverse_timeout` |
| `RATE_LIMIT_PER_MIN` | `120` | Per-IP write budget |
| `RATE_LIMIT_GUEST_PER_MIN` | `30` | Per-IP budget for guest canvas opens and `/api/guest/session` |
| `RATE_LIMIT_AUTH_PER_MIN` | `10` | Per-IP budget for `/api/auth/login` and `/api/auth/register` |
| `ARCHITECT_REA_BIN` | auto-detected | Explicit `rea` launcher path |
| `TAVILY_API_KEY`, `BRAVE_API_KEY` | unset | Web search providers |
| `REPRODUCIBLE` | unset | `1` zeros the duration metric |
| `UPDATE_CORPUS` | unset | `1` refreshes the packager golden snapshot |
| `DATABASE_URL` | unset | Owner connection: migrations and role setup |
| `APP_DATABASE_URL` | unset | App role (`architect_app`); required when `DATABASE_URL` is set; shares projects, sessions, rate-limit counters and reverse jobs between instances |
| `TEST_DATABASE_URL` | unset | Gates the real-Postgres tests |
| `OAUTH_ISSUER_URL` | unset | Public origin; enables OAuth |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | unset | GitHub OAuth app |
| `API_KEY_PEPPER` | unset | Extra secret for API-key hashing |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET` | unset | Object storage (`auto` region for R2) |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | unset | Object storage credentials |
| `S3_PRESIGN_TTL_SECONDS` | `86400` | Download-link lifetime (max 7 days) |
| `POLAR_ACCESS_TOKEN` | unset | Enables usage metering |
| `POLAR_WEBHOOK_SECRET` | unset | Enables the webhook route |
| `POLAR_PRODUCT_PRO`, `POLAR_PRODUCT_TEAM` | unset | Product → plan mapping |
| `POLAR_CHECKOUT_URL` | unset | Upgrade link in `402` responses |
| `ARCHITECT_QUOTA_<PLAN>_<ACTION>` | built-in table | Overrides a monthly quota |
| `SESSION_SECRET` | per-process random | Signs session and guest cookies; required in production and the same value on every instance |
| `LOG_LEVEL` | `silent` in test, `debug` in development, `info` otherwise | Pino log level |
| `SENTRY_DSN` | unset | Optional Sentry envelope endpoint for error capture; unset = no network |
| `SENTRY_SAMPLE_RATE` | `1` | Error event sample rate from 0 to 1; `0` sends nothing, invalid values fall back to 1 |
| `SENTRY_ENVIRONMENT` | `NODE_ENV`, else `development` | Error event environment tag |
| `SENTRY_RELEASE` | `architect-studio@<SERVICE_VERSION>` | Error event release |
| `ARCHITECT_ALLOW_EPHEMERAL_STATE` | unset | `1` allows memory-backed state in production |

The OpenAPI 3.1 document is also published with the docs site at
[`openapi.yaml`](openapi.yaml) (generated from `packages/app/src/api-docs.ts`; `api-docs.test.ts` keeps it byte-for-byte in sync with the app version).
