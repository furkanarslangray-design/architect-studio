ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "trial_device_hash" text;
CREATE INDEX IF NOT EXISTS "users_trial_device_hash_idx" ON "users" ("trial_device_hash");
