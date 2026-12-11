import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startTempPostgres, type TempPostgres } from "./support/embedded-pg";

/**
 * The hosted billing store against a real PostgreSQL: the dedupe ledger, the
 * plan round-trip and the `0001` migration that added `cancel_at_period_end`
 * (the one column the webhook state machine writes but sqlite never had).
 *
 * `TEST_DATABASE_URL` selects an already-migrated database; otherwise the suite
 * starts its own cluster from the bundled binaries.
 */
const externalUrl = process.env.TEST_DATABASE_URL?.trim();

describe("postgres billing store", () => {
  let temp: TempPostgres | undefined;
  let connectionString = "";

  beforeAll(async () => {
    if (externalUrl) {
      connectionString = externalUrl;
      return;
    }
    temp = await startTempPostgres();
    connectionString = temp.url;
  }, 180_000);

  afterAll(async () => {
    await temp?.stop();
  });

  it("dedupes a replayed event, round-trips the plan and sees the 0001 column", async () => {
    const postgres = (await import("postgres")).default;
    const { createPostgresBillingStore } = await import("../src/billing-store");

    const admin = postgres(connectionString, { max: 2 });
    const store = createPostgresBillingStore({ connectionString, max: 2 });
    const suffix = randomUUID();
    let userId: string | undefined;

    try {
      // The migration, verified the way a deployment sees it: the column exists,
      // is NOT NULL and defaults to false for every existing row.
      const columns = await admin<{ data_type: string; is_nullable: string; column_default: string | null }[]>`
        SELECT data_type, is_nullable, column_default
        FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'cancel_at_period_end'`;
      expect(columns).toHaveLength(1);
      expect(columns[0].data_type).toBe("boolean");
      expect(columns[0].is_nullable).toBe("NO");
      expect(columns[0].column_default).toContain("false");

      const [user] = await admin<{ id: string }[]>`
        INSERT INTO users (github_login) VALUES (${`billing-${suffix}`}) RETURNING id`;
      userId = user.id;

      // A fresh account is free and carries no period end.
      expect(await store.getPlan(userId)).toEqual({
        userId,
        plan: "free",
        planPeriodEnd: null,
        cancelAtPeriodEnd: false,
      });

      // Replay: the second insert of the same delivery id is reported as seen.
      const eventId = `evt_${suffix}`;
      expect(await store.recordEvent({ id: eventId, type: "subscription.active" })).toBe(true);
      expect(await store.recordEvent({ id: eventId, type: "subscription.active" })).toBe(false);
      const rows = await admin<{ count: number }[]>`
        SELECT count(*)::int AS count FROM processed_webhooks WHERE event_id = ${eventId}`;
      expect(rows[0].count).toBe(1);

      // setPlan -> getPlan, including the migrated column.
      const periodEnd = "2026-12-31T00:00:00.000Z";
      await store.setPlan({ userId, plan: "pro", planPeriodEnd: periodEnd, cancelAtPeriodEnd: true });
      expect(await store.getPlan(userId)).toEqual({
        userId,
        plan: "pro",
        planPeriodEnd: periodEnd,
        cancelAtPeriodEnd: true,
      });

      // Revocation clears the period end again.
      await store.setPlan({ userId, plan: "free", planPeriodEnd: null, cancelAtPeriodEnd: false });
      expect(await store.getPlan(userId)).toMatchObject({ plan: "free", planPeriodEnd: null, cancelAtPeriodEnd: false });

      // Unknown or non-uuid tenants resolve to nothing rather than a phantom row.
      expect(await store.getPlan(randomUUID())).toBeUndefined();
      expect(await store.getPlan("local-user")).toBeUndefined();

      // Usage rows back the quota gate: one tool, this month.
      const monthStart = new Date(Date.now() - 60_000);
      expect(await store.countUsage(userId, "architect_generate", monthStart)).toBe(0);
      await store.recordUsage({ userId, tool: "architect_generate", meta: { tokens: 12 } });
      await store.recordUsage({ userId, tool: "architect_generate" });
      await store.recordUsage({ userId, tool: "architect_preview" });
      expect(await store.countUsage(userId, "architect_generate", monthStart)).toBe(2);
      expect(await store.countUsage(userId, "architect_preview", monthStart)).toBe(1);
      // Rows older than the window do not count.
      expect(await store.countUsage(userId, "architect_generate", new Date(Date.now() + 60_000))).toBe(0);
    } finally {
      if (userId) await admin`DELETE FROM users WHERE id = ${userId}`;
      await store.close();
      await admin.end({ timeout: 5 });
    }
  });
});
