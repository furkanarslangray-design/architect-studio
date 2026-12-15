import { describe, expect, it } from "vitest";

import { DEFAULT_QUOTAS, type QuotaTable } from "../src/entitlements";
import { createGate } from "../src/gate";
import { createMemoryBillingStore } from "../src/memory-store";

const ALICE = "8a1c0f1e-6a2b-4c3d-9e4f-123456789abc";
const BOB = "9b2d1f2e-7b3c-4d4e-8f50-23456789abcd";

function quotasWithGenerate(limit: number): QuotaTable {
  return { ...DEFAULT_QUOTAS, free: { ...DEFAULT_QUOTAS.free, generate: limit } };
}

describe("credits beside the monthly quota", () => {
  it("keeps the balance equal to the ledger sum for grant, spend and refund", async () => {
    const store = createMemoryBillingStore();
    store.seedUser(ALICE);

    await store.grantCredits({ userId: ALICE, amount: 5, requestId: "grant-1" });
    expect(await store.spendCredits({ userId: ALICE, operation: "generate", amount: 2, requestId: "req-1" })).toEqual({
      ok: true,
      balance: 3,
    });
    await store.refundCredits({ userId: ALICE, amount: 2, operation: "generate", requestId: "refund-1" });

    expect(await store.creditBalance(ALICE)).toBe(5);
    const entries = await store.creditEntries(ALICE);
    expect(entries.map((entry) => entry.reason)).toEqual(["refund", "spend", "grant"]);
    expect(entries.reduce((sum, entry) => sum + entry.delta, 0)).toBe(5);
    expect(entries[1]).toMatchObject({ delta: -2, operation: "generate", requestId: "req-1" });
    expect(entries[0]).toMatchObject({ delta: 2, operation: "generate", requestId: "refund-1" });
  });

  it("spends credits only when the monthly quota is used up, then refuses with credits_exhausted", async () => {
    const store = createMemoryBillingStore();
    store.seedUser(ALICE);
    const gate = createGate({ store, quotas: quotasWithGenerate(1) });

    expect(await gate.authorize({ userId: ALICE, plan: "free", requestId: "q1" }, "architect_generate")).toEqual({
      ok: true,
    });
    const noCredits = await gate.authorize({ userId: ALICE, plan: "free", requestId: "q2" }, "architect_generate");
    expect(noCredits).toMatchObject({
      ok: false,
      reason: "credits_exhausted",
      action: "generate",
      limit: 1,
      used: 1,
    });

    await store.grantCredits({ userId: ALICE, amount: 2 });
    const firstCredit = await gate.authorize({ userId: ALICE, plan: "free", requestId: "q3" }, "architect_generate");
    expect(firstCredit).toMatchObject({
      ok: true,
      via: "credit",
      action: "generate",
      operation: "generate",
      creditsSpent: 1,
      creditBalance: 1,
    });
    expect((await store.creditEntries(ALICE))[0]).toMatchObject({
      delta: -1,
      reason: "spend",
      operation: "generate",
      requestId: "q3",
    });

    const secondCredit = await gate.authorize({ userId: ALICE, plan: "free", requestId: "q4" }, "architect_generate");
    expect(secondCredit).toMatchObject({ ok: true, via: "credit", creditBalance: 0 });

    const exhausted = await gate.authorize({ userId: ALICE, plan: "free", requestId: "q5" }, "architect_generate");
    expect(exhausted).toMatchObject({ ok: false, reason: "credits_exhausted", limit: 1, used: 1 });
    expect(await store.creditBalance(ALICE)).toBe(0);
  });

  it("lets exactly one of two parallel spends use a single credit", async () => {
    const store = createMemoryBillingStore();
    store.seedUser(ALICE);
    await store.grantCredits({ userId: ALICE, amount: 1 });

    const results = await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        store.spendCredits({ userId: ALICE, operation: "generate", amount: 1, requestId: `race-${index}` }),
      ),
    );
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(await store.creditBalance(ALICE)).toBe(0);
    expect((await store.creditEntries(ALICE)).filter((entry) => entry.reason === "spend")).toHaveLength(1);
  });

  it("keeps each tenant's balance and ledger separate", async () => {
    const store = createMemoryBillingStore();
    store.seedUser(ALICE);
    store.seedUser(BOB);
    await store.grantCredits({ userId: ALICE, amount: 3 });

    expect(await store.creditBalance(BOB)).toBe(0);
    expect(await store.creditEntries(BOB)).toEqual([]);
    expect(await store.spendCredits({ userId: BOB, operation: "generate", amount: 1 })).toEqual({
      ok: false,
      balance: 0,
    });
    expect(await store.creditBalance(ALICE)).toBe(3);
  });
});
