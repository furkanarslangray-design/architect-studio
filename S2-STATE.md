# S2 resume state

S2 enforces tenant isolation in Postgres, not only in code. The plan below is
the agreed scope; no S2 code is written yet. This branch starts at the 2.5.0
release (`bf16986`) and exists only to preserve the state.

## What will be done

- Row level security on `projects`, `usage_events`, `processed_webhooks`,
  `sessions` and `api_keys`, with `FORCE ROW LEVEL SECURITY`, keyed on
  `current_setting('app.tenant_id')`.
- A second policy on `sessions` and `api_keys` for the pre-tenant lookup:
  `token_hash = current_setting('app.session_token')` and
  `key_hash = current_setting('app.api_key_hash')`.
- Move the project, auth and billing stores inside `withTenant`.
  `withSessionToken`/`withApiKeyHash` set the lookup value, then the row's
  tenant id continues through the normal `withTenant` path.
- A source scan test fails when a query on those five tables is written
  outside those wrappers.
- `packages/db/src/tenant.ts` is new; migrations, `packages/db/src/*` and the
  app wiring change.

## Decisions already made (owner, 2026-12-11)

- Migrations and test setup run as the owner role (`DATABASE_URL`).
- The app runs as `architect_app` through `APP_DATABASE_URL`:
  `NOSUPERUSER`, `NOBYPASSRLS`, not a table owner, only
  `SELECT/INSERT/UPDATE/DELETE` plus sequence use, no schema rights.
- One SQL file creates the role; local (`scripts/dev-services.sh`) and CI run
  the same file.
- A missing `APP_DATABASE_URL` is a clear startup error when `DATABASE_URL` is
  set. The app must not fall back silently.
- Five tables are in scope: `projects`, `usage_events`, `processed_webhooks`,
  `sessions`, `api_keys`.
- With neither setting present, a select returns no rows.
- Next migration number is `0006`.

## Tests that must pass

- No setting, rows exist: select returns empty.
- `withTenant(A)` with a wrong `WHERE` still cannot see B.
- A's token on B's `projectId`: GET, PUT and DELETE answer `403` or `404`.
- `architect_app` cannot `SET ROLE` or use `BYPASSRLS`.
- Migrations run as the owner role.

## Resume here

Start at step 1 ("role and env split"), then migration `0006`, then the store
refactor, then the tests, then `docs/reference/` notes. Ship one commit:
`feat(db): enforce tenant isolation with row level security`. No new library
and no force-push.
