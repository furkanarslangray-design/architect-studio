import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { describe, expect, it } from "vitest";

import { createMemoryBillingStore, periodEnd, periodStart } from "@architect-studio/billing";

import { createMemoryAuthStore } from "../src/auth-store";
import { createBillingFromEnv } from "../src/billing";
import { LOCAL_USER_ID } from "../src/auth";
import { quotaResponseSchema } from "../src/contract";
import { createServer } from "../src/server";

async function listen(server: Server): Promise<{ baseUrl: string; stop: () => Promise<void> }> {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    baseUrl,
    stop: () =>
      new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  };
}

describe("GET /api/quota", () => {
  it("returns plan, monthly remaining, credits, reset date and daily/weekly usage", async () => {
    const now = Date.now();
    const store = createMemoryBillingStore();
    store.seedUser(LOCAL_USER_ID, "pro");
    await store.grantCredits({ userId: LOCAL_USER_ID, amount: 7 });
    await store.recordUsage({ userId: LOCAL_USER_ID, tool: "architect_generate" });
    await store.recordUsage({ userId: LOCAL_USER_ID, tool: "architect_generate" });
    await store.recordUsage({ userId: LOCAL_USER_ID, tool: "architect_chat" });
    const billing = createBillingFromEnv({}, { store, now: () => now });
    const server = createServer({ rateLimitPerMinute: 0, billing });
    const app = await listen(server);
    try {
      const response = await fetch(`${app.baseUrl}/api/quota`);
      expect(response.status).toBe(200);
      const body = quotaResponseSchema.parse(await response.json());
      expect(body.plan).toBe("pro");
      expect(body.period).toEqual({
        start: periodStart(now).toISOString(),
        end: periodEnd(now).toISOString(),
      });
      expect(body.resetsAt).toBe(periodEnd(now).toISOString());
      expect(body.quota).toEqual({
        generate: { limit: 2000, used: 2, remaining: 1998 },
        chat: { limit: 1000, used: 1, remaining: 999 },
        reverse: { limit: 200, used: 0, remaining: 200 },
        sandbox: { limit: 200, used: 0, remaining: 200 },
      });
      expect(body.credits).toEqual({ balance: 7 });
      expect(body.usage.daily.used).toBe(3);
      expect(body.usage.weekly.used).toBe(3);
      expect(Date.parse(body.usage.weekly.since)).toBeLessThan(Date.parse(body.usage.daily.since));
    } finally {
      await app.stop();
    }
  });

  it("returns 401 without authentication when auth is enabled", async () => {
    const server = createServer({
      rateLimitPerMinute: 0,
      auth: { issuerUrl: "https://auth.example.test", store: createMemoryAuthStore() },
    });
    const app = await listen(server);
    try {
      const response = await fetch(`${app.baseUrl}/api/quota`);
      expect(response.status).toBe(401);
      expect(await response.json()).toMatchObject({ error: "Unauthorized", code: "unauthorized", requestId: expect.any(String) });
    } finally {
      await app.stop();
    }
  });
});
