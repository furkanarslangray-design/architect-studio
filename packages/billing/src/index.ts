/**
 * Polar.sh subscription handling.
 *
 * `plans.ts` owns the product-to-plan map and the transition table,
 * `webhooks.ts` owns verification, dedupe and applying a delivery, and
 * `memory-store.ts` keeps development and tests offline. The Postgres store
 * lives in `@architect-studio/db`, next to the schema it writes.
 */

export { PLANS, nextPlanState, planForProduct, productMapFromEnv } from "./plans";
export type { PlanState, ProductMap, SubscriptionEvent } from "./plans";

export { createPolarWebhookHandler } from "./webhooks";
export type { PolarWebhookHandler, PolarWebhookOptions, WebhookResponse } from "./webhooks";

export { createMemoryBillingStore } from "./memory-store";
export type { MemoryBillingStore } from "./memory-store";

export const PACKAGE_NAME = "billing" as const;

export interface BillingPackageInfo {
  name: typeof PACKAGE_NAME;
  root: string;
}

export const billingPackage: BillingPackageInfo = {
  name: PACKAGE_NAME,
  root: `packages/${PACKAGE_NAME}`,
};
