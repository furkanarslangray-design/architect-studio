-- Webhook replay guard (S1).
--
-- The event row and the plan change it causes are written in one transaction,
-- so a replay cannot credit twice and a failure cannot leave the paid effect
-- without its event id. The old `billing_events` rows move over before the
-- table is dropped; nothing is thrown away.

CREATE TABLE IF NOT EXISTS "processed_webhooks" (
  "event_id" text PRIMARY KEY,
  "kind" text NOT NULL,
  "received_at" timestamp with time zone DEFAULT now() NOT NULL,
  "outcome" text NOT NULL
);

DO $$
BEGIN
  IF to_regclass('public.billing_events') IS NOT NULL THEN
    INSERT INTO "processed_webhooks" ("event_id", "kind", "received_at", "outcome")
    SELECT "event_id", "type", "received_at", 'received' FROM "billing_events"
    ON CONFLICT ("event_id") DO NOTHING;
    DROP TABLE "billing_events";
  END IF;
END $$;
