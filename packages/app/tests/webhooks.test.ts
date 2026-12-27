import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMemoryBillingStore, type MemoryBillingStore } from "@architect-studio/billing";

import { signPolarWebhook, WEBHOOK_SECRET } from "../../billing/tests/support/sign-webhook";
import { createBillingFromEnv } from "../src/billing";
import { createServer } from "../src/server";

/**
 * The route as Polar sees it: a raw signed body, no bearer token. The store is
 * injected so the test never needs a database, but the signature check, the
 * dedupe and the transition all run for real.
 */
const USER = "8a1c0f1e-6a2b-4c3d-9e4f-123456789abc";
const PERIOD_END = "2026-12-31T00:00:00.000Z";

let server: Server;
let baseUrl = "";
let store: MemoryBillingStore;

function payload(type: string, id = "evt_http_1"): string {
  return JSON.stringify({
    id,
    type,
    data: {
      id: "sub_1",
      productId: "prod_pro",
      currentPeriodEnd: PERIOD_END,
      customer: { externalId: USER },
    },
  });
}

function post(raw: string, headers: Record<string, string>): Promise<Response> {
  return fetch(`${baseUrl}/api/webhooks/polar`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: raw,
  });
}

beforeAll(async () => {
  store = createMemoryBillingStore();
  store.seedUser(USER);
  const billing = createBillingFromEnv(
    {
      BILLING_ENABLED: "true",
      POLAR_WEBHOOK_SECRET: WEBHOOK_SECRET,
      POLAR_PRODUCT_PRO: "prod_pro",
      POLAR_PRODUCT_TEAM: "prod_team",
    },
    { store },
  );
  server = createServer({ rateLimitPerMinute: 0, billing });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

describe("POST /api/webhooks/polar", () => {
  it("applies a signed subscription without any bearer token", async () => {
    const raw = payload("subscription.active");
    const response = await post(raw, signPolarWebhook({ secret: WEBHOOK_SECRET, id: "evt_http_1", body: raw }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ received: true, applied: true, plan: "pro" });
    expect(store.get(USER)).toMatchObject({ plan: "pro", planPeriodEnd: PERIOD_END });
  });

  it("answers 401 invalid_signature when the headers or the secret are wrong", async () => {
    const raw = payload("subscription.canceled", "evt_http_bad");
    const unsigned = await post(raw, {});
    expect(unsigned.status).toBe(401);
    expect(await unsigned.json()).toMatchObject({ error: "Invalid signature", code: "invalid_signature", requestId: expect.any(String) });

    const tampered = await post(`${raw} `, signPolarWebhook({ secret: WEBHOOK_SECRET, id: "evt_http_bad", body: raw }));
    expect(tampered.status).toBe(401);
    expect(await tampered.json()).toMatchObject({ code: "invalid_signature" });
    expect(store.get(USER)?.cancelAtPeriodEnd).toBe(false);
  });

  it("replays idempotently: same delivery id, no second change", async () => {
    const raw = payload("subscription.active");
    const response = await post(raw, signPolarWebhook({ secret: WEBHOOK_SECRET, id: "evt_http_1", body: raw }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ received: true, duplicate: true, applied: false });
    expect(store.eventIds.filter((id) => id === "evt_http_1")).toHaveLength(1);
  });

  it("refuses a GET and a body larger than the limit", async () => {
    const get = await fetch(`${baseUrl}/api/webhooks/polar`);
    expect(get.status).toBe(405);

    const huge = JSON.stringify({
      id: "evt_big",
      type: "subscription.active",
      data: { pad: "x".repeat(300_000) },
    });
    const response = await post(huge, signPolarWebhook({ secret: WEBHOOK_SECRET, id: "evt_big", body: huge }));
    expect(response.status).toBe(413);
    expect(await response.json()).toMatchObject({ code: "payload_too_large" });
  });

  it("refuses every delivery while the payment path is off, before the signature", async () => {
    // The secret is configured, so only the master switch can close the route.
    const closedStore = createMemoryBillingStore();
    closedStore.seedUser(USER);
    const closed = createServer({
      rateLimitPerMinute: 0,
      billing: createBillingFromEnv(
        { POLAR_WEBHOOK_SECRET: WEBHOOK_SECRET, POLAR_PRODUCT_PRO: "prod_pro" },
        { store: closedStore },
      ),
    });
    await new Promise<void>((resolve) => closed.listen(0, "127.0.0.1", () => resolve()));
    const closedUrl = `http://127.0.0.1:${(closed.address() as AddressInfo).port}`;
    try {
      const raw = payload("subscription.active", "evt_http_closed");
      // Signed, correct and still refused: the signature is never even read.
      const response = await fetch(`${closedUrl}/api/webhooks/polar`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...signPolarWebhook({ secret: WEBHOOK_SECRET, id: "evt_http_closed", body: raw }),
        },
        body: raw,
      });
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({ error: "billing_disabled", code: "billing_disabled" });
      expect(closedStore.get(USER)?.plan).toBe("free");
    } finally {
      await new Promise<void>((resolve, reject) =>
        closed.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  it("answers 503 when no webhook secret is configured", async () => {
    const bare = createServer({ rateLimitPerMinute: 0 });
    await new Promise<void>((resolve) => bare.listen(0, "127.0.0.1", () => resolve()));
    const bareUrl = `http://127.0.0.1:${(bare.address() as AddressInfo).port}`;
    try {
      const raw = payload("subscription.active", "evt_http_bare");
      const response = await fetch(`${bareUrl}/api/webhooks/polar`, {
        method: "POST",
        headers: { "content-type": "application/json", ...signPolarWebhook({ secret: WEBHOOK_SECRET, id: "evt_http_bare", body: raw }) },
        body: raw,
      });
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({ code: "billing_disabled" });
    } finally {
      await new Promise<void>((resolve, reject) => bare.close((error) => (error ? reject(error) : resolve())));
    }
  });
});
