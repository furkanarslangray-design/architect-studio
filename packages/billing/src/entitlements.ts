/**
 * What each plan may do, and how a refusal is described.
 *
 * Everything here is pure and table-driven: the numbers live in one object, the
 * tool-to-action map in another, and the only place that reads a clock is
 * `periodStart` (UTC, so a month is a month regardless of the server's zone).
 * `architect_preview` and `architect_validate` are intentionally absent from the
 * action map — they are cheap and unlimited on every plan.
 */

import { PLANS } from "@architect-studio/db";
import type { Plan } from "@architect-studio/db";

export type ToolName =
  | "architect_generate"
  | "architect_preview"
  | "architect_validate"
  | "architect_reverse_engineer"
  | "architect_chat"
  | "architect_sandbox";

export type QuotaAction = "generate" | "chat" | "reverse" | "sandbox";

export interface PlanQuotas {
  generate: number;
  chat: number;
  reverse: number;
  /** 0 disables the tool for the plan (`plan_required`, not `quota_exhausted`). */
  sandbox: number;
}

export type QuotaTable = Record<Plan, PlanQuotas>;

export const QUOTA_ACTIONS: readonly QuotaAction[] = ["generate", "chat", "reverse", "sandbox"];

/**
 * The approved monthly allowances, one row per plan.
 *
 * The numbers are the plan decisions in `docs/plan/batchV2/README.md`; the table
 * in `docs/reference/quotas.md` is checked against this object by a test, so the
 * two cannot drift. Free is the demo tier; `chat` is metered like every other
 * model-backed call, so the HTTP route and the MCP surface spend one counter.
 * A zero allowance is a plan boundary (`plan_required`), not a used-up quota.
 * Sandbox is ten percent of generate, rounded down, on every plan.
 */
export const DEFAULT_QUOTAS: QuotaTable = {
  free: { generate: 50, chat: 25, reverse: 5, sandbox: 5 },
  pro: { generate: 2_000, chat: 1_000, reverse: 200, sandbox: 200 },
  team: { generate: 15_000, chat: 8_000, reverse: 1_500, sandbox: 1_500 },
  startup: { generate: 70_000, chat: 35_000, reverse: 7_000, sandbox: 7_000 },
  business: { generate: 150_000, chat: 75_000, reverse: 15_000, sandbox: 15_000 },
};

/** Only metered tools appear here; a missing entry means "unlimited". */
export const ACTION_FOR_TOOL: Partial<Record<ToolName, QuotaAction>> = {
  architect_generate: "generate",
  architect_chat: "chat",
  architect_reverse_engineer: "reverse",
  architect_sandbox: "sandbox",
};

function quantity(value: string | undefined): number | undefined {
  if (value === undefined || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : undefined;
}

/**
 * `ARCHITECT_QUOTA_<PLAN>_<ACTION>`, e.g. `ARCHITECT_QUOTA_FREE_GENERATE=5`.
 * Unset or malformed values keep the default rather than silently granting zero.
 */
export function quotasFromEnv(env: NodeJS.ProcessEnv = process.env): QuotaTable {
  const table = Object.fromEntries(
    PLANS.map((plan) => [plan, { ...DEFAULT_QUOTAS[plan] }]),
  ) as QuotaTable;
  for (const plan of PLANS) {
    for (const action of QUOTA_ACTIONS) {
      const parsed = quantity(env[`ARCHITECT_QUOTA_${plan.toUpperCase()}_${action.toUpperCase()}`]);
      if (parsed !== undefined) table[plan][action] = parsed;
    }
  }
  return table;
}

export type GateReason =
  | "quota_exhausted"
  | "credits_exhausted"
  | "plan_required"
  | "unauthenticated";

export interface GateAllowed {
  ok: true;
  /** Set only when the call is paid from credits after the monthly quota ran out. */
  via?: "quota" | "credit";
  action?: QuotaAction;
  operation?: "generate" | "chat" | "reverse";
  creditsSpent?: number;
  creditBalance?: number;
}

export interface GateDenied {
  ok: false;
  reason: GateReason;
  tool: ToolName;
  plan?: Plan;
  action?: QuotaAction;
  /** The plan's monthly allowance for the action. */
  limit?: number;
  /** Calls already counted this month (plus reservations made by this process). */
  used?: number;
  /** ISO instant when the monthly counter resets (first of the next UTC month). */
  resetsAt?: string;
  checkoutUrl?: string;
  upgrade?: Plan;
}

export type GateDecision = GateAllowed | GateDenied;

/**
 * The quota decision, as a pure function of the numbers the gate already has.
 *
 * `createGate` computes `limit` and `used` (and keeps its reservation memo) and
 * calls this, so the boundary at N-1, N and N+1 has exactly one implementation
 * and can be tested for every plan without a store.
 */
export interface QuotaDecisionInput {
  tool: ToolName;
  /** Already validated: an unknown plan is refused before this point. */
  plan: Plan;
  action: QuotaAction;
  limit: number;
  used: number;
  now: number;
  checkoutUrl?: string;
}

export function evaluateQuota(input: QuotaDecisionInput): GateDecision {
  const deny = (reason: "quota_exhausted" | "plan_required"): GateDenied => ({
    ok: false,
    reason,
    tool: input.tool,
    plan: input.plan,
    action: input.action,
    limit: input.limit,
    used: input.used,
    resetsAt: periodEnd(input.now).toISOString(),
    upgrade: upgradeFor(input.plan),
    ...(input.checkoutUrl ? { checkoutUrl: input.checkoutUrl } : {}),
  });

  // A zero allowance is a plan boundary, not a used-up quota.
  if (input.limit <= 0) return deny("plan_required");
  if (input.used >= input.limit) return deny("quota_exhausted");
  return { ok: true };
}

/**
 * The next plan a client should buy, from the plan order.
 *
 * `business` is the top plan, so it upgrades to itself: a 402 there is a quota
 * problem, not a plan problem.
 */
export function upgradeFor(plan: Plan): Plan {
  const index = PLANS.indexOf(plan);
  return PLANS[Math.min(index + 1, PLANS.length - 1)];
}

/** First instant of the current UTC month; quota is calendar-month based. */
export function periodStart(now: number): Date {
  const date = new Date(now);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

/** First instant of the next UTC month: when the counter a refusal reports resets. */
export function periodEnd(now: number): Date {
  const date = new Date(now);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
}

/** The `402` body both surfaces agree on (`docs/mcp.md` documents the MCP twin). */
export function paymentRequiredBody(decision: GateDenied): Record<string, unknown> {
  return {
    code: "payment_required",
    reason: decision.reason,
    ...(decision.plan ? { plan: decision.plan } : {}),
    ...(decision.action ? { action: decision.action } : {}),
    ...(decision.limit !== undefined ? { limit: decision.limit } : {}),
    ...(decision.used !== undefined ? { used: decision.used } : {}),
    ...(decision.resetsAt ? { resetsAt: decision.resetsAt } : {}),
    ...(decision.upgrade ? { upgrade: decision.upgrade } : {}),
    ...(decision.checkoutUrl ? { checkoutUrl: decision.checkoutUrl, upgradeUrl: decision.checkoutUrl } : {}),
  };
}

export function gateMessage(decision: GateDenied): string {
  switch (decision.reason) {
    case "unauthenticated":
      return "Sign in to use this tool.";
    case "plan_required":
      return "This tool needs a paid plan.";
    case "quota_exhausted":
      return decision.limit !== undefined
        ? `The monthly allowance of ${decision.limit} calls is used up.`
        : "The monthly allowance is used up.";
    case "credits_exhausted":
      return "The monthly allowance and the credit balance are used up.";
  }
}
