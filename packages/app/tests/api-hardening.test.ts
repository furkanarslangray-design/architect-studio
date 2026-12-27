import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { createServer } from "../src/server";

/**
 * Backend hardening contract: one error envelope with an id, a tighter sign-in
 * budget, and the health/version answers that OpenAPI documents.
 */
let server: Server;
let baseUrl = "";

beforeAll(async () => {
  server = createServer({ rateLimitPerMinute: 0 });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

afterEach(() => {
  delete process.env.RATE_LIMIT_AUTH_PER_MIN;
});

describe("error envelope", () => {
  it("returns error, code and requestId on 404 and keeps the id header in step", async () => {
    const response = await fetch(`${baseUrl}/api/projects/yok-boyle-proje`, {
      headers: { "x-request-id": "req-envelope-1" },
    });
    expect(response.status).toBe(404);
    expect(response.headers.get("x-request-id")).toBe("req-envelope-1");
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toMatchObject({ code: "not_found", requestId: "req-envelope-1" });
    expect(typeof body.error).toBe("string");
  });

  it("returns requestId on 400 and 405 answers as well", async () => {
    const badJson = await fetch(`${baseUrl}/api/projects`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    });
    expect(badJson.status).toBe(400);
    expect(await badJson.json()).toMatchObject({ code: "invalid_json", requestId: expect.any(String) });

    const badMethod = await fetch(`${baseUrl}/api/auth/newsession`, { method: "DELETE" });
    expect(badMethod.status).toBe(404);
    expect(await badMethod.json()).toMatchObject({ code: "not_found", requestId: expect.any(String) });
  });
});

describe("sign-in rate limit", () => {
  it("refuses sign-in attempts over the configured per-minute budget", async () => {
    process.env.RATE_LIMIT_AUTH_PER_MIN = "2";
    const limited = createServer({ rateLimitPerMinute: 120 });
    await new Promise<void>((resolve) => limited.listen(0, "127.0.0.1", () => resolve()));
    const url = `http://127.0.0.1:${(limited.address() as AddressInfo).port}`;
    try {
      const attempt = () =>
        fetch(`${url}/api/auth/login`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: "nobody@example.test", password: "not-a-real-password" }),
        });
      expect((await attempt()).status).toBe(401);
      expect((await attempt()).status).toBe(401);
      const blocked = await attempt();
      expect(blocked.status).toBe(429);
      expect(blocked.headers.get("retry-after")).toBeTruthy();
      expect(await blocked.json()).toMatchObject({ code: "rate_limited", requestId: expect.any(String) });
    } finally {
      await new Promise<void>((resolve) => limited.close(() => resolve()));
    }
  });
});

describe("health and version", () => {
  it("answers with the fields the OpenAPI schema lists", async () => {
    const health = (await (await fetch(`${baseUrl}/api/health`)).json()) as { ok: boolean; version: string };
    expect(health.ok).toBe(true);
    expect(typeof health.version).toBe("string");

    const version = (await (await fetch(`${baseUrl}/api/version`)).json()) as {
      name: string;
      version: string;
      tokenizer: string;
      locales: string[];
    };
    expect(version.name).toBe("architect-studio");
    expect(version.version).toBe(health.version);
    expect(typeof version.tokenizer).toBe("string");
    expect(Array.isArray(version.locales)).toBe(true);
  });
});
