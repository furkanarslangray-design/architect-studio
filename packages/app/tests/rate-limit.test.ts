import type { IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";

import { afterEach, describe, expect, it, vi } from "vitest";

import { createMemoryBillingStore } from "@architect-studio/billing";

import { createBillingFromEnv } from "../src/billing";
import { HttpError, clientKey, enforceRateLimit } from "../src/http";
import { createServer } from "../src/server";
import { WEBHOOK_SECRET, signPolarWebhook } from "../../billing/tests/support/sign-webhook";

/**
 * S1: a sliding window, counted per address and per API key. The fixed window
 * this replaces admitted twice the limit around a clock tick.
 */
describe("sliding-window rate limit", () => {
  it("refuses the eleventh request in a minute and names the wait", () => {
    const buckets = new Map<string, number[]>();
    const start = 1_000_000;
    for (let i = 0; i < 10; i += 1) enforceRateLimit(buckets, 10, "ip:1", start + i * 1_000);

    try {
      enforceRateLimit(buckets, 10, "ip:1", start + 10_000);
      throw new Error("the eleventh call was allowed");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError);
      const rate = error as HttpError;
      expect(rate.status).toBe(429);
      expect(Number(rate.headers["Retry-After"])).toBeGreaterThan(0);
      expect(Number(rate.headers["Retry-After"])).toBeLessThanOrEqual(60);
    }

    // The window slides: once the oldest call is a minute old, a slot is free.
    enforceRateLimit(buckets, 10, "ip:1", start + 61_000);
  });

  it("counts one key apart from the next, and one address apart from the next", () => {
    const buckets = new Map<string, number[]>();
    for (let i = 0; i < 2; i += 1) enforceRateLimit(buckets, 2, "ip:1:key-a", 0);
    // Another key behind the same address has its own window.
    enforceRateLimit(buckets, 2, "ip:1:key-b", 0);
    expect(() => enforceRateLimit(buckets, 2, "ip:1:key-a", 0)).toThrowError(HttpError);

    const request = (address: string, authorization?: string) =>
      ({
        socket: { remoteAddress: address },
        headers: authorization ? { authorization } : {},
      }) as unknown as IncomingMessage;
    expect(clientKey(request("127.0.0.1"))).toBe("127.0.0.1");
    expect(clientKey(request("127.0.0.1", "Bearer one"))).toBe(clientKey(request("127.0.0.1", "Bearer one")));
    expect(clientKey(request("127.0.0.1", "Bearer one"))).not.toBe(clientKey(request("127.0.0.1", "Bearer two")));
    // The token itself never becomes the key.
    expect(clientKey(request("127.0.0.1", "Bearer one"))).not.toContain("one");
  });
});

describe("rate limit over HTTP", () => {
  it("answers 429 with Retry-After on the eleventh webhook call from one address", async () => {
    const store = createMemoryBillingStore();
    const billing = createBillingFromEnv(
      { BILLING_ENABLED: "true", POLAR_WEBHOOK_SECRET: WEBHOOK_SECRET, POLAR_PRODUCT_PRO: "prod_pro" },
      { store },
    );
    const server = createServer({ rateLimitPerMinute: 10, billing });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    try {
      for (let i = 0; i < 10; i += 1) {
        const response = await fetch(`${baseUrl}/api/webhooks/polar`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        });
        expect(response.status).toBe(401);
      }
      const limited = await fetch(`${baseUrl}/api/webhooks/polar`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      expect(limited.status).toBe(429);
      expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
      expect(await limited.json()).toMatchObject({ code: "rate_limited" });
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  it("still accepts a valid signed event inside the window", async () => {
    const store = createMemoryBillingStore();
    store.seedUser("8a1c0f1e-6a2b-4c3d-9e4f-123456789abc");
    const billing = createBillingFromEnv(
      { BILLING_ENABLED: "true", POLAR_WEBHOOK_SECRET: WEBHOOK_SECRET, POLAR_PRODUCT_PRO: "prod_pro" },
      { store },
    );
    const server = createServer({ rateLimitPerMinute: 10, billing });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    try {
      const raw = JSON.stringify({
        id: "evt_rl_1",
        type: "subscription.active",
        data: {
          productId: "prod_pro",
          currentPeriodEnd: "2026-12-31T00:00:00.000Z",
          customer: { externalId: "8a1c0f1e-6a2b-4c3d-9e4f-123456789abc" },
        },
      });
      const response = await fetch(`${baseUrl}/api/webhooks/polar`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...signPolarWebhook({ secret: WEBHOOK_SECRET, id: "evt_rl_1", body: raw }),
        },
        body: raw,
      });
      expect(response.status).toBe(200);
      expect(store.get("8a1c0f1e-6a2b-4c3d-9e4f-123456789abc")?.plan).toBe("pro");
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });
});

/** A reverse proxy terminates TLS, so the socket address is the proxy's own. */
describe("client address behind a proxy", () => {
  afterEach(() => vi.unstubAllEnvs());

  // The left entry is client-supplied and spoofable; the trusted proxy appended
  // the real client address on the right.
  const proxied = {
    socket: { remoteAddress: "10.0.0.1" },
    headers: { "x-forwarded-for": "6.6.6.6, 203.0.113.9" },
  } as unknown as IncomingMessage;

  it("ignores the forwarded header unless the operator trusts a proxy", () => {
    vi.stubEnv("TRUST_PROXY", "");
    expect(clientKey(proxied)).toBe("10.0.0.1");
  });

  it("counts the caller's address when TRUST_PROXY=1", () => {
    vi.stubEnv("TRUST_PROXY", "1");
    expect(clientKey(proxied)).toBe("203.0.113.9");
  });
});
