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

export { MAX_DEVICE_ID_LENGTH, deviceSalt, hashDeviceId } from "./device";

export { createMemoryBillingStore } from "./memory-store";
export type { MemoryBillingStore } from "./memory-store";

export {
  ACTION_FOR_TOOL,
  DEFAULT_QUOTAS,
  QUOTA_ACTIONS,
  evaluateQuota,
  gateMessage,
  paymentRequiredBody,
  periodEnd,
  periodStart,
  quotasFromEnv,
  upgradeFor,
} from "./entitlements";
export type {
  GateAllowed,
  GateDecision,
  GateDenied,
  GateReason,
  PlanQuotas,
  QuotaAction,
  QuotaDecisionInput,
  QuotaTable,
  ToolName,
} from "./entitlements";

export { createGate } from "./gate";
export type { Gate, GateOptions } from "./gate";

export { CREDIT_COSTS, creditCostFor, creditOperationForAction } from "./credits";

export { POLAR_EVENT_NAMES, createMeter, createPolarIngest, meterFromEnv } from "./meter";

export { BILLING_DISABLED_BODY, billingEnabled } from "./switch";
export type { Meter, MeterEvent, MeterIngest, MeterOptions } from "./meter";

export const PACKAGE_NAME = "billing" as const;

export interface BillingPackageInfo {
  name: typeof PACKAGE_NAME;
  root: string;
}

export const billingPackage: BillingPackageInfo = {
  name: PACKAGE_NAME,
  root: `packages/${PACKAGE_NAME}`,
};
