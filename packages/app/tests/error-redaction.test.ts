import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMemoryBillingStore } from "@architect-studio/billing";

import { createApiKeyRegistry } from "../src/api-keys";
import { createMemoryAuthStore } from "../src/auth-store";
import { createBillingFromEnv, type BillingSetup } from "../src/billing";
import { createServer } from "../src/server";

/**
 * Production error bodies carry the localized message and a code, never the
 * thrown message or a stack: the bundle is published, but internals are not.
 * Development keeps the detail because it is the whole point of a stack there.
 */
const ISSUER = "https://auth.example.test";
const userId = "44444444-4444-4444-8444-444444444444";

describe("production error redaction", () => {
  let server: Server;
  let baseUrl = "";
  let token = "";
  const previousNodeEnv = process.env.NODE_ENV;
  const previousEphemeral = process.env.ARCHITECT_ALLOW_EPHEMERAL_STATE;
  // The production boot guard requires these; none of them is exercised here.
  const required: Record<string, string> = {
    OAUTH_ISSUER_URL: ISSUER,
    GITHUB_CLIENT_ID: "test-client",
    GITHUB_CLIENT_SECRET: "test-secret",
    POLAR_ACCESS_TOKEN: "test-token",
    LLM_ALLOWED_HOSTS: "api.openai.com",
  };
  const previousRequired = Object.fromEntries(Object.keys(required).map((key) => [key, process.env[key]]));

  const auth = () => ({ authorization: `Bearer ${token}` });

  beforeAll(async () => {
    process.env.NODE_ENV = "production";
    process.env.ARCHITECT_ALLOW_EPHEMERAL_STATE = "1";
    Object.assign(process.env, required);

    const store = createMemoryBillingStore();
    store.seedUser(userId, "free");
    const billing: BillingSetup = {
      ...createBillingFromEnv({}, { store }),
      planFor: async () => {
        throw new Error("boom at /srv/app/packages/app/src/server.ts:42");
      },
    };

    const authStore = createMemoryAuthStore();
    await authStore.ensureUser(userId);
    token = (await createApiKeyRegistry({ store: authStore }).issue(userId, "redaction")).token;

    server = createServer({ rateLimitPerMinute: 0, billing, auth: { issuerUrl: ISSUER, store: authStore } });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    process.env.NODE_ENV = previousNodeEnv;
    if (previousEphemeral === undefined) delete process.env.ARCHITECT_ALLOW_EPHEMERAL_STATE;
    else process.env.ARCHITECT_ALLOW_EPHEMERAL_STATE = previousEphemeral;
    for (const [key, value] of Object.entries(previousRequired)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  });

  it("hides the detail and the stack while NODE_ENV=production", async () => {
    const response = await fetch(`${baseUrl}/api/me`, { headers: auth() });
    expect(response.status).toBe(500);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toMatchObject({ code: "internal_error" });
    expect(body.detail).toBeUndefined();
    expect(body.stack).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain("server.ts");
    expect(JSON.stringify(body)).not.toContain("boom");
  });

  it("keeps the detail outside production", async () => {
    process.env.NODE_ENV = "test";
    const response = await fetch(`${baseUrl}/api/me`, { headers: auth() });
    expect(response.status).toBe(500);
    const body = (await response.json()) as { code: string; detail?: string };
    expect(body.code).toBe("internal_error");
    expect(body.detail).toContain("boom");
  });
});
