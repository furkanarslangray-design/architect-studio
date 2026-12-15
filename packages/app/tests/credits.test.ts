import type { AddressInfo } from "node:net";

import { describe, expect, it, vi } from "vitest";
import { createMemoryBillingStore } from "@architect-studio/billing";

import { createBillingFromEnv } from "../src/billing";
import { logger } from "../src/logger";
import { createServer } from "../src/server";
import { LOCAL_USER_ID } from "../src/auth";

const IDEA = "postgres orders api with redis events";
const CHECKOUT = "https://polar.sh/architect/checkout";

async function start(env: NodeJS.ProcessEnv = {}) {
  const store = createMemoryBillingStore();
  store.seedUser(LOCAL_USER_ID);
  const billing = createBillingFromEnv({ ...env, POLAR_CHECKOUT_URL: CHECKOUT }, { store });
  const server = createServer({ rateLimitPerMinute: 0, billing });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    baseUrl,
    store,
    async stop() {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    },
  };
}

function generate(baseUrl: string, requestId: string): Promise<Response> {
  return fetch(`${baseUrl}/api/generate`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-request-id": requestId },
    body: JSON.stringify({ idea: IDEA, demo: true }),
  });
}

describe("credits HTTP surface", () => {
  it("returns the tenant's balance from GET /api/credits", async () => {
    const app = await start();
    try {
      const before = await fetch(`${app.baseUrl}/api/credits`);
      expect(before.status).toBe(200);
      expect(await before.json()).toEqual({ balance: 0 });

      await app.store.grantCredits({ userId: LOCAL_USER_ID, amount: 5 });
      const after = await fetch(`${app.baseUrl}/api/credits`);
      expect(await after.json()).toEqual({ balance: 5 });
    } finally {
      await app.stop();
    }
  });

  it("uses one credit after the quota, logs the spend, then returns 402 credits_exhausted", async () => {
    const app = await start({ ARCHITECT_QUOTA_FREE_GENERATE: "1" });
    const info = vi.spyOn(logger, "info");
    try {
      await app.store.grantCredits({ userId: LOCAL_USER_ID, amount: 2 });

      // First call: monthly quota.
      const first = await generate(app.baseUrl, "req_quota");
      expect(first.status).toBe(200);
      await first.arrayBuffer();
      expect((await (await fetch(`${app.baseUrl}/api/credits`)).json()) as { balance: number }).toEqual({ balance: 2 });

      // Second call: quota is full, so one credit is spent and logged.
      info.mockClear();
      const second = await generate(app.baseUrl, "req_credit_1");
      expect(second.status).toBe(200);
      await second.arrayBuffer();
      expect((await (await fetch(`${app.baseUrl}/api/credits`)).json()) as { balance: number }).toEqual({ balance: 1 });
      expect((await app.store.creditEntries(LOCAL_USER_ID))[0]).toMatchObject({
        delta: -1,
        reason: "spend",
        operation: "generate",
        requestId: "req_credit_1",
      });
      expect(info).toHaveBeenCalledWith(
        expect.objectContaining({
          event: "credit_spend",
          tool: "architect_generate",
          creditsSpent: 1,
          creditBalance: 1,
          requestId: "req_credit_1",
        }),
        "credits spent",
      );

      // Third call: last credit.
      const third = await generate(app.baseUrl, "req_credit_2");
      expect(third.status).toBe(200);
      await third.arrayBuffer();
      expect((await (await fetch(`${app.baseUrl}/api/credits`)).json()) as { balance: number }).toEqual({ balance: 0 });

      // Fourth call: quota and credits are both gone.
      const fourth = await generate(app.baseUrl, "req_credit_3");
      expect(fourth.status).toBe(402);
      expect(await fourth.json()).toMatchObject({
        error: expect.any(String),
        code: "payment_required",
        reason: "credits_exhausted",
        plan: "free",
        action: "generate",
        limit: 1,
        upgrade: "pro",
        checkoutUrl: CHECKOUT,
      });
    } finally {
      info.mockRestore();
      await app.stop();
    }
  }, 60_000);
});
