// @vitest-environment node
import type { AddressInfo } from "node:net";
import { describe, expect, it, vi } from "vitest";

import { createMemoryBillingStore } from "@architect-studio/billing";
import type { AuthStore, BillingStore, SessionRecord } from "@architect-studio/db";

import { createAccountService, SESSION_PRUNE_INTERVAL_MS } from "../src/accounts";
import { createMemoryAuthStore } from "../src/auth-store";
import { createBillingFromEnv } from "../src/billing";
import { assertRateLimitEnv, invalidRateLimitEnv } from "../src/config";
import { parseCookies, createSessionService } from "../src/sessions";
import {
  addBounded,
  enforceRateLimit,
  numberFromEnv,
  RATE_LIMIT_BUCKET_CAP,
  resolveClientAddress,
  sweepRateLimitBuckets,
  trustProxyHops,
  type RateLimitBuckets,
} from "../src/http";
import { createJobStore, ReverseJobLimitError } from "../src/jobs";
import { createServer } from "../src/server";

describe("proxy-aware client address", () => {
  const headers = (xff?: string, cf?: string) =>
    ({
      ...(xff !== undefined ? { "x-forwarded-for": xff } : {}),
      ...(cf !== undefined ? { "cf-connecting-ip": cf } : {}),
    }) as Record<string, string>;

  it("ignores forwarding headers without TRUST_PROXY", () => {
    expect(resolveClientAddress("10.0.0.1", headers("1.2.3.4, 5.6.7.8"), {})).toBe("10.0.0.1");
  });

  it("reads X-Forwarded-For from the right, so a spoofed left entry has no effect", () => {
    const env = { TRUST_PROXY: "1" };
    expect(trustProxyHops(env)).toBe(1);
    expect(resolveClientAddress("10.0.0.1", headers("6.6.6.6, 9.9.9.9, 203.0.113.7"), env)).toBe("203.0.113.7");
    expect(
      resolveClientAddress("10.0.0.1", headers("6.6.6.6, 9.9.9.9, 203.0.113.7"), {
        TRUST_PROXY: "1",
        TRUST_PROXY_HOPS: "2",
      }),
    ).toBe("9.9.9.9");
    expect(trustProxyHops({ TRUST_PROXY_HOPS: "abc" })).toBe(1);
  });

  it("uses CF-Connecting-IP only when the trusted proxy chain is present", () => {
    expect(resolveClientAddress("10.0.0.1", headers(undefined, "198.51.100.4"), { TRUST_PROXY: "1" })).toBe(
      "10.0.0.1",
    );
    expect(
      resolveClientAddress("10.0.0.1", headers("6.6.6.6, 203.0.113.7", "198.51.100.4"), { TRUST_PROXY: "1" }),
    ).toBe("198.51.100.4");
  });
});

describe("rate-limit inputs and memory bounds", () => {
  it("falls back to the default for an invalid value and fails boot in production", () => {
    expect(numberFromEnv("abc", 120)).toBe(120);
    expect(numberFromEnv("-5", 120)).toBe(120);
    expect(numberFromEnv("45", 120)).toBe(45);
    expect(invalidRateLimitEnv({ RATE_LIMIT_PER_MIN: "abc" })).toEqual(["RATE_LIMIT_PER_MIN"]);
    expect(invalidRateLimitEnv({ RATE_LIMIT_PER_MIN: "-1" })).toEqual(["RATE_LIMIT_PER_MIN"]);
    expect(() => assertRateLimitEnv({ NODE_ENV: "production", RATE_LIMIT_PER_MIN: "abc" })).toThrowError(
      /invalid rate-limit value for RATE_LIMIT_PER_MIN/,
    );
    expect(() => assertRateLimitEnv({ NODE_ENV: "test", RATE_LIMIT_PER_MIN: "abc" })).not.toThrow();
    expect(() => assertRateLimitEnv({ NODE_ENV: "production", RATE_LIMIT_PER_MIN: "60" })).not.toThrow();
  });

  it("sweeps stale buckets and keeps the map under its cap", () => {
    const now = 1_000_000;
    const buckets: RateLimitBuckets = new Map();
    buckets.set("stale", [now - 120_000]);
    buckets.set("fresh", [now - 1_000]);
    expect(sweepRateLimitBuckets(buckets, now)).toBe(1);
    expect(buckets.has("stale")).toBe(false);
    expect(buckets.has("fresh")).toBe(true);

    for (let index = 0; index <= RATE_LIMIT_BUCKET_CAP + 10; index += 1) {
      enforceRateLimit(buckets, 100, `key-${index}`, now);
    }
    expect(buckets.size).toBeLessThanOrEqual(RATE_LIMIT_BUCKET_CAP + 1);
  });

  it("keeps a bounded set under its cap, dropping the oldest entries", () => {
    const set = new Set<string>();
    for (let index = 0; index < 10; index += 1) addBounded(set, `user-${index}`, 3);
    expect([...set]).toEqual(["user-7", "user-8", "user-9"]);
  });
});

describe("malformed cookies", () => {
  it("does not throw on invalid percent-encoding and ignores the value", () => {
    const parsed = parseCookies("architect_session=%E0%A4%A; arch_locale=tr");
    expect(parsed.get("arch_locale")).toBe("tr");
    expect(parsed.get("architect_session")).toBe("%E0%A4%A");
  });

  it("answers 401, not 500, for a malformed session cookie", async () => {
    const server = createServer({
      rateLimitPerMinute: 0,
      auth: { issuerUrl: "https://auth.example.test", store: createMemoryAuthStore(), sessionSecret: "secret" },
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const response = await fetch(`${baseUrl}/api/projects`, {
        headers: { cookie: "architect_session=%E0%A4%A" },
      });
      expect(response.status).toBe(401);
      expect(((await response.json()) as { code: string }).code).toBe("session_expired");
    } finally {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    }
  });
});

describe("job store limits and ownership", () => {
  it("never prunes a running job and caps only finished jobs", () => {
    let at = 1_000;
    const store = createJobStore({ now: () => at, ttlMs: 1_000_000, maxJobs: 50 });
    const running = store.create("alice");
    for (let index = 0; index < 60; index += 1) {
      const job = store.create("alice");
      store.finish(job.id, "done");
    }
    store.prune();
    expect(store.get(running.id, "alice")).toBeDefined();
    expect(store.size).toBe(51);
    expect(store.list("alice")).toHaveLength(51);

    // Expiry drops finished jobs only; the running one survives any TTL.
    const shortTtl = createJobStore({ now: () => at, ttlMs: 10 });
    const live = shortTtl.create("alice");
    const done = shortTtl.create("alice");
    shortTtl.finish(done.id, "done");
    at += 100;
    shortTtl.prune();
    expect(shortTtl.get(live.id, "alice")).toBeDefined();
    expect(shortTtl.get(done.id, "alice")).toBeUndefined();
  });

  it("enforces maxRunning per user and keeps jobs private to their owner", () => {
    const store = createJobStore();
    const first = store.create("alice", { maxRunning: 2 });
    store.create("alice", { maxRunning: 2 });
    expect(() => store.create("alice", { maxRunning: 2 })).toThrowError(ReverseJobLimitError);
    expect(store.create("bob", { maxRunning: 2 }).userId).toBe("bob");

    expect(store.get(first.id, "bob")).toBeUndefined();
    expect(store.list("bob").map((job) => job.id)).not.toContain(first.id);
    let heard = false;
    const unsubscribe = store.subscribe(first.id, "bob", () => {
      heard = true;
    });
    store.emit(first.id, "scan");
    unsubscribe();
    expect(heard).toBe(false);
  });
});

describe("session hygiene", () => {
  const record = (id: string, userId: string, expiresAt: number, revokedAt: string | null = null): SessionRecord => ({
    id,
    userId,
    tokenHash: `hash-${id}`,
    createdAt: new Date(expiresAt - 1000).toISOString(),
    expiresAt: new Date(expiresAt).toISOString(),
    revokedAt,
  });

  it("lists only unexpired sessions and prunes expired rows", async () => {
    const store = createMemoryAuthStore();
    const now = Date.now();
    await store.saveSession(record("old", "u1", now - 10_000));
    await store.saveSession(record("live", "u1", now + 60_000));
    expect((await store.listSessions("u1")).map((item) => item.id)).toEqual(["live"]);
    expect(await store.pruneSessions(new Date(now).toISOString())).toBe(1);
    expect(await store.getSessionByHash("hash-old")).toBeUndefined();
  });

  it("revokes every other session in one store call", async () => {
    const store = createMemoryAuthStore();
    const at = new Date().toISOString();
    await store.saveSession(record("keep", "u1", Date.now() + 60_000));
    await store.saveSession(record("a", "u1", Date.now() + 60_000));
    await store.saveSession(record("b", "u1", Date.now() + 60_000));
    await store.saveSession(record("other", "u2", Date.now() + 60_000));
    expect(await store.revokeAllUserSessions("u1", "keep", at)).toBe(2);
    expect((await store.getSessionByHash("hash-keep"))?.revokedAt).toBeNull();
    expect((await store.getSessionByHash("hash-a"))?.revokedAt).toBe(at);
    expect((await store.getSessionByHash("hash-other"))?.revokedAt).toBeNull();
  });

  it("prunes expired sessions when an account signs in, throttled to once a minute", async () => {
    const base = createMemoryAuthStore();
    const pruneSessions = vi.fn(base.pruneSessions);
    const store: AuthStore = { ...base, pruneSessions };
    let now = 1_000_000;
    const sessions = createSessionService({ store, secret: "secret", now: () => new Date(now) });
    const accounts = createAccountService({ store, sessions, now: () => now });
    const registered = await accounts.register({ email: "ada@example.test", password: "correct horse battery" });
    expect(registered.ok).toBe(true);
    expect(pruneSessions).toHaveBeenCalledTimes(1);
    await accounts.login({ email: "ada@example.test", password: "correct horse battery", ip: "1.2.3.4" });
    expect(pruneSessions).toHaveBeenCalledTimes(1);
    now += SESSION_PRUNE_INTERVAL_MS + 1;
    await accounts.login({ email: "ada@example.test", password: "correct horse battery", ip: "1.2.3.4" });
    expect(pruneSessions).toHaveBeenCalledTimes(2);
  });
});

describe("grouped usage counts", () => {
  it("counts usage per tool in one store call", async () => {
    const store = createMemoryBillingStore();
    const since = new Date(Date.now() - 60_000);
    await store.recordUsage({ userId: "u1", tool: "architect_generate" });
    await store.recordUsage({ userId: "u1", tool: "architect_generate" });
    await store.recordUsage({ userId: "u1", tool: "architect_chat" });
    await store.recordUsage({ userId: "u2", tool: "architect_generate" });
    await expect(
      store.countUsageByTool("u1", ["architect_generate", "architect_chat", "architect_reverse_engineer"], since),
    ).resolves.toEqual({ architect_generate: 2, architect_chat: 1 });

    const billing = createBillingFromEnv({}, { store });
    await expect(
      billing.countUsageByTool("u1", ["architect_generate", "architect_chat"], since),
    ).resolves.toEqual({ architect_generate: 2, architect_chat: 1 });
    // BillingStore type is the shared port both stores implement.
    const port: BillingStore = store;
    expect(typeof port.countUsageByTool).toBe("function");
  });
});
