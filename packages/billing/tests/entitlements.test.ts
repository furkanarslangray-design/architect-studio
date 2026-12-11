import { describe, expect, it } from "vitest";

import {
  ACTION_FOR_TOOL,
  DEFAULT_QUOTAS,
  paymentRequiredBody,
  periodEnd,
  quotasFromEnv,
} from "../src/entitlements";

const CHECKOUT = "https://polar.sh/architect/checkout";

describe("approved quota table", () => {
  it("matches the published numbers action by action", () => {
    expect(DEFAULT_QUOTAS).toEqual({
      free: { generate: 50, chat: 25, reverse: 5, sandbox: 5 },
      pro: { generate: 2_000, chat: 1_000, reverse: 200, sandbox: 200 },
      team: { generate: 15_000, chat: 8_000, reverse: 1_500, sandbox: 1_500 },
      startup: { generate: 70_000, chat: 35_000, reverse: 7_000, sandbox: 7_000 },
      business: { generate: 150_000, chat: 75_000, reverse: 15_000, sandbox: 15_000 },
    });
  });

  it("meters chat on both surfaces through the same action", () => {
    expect(ACTION_FOR_TOOL.architect_chat).toBe("chat");
  });

  it("keeps the ARCHITECT_QUOTA_<PLAN>_<ACTION> override, chat included", () => {
    const table = quotasFromEnv({ ARCHITECT_QUOTA_FREE_CHAT: "7", ARCHITECT_QUOTA_TEAM_SANDBOX: "0" });
    expect(table.free.chat).toBe(7);
    expect(table.team.sandbox).toBe(0);
    expect(table.free.generate).toBe(50);
    expect(quotasFromEnv({ ARCHITECT_QUOTA_BUSINESS_GENERATE: "9" }).business.generate).toBe(9);
    // Junk keeps the default instead of granting zero.
    expect(quotasFromEnv({ ARCHITECT_QUOTA_PRO_CHAT: "-1" }).pro.chat).toBe(1_000);
    expect(quotasFromEnv({ ARCHITECT_QUOTA_STARTUP_REVERSE: "nope" }).startup.reverse).toBe(7_000);
  });
});

describe("payment_required body", () => {
  it("carries the whole decision, including the reset and the upgrade link", () => {
    const resetsAt = periodEnd(Date.parse("2026-05-17T10:00:00Z")).toISOString();
    const body = paymentRequiredBody({
      ok: false,
      reason: "quota_exhausted",
      tool: "architect_chat",
      plan: "free",
      action: "chat",
      limit: 25,
      used: 25,
      resetsAt,
      upgrade: "pro",
      checkoutUrl: CHECKOUT,
    });

    expect(body).toMatchObject({
      code: "payment_required",
      reason: "quota_exhausted",
      plan: "free",
      action: "chat",
      limit: 25,
      used: 25,
      resetsAt,
      upgrade: "pro",
      upgradeUrl: CHECKOUT,
      checkoutUrl: CHECKOUT,
    });
    expect(resetsAt).toBe("2026-06-01T00:00:00.000Z");
  });
});
