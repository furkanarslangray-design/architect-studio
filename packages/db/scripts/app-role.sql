-- The application role (S2).
--
-- The app never connects as the owner: `architect_app` is not a superuser, does
-- not bypass row level security, owns no table and cannot create objects. It can
-- read and write rows in `public`, which is all the server needs once the
-- policies in `drizzle/0006_tenant_isolation.sql` are in place.
--
-- Local development and CI run this file after the migration set. A production
-- owner runs the same statements and sets a real password; `architect` is the
-- test credential and is never used outside a test machine.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'architect_app') THEN
    CREATE ROLE architect_app LOGIN PASSWORD 'architect';
  END IF;
  ALTER ROLE architect_app NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION;
END $$;

GRANT USAGE ON SCHEMA public TO architect_app;
REVOKE CREATE ON SCHEMA public FROM architect_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO architect_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO architect_app;
GRANT EXECUTE ON FUNCTION public.project_tenant(uuid) TO architect_app;
