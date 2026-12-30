# Runbook

Short, copy-ready routines for a hosted instance (Render + Neon + S3/R2), the white-label
compose stack and a local checkout. Pair this with [`deployment.md`](deployment.md),
[`testing.md`](testing.md), [`ci-cd.md`](ci-cd.md) and
[`../security/secrets.md`](../security/secrets.md).

## 1. Health and version

```bash
curl -s https://architect-studio.onrender.com/api/health    # {"ok":true,"version":"2.10.0"}
curl -s https://architect-studio.onrender.com/api/version   # tokenizer + languages
```

- Free Render instances sleep; the first request after idle can take 30-60 s.
- `/api/health` is the Docker HEALTHCHECK target too.
- A version bump must show up here; if it does not, the old image is still serving.
- `GET /` answers `302` to `/giris` in a browser; API clients use `/api/health` and
  `/api/version`. `GET /api/docs` serves the HTML reference and the published OpenAPI file
  is at `https://furkanarslangray-design.github.io/architect-studio/reference/openapi.yaml`.

## 2. Deploy

**Render (hosted).** `render.yaml` defines the free Frankfurt service with
`autoDeploy: true`, Docker runtime and health path `/api/health`. Push to `main` or start a
manual deploy; a `v*` tag also publishes
`ghcr.io/furkanarslangray-design/architect-studio:<version>`, `:sha-<commit>` and `:latest`.
Verify `/api/health` flips to the new version, then walk one read and one write flow.

**White-label (single host).** Follow [`../../deploy/whitelabel/README.md`](../../deploy/whitelabel/README.md):
set `brand/brand.json`, run `node scripts/brand.mjs` and `node scripts/brand-leak.mjs`,
build/publish the image from that commit, fill `deploy/whitelabel/.env`, then:

```bash
docker compose -f deploy/whitelabel/docker-compose.yml --env-file deploy/whitelabel/.env up -d
```

The app listens on `127.0.0.1:3000`; put a TLS reverse proxy in front with
`TRUST_PROXY=1` and `TRUST_PROXY_HOPS=1` (already in the compose template). `MAIL_FROM` may
be a bare address; its display name comes from `brand.json` `mailFromName` unless you write
an explicit `Name <address>`.

**Rollback.** Redeploy the previous image tag (or `git revert` on Render). Migrations are
additive; a rollback across a destructive migration needs the backup from section 5.

## 3. Start-up failures and secrets

Production refuses to boot with a named list of missing variables (`assertProductionReady`).
Logs start with `Refusing to start with NODE_ENV=production: ...`; fix the listed values in
the platform secret store (Render dashboard or `deploy/whitelabel/.env`), never in the
repository or an image layer.

Required in production: `DATABASE_URL`, `APP_DATABASE_URL` (hosted), `OAUTH_ISSUER_URL`,
`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`,
`S3_SECRET_ACCESS_KEY`, `SESSION_SECRET`, `LLM_ALLOWED_HOSTS` (plus `POLAR_ACCESS_TOKEN`
only while `BILLING_ENABLED=true`). `S3_BUCKET` also needs `S3_ENDPOINT` (`S3_REGION`
defaults to `auto`, right for R2). `LLM_ALLOW_PRIVATE_NETWORK=1` is only for a deliberate
local-model deployment. Invalid `RATE_LIMIT_*` values also stop boot in production.

- Keep `.env` out of git (`.gitignore` covers it; only `.env.example` is tracked). `.env`
  may hold the database URLs commented out for local work; uncomment them only when you
  want Postgres locally.
- Never paste secret values into issues, logs, PRs or chat. Rotate a leaked key in the
  provider (Neon, GitHub OAuth, R2/S3, Polar, mail provider), then update the platform
  secret and redeploy. Run `pnpm exec gitleaks detect` locally if a leak is suspected.

## 4. Database migration and the reverse queue

1. Take a Neon branch/backup before a schema change.
2. The container entrypoint runs `predeploy.mjs` as the owner role, then starts the server
   as `architect_app`. By hand: `pnpm db:migrate && pnpm db:app-role`. `predeploy` does not
   change role attributes (`NOSUPERUSER` etc.); managed Postgres owners are not superusers.
3. Verify `/api/health` and `/api/version`; then walk one read and one write flow.

The reverse job queue is the durable `reverse_jobs` table (`0011_jobs.sql`,
`packages/db/src/job-queue.ts`, 14 columns including `events jsonb`):
`FOR UPDATE SKIP LOCKED` claim, lease + heartbeat, retry with backoff and
`(user_id, idempotency_key)` idempotency; BYOK `apiKey` is stripped from the stored
payload.

- **Postgres mode:** `POST /api/reverse/jobs` enqueues into `reverse_jobs` and the
  in-server worker (`packages/app/src/job-worker.ts`, started automatically with the
  Postgres store) claims, runs, streams events and marks `done`/`error`. Two instances
  each run a worker over the same table: `FOR UPDATE SKIP LOCKED` guarantees a row goes
  to one worker, lease heartbeat keeps it alive, and an expired lease is reclaimed by the
  next poll after a crash. A restart keeps queued/running jobs; SSE reconnects resume
  with `?after=<seq>` or `Last-Event-ID`. The per-user active cap (3) is counted from
  the table; `REVERSE_CONCURRENCY` is per instance.
- **Memory mode (local/tests):** the same endpoint uses the in-process runner; jobs are
  lost on restart by design.

Stuck-job triage (read-only):

```sql
select state, count(*) from reverse_jobs group by state;
select id, state, attempts, max_attempts, run_after, lease_owner, lease_expires_at, last_error
from reverse_jobs where state in ('queued', 'running') order by updated_at;
```

A row stuck in `running` with `lease_expires_at` in the past is reclaimed on the next
poll; `error` rows show `last_error` after `max_attempts`. Check `POST /api/reverse/jobs`
is not answering `429 reverse_busy` (running-job limit per user is 3).

## 5. Backups and restore

| Store | What it holds | Back up with |
|---|---|---|
| Postgres (`DATABASE_URL`) | users, plans, keys, OAuth tokens, sessions, projects, revisions, usage, webhook ledger, `rate_limit_hits`, `reverse_jobs` | nightly `pg_dump`; restore with `pg_restore` |
| SQLite (`ARCHITECT_DB`) | projects, revisions, package records | stop the server and copy `.db` plus `-wal`/`-shm`, or use SQLite online backup |
| Object storage (`S3_BUCKET`) | generated ZIPs under `packages/{userId}/{sha256}.zip` | bucket versioning or `aws s3 sync` |

Test one restore every quarter: restore the dump into a scratch database/bucket, point a
staging instance at it, check `/api/health` and open one workspace. Content-addressed
downloads keep working after a restore when the keys and endpoint are unchanged. Before a
destructive migration, take a Neon branch or `pg_dump` first. Never commit dump files.

## 6. Accessibility (a11y / axe)

```bash
pnpm a11y                                  # starts the app on 127.0.0.1:3417 and scans /giris, /workspace, /canvas
pnpm a11y -- --url=http://127.0.0.1:3000   # scan an already running instance
pnpm a11y -- --json                        # machine-readable report
node scripts/a11y.mjs --port=3418          # different port for the built-in server
```

- Uses Playwright Chromium + axe-core from `devDependencies` (no new library; browsers are
  not downloaded by install: `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`). The script finds a
  cached Chromium under `~/.cache/ms-playwright`, or use `PLAYWRIGHT_CHROMIUM_PATH` /
  `PLAYWRIGHT_BROWSERS_PATH`.
- Scans contrast, ARIA names/roles and keyboard focus; any serious or critical violation
  exits 1. Fix the markup or token (light-theme aliases come from
  `scripts/render-tokens.mjs`), then rerun.
- Local-only: CI has no Chromium; `packages/app/tests/mobile-a11y.test.ts` skips when no
  browser is found. Light/dark theme boot and nonce-based CSP must stay consistent with
  the pages (`packages/app/src/ui-shell.ts`, `http.ts`).

## 7. Quick incident checks

- **429 on normal use:** check `RATE_LIMIT_*` and whether the client sits behind a proxy
  without `TRUST_PROXY=1` (and the right `TRUST_PROXY_HOPS`).
- **502 `llm_failed`:** a BYOK `baseUrl` was refused by the egress guard or the provider
  failed. If the provider host is legitimate and public, add it to `LLM_ALLOWED_HOSTS`.
- **403 `reverse_disabled`:** the server is network-facing and `REVERSE_ROOTS` is unset.
- **Reverse job lost / queue empty:** confirm the deployment uses Postgres
  (`GET /api/projects` reports `mode: "postgres"`) and applied `0011_jobs.sql`; memory mode
  keeps jobs in-process only.
- **OAuth `insufficient_scope`:** the token lacks `architect:write`; request a new grant.
- **Another account's reverse job:** 404 is expected (jobs are owner-scoped).
- **CSRF 403 on browser writes:** the page must send `X-CSRF-Token` from `GET /api/me`.

## 8. Two instances and `WEB_CONCURRENCY`

The app does not read `WEB_CONCURRENCY` and does not fork worker processes. One Node
process is one instance; `WEB_CONCURRENCY>1` in a clustered runner or a second Render
instance starts separate servers. Share state by pointing every instance at the same
Postgres and secrets:

| Shared state | Required env / setting | Without it |
| --- | --- | --- |
| Projects, revisions, users, sessions, API keys, OAuth tokens, billing | `DATABASE_URL` (owner, migrations) + `APP_DATABASE_URL` (app role) on every instance | Each process keeps its own memory/SQLite state; sign-ins and projects are not shared |
| Rate-limit minute counters | Same `APP_DATABASE_URL` (`rate_limit_hits` table, migration `0010_rate_limit.sql`) | Each process keeps its own window and doubles the allowance |
| Sessions and CSRF cookies | Same `SESSION_SECRET` on every instance | A cookie from instance A is rejected on instance B |
| Reverse job queue and worker | Same `APP_DATABASE_URL` (`reverse_jobs`, migration `0011_jobs.sql`) and a path under `REVERSE_ROOTS` present on every instance | Workers are per process; jobs are lost or claimed by only one instance |
| Hosted downloads | Same `S3_BUCKET` / `S3_*` credentials | A download link from one instance points at an object another cannot find |
| OAuth and mail | Same `OAUTH_ISSUER_URL`, `PUBLIC_ORIGIN`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, mail variables | Redirects or links differ per instance |

- **Postgres mode:** `rate_limit_hits` uses a fixed 60-second window and an atomic upsert
(`insert ... on conflict do update`), so concurrent requests across instances count
once. Every 5 minutes the server also runs `pruneRateLimitHits()` (windows older than
10 minutes) and `pruneSessions()`; an active key never waits for the next sweep to
expire. Postgres mode is the only supported way to run more than one instance.
- **SQLite (`ARCHITECT_DB`) or memory mode:** single instance only. Keep
`WEB_CONCURRENCY=1` (the default) and one instance; rate limits, sessions and reverse
jobs are per process. A second instance would not share them.
- **Health check after scaling:** `GET /api/projects` returns `mode: "postgres"` on every
instance. If any instance says `sqlite`, fix `DATABASE_URL`/`APP_DATABASE_URL` before
sending traffic to it.
- **Deploy order:** apply migrations with `predeploy` (`0010_rate_limit.sql` and
`0011_jobs.sql` must exist) before the second instance starts; the app itself never runs
migrations.

## 9. Live E2E (scheduled)

`.github/workflows/live-e2e.yml` runs daily at 06:00 UTC and on demand against
`https://architect-studio.onrender.com`. It checks `/api/health` (200, `ok: true`,
non-empty `version`), `/giris` (200 and the login form is visible) and `/api/docs`
(200, HTML route table). When the repository secrets `LIVETESTEMAIL` and
`LIVETESTPASSWORD` exist, it signs in with the test account and opens `/workspace`.
The canvas smoke uses the anonymous guest canvas (`/canvas`), which stays in the
browser, so the run creates no projects, workspaces or other records. Without the
two secrets the run stays green and checks only the anonymous pages.

- **Cold start:** the Render free plan sleeps. The health check polls for up to 90 s
  and every step retries at most three times with a growing delay (10 s, then 25 s).
  A step that still fails turns the run red.
- **Run it by hand:** `gh workflow run live-e2e.yml`, then `gh run watch`.
- **When it is red:** open Actions → Live E2E → the failed run. The log names the
  first failing check; the `live-e2e-report` artifact holds `report.md`,
  `report.json` and screenshots. A red `health` step means Render is down or the
  deploy is broken; a red `login` step usually means the test account changed.
- **Locally:** `pnpm exec playwright install chromium`, then
  `LIVETESTEMAIL=... LIVETESTPASSWORD=... pnpm live:e2e`. `LIVE_URL` changes the
  target (for example a local `http://127.0.0.1:3000`).
