# Runbook

Short, copy-ready routines for a hosted instance (Render + Neon + S3/R2). Pair this with
[`deployment.md`](deployment.md), [`testing.md`](testing.md) and
[`../security/secrets.md`](../security/secrets.md).

## 1. Health and version

```bash
curl -s https://architect-studio.onrender.com/api/health    # {"ok":true,"version":"2.10.0"}
curl -s https://architect-studio.onrender.com/api/version   # tokenizer + languages
```

- Free Render instances sleep; the first request after idle can take 30-60 s.
- `/api/health` is the Docker HEALTHCHECK target too.
- A version bump must show up here; if it does not, the old image is still serving.

## 2. Start-up failures

Production refuses to boot with a named list of missing variables (`assertProductionReady`).
SYSTEMD/Render logs start with `Refusing to start with NODE_ENV=production: ...`; fix the
listed variables in the Render dashboard, never in the repository.

Required in production: `DATABASE_URL`, `APP_DATABASE_URL`, `OAUTH_ISSUER_URL`,
`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`,
`S3_SECRET_ACCESS_KEY`, `SESSION_SECRET`, `LLM_ALLOWED_HOSTS` (plus `POLAR_ACCESS_TOKEN`
only while `BILLING_ENABLED=true`). `LLM_ALLOW_PRIVATE_NETWORK=1` is only for a deliberate
local-model deployment. Invalid `RATE_LIMIT_*` values also stop boot in production.

## 3. Database migration and rollback

1. Take a Neon branch/backup before a schema change.
2. The container entrypoint runs `predeploy.mjs` as the owner role, then starts the server
   as `architect_app`. Run the same commands by hand if needed:
   `pnpm db:migrate && pnpm db:app-role`.
3. Verify `/api/health` and `/api/version`; then walk one read and one write flow.
4. Rollback: redeploy the previous image tag. Migrations are additive; a destructive
   rollback needs the Neon backup from step 1.

`0011_jobs.sql` adds the `reverse_jobs` table and `packages/db/src/job-queue.ts` implements
the SQL queue (`FOR UPDATE SKIP LOCKED` claim, lease + heartbeat, retry with backoff,
`(user_id, idempotency_key)` idempotency; API keys are stripped from the stored payload).
`POST /api/reverse/jobs` still executes through the in-process runner until the worker loop
is wired to this queue; see [`../plan/audit-deferred.md`](../plan/audit-deferred.md). For SSE
reconnects the events route honours `?after=<seq>` and `Last-Event-ID`.

## 4. Quick incident checks

- **429 on normal use:** check `RATE_LIMIT_*` and whether the client sits behind a proxy
  without `TRUST_PROXY=1` (and the right `TRUST_PROXY_HOPS`).
- **502 `llm_failed`:** a BYOK `baseUrl` was refused by the egress guard or the provider
  failed. If the provider host is legitimate and public, add it to `LLM_ALLOWED_HOSTS`.
- **403 `reverse_disabled`:** the server is network-facing and `REVERSE_ROOTS` is unset.
- **OAuth `insufficient_scope`:** the token lacks `architect:write`; request a new grant.
- **Another account's reverse job:** 404 is expected (jobs are owner-scoped).
- **CSRF 403 on browser writes:** the page must send `X-CSRF-Token` from `GET /api/me`.

## 5. Backups and secrets

Backups follow [`deployment.md`](deployment.md). Never paste secret values into issues,
logs or chat; rotate a leaked key in the provider, then update the Render secret.
