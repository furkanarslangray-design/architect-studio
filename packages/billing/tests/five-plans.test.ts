import { describe, expect, it } from "vitest";

import { PLANS, parsePlan, type Plan } from "@architect-studio/db";

import { createGate } from "../src/gate";
import { createMemoryBillingStore } from "../src/memory-store";
import { DEFAULT_QUOTAS, QUOTA_ACTIONS, evaluateQuota, upgradeFor } from "../src/entitlements";

const USER = "8a1c0f1e-6a2b-4c3d-9e4f-123456789abc";
const NOW = Date.parse("2026-05-17T10:00:00Z");
const CHECKOUT = "https://polar.sh/architect/checkout";

/** The plan decisions table, copied here so a silent code change fails. */
const APPROVED = {
  free: { generate: 50, chat: 25, reverse: 5, sandbox: 0 },
  pro: { generate: 2_000, chat: 1_000, reverse: 200, sandbox: 200 },
  team: { generate: 15_000, chat: 8_000, reverse: 1_500, sandbox: 1_500 },
  startup: { generate: 70_000, chat: 35_000, reverse: 7_000, sandbox: 7_000 },
  business: { generate: 150_000, chat: 75_000, reverse: 15_000, sandbox: 15_000 },
} as const;

describe("five plan model", () => {
  it("knows exactly the five plans the product sells, in upgrade order", () => {
    expect(PLANS).toEqual(["free", "pro", "team", "startup", "business"]);
  });

  it("carries the approved allowance for every plan and action", () => {
    expect(DEFAULT_QUOTAS).toEqual(APPROVED);
    // One row per plan, same keys, no plan missing an action.
    expect(Object.keys(DEFAULT_QUOTAS).sort()).toEqual([...PLANS].sort());
    for (const plan of PLANS) {
      expect(Object.keys(DEFAULT_QUOTAS[plan]).sort()).toEqual([...QUOTA_ACTIONS].sort());
    }
  });

  it("allows N-1 and N and refuses N+1 with 402 for every plan and action", () => {
    for (const plan of PLANS) {
      for (const action of QUOTA_ACTIONS) {
        const limit = DEFAULT_QUOTAS[plan][action];
        const call = (used: number) =>
          evaluateQuota({
            tool: action === "generate" ? "architect_generate" : action === "chat" ? "architect_chat" : action === "reverse" ? "architect_reverse_engineer" : "architect_sandbox",
            plan,
            action,
            limit,
            used,
            now: NOW,
            checkoutUrl: CHECKOUT,
          });

        if (limit === 0) {
          // A plan boundary, not a spent quota: the request at 0 is already refused.
          expect(call(0)).toMatchObject({ ok: false, reason: "plan_required", plan, action });
          continue;
        }

        expect(call(limit - 1)).toEqual({ ok: true });
        expect(call(limit)).toMatchObject({
          ok: false,
          reason: "quota_exhausted",
          plan,
          action,
          limit,
          used: limit,
          upgrade: upgradeFor(plan),
          checkoutUrl: CHECKOUT,
        });
        expect(call(limit + 1)).toMatchObject({ ok: false, reason: "quota_exhausted" });
      }
    }
  });

  it("names the user's plan and the plan above it", () => {
    expect([PLANS.map((plan) => upgradeFor(plan))]).toEqual([
      ["pro", "team", "startup", "business", "business"],
    ]);

    const body = evaluateQuota({
      tool: "architect_generate",
      plan: "team",
      action: "generate",
      limit: 15_000,
      used: 15_000,
      now: NOW,
    });
    expect(body).toMatchObject({ plan: "team", upgrade: "startup" });
  });

  it("refuses a retired or unknown plan string instead of reading it as free", () => {
    for (const retired of ["byok", "managed", "enterprise", "", null, 42]) {
      expect(() => parsePlan(retired)).toThrow(/^Unknown plan .*Known plans: free, pro, team, startup, business\.$/);
    }
    expect(parsePlan("startup")).toBe("startup");
  });

  it("rejects an unknown plan on the real gate, before it reads the ledger", async () => {
    const store = createMemoryBillingStore();
    store.seedUser(USER);
    const gate = createGate({ store });

    await expect(
      gate.authorize({ userId: USER, plan: "managed" as Plan }, "architect_generate"),
    ).rejects.toThrow(/Unknown plan "managed"/);
    // Nothing was counted for a plan that does not exist.
    expect(await store.countUsage(USER, "architect_generate", new Date(0))).toBe(0);
  });
});
