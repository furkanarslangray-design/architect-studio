/**
 * `POST /api/webhooks/polar`.
 *
 * The route hands the **raw** body here: a signature over re-serialized JSON
 * fails for reasons that are impossible to debug. Order of work matters and is
 * the contract:
 *
 * 1. verify the signature (any failure is one opaque `invalid_signature`);
 * 2. record the delivery id — a replay returns 200 and changes nothing;
 * 3. resolve the tenant from the customer's `externalId`;
 * 4. apply the transition table to `users`;
 * 5. answer 200 immediately, with no vendor round-trip in the handler.
 */

import type { BillingStore, Plan, UserBillingState } from "@architect-studio/db";

import { nextPlanState, productMapFromEnv, type PlanState, type ProductMap } from "./plans";

/** The slice of the SDK used here; see `loadValidateEvent`. */
type ValidateEvent = (
  body: string,
  headers: Record<string, string>,
  secret: string,
) => Promise<PolarEvent>;

interface PolarEvent {
  id?: string;
  type: string;
  data?: {
    id?: string;
    productId?: string | null;
    currentPeriodEnd?: string | null;
    cancelAtPeriodEnd?: boolean;
    customer?: { externalId?: string | null; metadata?: Record<string, unknown> | null } | null;
    metadata?: Record<string, unknown> | null;
  };
}

/**
 * The SDK publishes `validateEvent` from its versioned entry point, which Node
 * resolves through the package's `exports` map — something TypeScript's node10
 * module resolution cannot see. `require` keeps the runtime honest and the type
 * above keeps the surface small.
 */
function loadValidateEvent(): ValidateEvent {
  const sdk = require("@polar-sh/sdk/2026-10") as {
    validateEvent?: ValidateEvent;
    webhooks?: { validateEvent?: ValidateEvent };
  };
  const validate = sdk.webhooks?.validateEvent ?? sdk.validateEvent;
  if (!validate) throw new Error("@polar-sh/sdk does not expose validateEvent.");
  return validate;
}

export interface WebhookResponse {
  status: number;
  body: Record<string, unknown>;
}

export interface PolarWebhookHandler {
  handle(raw: string, headers: Record<string, string | string[] | undefined>): Promise<WebhookResponse>;
}

export interface PolarWebhookOptions {
  store: BillingStore;
  /** `POLAR_WEBHOOK_SECRET`; an empty secret disables the route upstream. */
  secret: string;
  products?: ProductMap;
}

/** One shape for every verification failure: never say which check failed. */
function invalidSignature(): WebhookResponse {
  return { status: 400, body: { error: "Invalid signature", code: "invalid_signature" } };
}

function flattenHeaders(headers: Record<string, string | string[] | undefined>): Record<string, string> {
  const flat: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === "string") flat[key.toLowerCase()] = value;
    else if (Array.isArray(value) && typeof value[0] === "string") flat[key.toLowerCase()] = value[0];
  }
  return flat;
}

function parseEvent(raw: string): PolarEvent {
  const parsed = JSON.parse(raw) as PolarEvent;
  if (!parsed || typeof parsed !== "object" || typeof parsed.type !== "string") {
    throw new Error("Webhook payload has no event type.");
  }
  return parsed;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Polar carries our user id as the customer's `externalId`. */
function tenantOf(event: PolarEvent): string | undefined {
  const customer = event.data?.customer;
  for (const candidate of [
    customer?.externalId,
    customer?.metadata?.user_id,
    event.data?.metadata?.user_id,
  ]) {
    const value = stringOrNull(candidate);
    if (value) return value;
  }
  return undefined;
}

export function createPolarWebhookHandler(options: PolarWebhookOptions): PolarWebhookHandler {
  const validate = loadValidateEvent();
  const products = options.products ?? productMapFromEnv();
  if (!options.secret) throw new Error("The Polar webhook handler needs a secret.");

  return {
    async handle(raw, headers) {
      const flat = flattenHeaders(headers);

      let event: PolarEvent;
      try {
        event = await validate(raw, flat, options.secret);
      } catch (error) {
        const name = error instanceof Error ? error.name : "";
        // The signature is checked before the type, so an event we do not model
        // is still authentic and still gets recorded (and deduped).
        if (name !== "PolarWebhookUnknownTypeError") return invalidSignature();
        try {
          event = parseEvent(raw);
        } catch {
          return { status: 400, body: { error: "Invalid payload", code: "invalid_payload" } };
        }
      }

      const eventId = stringOrNull(event.id) ?? stringOrNull(flat["webhook-id"]);
      if (!eventId) return { status: 400, body: { error: "Missing event id", code: "invalid_payload" } };

      const fresh = await options.store.recordEvent({ id: eventId, type: event.type });
      if (!fresh) {
        return { status: 200, body: { received: true, duplicate: true, applied: false } };
      }

      const userId = tenantOf(event);
      if (!userId) return { status: 200, body: { received: true, applied: false } };

      const current: UserBillingState | undefined = await options.store.getPlan(userId);
      if (!current) return { status: 200, body: { received: true, applied: false } };

      const next: PlanState | undefined = nextPlanState(
        {
          type: event.type,
          productId: event.data?.productId ?? null,
          currentPeriodEnd: stringOrNull(event.data?.currentPeriodEnd),
          cancelAtPeriodEnd: event.data?.cancelAtPeriodEnd === true,
        },
        current,
        products,
      );
      if (!next) return { status: 200, body: { received: true, applied: false } };

      await options.store.setPlan({ userId, ...next });
      const plan: Plan = next.plan;
      return { status: 200, body: { received: true, applied: true, plan } };
    },
  };
}
