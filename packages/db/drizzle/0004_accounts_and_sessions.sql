-- Accounts and browser sessions (G2).
--
-- A user gains a password digest and a unique email, and a session is a row that
-- can be revoked. The last statement hands rows written before accounts existed
-- to one legacy owner, so no row is ever left without a tenant.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_hash" text;

-- One account per address. Postgres allows many NULL emails, which is what a
-- GitHub-only account has.
DROP INDEX IF EXISTS "users_email_idx";
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "users" ("email");

CREATE TABLE IF NOT EXISTS "sessions" (
  "id" text PRIMARY KEY,
  "user_id" uuid NOT NULL REFERENCES "users" ("id") ON DELETE CASCADE,
  "token_hash" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "revoked_at" timestamp with time zone
);
CREATE UNIQUE INDEX IF NOT EXISTS "sessions_token_hash_key" ON "sessions" ("token_hash");
CREATE INDEX IF NOT EXISTS "sessions_by_user" ON "sessions" ("user_id", "expires_at");

-- Legacy ownership. The columns are NOT NULL today, so this is a no-op on a
-- current database; it exists for a deployment that predates the foreign keys.
-- The id matches `LOCAL_USER_UUID` in `packages/app/src/auth.ts`, so a migrated
-- row is the same owner the local single-user mode already resolves to.
INSERT INTO "users" ("id", "email", "plan")
VALUES ('00000000-0000-4000-8000-000000000001', 'legacy@architect.invalid', 'free')
ON CONFLICT ("id") DO NOTHING;

UPDATE "api_keys" SET "user_id" = '00000000-0000-4000-8000-000000000001' WHERE "user_id" IS NULL;
UPDATE "projects" SET "user_id" = '00000000-0000-4000-8000-000000000001' WHERE "user_id" IS NULL;
UPDATE "usage_events" SET "user_id" = '00000000-0000-4000-8000-000000000001' WHERE "user_id" IS NULL;
