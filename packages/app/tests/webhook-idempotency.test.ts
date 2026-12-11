import { randomUUID } from "node:crypto";

import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createPostgresBillingStore, type BillingStore } from "@architect-studio/db";

/**
 * S1 on a real PostgreSQL: the event row and the paid plan change commit or
 * roll back together. The duplicate path is the database's `ON CONFLICT`, not a
 * check-then-write in application code.
 */
const configuredUrl = process.env.TEST_DATABASE_URL?.trim();
const HINT =
  "Set TEST_DATABASE_URL to a migrated PostgreSQL before running the suite, e.g. " +
  "postgres://architect:architect@127.0.0.1:55432/architect (start it with scripts/dev-services.sh).";

const unavailable = configuredUrl ? undefined : "TEST_DATABASE_URL is not set";
if (unavailable && process.env.CI) {
  throw new Error(`CI needs the webhook idempotency suite, but ${unavailable}. ${HINT}`);
}
if (unavailable) console.warn(`skipped: no service — ${unavailable}. ${HINT}`);
const suite = unavailable ? describe.skip : describe;

suite(`webhook idempotency (postgres)${unavailable ? ` — skipped: no service (${unavailable})` : ""}`, () => {
  let store: BillingStore;
  let admin: ReturnType<typeof postgres>;
  let userId = "";

  beforeAll(async () => {
    if (!configuredUrl) throw new Error(`TEST_DATABASE_URL is not set. ${HINT}`);
    const connect = (await import("postgres")).default;
    admin = connect(configuredUrl, { max: 2 });
    store = createPostgresBillingStore({ connectionString: configuredUrl, max: 2 });
    const rows = await admin<{ id: string }[]>`
      INSERT INTO users (github_login) VALUES (${`webhook-${randomUUID()}`}) RETURNING id`;
    userId = rows[0].id;
  });

  afterAll(async () => {
    if (userId) await admin`DELETE FROM users WHERE id = ${userId}`;
    await store?.close();
    await admin?.end({ timeout: 5 });
  });

  it("writes the event and the plan change, then treats a replay as a no-op", async () => {
    const eventId = `evt_${randomUUID()}`;
    const first = await store.applyWebhook({
      eventId,
      kind: "subscription.active",
      outcome: "applied",
      nextPlan: { userId, plan: "pro", planPeriodEnd: "2026-12-31T00:00:00.000Z", cancelAtPeriodEnd: false },
    });
    expect(first).toEqual({ fresh: true, applied: true });
    expect(await store.getPlan(userId)).toMatchObject({ plan: "pro" });

    const replay = await store.applyWebhook({
      eventId,
      kind: "subscription.active",
      outcome: "applied",
      nextPlan: { userId, plan: "team", planPeriodEnd: null, cancelAtPeriodEnd: false },
    });
    expect(replay).toEqual({ fresh: false, applied: false });

    const rows = await admin<{ count: number; plan: string }[]>`
      SELECT count(*)::int AS count FROM processed_webhooks WHERE event_id = ${eventId}`;
    expect(rows[0].count).toBe(1);
    // The duplicate did not move the plan.
    expect((await store.getPlan(userId))?.plan).toBe("pro");
  });

  it("rolls back the event row when the plan write inside the transaction fails", async () => {
    const eventId = `evt_${randomUUID()}`;
    await expect(
      store.applyWebhook({
        eventId,
        kind: "subscription.active",
        outcome: "applied",
        // Not a uuid: the update raises inside the transaction, after the insert.
        nextPlan: { userId: "not-a-uuid", plan: "pro", planPeriodEnd: null, cancelAtPeriodEnd: false },
      }),
    ).rejects.toBeTruthy();

    const rows = await admin<{ count: number }[]>`
      SELECT count(*)::int AS count FROM processed_webhooks WHERE event_id = ${eventId}`;
    expect(rows[0].count).toBe(0);
    expect((await store.getPlan(userId))?.plan).toBe("pro");
  });
});
