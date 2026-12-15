/**
 * Credit costs in one place. Every surface reads the same map, so a generate
 * call cannot cost one credit on HTTP and a different amount through MCP.
 *
 * Only `generate`, `chat` and `reverse` are credit-eligible; sandbox stays a
 * monthly-quota/plan boundary. Credits are spent only after the monthly quota
 * is exhausted.
 */

import type { CreditOperation } from "@architect-studio/db";
import type { QuotaAction } from "./entitlements";

export const CREDIT_COSTS: Readonly<Record<CreditOperation, number>> = {
  generate: 1,
  chat: 1,
  reverse: 1,
};

export function creditOperationForAction(action: QuotaAction): CreditOperation | undefined {
  return action === "generate" || action === "chat" || action === "reverse" ? action : undefined;
}

export function creditCostFor(operation: CreditOperation): number {
  return CREDIT_COSTS[operation];
}
