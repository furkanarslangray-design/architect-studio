import { describe, expect, it } from "vitest";

import { nextPlanState, planForProduct, productMapFromEnv, type PlanState } from "../src/plans";

const products = { pro: "prod_pro", team: "prod_team" };
const free: PlanState = { plan: "free", planPeriodEnd: null, cancelAtPeriodEnd: false };
const periodEnd = "2026-12-31T00:00:00.000Z";

describe("plan mapping", () => {
  it("maps configured products and falls back to free", () => {
    expect(planForProduct("prod_pro", products)).toBe("pro");
    expect(planForProduct("prod_team", products)).toBe("team");
    expect(planForProduct("prod_other", products)).toBe("free");
    expect(planForProduct(undefined, products)).toBe("free");
    // An unconfigured map grants nothing, not even for a plausible id.
    expect(planForProduct("prod_pro", { pro: null, team: null })).toBe("free");
  });

  it("reads product ids from the environment", () => {
    expect(productMapFromEnv({ POLAR_PRODUCT_PRO: "p", POLAR_PRODUCT_TEAM: " t " })).toEqual({
      pro: "p",
      team: "t",
    });
    expect(productMapFromEnv({})).toEqual({ pro: null, team: null });
  });
});

describe("subscription transitions", () => {
  it("walks active -> canceled -> revoked through pro, pro (grace) and free", () => {
    const active = nextPlanState(
      { type: "subscription.active", productId: "prod_pro", currentPeriodEnd: periodEnd },
      free,
      products,
    );
    expect(active).toEqual({ plan: "pro", planPeriodEnd: periodEnd, cancelAtPeriodEnd: false });

    const canceled = nextPlanState({ type: "subscription.canceled", currentPeriodEnd: periodEnd }, active!, products);
    // Grace period: the paid plan survives the cancellation.
    expect(canceled).toEqual({ plan: "pro", planPeriodEnd: periodEnd, cancelAtPeriodEnd: true });

    const revoked = nextPlanState({ type: "subscription.revoked" }, canceled!, products);
    expect(revoked).toEqual({ plan: "free", planPeriodEnd: null, cancelAtPeriodEnd: false });
  });

  it("re-maps the plan on created and updated", () => {
    const created = nextPlanState(
      { type: "subscription.created", productId: "prod_team", currentPeriodEnd: periodEnd },
      free,
      products,
    );
    expect(created).toMatchObject({ plan: "team", planPeriodEnd: periodEnd });

    const updated = nextPlanState(
      { type: "subscription.updated", productId: "prod_pro", currentPeriodEnd: periodEnd, cancelAtPeriodEnd: true },
      created!,
      products,
    );
    expect(updated).toEqual({ plan: "pro", planPeriodEnd: periodEnd, cancelAtPeriodEnd: true });
  });

  it("records nothing for events it does not model", () => {
    expect(nextPlanState({ type: "order.created" }, free, products)).toBeUndefined();
    expect(nextPlanState({ type: "subscription.paused" }, free, products)).toBeUndefined();
  });
});
