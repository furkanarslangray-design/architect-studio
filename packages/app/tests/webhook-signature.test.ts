import { describe, expect, it } from "vitest";

import { createMemoryBillingStore } from "@architect-studio/billing";

import { createPolarWebhookHandler, verifyWebhookSignature } from "../../billing/src/webhooks";
import { OTHER_SECRET, WEBHOOK_SECRET, signPolarWebhook } from "../../billing/tests/support/sign-webhook";

/**
 * S1: the webhook is the door money comes through. These tests call the real
 * handler with the real HMAC helper; the memory store stands in for Postgres
 * only, so the signature check, the state table and the replay answer run as
 * they do in production.
 */
const USER = "8a1c0f1e-6a2b-4c3d-9e4f-123456789abc";
const PERIOD_END = "2026-12-31T00:00:00.000Z";
const products = { pro: "prod_pro", team: "prod_team" };

function setup() {
  const store = createMemoryBillingStore();
  store.seedUser(USER);
  const handler = createPolarWebhookHandler({ store, secret: WEBHOOK_SECRET, products });
  return { store, handler };
}

function body(type: string, id = "evt_paid_1", data: Record<string, unknown> = {}): string {
  return JSON.stringify({
    id,
    type,
    data: {
      id: "sub_1",
      productId: "prod_pro",
      currentPeriodEnd: PERIOD_END,
      customer: { externalId: USER },
      ...data,
    },
  });
}

function signed(raw: string, id = "evt_paid_1", secret = WEBHOOK_SECRET, timestamp?: number) {
  return signPolarWebhook({ secret, id, body: raw, timestamp });
}

describe("webhook signature", () => {
  it("accepts a valid signature and credits the paid plan once", async () => {
    const { store, handler } = setup();
    const raw = body("subscription.active");
    const result = await handler.handle(raw, signed(raw));

    expect(result).toEqual({ status: 200, body: { received: true, applied: true, plan: "pro" } });
    expect(store.get(USER)).toMatchObject({ plan: "pro", planPeriodEnd: PERIOD_END });
    expect(store.eventIds).toEqual(["evt_paid_1"]);
  });

  it("answers 200 on a replay and changes nothing a second time", async () => {
    const { store, handler } = setup();
    const raw = body("subscription.active");
    await handler.handle(raw, signed(raw));

    const replay = await handler.handle(raw, signed(raw));
    expect(replay).toEqual({ status: 200, body: { received: true, duplicate: true, applied: false } });
    expect(store.eventIds).toEqual(["evt_paid_1"]);
  });

  it("refuses a missing, wrong or tampered signature with 401 and no change", async () => {
    const { store, handler } = setup();
    const raw = body("subscription.active");

    const unsigned = await handler.handle(raw, {});
    expect(unsigned.status).toBe(401);
    expect(unsigned.body.code).toBe("invalid_signature");

    const missingHeader = await handler.handle(raw, { "webhook-id": "evt_paid_1" });
    expect(missingHeader.status).toBe(401);

    const tampered = await handler.handle(raw.replace("prod_pro", "prod_team"), signed(raw));
    expect(tampered.status).toBe(401);

    const wrongSecret = await handler.handle(
      raw,
      signPolarWebhook({ secret: OTHER_SECRET, id: "evt_paid_1", body: raw }),
    );
    expect(wrongSecret.status).toBe(401);

    const stale = await handler.handle(raw, signed(raw, "evt_paid_1", WEBHOOK_SECRET, 1_000_000_000));
    expect(stale.status).toBe(401);

    // Not one row, not one plan change.
    expect(store.eventIds).toEqual([]);
    expect(store.get(USER)?.plan).toBe("free");
  });

  it("verifies the standard-webhooks header with a constant-time compare", () => {
    const raw = body("subscription.active");
    const headers = signed(raw);
    expect(verifyWebhookSignature({ raw, headers, secret: WEBHOOK_SECRET })).toBe(true);
    expect(verifyWebhookSignature({ raw: `${raw} `, headers, secret: WEBHOOK_SECRET })).toBe(false);
    expect(
      verifyWebhookSignature({ raw, headers, secret: WEBHOOK_SECRET, now: 1_000_000_000_000 }),
    ).toBe(false);
  });

  it("does not credit twice when a refund follows a cancellation", async () => {
    const { store, handler } = setup();
    const send = async (type: string, id: string) => {
      const raw = body(type, id);
      const result = await handler.handle(raw, signed(raw, id));
      expect(result.status).toBe(200);
      return result;
    };

    await send("subscription.active", "evt_active");
    expect(store.get(USER)?.plan).toBe("pro");

    await send("subscription.canceled", "evt_canceled");
    expect(store.get(USER)).toMatchObject({ plan: "pro", cancelAtPeriodEnd: true });

    const refunded = await send("order.refunded", "evt_refund");
    expect(refunded.body).toMatchObject({ applied: true, plan: "free" });
    expect(store.get(USER)?.plan).toBe("free");

    // The same refund again is a duplicate: the plan cannot fall twice.
    const raw = body("order.refunded", "evt_refund");
    const replay = await handler.handle(raw, signed(raw, "evt_refund"));
    expect(replay).toMatchObject({ status: 200, body: { duplicate: true, applied: false } });
    expect(store.get(USER)?.plan).toBe("free");
    expect(store.eventIds).toEqual(["evt_active", "evt_canceled", "evt_refund"]);
  });
});
