/**
 * `POST /api/webhooks/polar`.
 *
 * The route hands the **raw** body here: a signature over re-serialized JSON
 * fails for reasons that are impossible to debug. Order of work matters and is
 * the contract:
 *
 * 1. verify the signature with `timingSafeEqual` (any failure is one opaque
 *    `invalid_signature` and a `401`);
 * 2. record the delivery id and apply its plan change in one transaction — a
 *    replay returns 200 and changes nothing;
 * 3. resolve the tenant from the customer's `externalId`;
 * 4. apply the transition table to `users`;
 * 5. answer 200 immediately, with no vendor round-trip in the handler.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

import type { BillingStore, Plan, UserBillingState } from "@architect-studio/db";

import { nextPlanState, productMapFromEnv, type PlanState, type ProductMap } from "./plans";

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
  /** Injectable clock for the timestamp window; tests move it, not the process. */
  now?: () => number;
}

/** Polar accepts a delivery within this window of the header timestamp. */
export const WEBHOOK_TOLERANCE_SECONDS = 300;

/** One shape for every verification failure: never say which check failed. */
function invalidSignature(): WebhookResponse {
  return { status: 401, body: { error: "Invalid signature", code: "invalid_signature" } };
}

function flattenHeaders(headers: Record<string, string | string[] | undefined>): Record<string, string> {
  const flat: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === "string") flat[key.toLowerCase()] = value;
    else if (Array.isArray(value) && typeof value[0] === "string") flat[key.toLowerCase()] = value[0];
  }
  return flat;
}

/**
 * The signing key is the base64 part of the `whsec_…` secret, as the
 * standard-webhooks spec says. A secret without the prefix is used as raw bytes.
 */
function signingKey(secret: string): Buffer {
  return secret.startsWith("whsec_") ? Buffer.from(secret.slice("whsec_".length), "base64") : Buffer.from(secret, "utf8");
}

/**
 * `v1,` + base64(HMAC-SHA256(key, `${id}.${timestamp}.${body}`)). A header may
 * carry more than one signature; one match is enough, and every comparison is
 * constant time.
 */
export function verifyWebhookSignature(input: {
  raw: string;
  headers: Record<string, string>;
  secret: string;
  now?: number;
}): boolean {
  const id = input.headers["webhook-id"];
  const timestamp = input.headers["webhook-timestamp"];
  const header = input.headers["webhook-signature"];
  if (!id || !timestamp || !header) return false;

  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds)) return false;
  const nowSeconds = Math.floor((input.now ?? Date.now()) / 1000);
  if (Math.abs(nowSeconds - seconds) > WEBHOOK_TOLERANCE_SECONDS) return false;

  const expected = createHmac("sha256", signingKey(input.secret))
    .update(`${id}.${timestamp}.${input.raw}`)
    .digest();

  let matched = false;
  for (const part of header.split(" ")) {
    if (!part.startsWith("v1,")) continue;
    const provided = Buffer.from(part.slice(3), "base64");
    // Length is public; compare only equal-length buffers.
    if (provided.length === expected.length && timingSafeEqual(provided, expected)) matched = true;
  }
  return matched;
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
  const products = options.products ?? productMapFromEnv();
  const now = options.now ?? Date.now;
  if (!options.secret) throw new Error("The Polar webhook handler needs a secret.");

  return {
    async handle(raw, headers) {
      const flat = flattenHeaders(headers);

      if (!verifyWebhookSignature({ raw, headers: flat, secret: options.secret, now: now() })) {
        return invalidSignature();
      }

      let event: PolarEvent;
      try {
        event = parseEvent(raw);
      } catch {
        return { status: 400, body: { error: "Invalid payload", code: "invalid_payload" } };
      }

      const eventId = stringOrNull(event.id) ?? stringOrNull(flat["webhook-id"]);
      if (!eventId) return { status: 400, body: { error: "Missing event id", code: "invalid_payload" } };

      const userId = tenantOf(event);
      if (!userId) {
        // Still recorded: a signed event we cannot route must not be retried forever.
        const { fresh } = await options.store.applyWebhook({
          eventId,
          kind: event.type,
          outcome: "ignored",
        });
        return fresh
          ? { status: 200, body: { received: true, applied: false } }
          : { status: 200, body: { received: true, duplicate: true, applied: false } };
      }

      const current: UserBillingState | undefined = await options.store.getPlan(userId);
      if (!current) {
        const { fresh } = await options.store.applyWebhook({
          eventId,
          kind: event.type,
          outcome: "ignored",
        });
        return fresh
          ? { status: 200, body: { received: true, applied: false } }
          : { status: 200, body: { received: true, duplicate: true, applied: false } };
      }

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

      const outcome = !next ? "ignored" : event.type === "order.refunded" ? "refunded" : "applied";
      const result = await options.store.applyWebhook({
        eventId,
        kind: event.type,
        outcome,
        ...(next ? { nextPlan: { userId, ...next } } : {}),
      });

      if (!result.fresh) {
        return { status: 200, body: { received: true, duplicate: true, applied: false } };
      }
      if (!next) return { status: 200, body: { received: true, applied: false } };

      const plan: Plan = next.plan;
      return { status: 200, body: { received: true, applied: true, plan } };
    },
  };
}
