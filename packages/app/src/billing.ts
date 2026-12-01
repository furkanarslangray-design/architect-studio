/**
 * Billing wiring: the webhook handler plus the store it writes to.
 *
 * `POLAR_WEBHOOK_SECRET` is the switch. Without it the route answers
 * `503 billing_disabled`, which keeps a local or self-hosted deployment from
 * accepting unsigned subscription changes. With it, the same `DATABASE_URL`
 * decision as the rest of the server applies: Postgres when set, memory
 * otherwise (development and tests).
 */

import { createPolarWebhookHandler, productMapFromEnv, type PolarWebhookHandler } from "@architect-studio/billing";
import { createMemoryBillingStore } from "@architect-studio/billing";
import { createPostgresBillingStore, type BillingStore } from "@architect-studio/db";

export interface BillingSetup {
  handle: PolarWebhookHandler["handle"];
  close(): Promise<void>;
}

export interface BillingFromEnvOptions {
  /** Overrides the store (tests, embedding); the Postgres store is the default. */
  store?: BillingStore;
}

export function createBillingFromEnv(
  env: NodeJS.ProcessEnv = process.env,
  options: BillingFromEnvOptions = {},
): BillingSetup | undefined {
  const secret = env.POLAR_WEBHOOK_SECRET?.trim();
  if (!secret) return undefined;

  const connectionString = env.DATABASE_URL?.trim();
  const store =
    options.store ??
    (connectionString ? createPostgresBillingStore({ connectionString }) : createMemoryBillingStore());

  const handler = createPolarWebhookHandler({ store, secret, products: productMapFromEnv(env) });
  return {
    handle: handler.handle,
    close: () => store.close(),
  };
}
