/**
 * Billing wiring for the server: the webhook handler, the entitlement gate and
 * the usage meter, all sharing one store.
 *
 * Four independent switches, on purpose:
 *
 * - `BILLING_ENABLED` is the master switch for the payment path, and it is off
 *   unless the operator opts in. While it is off no provider token is read, the
 *   webhook route is closed and the checkout route answers `503`. Plans, quotas
 *   and `402` are local and unaffected, so the app runs without a provider.
 * - `POLAR_WEBHOOK_SECRET` turns the webhook route on while billing is enabled.
 *   Without it the route answers `503 billing_disabled`, so an unconfigured
 *   deployment cannot accept unsigned subscription changes.
 * - `POLAR_ACCESS_TOKEN` turns vendor metering on. Without it the meter still
 *   queues and drops: quota is local, and nothing leaves the process.
 * - `DATABASE_URL` picks the store. Without it billing and usage live in memory,
 *   which is what development and the offline test suite use.
 */

import {
  BILLING_DISABLED_BODY,
  createGate,
  createMemoryBillingStore,
  createMeter,
  createPolarIngest,
  createPolarWebhookHandler,
  billingEnabled,
  gateMessage,
  hashDeviceId,
  paymentRequiredBody,
  productMapFromEnv,
  quotasFromEnv,
  type GateDecision,
  type GateOptions,
  type Meter,
  type PlanQuotas,
  type PolarWebhookHandler,
  type ToolName,
} from "@architect-studio/billing";
import { createPostgresBillingStore, type BillingStore, type Plan } from "@architect-studio/db";
import type { StartTrialResult, TrialState } from "@architect-studio/db";

import { assertNoEphemeralFallback } from "./config";
import { logger } from "./logger";

export { MAX_DEVICE_ID_LENGTH } from "@architect-studio/billing";
export { BILLING_DISABLED_BODY, gateMessage, paymentRequiredBody };
export type { GateDecision, ToolName };

export interface BillingSetup {
  /**
   * `BILLING_ENABLED`: false keeps the whole payment path closed. Plans, quotas
   * and the `402` answer are local and keep working. Clients that do not set it
   * get the safe default, which is off.
   */
  enabled: boolean;
  /** Absent when `POLAR_WEBHOOK_SECRET` is not set or billing is disabled. */
  handle?: PolarWebhookHandler["handle"];
  /**
   * The provider's hosted checkout page. Absent when `POLAR_CHECKOUT_URL` is not
   * set; the checkout route then answers 503 instead of sending a dead link.
   */
  checkoutUrl?: string;
  authorize(
    who: { userId?: string; plan?: Plan; requestId?: string },
    tool: ToolName,
  ): Promise<GateDecision>;
  /** Call only after a tool succeeded. */
  record(userId: string, tool: ToolName, meta?: Record<string, unknown>): Promise<void>;
  /** Current credit balance; credits are spent only after the monthly quota. */
  credits(userId: string): Promise<number>;
  /** Usage rows for one tool since `since`, used by the quota summary endpoint. */
  countUsage(userId: string, tool: string, since: Date): Promise<number>;
  /** One grouped count per tool since `since`; `/api/quota` makes three of these calls. */
  countUsageByTool(userId: string, tools: readonly string[], since: Date): Promise<Record<string, number>>;
  /**
   * The plan that applies right now. An expired trial is downgraded to `free`
   * on read — no cron, and data is untouched because only the plan changes.
   */
  planFor(userId: string, fallback?: Plan): Promise<Plan>;
  /** `undefined` when the account is unknown; `endsAt: null` means never claimed. */
  trial(userId: string): Promise<TrialState | undefined>;
  /**
   * `deviceId` is the client-chosen fingerprint, hashed here before it reaches
   * the store; the raw value is never persisted or logged.
   */
  startTrial(userId: string, email?: string | null, deviceId?: string | null): Promise<StartTrialResult>;
  /** The monthly allowance a plan gets, exactly as the gate enforces it. */
  quotas(plan: Plan): PlanQuotas;
  /** The clock the trial is measured against; injectable for tests. */
  now(): number;
  close(): Promise<void>;
}

export interface BillingFromEnvOptions {
  /** Overrides the store (tests, embedding); the Postgres store is the default. */
  store?: BillingStore;
  /** App-role connection; the server passes `APP_DATABASE_URL`. */
  connectionString?: string;
  /** Overrides the meter, e.g. a test that asserts what was queued. */
  meter?: Meter;
  /** Overrides the quota table; production reads it from the environment. */
  quotas?: GateOptions["quotas"];
  /** Injectable clock so the trial suite can expire a trial without waiting. */
  now?: () => number;
}

/** Card-less pro trial: two weeks, claimed once per account and per email. */
export const TRIAL_DAYS = 14;

export function createBillingFromEnv(
  env: NodeJS.ProcessEnv = process.env,
  options: BillingFromEnvOptions = {},
): BillingSetup {
  const connectionString =
    options.connectionString?.trim() || env.APP_DATABASE_URL?.trim() || env.DATABASE_URL?.trim();
  let store: BillingStore;
  if (options.store) {
    store = options.store;
  } else if (connectionString) {
    store = createPostgresBillingStore({ connectionString });
  } else {
    // Plans and the usage ledger are money: in production they may not be
    // thrown away on the next restart unless the operator opted in.
    assertNoEphemeralFallback(env, "billing store", "APP_DATABASE_URL");
    store = createMemoryBillingStore();
  }

  // The master switch: while it is off, no provider variable is read at all.
  const enabled = billingEnabled(env);
  const accessToken = enabled ? env.POLAR_ACCESS_TOKEN?.trim() : undefined;
  const meter =
    options.meter ??
    createMeter(
      accessToken
        ? {
            ingest: createPolarIngest(accessToken),
            onError: (error) => logger.warn({ err: error, code: "polar_meter_flush_failed" }, "polar meter flush failed"),
          }
        : {},
    );

  const quotas = options.quotas ?? quotasFromEnv(env);
  // The upgrade link stays env-driven and local: it is only carried in `402`
  // bodies, and the checkout route is what refuses to hand it out when billing
  // is off. Keeping it here leaves the `402` shape unchanged.
  const checkoutUrl = env.POLAR_CHECKOUT_URL?.trim() || undefined;
  const gate = createGate({ store, meter, quotas, checkoutUrl });

  const now = options.now ?? Date.now;

  // No secret, or the master switch off: the route must have no handler to run,
  // so a disabled deployment can never verify or apply a delivery.
  const secret = enabled ? env.POLAR_WEBHOOK_SECRET?.trim() : undefined;
  const handler = secret
    ? createPolarWebhookHandler({ store, secret, products: productMapFromEnv(env) })
    : undefined;

  return {
    enabled,
    handle: handler?.handle,
    checkoutUrl,
    authorize: async (who, tool) => {
      const decision = await gate.authorize(who, tool);
      if (decision.ok && decision.via === "credit") {
        // One structured line per credit spend; the request id ties it to the
        // usage row and the Polar idempotency key.
        logger.info(
          {
            event: "credit_spend",
            userId: who.userId,
            tool,
            action: decision.action,
            operation: decision.operation,
            creditsSpent: decision.creditsSpent,
            creditBalance: decision.creditBalance,
            requestId: who.requestId ?? null,
          },
          "credits spent",
        );
      }
      return decision;
    },
    record: (userId, tool, meta) => gate.record(userId, tool, meta),
    credits: (userId) => store.creditBalance(userId),
    countUsage: (userId, tool, since) => store.countUsage(userId, tool, since),
    countUsageByTool: (userId, tools, since) => store.countUsageByTool(userId, tools, since),
    planFor: async (userId, fallback = "free") => {
      try {
        const state = await store.getPlan(userId);
        if (!state) return fallback;
        const trial = await store.getTrial(userId);
        const expired = trial?.endsAt ? Date.parse(trial.endsAt) <= now() : false;
        if (state.plan !== "free" && expired) {
          await store.setPlan({ ...state, plan: "free", planPeriodEnd: null });
          return "free";
        }
        return state.plan;
      } catch {
        return fallback;
      }
    },
    trial: (userId) => store.getTrial(userId),
    startTrial: (userId, email, deviceId) =>
      store.startTrial({
        userId,
        email,
        days: TRIAL_DAYS,
        now: new Date(now()),
        deviceHash: deviceId ? hashDeviceId(deviceId, env.API_KEY_PEPPER) : null,
      }),
    quotas: (plan) => quotas[plan],
    now,
    close: async () => {
      // Meter first: a pending batch still has a pool to write through.
      await meter.close();
      await store.close();
    },
  };
}
