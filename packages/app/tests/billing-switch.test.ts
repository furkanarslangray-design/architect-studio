import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import { describe, expect, it } from "vitest";

import { createBillingFromEnv } from "../src/billing";
import { createServer } from "../src/server";

/**
 * `BILLING_ENABLED` is the master switch for the payment path. Off is the
 * default, so every test here that expects a working checkout says so out loud.
 *
 * What must not change: plans, quotas and the `402` answer read the local plan
 * table, so a deployment with no payment provider still gates and still bills
 * against its own limits.
 */
const CHECKOUT = "https://polar.sh/architect/checkout";
const IDEA = "postgres orders api with redis events";

async function start(env: NodeJS.ProcessEnv) {
  const billing = createBillingFromEnv(env);
  const server: Server = createServer({ rateLimitPerMinute: 0, billing });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    baseUrl,
    async stop() {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    },
  };
}

function checkout(baseUrl: string): Promise<Response> {
  return fetch(`${baseUrl}/api/billing/checkout`, { method: "POST" });
}

describe("POST /api/billing/checkout", () => {
  it("answers 503 billing_disabled by default, even with a checkout URL configured", async () => {
    const app = await start({ POLAR_CHECKOUT_URL: CHECKOUT });
    try {
      const response = await checkout(app.baseUrl);
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({
        error: "billing_disabled",
        code: "billing_disabled",
      });
    } finally {
      await app.stop();
    }
  });

  it("answers 503 for an explicit false, which reads the same as unset", async () => {
    const app = await start({ BILLING_ENABLED: "false", POLAR_CHECKOUT_URL: CHECKOUT });
    try {
      expect((await checkout(app.baseUrl)).status).toBe(503);
    } finally {
      await app.stop();
    }
  });

  it("hands out the configured URL once billing is on", async () => {
    const app = await start({ BILLING_ENABLED: "true", POLAR_CHECKOUT_URL: CHECKOUT });
    try {
      const response = await checkout(app.baseUrl);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ checkoutUrl: CHECKOUT });
    } finally {
      await app.stop();
    }
  });

  it("answers 503 checkout_unavailable when billing is on and no URL is configured", async () => {
    const app = await start({ BILLING_ENABLED: "true" });
    try {
      const response = await checkout(app.baseUrl);
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({ code: "checkout_unavailable" });
    } finally {
      await app.stop();
    }
  });

  it("refuses a GET", async () => {
    const app = await start({ BILLING_ENABLED: "true", POLAR_CHECKOUT_URL: CHECKOUT });
    try {
      const response = await fetch(`${app.baseUrl}/api/billing/checkout`);
      expect(response.status).toBe(405);
    } finally {
      await app.stop();
    }
  });
});

describe("quota gate with the payment path off", () => {
  it("still answers 402 payment_required and still names the upgrade", async () => {
    // No provider token, no webhook secret and no BILLING_ENABLED: only local
    // plan limits. The quota is lowered through the env, not through billing.
    const app = await start({ ARCHITECT_QUOTA_PRO_SANDBOX: "0", POLAR_CHECKOUT_URL: CHECKOUT });
    try {
      const response = await fetch(`${app.baseUrl}/api/sandbox`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idea: IDEA, demo: true }),
      });
      expect(response.status).toBe(402);
      expect(await response.json()).toMatchObject({
        code: "payment_required",
        reason: "plan_required",
        plan: "pro",
        action: "sandbox",
        limit: 0,
        upgrade: "team",
      });
    } finally {
      await app.stop();
    }
  }, 60_000);

  it("does not gate a call the plan allows", async () => {
    const app = await start({});
    try {
      const response = await fetch(`${app.baseUrl}/api/preview`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idea: IDEA, demo: true }),
      });
      expect(response.status).toBe(200);
      await response.arrayBuffer();
    } finally {
      await app.stop();
    }
  }, 60_000);
});
