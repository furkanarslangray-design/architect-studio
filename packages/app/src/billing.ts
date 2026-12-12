/**
 * Billing wiring for the server: the webhook handler, the entitlement gate and
 * the usage meter, all sharing one store.
 *
 * Three independent switches, on purpose:
 *
 * - `POLAR_WEBHOOK_SECRET` turns the webhook route on. Without it the route
 *   answers `503 billing_disabled`, so an unconfigured deployment cannot accept
 *   unsigned subscription changes.
 * - `POLAR_ACCESS_TOKEN` turns vendor metering on. Without it the meter still
 *   queues and drops: quota is local, and nothing leaves the process.
 * - `DATABASE_URL` picks the store. Without it billing and usage live in memory,
 *   which is what development and the offline test suite use.
 */

import {
  createGate,
  createMemoryBillingStore,
  createMeter,
  createPolarIngest,
  createPolarWebhookHandler,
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

export { MAX_DEVICE_ID_LENGTH } from "@architect-studio/billing";
export { gateMessage, paymentRequiredBody };
export type { GateDecision, ToolName };

export interface BillingSetup {
  /** Absent when `POLAR_WEBHOOK_SECRET` is not set; the route then answers 503. */
  handle?: PolarWebhookHandler["handle"];
  authorize(who: { userId?: string; plan?: Plan }, tool: ToolName): Promise<GateDecision>;
  /** Call only after a tool succeeded. */
  record(userId: string, tool: ToolName, meta?: Record<string, unknown>): Promise<void>;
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

  const accessToken = env.POLAR_ACCESS_TOKEN?.trim();
  const meter =
    options.meter ??
    createMeter(
      accessToken
        ? { ingest: createPolarIngest(accessToken), onError: (error) => console.warn("polar meter flush failed:", error) }
        : {},
    );

  const quotas = options.quotas ?? quotasFromEnv(env);
  const gate = createGate({
    store,
    meter,
    quotas,
    checkoutUrl: env.POLAR_CHECKOUT_URL?.trim() || undefined,
  });

  const now = options.now ?? Date.now;

  const secret = env.POLAR_WEBHOOK_SECRET?.trim();
  const handler = secret
    ? createPolarWebhookHandler({ store, secret, products: productMapFromEnv(env) })
    : undefined;

  return {
    handle: handler?.handle,
    authorize: (who, tool) => gate.authorize(who, tool),
    record: (userId, tool, meta) => gate.record(userId, tool, meta),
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
