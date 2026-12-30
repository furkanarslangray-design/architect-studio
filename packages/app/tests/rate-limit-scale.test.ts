import type { AddressInfo } from "node:net";

import { describe, expect, it } from "vitest";

import { createServer, type ServerOptions } from "../src/server";

async function start(options: ServerOptions): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const server = createServer(options);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const close = () =>
    new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  return { baseUrl, close };
}

function guestSession(baseUrl: string): Promise<globalThis.Response> {
  return fetch(`${baseUrl}/api/guest/session`, { method: "POST" });
}

/** One shared minute counter with an injectable clock, like the Postgres table. */
function sharedCounter() {
  let window = 0;
  const counts = new Map<string, { window: number; hits: number }>();
  return {
    advanceWindow() {
      window += 1;
    },
    counter: async (key: string, limit: number) => {
      const entry = counts.get(key);
      const hits = entry && entry.window === window ? entry.hits : 0;
      if (hits >= limit) return { allowed: false, retryAfterMs: 15_000 };
      counts.set(key, { window, hits: hits + 1 });
      return { allowed: true, retryAfterMs: 0 };
    },
  };
}

describe("shared rate limit counter", () => {
  it("uses the injected shared counter, resets on the next window and answers 429", async () => {
    const shared = sharedCounter();
    const { baseUrl, close } = await start({ rateLimitPerMinute: 2, rateLimitCounter: shared.counter });
    try {
      expect((await guestSession(baseUrl)).status).toBe(200);
      expect((await guestSession(baseUrl)).status).toBe(200);
      const limited = await guestSession(baseUrl);
      expect(limited.status).toBe(429);
      expect(Number(limited.headers.get("retry-after"))).toBe(15);
      expect(await limited.json()).toMatchObject({ code: "rate_limited" });

      // The next minute starts a fresh window.
      shared.advanceWindow();
      expect((await guestSession(baseUrl)).status).toBe(200);
    } finally {
      await close();
    }
  });

  it("admits exactly the limit under two concurrent requests", async () => {
    const shared = sharedCounter();
    const { baseUrl, close } = await start({ rateLimitPerMinute: 1, rateLimitCounter: shared.counter });
    try {
      const statuses = await Promise.all([guestSession(baseUrl), guestSession(baseUrl)]).then((responses) =>
        responses.map((response) => response.status).sort(),
      );
      expect(statuses).toEqual([200, 429]);
    } finally {
      await close();
    }
  });

  it("falls back to the in-process window when the shared counter is unreachable", async () => {
    let calls = 0;
    const { baseUrl, close } = await start({
      rateLimitPerMinute: 1,
      rateLimitCounter: async () => {
        calls += 1;
        throw new Error("counter table unreachable");
      },
    });
    try {
      expect((await guestSession(baseUrl)).status).toBe(200);
      expect((await guestSession(baseUrl)).status).toBe(429);
      expect(calls).toBe(2);
    } finally {
      await close();
    }
  });
});

describe("memory-only rate limit", () => {
  it("enforces one concurrent request limit without any database counter", async () => {
    const { baseUrl, close } = await start({ rateLimitPerMinute: 1 });
    try {
      const responses = await Promise.all([guestSession(baseUrl), guestSession(baseUrl)]);
      expect(responses.map((response) => response.status).sort()).toEqual([200, 429]);
      const limited = responses.find((response) => response.status === 429)!;
      expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    } finally {
      await close();
    }
  });
});
