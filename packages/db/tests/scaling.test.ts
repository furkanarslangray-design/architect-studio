import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startTempPostgres, type TempPostgres } from "./support/embedded-pg";

/**
 * Multi-instance behaviour on a real PostgreSQL: shared minute counters,
 * sessions written by one process and read by another, and a reverse queue
 * where two workers never claim the same row and expired leases are reclaimed.
 */
const externalUrl = process.env.TEST_DATABASE_URL?.trim();

describe("shared state for more than one instance", () => {
  let temp: TempPostgres | undefined;
  let connectionString = "";

  beforeAll(async () => {
    if (externalUrl) {
      connectionString = externalUrl;
      return;
    }
    temp = await startTempPostgres();
    connectionString = temp.url;
  }, 180_000);

  afterAll(async () => {
    await temp?.stop();
  });

  it("shares rate-limit counters, resets the window and prunes old windows", async () => {
    const postgres = (await import("postgres")).default;
    const { createPostgresStore } = await import("../src/store");
    const admin = postgres(connectionString, { max: 2 });
    const store = createPostgresStore({ connectionString, max: 4 });
    const suffix = randomUUID();
    const key = `test-rl-${suffix}-a`;
    const freshKey = `test-rl-${suffix}-b`;
    try {
      expect(await store.rateLimit(key, 2, 60_000)).toMatchObject({ allowed: true });
      expect((await store.rateLimit(key, 2, 60_000)).allowed).toBe(true);
      const denied = await store.rateLimit(key, 2, 60_000);
      expect(denied.allowed).toBe(false);
      expect(denied.retryAfterMs).toBeGreaterThan(0);

      // A second instance reads the same row, so it also refuses the next hit.
      const second = createPostgresStore({ connectionString, max: 2 });
      try {
        expect((await second.rateLimit(key, 2, 60_000)).allowed).toBe(false);
      } finally {
        await second.close();
      }

      // Move the finished window into the past: the next minute starts fresh.
      await admin`update rate_limit_hits set window_start = now() - interval '2 minutes' where key = ${key}`;
      expect((await store.rateLimit(key, 2, 60_000)).allowed).toBe(true);

      // The cleanup removes finished windows and leaves the fresh one alone.
      await store.rateLimit(freshKey, 5, 60_000);
      // Shift every existing window into the past without creating duplicate keys.
      await admin`update rate_limit_hits set window_start = window_start - interval '20 minutes' where key in (${key}, ${freshKey})`;
      await store.rateLimit(freshKey, 5, 60_000);
      const removed = await store.pruneRateLimitHits(10 * 60_000);
      expect(removed).toBeGreaterThanOrEqual(2);
      const remaining = await admin<{ key: string }[]>`select key from rate_limit_hits where key in (${key}, ${freshKey})`;
      expect(remaining.map((row) => row.key)).not.toContain(key);
      expect(remaining.map((row) => row.key)).toContain(freshKey);
    } finally {
      await admin`delete from rate_limit_hits where key like ${`test-rl-${suffix}%`}`;
      await store.close();
      await admin.end({ timeout: 5 });
    }
  }, 60_000);

  it("allows exactly the limit under concurrent hits from two instances", async () => {
    const postgres = (await import("postgres")).default;
    const { createPostgresStore } = await import("../src/store");
    const admin = postgres(connectionString, { max: 2 });
    const first = createPostgresStore({ connectionString, max: 4 });
    const second = createPostgresStore({ connectionString, max: 4 });
    const key = `test-rl-concurrent-${randomUUID()}`;
    try {
      const decisions = await Promise.all(
        Array.from({ length: 10 }, (_, index) =>
          (index % 2 === 0 ? first : second).rateLimit(key, 3, 60_000),
        ),
      );
      expect(decisions.filter((decision) => decision.allowed)).toHaveLength(3);
    } finally {
      await admin`delete from rate_limit_hits where key = ${key}`;
      await first.close();
      await second.close();
      await admin.end({ timeout: 5 });
    }
  }, 60_000);

  it("shares sessions across instances and prunes expired rows", async () => {
    const postgres = (await import("postgres")).default;
    const { createPostgresAuthStore } = await import("../src/auth-store");
    const admin = postgres(connectionString, { max: 2 });
    const first = createPostgresAuthStore({ connectionString, max: 2 });
    const second = createPostgresAuthStore({ connectionString, max: 2 });
    const suffix = randomUUID();
    let userId: string | undefined;
    try {
      const created = await first.createAccount({ email: `scale-${suffix}@example.test`, passwordHash: "hash" });
      expect(created.ok).toBe(true);
      userId = created.account?.id;
      const now = new Date();
      const tokenHash = `scale-session-${suffix}`;
      await first.saveSession({
        id: randomUUID(),
        userId: userId!,
        tokenHash,
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + 60_000).toISOString(),
        revokedAt: null,
      });
      // Another instance sees the sign-in, so a restart or second process keeps it.
      expect(await second.getSessionByHash(tokenHash)).toMatchObject({ userId });

      // A second expired row is removed by the periodic prune.
      await first.saveSession({
        id: randomUUID(),
        userId: userId!,
        tokenHash: `scale-expired-${suffix}`,
        createdAt: new Date(now.getTime() - 120_000).toISOString(),
        expiresAt: new Date(now.getTime() - 60_000).toISOString(),
        revokedAt: null,
      });
      expect(await second.pruneSessions(now.toISOString())).toBeGreaterThanOrEqual(1);
      expect(await second.getSessionByHash(tokenHash)).toMatchObject({ userId });
    } finally {
      if (userId) await admin`DELETE FROM users WHERE id = ${userId}`;
      await first.close();
      await second.close();
      await admin.end({ timeout: 5 });
    }
  }, 60_000);

  it("lets two workers claim distinct reverse jobs and reclaims an expired lease", async () => {
    const postgres = (await import("postgres")).default;
    const { createPostgresJobQueue } = await import("../src/job-queue");
    const admin = postgres(connectionString, { max: 2 });
    const first = createPostgresJobQueue({ connectionString, max: 3 });
    const second = createPostgresJobQueue({ connectionString, max: 3 });
    const suffix = randomUUID();
    let userId: string | undefined;
    try {
      const [user] = await admin<{ id: string }[]>`
        INSERT INTO users (github_login) VALUES (${`scale-${suffix}`}) RETURNING id`;
      userId = user.id;
      const jobA = await first.enqueue({
        userId,
        payload: { path: "/repo-a" },
        idempotencyKey: `a-${suffix}`,
      });
      const jobB = await first.enqueue({
        userId,
        payload: { path: "/repo-b" },
        idempotencyKey: `b-${suffix}`,
      });
      expect(await first.countActive(userId)).toBe(2);

      // Two workers claim concurrently: SKIP LOCKED gives each one a different row.
      const [claimedA, claimedB] = await Promise.all([
        first.claim("worker-a", 30_000),
        second.claim("worker-b", 30_000),
      ]);
      expect(claimedA?.id).toBeDefined();
      expect(claimedB?.id).toBeDefined();
      expect(claimedA?.id).not.toBe(claimedB?.id);
      expect(new Set([claimedA?.id, claimedB?.id])).toEqual(new Set([jobA.id, jobB.id]));
      expect(await first.claim("worker-c", 30_000)).toBeUndefined();

      // Heartbeat keeps the lease; once it expires another worker reclaims the row.
      const [claimed] = await admin<{ id: string; lease_owner: string }[]>`
        SELECT id, lease_owner FROM reverse_jobs WHERE id = ${claimedA!.id}`;
      expect(await second.heartbeat(claimed.id, claimed.lease_owner, 5_000)).toBe(true);
      await admin`
        UPDATE reverse_jobs SET lease_expires_at = now() - interval '1 second'
         WHERE id = ${claimed.id}`;
      const reclaimed = await second.claim("worker-d", 30_000);
      expect(reclaimed?.id).toBe(claimed.id);
      expect(reclaimed?.attempts).toBe(2);

      // Done/error rows leave the active count; queued/running rows stay in it.
      await second.complete(claimed.id, "worker-d", "done", { seq: 1, type: "done" });
      expect(await first.countActive(userId)).toBe(1);
    } finally {
      if (userId) await admin`DELETE FROM users WHERE id = ${userId}`;
      await first.close();
      await second.close();
      await admin.end({ timeout: 5 });
    }
  }, 60_000);
});
