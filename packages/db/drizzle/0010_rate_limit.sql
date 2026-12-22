-- Shared rate limit counters, so two app instances count one window instead of
-- each keeping its own. Deliberately outside tenant isolation: the key is an
-- address plus a token hash, and no row names a user.
CREATE TABLE IF NOT EXISTS "rate_limit_hits" (
  "key" text NOT NULL,
  "window_start" timestamptz NOT NULL,
  "hits" integer NOT NULL DEFAULT 0,
  PRIMARY KEY ("key", "window_start")
);
