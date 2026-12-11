/**
 * Plan mapping and subscription state transitions.
 *
 * Product ids never live in code: `POLAR_PRODUCT_PRO` / `POLAR_PRODUCT_TEAM`
 * map a Polar product to a plan, and anything else is `free`. The transition
 * table is the single place that decides what a lifecycle event does to
 * `users.plan`, so the webhook handler stays a dispatcher.
 */

import { PLANS } from "@architect-studio/db";
import type { Plan } from "@architect-studio/db";

/** Re-exported so a consumer has one plan list, not one per package. */
export { PLANS };

export interface ProductMap {
  /** Polar product id that grants `pro`. */
  pro: string | null;
  /** Polar product id that grants `team`. */
  team: string | null;
}

export function productMapFromEnv(env: NodeJS.ProcessEnv = process.env): ProductMap {
  return {
    pro: env.POLAR_PRODUCT_PRO?.trim() || null,
    team: env.POLAR_PRODUCT_TEAM?.trim() || null,
  };
}

/** Unmapped or unknown products fall back to `free`, never to a paid plan. */
export function planForProduct(productId: string | null | undefined, products: ProductMap): Plan {
  const id = productId?.trim();
  if (!id) return "free";
  if (products.team && id === products.team) return "team";
  if (products.pro && id === products.pro) return "pro";
  return "free";
}

export interface PlanState {
  plan: Plan;
  planPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface SubscriptionEvent {
  type: string;
  productId?: string | null;
  currentPeriodEnd?: string | null;
  cancelAtPeriodEnd?: boolean;
}

/**
 * Table-driven transition:
 *
 * | event                                   | effect                                  |
 * |-----------------------------------------|-----------------------------------------|
 * | created / active / updated              | plan ← product map, period end ← event  |
 * | canceled                                | keep the plan until `planPeriodEnd`     |
 * | revoked                                 | plan ← free, clear the period end       |
 * | order.refunded                          | plan ← free, clear the period end       |
 * | anything else                           | no change                               |
 */
export function nextPlanState(
  event: SubscriptionEvent,
  current: PlanState,
  products: ProductMap,
): PlanState | undefined {
  switch (event.type) {
    case "subscription.created":
    case "subscription.active":
    case "subscription.updated":
      return {
        plan: planForProduct(event.productId, products),
        planPeriodEnd: event.currentPeriodEnd ?? null,
        cancelAtPeriodEnd: event.cancelAtPeriodEnd === true,
      };
    case "subscription.canceled":
      // Grace period: the plan survives until the paid period ends.
      return {
        plan: current.plan,
        planPeriodEnd: event.currentPeriodEnd ?? current.planPeriodEnd,
        cancelAtPeriodEnd: true,
      };
    case "subscription.revoked":
    case "order.refunded":
      // A refund takes the paid entitlement back, exactly like a revocation.
      return { plan: "free", planPeriodEnd: null, cancelAtPeriodEnd: false };
    default:
      return undefined;
  }
}
