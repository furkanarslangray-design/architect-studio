import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startTempPostgres, type TempPostgres } from "./support/embedded-pg";

/**
 * The credit ledger against a real PostgreSQL, through the `architect_app`
 * role so row level security is active. `TEST_DATABASE_URL` selects an
 * already-migrated database; otherwise the suite starts its own cluster.
 */
const externalUrl = process.env.TEST_DATABASE_URL?.trim();

function appUrlOf(ownerUrl: string): string {
  const url = new URL(ownerUrl);
  url.username = "architect_app";
  url.password = "architect";
  return url.toString();
}

describe("postgres credit store", () => {
  let temp: TempPostgres | undefined;
  let ownerUrl = "";
  let appUrl = "";
  let store: Awaited<ReturnType<typeof import("../src/billing-store").createPostgresBillingStore>>;
  let admin: Awaited<ReturnType<typeof import("postgres").default>>;
  const userIds: string[] = [];

  beforeAll(async () => {
    if (externalUrl) {
      ownerUrl = externalUrl;
    } else {
      temp = await startTempPostgres();
      ownerUrl = temp.url;
    }
    appUrl = appUrlOf(ownerUrl);

    const postgres = (await import("postgres")).default;
    const roleSql = await readFile(join(__dirname, "..", "scripts", "app-role.sql"), "utf8");
    admin = postgres(ownerUrl, { max: 2 });
    await admin.unsafe(roleSql);
    const { createPostgresBillingStore } = await import("../src/billing-store");
    store = createPostgresBillingStore({ connectionString: appUrl, max: 4 });
  }, 180_000);

  afterAll(async () => {
    await store?.close();
    if (admin && userIds.length > 0) await admin`DELETE FROM users WHERE id = ANY(${userIds})`;
    await admin?.end({ timeout: 5 });
    await temp?.stop();
  });

  async function newUser(label: string): Promise<string> {
    const rows = await admin<{ id: string }[]>`
      INSERT INTO users (github_login) VALUES (${`credit-${label}-${randomUUID()}`}) RETURNING id`;
    const id = rows[0].id;
    userIds.push(id);
    return id;
  }

  it("derives the balance from the ledger and records spend metadata", async () => {
    const userId = await newUser("ledger");
    await store.grantCredits({ userId, amount: 5, requestId: "grant-1" });
    expect(await store.spendCredits({ userId, operation: "chat", amount: 2, requestId: "req-chat" })).toEqual({
      ok: true,
      balance: 3,
    });
    await store.refundCredits({ userId, amount: 2, operation: "chat", requestId: "refund-1" });

    expect(await store.creditBalance(userId)).toBe(5);
    const entries = await store.creditEntries(userId);
    expect(entries.map((entry) => entry.reason)).toEqual(["refund", "spend", "grant"]);
    expect(entries.reduce((sum, entry) => sum + entry.delta, 0)).toBe(5);
    expect(entries[1]).toMatchObject({ delta: -2, operation: "chat", requestId: "req-chat" });

    // Not enough balance: no balance change and no ledger row.
    expect(await store.spendCredits({ userId, operation: "generate", amount: 99 })).toEqual({
      ok: false,
      balance: 5,
    });
    expect(await store.creditEntries(userId)).toHaveLength(3);
  });

  it("spends a single credit once under parallel load", async () => {
    const userId = await newUser("race");
    await store.grantCredits({ userId, amount: 1 });

    const results = await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        store.spendCredits({ userId, operation: "generate", amount: 1, requestId: `race-${index}` }),
      ),
    );
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(await store.creditBalance(userId)).toBe(0);
    const entries = await store.creditEntries(userId);
    expect(entries.filter((entry) => entry.reason === "spend")).toHaveLength(1);
    expect(entries.reduce((sum, entry) => sum + entry.delta, 0)).toBe(0);
  });

  it("isolates balances, ledger rows and RLS by tenant", async () => {
    const alice = await newUser("alice");
    const bob = await newUser("bob");
    await store.grantCredits({ userId: alice, amount: 3 });

    expect(await store.creditBalance(alice)).toBe(3);
    expect(await store.creditBalance(bob)).toBe(0);
    expect(await store.creditEntries(bob)).toEqual([]);
    expect(await store.spendCredits({ userId: bob, operation: "generate", amount: 1 })).toEqual({
      ok: false,
      balance: 0,
    });

    const postgres = (await import("postgres")).default;
    const app = postgres(appUrl, { max: 1 });
    try {
      const rows = await app<{ count: number }[]>`SELECT count(*)::int AS count FROM credit_ledger WHERE user_id = ${alice}`;
      expect(rows[0].count).toBe(0);
    } finally {
      await app.end({ timeout: 5 });
    }
  });

  it("cascades a deleted tenant's credits and ledger", async () => {
    const userId = await newUser("cascade");
    await store.grantCredits({ userId, amount: 2 });
    await admin`DELETE FROM users WHERE id = ${userId}`;
    const index = userIds.indexOf(userId);
    if (index >= 0) userIds.splice(index, 1);
    expect(await store.creditBalance(userId)).toBe(0);
    expect(await store.creditEntries(userId)).toEqual([]);
  });
});
