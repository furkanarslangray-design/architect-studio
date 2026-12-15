import { describe, expect, it } from "vitest";
import { fakeClock } from "@architect-studio/test-utils";

import { createGate } from "../src/gate";
import { createMeter, type MeterEvent } from "../src/meter";
import { createMemoryBillingStore } from "../src/memory-store";

const USER = "8a1c0f1e-6a2b-4c3d-9e4f-123456789abc";
const CHECKOUT = "https://polar.sh/architect/checkout?product=pro";

function setup(options: { quotas?: Parameters<typeof createGate>[0]["quotas"]; meter?: ReturnType<typeof createMeter> } = {}) {
  const store = createMemoryBillingStore();
  store.seedUser(USER);
  const gate = createGate({
    store,
    checkoutUrl: CHECKOUT,
    ...(options.quotas ? { quotas: options.quotas } : {}),
    ...(options.meter ? { meter: options.meter } : {}),
  });
  return { store, gate };
}

describe("entitlement gate", () => {
  it("allows 50 free generates and blocks the 51st with an upgrade", async () => {
    const { store, gate } = setup();
    for (let index = 0; index < 50; index += 1) {
      expect(await gate.authorize({ userId: USER, plan: "free" }, "architect_generate")).toEqual({ ok: true });
      await gate.record(USER, "architect_generate", { requestId: `req_${index}` });
    }
    // Every allowed call wrote exactly one row.
    expect(await store.countUsage(USER, "architect_generate", new Date(0))).toBe(50);

    const blocked = await gate.authorize({ userId: USER, plan: "free" }, "architect_generate");
    expect(blocked).toEqual({
      ok: false,
      reason: "credits_exhausted",
      tool: "architect_generate",
      plan: "free",
      action: "generate",
      limit: 50,
      used: 50,
      resetsAt: expect.any(String),
      upgrade: "pro",
      checkoutUrl: CHECKOUT,
    });
  });

  it("stamps the reset time from the clock it was given", async () => {
    const clock = fakeClock("2026-05-15T00:00:00Z");
    const store = createMemoryBillingStore();
    store.seedUser(USER);
    const gate = createGate({
      store,
      now: clock.now,
      quotas: {
        free: { generate: 0, chat: 0, reverse: 0, sandbox: 0 },
        pro: { generate: 10, chat: 10, reverse: 10, sandbox: 10 },
        team: { generate: 10, chat: 10, reverse: 10, sandbox: 10 },
        startup: { generate: 10, chat: 10, reverse: 10, sandbox: 10 },
        business: { generate: 10, chat: 10, reverse: 10, sandbox: 10 },
      },
    });

    const decision = await gate.authorize({ userId: USER, plan: "free" }, "architect_generate");
    // The counter resets on the first of the next UTC month, as the clock sees it.
    expect(decision).toMatchObject({ ok: false, reason: "plan_required", resetsAt: "2026-06-01T00:00:00.000Z" });

    clock.advance(31 * 24 * 60 * 60 * 1000);
    const later = await gate.authorize({ userId: USER, plan: "free" }, "architect_generate");
    expect(later).toMatchObject({ resetsAt: "2026-07-01T00:00:00.000Z" });
  });

  it("requires a plan for the sandbox on free and blocks a pro user at the pro cap", async () => {
    const { gate } = setup({
      quotas: {
        free: { generate: 20, chat: 10, reverse: 10, sandbox: 0 },
        pro: { generate: 2, chat: 2, reverse: 1, sandbox: 1 },
        team: { generate: 10, chat: 10, reverse: 10, sandbox: 10 },
        startup: { generate: 20, chat: 20, reverse: 20, sandbox: 20 },
        business: { generate: 30, chat: 30, reverse: 30, sandbox: 30 },
      },
    });

    const sandboxed = await gate.authorize({ userId: USER, plan: "free" }, "architect_sandbox");
    expect(sandboxed).toMatchObject({ ok: false, reason: "plan_required", limit: 0, upgrade: "pro" });

    expect(await gate.authorize({ userId: USER, plan: "pro" }, "architect_generate")).toEqual({ ok: true });
    expect(await gate.authorize({ userId: USER, plan: "pro" }, "architect_generate")).toEqual({ ok: true });
    expect(await gate.authorize({ userId: USER, plan: "pro" }, "architect_generate")).toMatchObject({
      ok: false,
      reason: "credits_exhausted",
      limit: 2,
      used: 2,
      upgrade: "team",
    });
  });

  it("keeps preview and validate unlimited and refuses anonymous calls", async () => {
    const { store, gate } = setup();
    expect(await gate.authorize({}, "architect_preview")).toEqual({ ok: true });
    expect(await gate.authorize({ userId: USER, plan: "free" }, "architect_validate")).toEqual({ ok: true });
    expect(await gate.authorize({}, "architect_generate")).toEqual({
      ok: false,
      reason: "unauthenticated",
      tool: "architect_generate",
    });
    // Neither unlimited tool touched the ledger.
    expect(await store.countUsage(USER, "architect_preview", new Date(0))).toBe(0);
  });

  it("counts the month from the ledger when the memo is cold", async () => {
    const { store, gate } = setup();
    // Another process already used 49 calls this month.
    for (let index = 0; index < 49; index += 1) {
      await store.recordUsage({ userId: USER, tool: "architect_generate" });
    }
    expect(await gate.authorize({ userId: USER, plan: "free" }, "architect_generate")).toEqual({ ok: true });
    expect(await gate.authorize({ userId: USER, plan: "free" }, "architect_generate")).toMatchObject({
      ok: false,
      reason: "credits_exhausted",
      used: 50,
    });
  });

  it("queues one meter event per recorded call with an idempotency key", async () => {
    const batches: MeterEvent[][] = [];
    const meter = createMeter({ ingest: async (events) => void batches.push(events), maxBatch: 1 });
    const { gate } = setup({ meter });

    await gate.authorize({ userId: USER, plan: "free" }, "architect_generate");
    await gate.record(USER, "architect_generate", { requestId: "req_42", tokens: 7 });
    await meter.flush();

    expect(batches).toHaveLength(1);
    expect(batches[0][0]).toMatchObject({
      name: "architect.generate",
      externalCustomerId: USER,
      metadata: { requestId: "req_42", tokens: 7, idempotencyKey: `${USER}:req_42` },
    });
    await meter.close();
  });
});
