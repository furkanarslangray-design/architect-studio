# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
semantic versioning. The `## [x.y.z]` section for a tag's version is the body
the release workflow publishes for that tag, so it must stay self-contained.

## [Unreleased]

## [2.10.0] - 2026-12-29

Accessibility scanning, durable reverse jobs, stricter CSP and the white-label/showcase work.

### Added

- **Accessibility gate (`pnpm a11y`):** `scripts/a11y.mjs` visits `/giris`, `/workspace` and
  `/canvas` with Playwright Chromium and axe-core (WCAG 2.1 A/AA + best practice), checks
  keyboard focus, prints violations by page, severity and rule, and exits 1 on
  critical/serious issues. Playwright and axe-core are devDependencies only; CI stays free of
  browser jobs.
- **Durable reverse queue wired:** in Postgres mode `POST /api/reverse/jobs` writes a
  `reverse_jobs` row (`0011_jobs.sql`), a background worker claims it with lease, heartbeat
  and retry/backoff, usage is recorded on completion/failure, and the job SSE stream reads
  stored events with `?after=` / `Last-Event-ID` so a restart does not lose jobs or replay
  seen events. Memory mode keeps the old in-process runner.
- **White-label kit and showcase:** `brand/brand.json` + `scripts/brand.mjs` generate logo,
  favicon, theme CSS and `packages/app/src/brand.ts`; `scripts/brand-leak.mjs` checks for
  legacy names; `deploy/whitelabel/` has compose, env template and TR/EN install guides;
  `examples/` ships runnable CLI/HTTP/MCP samples; `docs/showcase.md` is on the docs site;
  `scripts/sbom.mjs` writes CycloneDX `sbom.cdx.json`; `server.json` drafts the MCP registry
  entry (nothing published to npm).
- **Hygiene and watchtower workflows:** actionlint, OSV, knip, PR dependency review,
  Node 22/24 matrix and a coverage floor (`hygiene.yml`); a twice-weekly live check that keeps
  one `watchtower` issue (`watchtower.yml`).

### Changed

- **CSP without inline styles:** 46 inline `style` attributes in `/giris`, `/workspace`,
  `/hesap/*`, `/canvas` markup moved to utility classes (`layout-utilities.ts`); style tags
  get the per-response nonce, so `style-src` is `'self'` + nonce only.
- **Single-source canvas helpers:** `canvas-script.ts` embeds `canvas-tools.ts` function
  sources instead of a hand copy.
- **REA bridge split:** `packages/reverse/src/rea.ts` split into `rea-types.ts`,
  `rea-findings.ts`, `rea-output.ts`; exports unchanged.
- **Light theme contrast:** semantic text/border aliases follow the light theme; accessible
  names include their visible text; the brand link uses its visible name.

### Fixed

- Docker smoke test now passes `LLM_ALLOWED_HOSTS`; actionlint loop counters; coverage job
  runs unit coverage without forcing DB/S3 integration suites.
- CodeQL regex findings, production `LLM_ALLOWED_HOSTS` requirement, login throttle bound,
  shared `rate_limit_hits` table; see `docs/audit/2026-12-29-denetim.md`.

### Dependencies

- `softprops/action-gh-release` 3.0.5 -> 3.0.6: release workflow only, no code.
- npm-minor-and-patch group: `@aws-sdk/client-s3` and `s3-request-presigner` 3.1189.0,
  `@polar-sh/sdk` 1.6.0, `postgres` 4.3.0, `@types/node` 26.6.12, `jsdom` 31.3.0,
  `oxlint` 1.97.0, `tsx` 4.23.16. The lockfile is deduped, so the AWS SDK types
  resolve to one copy of `@smithy/core`.

## [2.9.0] - 2026-12-27

Security and consistency fixes from the 2026-12-27 audit (`docs/audit/2026-12-27-denetim.md`).
No HTTP route or MCP tool was added.

### Security

- **BYOK model egress guard:** `baseUrl` on `/api/chat`, `/api/generate`, `/api/preview`,
  `/api/reverse` and `/api/reverse/jobs` passes one schema (http/https, port 80/443, no
  credentials) and one gateway: loopback, RFC1918, link-local, CGNAT, IPv6 ULA and
  IPv4-mapped targets are refused after a DNS check, redirects are an error, and the
  response body is capped. `LLM_ALLOWED_HOSTS` restricts the allowed hosts;
  `LLM_ALLOW_PRIVATE_NETWORK=1` is the only escape for a local model.
- **Reverse job ownership:** jobs carry `userId`; another account's job id answers 404 on
  the list, the status route and the SSE stream. Running jobs are never pruned, each user
  may run at most 3 at once (429 `reverse_busy`), and at most 50 finished jobs are kept.
- **OAuth scopes enforced:** scopes outside `architect:read` / `architect:write` fail with
  `invalid_scope`; writes on `/api/keys`, account/project routes and `/mcp` need
  `architect:write` (403 `insufficient_scope`).
- **Client address and cookies:** `X-Forwarded-For` is read from the right with
  `TRUST_PROXY_HOPS` (default 1); `CF-Connecting-IP` is trusted only behind a trusted proxy
  chain. A malformed cookie percent-encoding is a 401, not a 500. Mail and GitHub OAuth
  calls time out after 10 s.
- **Bounded memory and sessions:** rate-limit buckets, per-IP OAuth registrations and the
  Postgres tenant cache are swept and capped; expired sessions are pruned on sign-in and
  omitted from `listSessions`.

### Changed

- `/api/quota` makes three grouped usage queries instead of twelve; "revoke other
  sessions" is one store call.
- One shared theme boot script (`localStorage` → `prefers-color-scheme` → `data-theme`)
  for the sign-in page, app screens, `/canvas` and `/api/docs`; the API docs page supports
  the light palette.
- `/api/i18n` and page requests enforce the rate limit and resolve a session only when its
  cookie is present; welcome mail links use `PUBLIC_ORIGIN`/issuer instead of the Host
  header.
- `RATE_LIMIT_*` values must be finite non-negative numbers (an invalid value fails boot in
  production); `.env.example` documents `ARCHITECT_DB`, `ARCHITECT_ALLOW_EPHEMERAL_STATE`,
  `LLM_ALLOWED_HOSTS`, `LLM_ALLOW_PRIVATE_NETWORK`, `TRUST_PROXY_HOPS` and `PUBLIC_ORIGIN`;
  unused `extractJson` and the app-level `mermaid` devDependency were removed.
- Deferred work (splitting the large dev files, one source for `canvas-tools`, stricter CSP
  `style-src`) is recorded in `docs/plan/audit-deferred.md`.

## [2.8.2] - 2026-12-25

Interface revolution, the 26-card library, the guest canvas, the mobile/accessibility pass and
typed canvas connections. HTTP and MCP contracts only gain an optional edge `type`.

### Added

- **Interface revolution (design D01–D30)**: `/giris`, `/workspace`, `/canvas`,
  `/hesap/plan`, `/hesap/ayarlar` and `/api/docs` use the dark emerald glass shell with
  the mint accent, floating canvas controls, a minimap, a tour, a design registry
  (`design/registry.json`, 92 bindings) and refreshed screenshots.
- **Technology and architecture library (26 cards)**: `packages/app/src/library.ts` is the
  single data source (11 patterns, 12 technologies, 2 data cards, 1 client card) with
  `slug`, `kind`, `name`, one-sentence `summary`, 2–3 `tags`, `pattern` and three
  `details`. `/workspace` builds its cards from it with search (name/tags/summary),
  `Tümü / Desenler / Teknoloji / Veri` pill filters, a real card count and an empty
  state; the detail dialog links patterns to `/canvas?pattern=<slug>` and other cards to
  `/canvas?add=<target>&name=<name>`. `/canvas?pattern=` seeds nodes and edges for 11
  patterns while keeping the legacy `queue`, `cache` and `worker` skeletons; an unknown
  pattern opens an empty canvas without an error.
- **Guest canvas**: hosted `/canvas` opens without sign-in through the signed 24-hour
  `architect_guest` cookie and `POST /api/guest/session`. Guest editing stays in the
  browser; save, generate, chat and drift are off and no API calls are made.
- **Canvas edge types**: connections carry `type` — `call` (solid mint, filled arrow),
  `event` (dashed purple, hollow arrow, flowing particles) and `dependency` (dotted grey,
  thin) — each with a pill label at the midpoint. Selecting an edge opens type options in
  the inspector; changes mark the canvas dirty and save with the state. New edges default
  to `call`; old edges without a type count as `call` without migration.
  `ArchEdgeSchema` gains optional `type`.
- **Node naming and type list**: the name field edits the card immediately, trims spaces,
  rejects empty names, caps at 80 characters and saves. The type field is an 8-option list
  (`service, database, queue, gateway, worker, cache, client, other`) and the card badge
  shows the Turkish label; values map onto the core node kinds and roles the server
  accepts.
- **Canvas animations**: new connections draw in (`stroke-dashoffset`), the target port
  flashes on arrival, event edges show flowing particles and new nodes fade/scale in. All
  stop under `prefers-reduced-motion`.

### Changed

- Template gallery badges on `/workspace` are small pills instead of stretching across the
  card; the `/giris` top-left logo is a simple dot plus wordmark, without a framed box.
- Canvas inspector edge type options stack at 390 px with 44 px touch targets, ARIA radio
  labels and focus rings; mobile navigation, auth, plan and canvas targets pass the 390 px
  Playwright pass.

### Fixed

- 390 px layouts no longer scroll horizontally on the plan, workspace, sign-in and canvas
  screens; canvas tabs and dock buttons meet the 44 px touch target.
- Legacy canvas caches with `gateway`, `worker` or `cache` node kinds still map to the
  allowed core kinds and roles on save.

## [2.8.1] - 2026-12-24

Canvas ↔ code sync, API docs and contribution docs. The HTTP and MCP contracts keep
their existing shapes; `GET /api/docs` is new.

### Added

- **Two-way canvas ↔ code sync** (`packages/core/src/sync.ts`): `compareCanvasWithCode`
  and `applyCodeToCanvas` match nodes by `id`, then `kind + name`, keep canvas positions,
  never delete canvas-only nodes or edges, and report drift in three groups. New endpoint
  `POST /api/projects/{id}/drift` only reports; writes still go through the approved
  `PUT /api/projects/{id}/canvas` path. The canvas includes a "Kod senkronu" panel.
- **API reference**: `packages/app/src/api-docs.ts` holds one route table for every
  served endpoint and builds both `docs/reference/openapi.yaml` (OpenAPI 3.1) and the
  new `GET /api/docs` HTML page. `packages/app/tests/api-docs.test.ts` checks the spec
  against the contract and the committed YAML.
- **README demo**: `docs/assets/demo.svg` is an animated drawing of the canvas screen,
  placed above the intro in both READMEs with the live demo link
  (https://architect-studio.onrender.com).
- **Contribution files**: `CONTRIBUTING.md`, `SECURITY.md`, `.github/ISSUE_TEMPLATE/`
  and `.github/pull_request_template.md` now describe the real commands (`pnpm lint`,
  13 typecheck projects, current test counts, contract drift and doc checks, good first
  issues).

### Changed

- **Security and upload limits**: `packages/app/src/http.ts` adds shared CSP with a
  per-response nonce, `nosniff`, `Referrer-Policy`, `X-Frame-Options` and
  `Permissions-Policy`; write endpoints share a sliding-window rate limit and canvas
  saves enforce the S4 upload limits with `413` past the limit.
- **Chat proposals**: the canvas shows proposed edits as an approvable diff; nothing is
  saved without explicit approval, and a stale `version` still answers `409`.
- **Task packets**: `renderTaskMarkdown` adds role, output format, do-not list and a
  short example in all 8 languages while keeping p95 ≤ 1500 and max ≤ 2500 tokens.
- **CI**: the duplicate `pnpm typecheck` step in `quality.yml` is gone (`verify` already
  runs it); all workflows read the Node version from `.nvmrc`. `hono` is pinned to
  4.13.27 through the lockfile, closing alert #9.
- README, README.tr, roadmap and project summary describe the 2.8.1 state and current
  test counts.

### Fixed

- The plan screen no longer scrolls horizontally at 390 px, and `/mcp` works in the
  release bundle (CJS entry check in the ESM bundle).
- The bare host redirects to `/giris` instead of returning the API route list.
- Malformed project ids answer `404` instead of `500`; `predeploy.mjs` no longer requires
  a superuser role to set up `architect_app`.

## [2.8.0] - 2026-12-18

UI polish, SonarCloud cleanup and documentation refresh. Behaviour of the HTTP and MCP
contracts is unchanged.

### Added

- **Sign-in, workspace, plan and settings screens**: `/giris`, `/workspace`,
  `/hesap/plan` and `/hesap/ayarlar` render through `packages/app/src/ui-shell.ts` with
  shared dark tokens, header and side navigation; settings lets the user change the
  interface language through `PATCH /api/settings/profile {locale}`.
- **Interface language persistence**: the chosen language is stored on the account
  (`users.locale`, migration `0009_user_locale.sql`; `arch_locale` cookie in local mode)
  and all canvas and screen text comes from the `packages/core/src/i18n/ui.ts` catalog
  (8 languages).
- **Canvas modernization**: `/canvas` and `/workspace/{id}` save the canvas to the server
  as restorable revisions with `PUT /api/projects/{id}/canvas`; the page reads the latest
  state on open, `localStorage` is only a fallback, and a stale `version` answers
  `409 version_conflict`.
- **SonarCloud cleanup**: 63 open findings addressed — 34 regex backtracking rewrites,
  12 explicit sort comparators, 4 workflow job-level write permissions, 2 control-character
  regex removals, 3 `Number.parseInt` fixes, 1 `Number.NaN`, 1 loopback IPv4-mapped check,
  and 5 test-credential findings suppressed by `sonar-project.properties`. Added
  `docs/reference/sonarcloud.md`.

### Changed

- `packages/app/src/observability.ts`: `captureError` sends a Sentry envelope with plain
  `fetch` when `SENTRY_DSN` is set (no SDK); bound to HTTP 5xx, reverse jobs, mail and
  process errors. `docs/reference/observability.md` documents the transport.
- README and README.tr "Deliberate limits" / "Bilinçli sınırlar" describe the current
  state: pino logs, server-backed canvas revisions, account-saved language, credit ledger
  beside monthly quotas, Polar off, archived legal texts, hobby status, S3/S4 sandbox
  limits and SonarCloud.
- Roadmap and project summary no longer describe the canvas state as `localStorage`-only.

### Fixed

- Lint, typecheck and script checks stay green after the SonarCloud rewrites; regexes in
  scripts use plain string scanning where a pattern could backtrack.

## [2.7.0] - 2026-12-17

Observability, hardening and release hygiene. The payment path stays off for the
hobby release; this version makes the runtime easier to operate and narrows the
security limits around model output and sandbox jobs.

### Added

- **Structured logging**: pino JSON lines with `requestId`/`x-request-id`, secret
  redaction, `LOG_LEVEL`, and `flushLogger` on shutdown.
- **Error observability beyond logs** (`packages/app/src/observability.ts`):
  `captureError` builds an event with request id, route, method, status, version and
  environment, masks secrets with the logger rules, and sends a Sentry envelope with
  plain `fetch` when `SENTRY_DSN` is set (no SDK). Without the DSN it is a silent
  no-op; network failures never break requests; duplicate events for the same
  request/job/message id are dropped. Bound to HTTP 5xx responses, reverse job
  failures, mail failures and `unhandledRejection`/`uncaughtException`.
  `SENTRY_ENVIRONMENT` and `SENTRY_RELEASE` are optional; `docs/reference/observability.md`
  documents the transport and variables.
- **`npx archstudio` package path**: single esbuild CLI bundle checked by
  `pnpm build:cli` and `pnpm check:npx`.
- **CI routines**: CodeQL, Semgrep, Consistency and Quality workflows; full scans
  and PR reports; five architecture decision records (ADR 0001-0005) and the updated
  documentation tree.
- **Prompt-injection hardening (S3)**: untrusted repository content is wrapped in
  `<untrusted_repo_content>`, secrets are redacted, and model replies are validated
  with Zod schemas (`c1b77ef`).
- **Sandbox and scan limits (S4)**: container runs use fixed limits of 512 MB
  memory, 0.5 CPU, 64 PIDs, no network, read-only root and a 64 MB writable tmpfs;
  repository scans stop at 5,000 files, 1 MB per file, depth 12, skip symlinks and
  binary files; every sandbox/scan job has a 30 s `AbortSignal` timeout; killed jobs
  are charged against quota (`f77aaab`).

### Changed

- README/README.tr, plan documents and the launch checklist describe the hobby
  project status (Polar off, legal texts archived), the credit ledger alongside
  monthly quotas, the canvas `localStorage` state and current test counts.
- Reverse cache stores deterministic scans only; model replies from external HTTP
  responses are never written to disk, and the model extraction path no longer uses
  a backtracking regex.

### Fixed

- Lint: `prefer-string-starts-ends-with` in chat error handling.
- CodeQL: polynomial ReDoS in model JSON fence extraction and HTTP-to-file data flow
  through the reverse cache.

## [2.6.0] - 2026-12-14

The canvas ships, and the hosted path gains the isolation and the limits it was
missing. Quotas stay monthly counters: there is no credit ledger in this release.

### Added

- **Canvas** (P0.10): `GET /canvas` and `/workspace...` serve one HTML document
  from `packages/app/src/canvas-page.ts`, with no build step and no React
  project. It draws the node palette, the canvas, the inspector and a status
  bar, saves through `POST /api/projects/{id}/revisions`, and keeps the draft in
  `localStorage` because the revision list carries no state.
- **Preview and Generate on the canvas**: Preview calls `POST /api/preview` and
  shows the summary in its own panel; Generate calls `POST /api/generate` for the
  ZIP and then `POST /api/sandbox` for the real `stdout`, `stderr` and
  `exitCode`, step by step. A `402` opens the quota banner, a `503` the
  `billing_disabled` banner. Every request is real; nothing is stubbed.
- **Tenant isolation** (S2): accounts own their projects, revisions, keys and
  usage. Another account's project id answers `403 forbidden` and an unknown id
  `404`. The SQLite store gets a per-user view, and the Postgres schema carries
  `user_id` on five tables with row-level security from migration
  `0006_tenant_isolation.sql`.
- **Prompt-injection hardening** (S3): scanned web results enter the prompt in
  one `<untrusted web results>` block, each line carrying `source_url` and
  `retrieved_at`; instruction-like lines are tagged `[flagged]` rather than
  dropped, and an external node without a source is written into the note.
- **Sandbox limits** (S4): a 30 s default budget kills the whole process group,
  captured output stops at 256 KiB, the `bwrap` driver runs with `--noroot`,
  `--caps.drop=all` and `--seccomp`, and no API key reaches the child process.
- **Paid path** (P0.4): `POST /api/billing/checkout`, the Polar webhook with an
  in-process signature check and idempotent replay, and `503 billing_disabled`
  while `BILLING_ENABLED` is not `true`.
- **Hosted MCP keys** (P0.7, keys half): `GET/POST /api/keys` and
  `DELETE /api/keys/{id}` for `arch_live_*` tokens, listed by prefix and shown in
  full once.
- **Legal texts**: `legal/terms-of-service.{tr,en}.md` and
  `legal/privacy-notice.{tr,en}.md`, adapted from the Common Paper Terms of
  Service and Cloud Service Agreement (CC BY 4.0) and the Automattic legalmattic
  privacy policy (CC BY-SA 4.0), with the KVKK article 10 and 11 elements and
  the GDPR article 13 and 15-22 elements. Fields that only the owner can fill
  are marked `⟨DOLDUR⟩` and listed in `legal/README.md`.
- **gitleaks exception**: `.gitleaks.toml` now allows one revoked Polar token at
  `.env.example:26` in commit `0a3edfd` only, under the `generic-api-key` rule
  only. The key was revoked on 2026-12-14 and the history is not rewritten.

### Changed

- **Documentation**: both READMEs describe the canvas, the hosted endpoints, the
  legal texts and the real test numbers; the plan tables mark P0.4, P0.10, S2,
  S3 and S4 as done.
- **Package metadata**: `packages/billing`, `packages/db`, `packages/cloud`,
  `packages/cli` and `packages/test-utils` are part of the Nx workspace, so
  `pnpm typecheck` now covers 13 projects.

### Not in this release

- **Credits**: there is no credit ledger, no balance and no reservation or
  refund path. Quotas are the monthly counters in
  `packages/billing/src/plans.ts`. The ledger half of P0.7 waits for a decision
  on whether credits replace the counters.

## [2.5.0] - 2026-12-11

Accounts, transactional email and the first security gates. The HTTP and MCP
contracts are unchanged; a checkout with no services still runs the local
single-user mode.

### Added

- **Five-plan model** (G1): free, pro, team, startup and business, each with its
  own monthly allowance per action. The free plan gets a five-run sandbox
  allowance, and `ARCHITECT_QUOTA_<PLAN>_<ACTION>` still overrides any cell.
- **Accounts and browser sessions** (G2): email and password sign-up, a signed
  `HttpOnly` session cookie with a CSRF token on every write, and per-account
  ownership of projects, revisions and API keys. Another account's project is
  refused with `403 forbidden`; an id nobody owns is `404`.
- **Transactional email** (G3): seven messages (welcome, receipt, plan change,
  key created, key revoked, password reset, deletion confirmed), each with
  English and Turkish text in one file. One sender posts over HTTP, retries
  once, refuses a credential in a message and logs a failure as template plus
  code only. Capture mode writes `.mail-out/*.json` for tests and `pnpm dev`.
- **Webhook security** (S1): the Polar signature is verified in-process with
  `crypto.timingSafeEqual`; a missing, wrong, tampered or stale signature gets
  `401` and nothing is written. `processed_webhooks` (`event_id` unique) and the
  plan change commit in one transaction, so a replay answers `200` and credits
  once. A refund after a cancellation is idempotent too.
- **Sliding-window rate limit** on API and webhook routes, counted per address
  and per bearer key, answering `429` with `Retry-After`.
- **CI against real services**: the verify job starts Postgres and an
  S3-compatible gateway, applies migrations, and runs the quota and tenant
  suites. Locally the same suites skip with `skipped: no service` unless
  `CI=true`.
- **`scripts/dev-services.sh`**: rootless podman starts real Postgres and
  VersityGW on fixed ports, waits for both and prints the exports; `--down`
  stops them.
- **Live README badges** for CI, the docs site, release, last commit, commit
  activity, issues, pull requests, stars, license, Node, CodeQL and Semgrep.
- **Docs**: three compiled Mermaid diagrams (request path, tenant isolation,
  payment path), the test-service setup, and the security-gate plan.

### Changed

- The plan list is the five-plan model, not the earlier three. A stored plan the
  product no longer sells still fails loudly instead of becoming `free`.
- The integration suites no longer fail a local `pnpm test` when containers are
  absent; they skip with the missing variable named. CI fails instead.

### Security

- A rendered email may not carry an API key, a session token or a password
  digest; the sender refuses it before any request.
- The webhook no longer relies on the vendor SDK for verification, and the raw
  body is checked before it is parsed.

### Not in this release

- **S2, tenant isolation at the database**: RLS policies, the `architect_app`
  role and `withTenant` are planned and the role decision is made. S2 is queued
  as its own pass; the code path today is the `forUser` facade with `user_id`
  filters.

### Breaking changes

None for HTTP or MCP clients. Operators should note two additions: `MAIL_*` for
live email, and `APP_DATABASE_URL` will become required when S2 lands. A hosted
deployment that stored one of the retired plans needs that row moved to a
current plan before the next boot.

## [2.4.0] - 2026-12-06

Multi-tenant, hosted release: the same server and MCP tools now run as a
remote service with accounts, durable history, object storage and billing,
while an unconfigured checkout keeps the local behaviour of 2.3.0.

### Added

- **Multi-tenant Postgres store** beside the SQLite fallback: `users`,
  `projects`, `revisions`, `packages`, `api_keys`, `oauth_clients`,
  `oauth_tokens`, `billing_events` and `usage_events`, with a `TenantedStore`
  facade that scopes every query by `user_id`.
- **OAuth 2.1 and personal API keys**: PKCE-only authorization code flow with
  GitHub as the identity provider, dynamic client registration, rotating
  refresh tokens, and `arch_live_*` API keys stored as SHA-256 hashes only.
- **Streamable HTTP MCP transport** at `POST /mcp`, tenant-scoped, stateless by
  default and byte-compatible with the stdio server; `MCP_STATEFUL=1` enables
  sessions.
- **Cloud object storage** (S3, Cloudflare R2 and MinIO) with content-addressed
  keys, upload dedupe and 24-hour presigned downloads; the in-memory adapter
  stays for tests.
- **Polar webhooks**: signed subscription events update the cached plan exactly
  once, with `billing_events` as the replay ledger.
- **Entitlement gate and usage meter**: one `authorize()` decision on both
  surfaces (HTTP `402 payment_required`, MCP `payment_required` tool result),
  monthly per-plan quotas, and buffered `events.ingest` metering with
  `idempotencyKey = userId:requestId`.
- **Production configuration guard** (`assertProductionConfig`): under
  `NODE_ENV=production` the server refuses to boot with missing required
  variables, naming all of them in one message, and memory-backed auth,
  billing and object stores are unreachable unless
  `ARCHITECT_ALLOW_EPHEMERAL_STATE=1` is set on purpose.
- **Contract↔router drift test**: every `contract.ts` endpoint is called on a
  loopback server, every literal route in `server.ts` must be a contract entry
  or a documented exemption, and exemptions may not shadow real endpoints.
- **Release pipeline**: a `v*` tag builds and publishes `ghcr.io` images
  (`vX.Y.Z`, `sha-<commit>`, `latest`) and creates a GitHub release from this
  changelog. CI now runs on `main` and tags only, cancels superseded runs and
  pins `permissions` and timeouts.

### Fixed

- `GET /api/reverse/jobs` was declared in the HTTP contract but only
  `/api/reverse/jobs/{id}` existed, so contract-following clients received a
  `404`. The job store now lists retained jobs and the endpoint is documented.

### Configuration

New environment variables. All are optional; an unset variable keeps the local
behaviour of 2.3.0, except under `NODE_ENV=production` where the required ones
are enforced at boot (see `docs/deployment.md`).

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres for projects, auth, billing and usage (required in production) |
| `ARCHITECT_MIGRATE` | `1` applies Drizzle migrations at boot |
| `TEST_DATABASE_URL` | Gates the real-Postgres integration tests |
| `OAUTH_ISSUER_URL` | Public origin; enables OAuth and remote auth (required in production) |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub OAuth app |
| `API_KEY_PEPPER` | Extra secret mixed into API-key hashing |
| `MCP_STATEFUL` | `1` enables sessionful `/mcp` |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET` | Object storage endpoint, region and bucket |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Object storage credentials |
| `S3_PRESIGN_TTL_SECONDS` | Download-link lifetime (default 86400, capped at 7 days) |
| `POLAR_ACCESS_TOKEN` | Enables usage metering |
| `POLAR_WEBHOOK_SECRET` | Enables and verifies `POST /api/webhooks/polar` |
| `POLAR_PRODUCT_PRO`, `POLAR_PRODUCT_TEAM` | Product id → plan mapping |
| `POLAR_CHECKOUT_URL` | Upgrade link carried by `402` responses |
| `ARCHITECT_QUOTA_<PLAN>_<ACTION>` | Overrides the monthly quota table |
| `ARCHITECT_ALLOW_EPHEMERAL_STATE` | `1` explicitly allows memory-backed state in production |

## [2.3.0] - 2026-11-29

MCP-only release: the Studio web UI was removed, the four MCP tools became the
primary interface, and the API/MCP surfaces were separated and documented.
