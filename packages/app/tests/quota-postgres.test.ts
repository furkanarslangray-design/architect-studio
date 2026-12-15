import { randomUUID } from "node:crypto";

import type postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createGate, DEFAULT_QUOTAS, periodStart, type QuotaTable, type ToolName } from "@architect-studio/billing";
import { createPostgresBillingStore, type BillingStore } from "@architect-studio/db";

/**
 * The quota gate on a real PostgreSQL, under real concurrency.
 *
 * `authorize` reads a memoized count, counts `usage_events`, then reserves one
 * slot. Run those steps concurrently for one account and every caller would see
 * the same old count, so the gate would admit one request per in-flight call
 * instead of one per slot. The suite proves the serialized window: N parallel
 * calls spend exactly the limit, and the ledger a fresh gate reads back agrees.
 *
 * `TEST_DATABASE_URL` must point at a migrated database. There is no skip and
 * no in-memory fallback here: a missing database is a failing test with a
 * message that says what to export (docs/operations/testing.md starts the
 * container).
 */
const configuredUrl = process.env.TEST_DATABASE_URL?.trim();
const HINT =
  "Set TEST_DATABASE_URL to a migrated PostgreSQL before running the suite, e.g. " +
  "postgres://architect:architect@127.0.0.1:55432/architect (start it with scripts/dev-services.sh, " +
  "see docs/operations/testing.md).";

/**
 * CI must run this suite: a missing service there is a red run. Locally a
 * missing service skips it with a name that says why, so one `pnpm test`
 * without containers still covers the rest of the package.
 */
const unavailable = configuredUrl ? undefined : "TEST_DATABASE_URL is not set";
if (unavailable && process.env.CI) {
  throw new Error(`CI needs the Postgres suite, but ${unavailable}. ${HINT}`);
}
if (unavailable) {
  console.warn(`skipped: no service — ${unavailable}. ${HINT}`);
}
const suite = unavailable ? describe.skip : describe;

suite(`quota gate under parallel load (postgres)${unavailable ? ` — skipped: no service (${unavailable})` : ""}`, () => {
  let store: BillingStore;
  let admin: ReturnType<typeof postgres>;

  beforeAll(async () => {
    // Never reached when the suite is skipped; it only narrows the type here.
    if (!configuredUrl) throw new Error(`TEST_DATABASE_URL is not set. ${HINT}`);
    const connect = (await import("postgres")).default;
    admin = connect(configuredUrl, { max: 2 });
    store = createPostgresBillingStore({ connectionString: configuredUrl, max: 4 });
  });

  afterAll(async () => {
    await store?.close();
    await admin?.end({ timeout: 5 });
  });

  async function newUser(label: string): Promise<string> {
    const rows = await admin<{ id: string }[]>`
      INSERT INTO users (github_login) VALUES (${`quota-${label}-${randomUUID()}`}) RETURNING id`;
    return rows[0].id;
  }

  function tinyQuotas(limit: number): QuotaTable {
    return { ...DEFAULT_QUOTAS, free: { ...DEFAULT_QUOTAS.free, generate: limit } };
  }

  const TOOL: ToolName = "architect_generate";
  const PARALLEL = 12;

  it("admits exactly the limit when twelve calls authorize at once", async () => {
    const limit = 3;
    const userId = await newUser("race");
    const gate = createGate({ store, quotas: tinyQuotas(limit) });

    const decisions = await Promise.all(
      Array.from({ length: PARALLEL }, () => gate.authorize({ userId, plan: "free" }, TOOL)),
    );

    const allowed = decisions.filter((decision) => decision.ok);
    const refused = decisions.filter((decision) => !decision.ok && decision.reason === "credits_exhausted");
    expect(allowed).toHaveLength(limit);
    expect(refused).toHaveLength(PARALLEL - limit);

    // Nothing was written by authorize alone: reservations are memory, the
    // ledger only sees `record` for calls that actually ran.
    expect(await store.countUsage(userId, TOOL, periodStart(Date.now()))).toBe(0);
  });

  it("keeps the ledger at the limit when recorded calls raced with the reservations", async () => {
    const limit = 2;
    const userId = await newUser("ledger");
    const gate = createGate({ store, quotas: tinyQuotas(limit) });

    const decisions = await Promise.all(
      Array.from({ length: PARALLEL }, () => gate.authorize({ userId, plan: "free" }, TOOL)),
    );
    const allowed = decisions.filter((decision) => decision.ok);
    expect(allowed).toHaveLength(limit);

    // The two admitted calls finish together and both append a row.
    await Promise.all([
      gate.record(userId, TOOL, { requestId: randomUUID() }),
      gate.record(userId, TOOL, { requestId: randomUUID() }),
    ]);

    const counted = await store.countUsage(userId, TOOL, periodStart(Date.now()));
    expect(counted).toBe(limit);

    // A restart (no memo) must read the same number from the ledger and refuse.
    const fresh = createGate({ store, quotas: tinyQuotas(limit) });
    const after = await fresh.authorize({ userId, plan: "free" }, TOOL);
    expect(after).toMatchObject({ ok: false, reason: "credits_exhausted", used: limit, limit });
  });
});
