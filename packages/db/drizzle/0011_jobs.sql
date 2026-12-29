-- Persistent reverse job queue. The API key is never stored: `payload` holds
-- only the path and non-secret options. A worker claims one row at a time with
-- `FOR UPDATE SKIP LOCKED`, renews its lease with a heartbeat, and a crashed
-- lease returns to `queued` until `max_attempts` is spent.
CREATE TABLE IF NOT EXISTS "reverse_jobs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "idempotency_key" text,
  "payload" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "state" text NOT NULL DEFAULT 'queued',
  "attempts" integer NOT NULL DEFAULT 0,
  "max_attempts" integer NOT NULL DEFAULT 3,
  "run_after" timestamptz NOT NULL DEFAULT now(),
  "lease_owner" text,
  "lease_expires_at" timestamptz,
  "last_error" text,
  "events" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "reverse_jobs_state_valid" CHECK ("state" in ('queued', 'running', 'done', 'error')),
  CONSTRAINT "reverse_jobs_attempts_valid" CHECK ("attempts" >= 0 AND "max_attempts" >= 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS "reverse_jobs_user_idempotency_key" ON "reverse_jobs" ("user_id", "idempotency_key");
CREATE INDEX IF NOT EXISTS "reverse_jobs_claim_idx" ON "reverse_jobs" ("state", "run_after", "lease_expires_at");
CREATE INDEX IF NOT EXISTS "reverse_jobs_by_user" ON "reverse_jobs" ("user_id", "created_at" DESC);
