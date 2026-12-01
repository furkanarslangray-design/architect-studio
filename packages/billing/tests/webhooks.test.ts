import { describe, expect, it } from "vitest";

import { createMemoryBillingStore } from "../src/memory-store";
import { createPolarWebhookHandler } from "../src/webhooks";
import { OTHER_SECRET, WEBHOOK_SECRET, signPolarWebhook } from "./support/sign-webhook";

const USER = "8a1c0f1e-6a2b-4c3d-9e4f-123456789abc";
const OTHER_USER = "0f1e6a2b-4c3d-4e5f-8a9b-123456789abc";
const products = { pro: "prod_pro", team: "prod_team" };
const periodEnd = "2026-12-31T00:00:00.000Z";

function setup() {
  const store = createMemoryBillingStore();
  store.seedUser(USER);
  store.seedUser(OTHER_USER);
  const handler = createPolarWebhookHandler({ store, secret: WEBHOOK_SECRET, products });
  return { store, handler };
}

function body(type: string, options: { id?: string; data?: Record<string, unknown> } = {}): string {
  return JSON.stringify({
    id: options.id ?? "evt_1",
    type,
    data: {
      id: "sub_1",
      productId: "prod_pro",
      currentPeriodEnd: periodEnd,
      customer: { externalId: USER },
      ...options.data,
    },
  });
}

function signed(raw: string, id = "evt_1", secret = WEBHOOK_SECRET) {
  return signPolarWebhook({ secret, id, body: raw });
}

describe("polar webhook handler", () => {
  it("applies a verified subscription.active as pro", async () => {
    const { store, handler } = setup();
    const raw = body("subscription.active");
    const result = await handler.handle(raw, signed(raw));
    expect(result).toEqual({ status: 200, body: { received: true, applied: true, plan: "pro" } });
    expect(store.get(USER)).toMatchObject({ plan: "pro", planPeriodEnd: periodEnd, cancelAtPeriodEnd: false });
    expect(store.eventIds).toEqual(["evt_1"]);
  });

  it("rejects a tampered body, a missing header and the wrong secret", async () => {
    const { store, handler } = setup();
    const raw = body("subscription.active");
    const headers = signed(raw);

    const tampered = await handler.handle(raw.replace("prod_pro", "prod_team"), headers);
    expect(tampered).toEqual({ status: 400, body: { error: "Invalid signature", code: "invalid_signature" } });

    const missing = await handler.handle(raw, { "webhook-id": "evt_1" });
    expect(missing).toEqual({ status: 400, body: { error: "Invalid signature", code: "invalid_signature" } });

    const wrongSecret = await handler.handle(
      raw,
      signPolarWebhook({ secret: OTHER_SECRET, id: "evt_1", body: raw }),
    );
    expect(wrongSecret).toEqual({ status: 400, body: { error: "Invalid signature", code: "invalid_signature" } });

    // Nothing was recorded and nothing changed for any of them.
    expect(store.eventIds).toEqual([]);
    expect(store.get(USER)?.plan).toBe("free");
  });

  it("treats a replayed delivery id as a no-op", async () => {
    const { store, handler } = setup();
    const first = body("subscription.active");
    expect((await handler.handle(first, signed(first))).status).toBe(200);
    expect(store.get(USER)?.plan).toBe("pro");

    // The same delivery again, this time claiming a different product.
    const replay = body("subscription.active", { data: { productId: "prod_team" } });
    const second = await handler.handle(replay, signed(replay));
    expect(second).toEqual({ status: 200, body: { received: true, duplicate: true, applied: false } });
    expect(store.get(USER)?.plan).toBe("pro");
    expect(store.eventIds).toEqual(["evt_1"]);
  });

  it("walks active -> canceled -> revoked", async () => {
    const { store, handler } = setup();
    const send = async (type: string, id: string) => {
      const raw = body(type, { id });
      const result = await handler.handle(raw, signWebhook(raw, id));
      expect(result.status).toBe(200);
      return result;
    };

    await send("subscription.active", "evt_active");
    expect(store.get(USER)).toMatchObject({ plan: "pro", cancelAtPeriodEnd: false });

    const canceled = await send("subscription.canceled", "evt_canceled");
    expect(canceled.body).toMatchObject({ applied: true, plan: "pro" });
    expect(store.get(USER)).toMatchObject({ plan: "pro", cancelAtPeriodEnd: true });

    const revoked = await send("subscription.revoked", "evt_revoked");
    expect(revoked.body).toMatchObject({ applied: true, plan: "free" });
    expect(store.get(USER)).toEqual({ userId: USER, plan: "free", planPeriodEnd: null, cancelAtPeriodEnd: false });
  });

  it("records an unknown event type without changing a plan", async () => {
    const { store, handler } = setup();
    const raw = body("order.created", { id: "evt_order" });
    const result = await handler.handle(raw, signWebhook(raw, "evt_order"));
    expect(result).toEqual({ status: 200, body: { received: true, applied: false } });
    expect(store.get(USER)?.plan).toBe("free");
    expect(store.eventIds).toEqual(["evt_order"]);
  });

  it("ignores a delivery that names no tenant or an unknown one", async () => {
    const { store, handler } = setup();
    const anonymous = body("subscription.active", { id: "evt_anon", data: { customer: {} } });
    expect(await handler.handle(anonymous, signWebhook(anonymous, "evt_anon"))).toEqual({
      status: 200,
      body: { received: true, applied: false },
    });

    const stranger = body("subscription.active", {
      id: "evt_stranger",
      data: { customer: { externalId: "9f9f9f9f-1111-4222-8333-444455556666" } },
    });
    expect(await handler.handle(stranger, signWebhook(stranger, "evt_stranger"))).toEqual({
      status: 200,
      body: { received: true, applied: false },
    });
    expect(store.get(USER)?.plan).toBe("free");
  });
});

function signWebhook(raw: string, id: string) {
  return signPolarWebhook({ secret: WEBHOOK_SECRET, id, body: raw });
}
