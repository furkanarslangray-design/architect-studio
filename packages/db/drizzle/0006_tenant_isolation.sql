-- Tenant isolation inside Postgres (S2).
--
-- The app connects as `architect_app` (see `packages/db/scripts/app-role.sql`),
-- a role that is not a superuser and does not bypass row level security. The
-- policies below read transaction-scoped settings, so a query with a forgotten
-- `WHERE user_id = ...` returns no row instead of another team's row.
--
-- `FORCE ROW LEVEL SECURITY` also applies the policies to the table owner; only
-- a superuser (the migration role) bypasses them, which is how tests set up
-- fixtures and how `project_tenant()` answers the 403-vs-404 question.

-- The webhook ledger is written before a tenant is known (a signed event that
-- names no account) and after it is (the plan change). A row with a user id is
-- visible to that tenant only; a row without one is the shared replay guard and
-- carries no account data.
ALTER TABLE "processed_webhooks" ADD COLUMN IF NOT EXISTS "user_id" uuid REFERENCES "users" ("id") ON DELETE SET NULL;

ALTER TABLE "projects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "projects" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "projects_tenant" ON "projects";
CREATE POLICY "projects_tenant" ON "projects"
  USING ("user_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("user_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

ALTER TABLE "usage_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "usage_events" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "usage_events_tenant" ON "usage_events";
CREATE POLICY "usage_events_tenant" ON "usage_events"
  USING ("user_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("user_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

ALTER TABLE "api_keys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "api_keys" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "api_keys_tenant" ON "api_keys";
CREATE POLICY "api_keys_tenant" ON "api_keys"
  USING ("user_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("user_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
-- The pre-tenant lookup: a key is verified by its hash before its owner is
-- known. The hash is the whole capability, so the row is visible only to a
-- request that already holds it.
DROP POLICY IF EXISTS "api_keys_lookup" ON "api_keys";
CREATE POLICY "api_keys_lookup" ON "api_keys"
  USING ("token_hash" = NULLIF(current_setting('app.api_key_hash', true), ''))
  WITH CHECK ("token_hash" = NULLIF(current_setting('app.api_key_hash', true), ''));

ALTER TABLE "sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sessions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sessions_tenant" ON "sessions";
CREATE POLICY "sessions_tenant" ON "sessions"
  USING ("user_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("user_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
-- Same shape as the key lookup: the cookie token hash is the capability.
DROP POLICY IF EXISTS "sessions_lookup" ON "sessions";
CREATE POLICY "sessions_lookup" ON "sessions"
  USING ("token_hash" = NULLIF(current_setting('app.session_token', true), ''))
  WITH CHECK ("token_hash" = NULLIF(current_setting('app.session_token', true), ''));
-- Sign-out names one session id and has neither the cookie nor a tenant handle.
-- The id is 128 random bits, so it works as the capability for this one row.
DROP POLICY IF EXISTS "sessions_sign_out" ON "sessions";
CREATE POLICY "sessions_sign_out" ON "sessions"
  USING ("id" = NULLIF(current_setting('app.session_id', true), ''))
  WITH CHECK ("id" = NULLIF(current_setting('app.session_id', true), ''));
-- Expired rows may be pruned by any app transaction: deleting a row that no
-- request can use is not a leak, and a live row stays invisible.
DROP POLICY IF EXISTS "sessions_expiry_cleanup" ON "sessions";
CREATE POLICY "sessions_expiry_cleanup" ON "sessions"
  FOR DELETE USING ("expires_at" <= now());

ALTER TABLE "processed_webhooks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "processed_webhooks" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "processed_webhooks_ledger" ON "processed_webhooks";
CREATE POLICY "processed_webhooks_ledger" ON "processed_webhooks"
  USING (
    "user_id" IS NULL
    OR "user_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  )
  WITH CHECK (
    "user_id" IS NULL
    OR "user_id" = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  );

-- `projectExists()` must tell "not yours" (403) from "not there" (404) without
-- exposing a row. This function returns one uuid and nothing else, runs as its
-- owner (the migration role, a superuser) and is granted to the app role alone.
CREATE OR REPLACE FUNCTION public.project_tenant(project_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT user_id FROM public.projects WHERE id = project_id
$$;

REVOKE ALL ON FUNCTION public.project_tenant(uuid) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'architect_app') THEN
    GRANT EXECUTE ON FUNCTION public.project_tenant(uuid) TO architect_app;
  END IF;
END $$;
