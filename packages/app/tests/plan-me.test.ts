import { describe, expect, it } from "vitest";

import { PLANS } from "@architect-studio/db";
import { DEFAULT_QUOTAS } from "@architect-studio/billing";

import { createBillingFromEnv } from "../src/billing";
import { createMemoryBillingStore } from "@architect-studio/billing";
import { LOCAL_USER_ID } from "../src/auth";
import { createServer } from "../src/server";
import type { AddressInfo } from "node:net";

const IDEA = "postgres orders api with redis events";

/**
 * `/api/me` is the only path the interface uses to learn the quota, so it must
 * report the same table for every plan that the gate enforces.
 */
async function start(env: NodeJS.ProcessEnv, store = createMemoryBillingStore()) {
  const billing = createBillingFromEnv(env, { store });
  const server = createServer({ rateLimitPerMinute: 0, billing });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    baseUrl,
    store,
    billing,
    async stop() {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    },
  };
}

describe("GET /api/me for five plans", () => {
  it("returns the plan and the DEFAULT_QUOTAS row the gate enforces", async () => {
    const app = await start({});
    try {
      for (const plan of PLANS) {
        app.store.seedUser(LOCAL_USER_ID, plan);
        const response = await fetch(`${app.baseUrl}/api/me`);
        expect(response.status).toBe(200);
        const body = (await response.json()) as {
          user: { id: string; plan: string };
          quotas: Record<string, number>;
          trial: { endsAt: string | null; active: boolean };
        };
        expect(body.user.plan).toBe(plan);
        expect(body.quotas).toEqual(DEFAULT_QUOTAS[plan]);
        expect(body.trial).toEqual({ endsAt: null, active: false });
      }
    } finally {
      await app.stop();
    }
  }, 60_000);

  it("refuses a write at the limit with 402 naming the plan and the one above it", async () => {
    const app = await start({ ARCHITECT_QUOTA_STARTUP_GENERATE: "1" });
    try {
      // The env override is what the route enforces, so /api/me reports it too.
      app.store.seedUser(LOCAL_USER_ID, "startup");
      const me = (await (await fetch(`${app.baseUrl}/api/me`)).json()) as { quotas: { generate: number } };
      expect(me.quotas.generate).toBe(1);

      const generate = () =>
        fetch(`${app.baseUrl}/api/generate`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ idea: IDEA, demo: true }),
        });

      const first = await generate();
      expect(first.status).toBe(200);
      await first.arrayBuffer();

      const second = await generate();
      expect(second.status).toBe(402);
      expect(await second.json()).toMatchObject({
        error: expect.any(String),
        code: "payment_required",
        reason: "credits_exhausted",
        plan: "startup",
        action: "generate",
        limit: 1,
        used: 1,
        upgrade: "business",
        resetsAt: expect.any(String),
      });
    } finally {
      await app.stop();
    }
  }, 60_000);
});
