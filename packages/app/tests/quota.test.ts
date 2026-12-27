import type { AddressInfo } from "node:net";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { describe, expect, it, vi } from "vitest";
import { createMeter, type MeterEvent } from "@architect-studio/billing";

import { createBillingFromEnv } from "../src/billing";
import { createMemoryAuthStore } from "../src/auth-store";
import { createServer } from "../src/server";

/**
 * Task 6 through both surfaces: the gate runs before the work, the quota counts
 * rows in the usage ledger, and a refusal is a `402` over HTTP while MCP gets a
 * `payment_required` tool result. Both servers are local, so the plan is the
 * default local one (`pro`); the quota is lowered through the environment
 * instead of inventing a plan.
 */
const CHECKOUT = "https://polar.sh/architect/checkout";
const IDEA = "postgres orders api with redis events";

async function start(env: NodeJS.ProcessEnv) {
  const billing = createBillingFromEnv({ ...env, POLAR_CHECKOUT_URL: CHECKOUT });
  const server = createServer({ rateLimitPerMinute: 0, billing });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    baseUrl,
    async stop() {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    },
  };
}

function generate(baseUrl: string): Promise<Response> {
  return fetch(`${baseUrl}/api/generate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ idea: IDEA, demo: true }),
  });
}

describe("entitlement gate", () => {
  it("allows one generate, then answers 402 payment_required on HTTP", async () => {
    const app = await start({ ARCHITECT_QUOTA_PRO_GENERATE: "1" });
    try {
      const first = await generate(app.baseUrl);
      expect(first.status).toBe(200);
      await first.arrayBuffer();

      const second = await generate(app.baseUrl);
      expect(second.status).toBe(402);
      expect(await second.json()).toMatchObject({
        code: "payment_required",
        reason: "credits_exhausted",
        plan: "pro",
        action: "generate",
        limit: 1,
        used: 1,
        upgrade: "team",
        checkoutUrl: CHECKOUT,
      });
    } finally {
      await app.stop();
    }
  }, 60_000);

  it("refuses a disabled tool over MCP with a payment_required result", async () => {
    const app = await start({ ARCHITECT_QUOTA_PRO_GENERATE: "0" });
    const client = new Client({ name: "quota-test", version: "1.0.0" });
    const transport = new StreamableHTTPClientTransport(new URL(`${app.baseUrl}/mcp`));
    await client.connect(transport);
    try {
      const blocked = await client.callTool({ name: "architect_generate", arguments: { idea: IDEA, demo: true } });
      expect(blocked.isError).toBe(true);
      expect(blocked.structuredContent).toMatchObject({
        code: "payment_required",
        reason: "plan_required",
        checkoutUrl: CHECKOUT,
      });

      // The unlimited tools still work on the same connection.
      const preview = await client.callTool({ name: "architect_preview", arguments: { idea: IDEA, demo: true } });
      expect(preview.isError).toBeFalsy();
    } finally {
      await client.close();
      await app.stop();
    }
  }, 60_000);

  it("answers 402 plan_required over HTTP when the plan disables the sandbox", async () => {
    const app = await start({ ARCHITECT_QUOTA_PRO_SANDBOX: "0" });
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
        checkoutUrl: CHECKOUT,
      });
    } finally {
      await app.stop();
    }
  }, 60_000);

  it("meters a successful call with the request id and survives a vendor failure", async () => {
    const batches: MeterEvent[][] = [];
    const meter = createMeter({
      ingest: async (events) => {
        batches.push(events);
        throw new Error("polar is down");
      },
      maxBatch: 1,
    });
    const server = createServer({
      rateLimitPerMinute: 0,
      billing: createBillingFromEnv({ POLAR_CHECKOUT_URL: CHECKOUT }, { meter }),
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const response = await fetch(`${baseUrl}/api/generate`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-request-id": "req_a1" },
        body: JSON.stringify({ idea: IDEA, demo: true }),
      });
      expect(response.status).toBe(200);
      await response.arrayBuffer();

      await vi.waitFor(() => expect(batches).toHaveLength(1));
      const [event] = batches[0];
      expect(event).toMatchObject({
        name: "architect.generate",
        metadata: { idempotencyKey: expect.stringMatching(/:req_a1$/) },
      });
      // `idempotencyKey` is exactly `${userId}:${requestId}`.
      expect(event.metadata.idempotencyKey).toBe(`${event.externalCustomerId}:req_a1`);
    } finally {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
      await meter.close();
    }
  }, 60_000);

  it("answers 401 before 402 when the bearer token is missing", async () => {
    // Authentication runs first: an anonymous caller must never learn a price.
    const server = createServer({
      rateLimitPerMinute: 0,
      billing: createBillingFromEnv({ ARCHITECT_QUOTA_PRO_GENERATE: "0", POLAR_CHECKOUT_URL: CHECKOUT }),
      auth: { issuerUrl: "https://auth.example.test", store: createMemoryAuthStore() },
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    try {
      const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const response = await generate(baseUrl);
      expect(response.status).toBe(401);
      expect(await response.json()).toMatchObject({ error: "Unauthorized", code: "unauthorized", requestId: expect.any(String) });
    } finally {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    }
  }, 30_000);
});
