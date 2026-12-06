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
  paymentRequiredBody,
  productMapFromEnv,
  quotasFromEnv,
  type GateDecision,
  type GateOptions,
  type Meter,
  type PolarWebhookHandler,
  type ToolName,
} from "@architect-studio/billing";
import { createPostgresBillingStore, type BillingStore, type Plan } from "@architect-studio/db";

import { assertNoEphemeralFallback } from "./config";

export { gateMessage, paymentRequiredBody };
export type { GateDecision, ToolName };

export interface BillingSetup {
  /** Absent when `POLAR_WEBHOOK_SECRET` is not set; the route then answers 503. */
  handle?: PolarWebhookHandler["handle"];
  authorize(who: { userId?: string; plan?: Plan }, tool: ToolName): Promise<GateDecision>;
  /** Call only after a tool succeeded. */
  record(userId: string, tool: ToolName, meta?: Record<string, unknown>): Promise<void>;
  close(): Promise<void>;
}

export interface BillingFromEnvOptions {
  /** Overrides the store (tests, embedding); the Postgres store is the default. */
  store?: BillingStore;
  /** Overrides the meter, e.g. a test that asserts what was queued. */
  meter?: Meter;
  /** Overrides the quota table; production reads it from the environment. */
  quotas?: GateOptions["quotas"];
}

export function createBillingFromEnv(
  env: NodeJS.ProcessEnv = process.env,
  options: BillingFromEnvOptions = {},
): BillingSetup {
  const connectionString = env.DATABASE_URL?.trim();
  let store: BillingStore;
  if (options.store) {
    store = options.store;
  } else if (connectionString) {
    store = createPostgresBillingStore({ connectionString });
  } else {
    // Plans and the usage ledger are money: in production they may not be
    // thrown away on the next restart unless the operator opted in.
    assertNoEphemeralFallback(env, "billing store", "DATABASE_URL");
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

  const gate = createGate({
    store,
    meter,
    quotas: options.quotas ?? quotasFromEnv(env),
    checkoutUrl: env.POLAR_CHECKOUT_URL?.trim() || undefined,
  });

  const secret = env.POLAR_WEBHOOK_SECRET?.trim();
  const handler = secret
    ? createPolarWebhookHandler({ store, secret, products: productMapFromEnv(env) })
    : undefined;

  return {
    handle: handler?.handle,
    authorize: (who, tool) => gate.authorize(who, tool),
    record: (userId, tool, meta) => gate.record(userId, tool, meta),
    close: async () => {
      // Meter first: a pending batch still has a pool to write through.
      await meter.close();
      await store.close();
    },
  };
}
