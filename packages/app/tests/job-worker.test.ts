import { describe, expect, it } from "vitest";

import type { JobQueue, ReverseJobRow } from "@architect-studio/db";

import { createJobWorker, retryBackoffMs } from "../src/job-worker";

/** Minimal in-memory queue with the same state machine as the SQL one. */
function memoryQueue() {
  const rows = new Map<string, ReverseJobRow>();
  const heartbeats: string[] = [];
  let nextId = 1;
  const queue: JobQueue = {
    async enqueue(input) {
      const row: ReverseJobRow = {
        id: `job-${nextId++}`,
        userId: input.userId,
        idempotencyKey: input.idempotencyKey ?? null,
        payload: input.payload,
        state: "queued",
        attempts: 0,
        maxAttempts: input.maxAttempts ?? 3,
        runAfter: new Date().toISOString(),
        leaseOwner: null,
        leaseExpiresAt: null,
        lastError: null,
        events: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      rows.set(row.id, row);
      return row;
    },
    async claim(workerId) {
      const row = [...rows.values()].find((entry) => entry.state === "queued");
      if (!row) return undefined;
      row.state = "running";
      row.attempts += 1;
      row.leaseOwner = workerId;
      return { ...row };
    },
    async heartbeat(id, workerId) {
      heartbeats.push(`${id}:${workerId}`);
      const row = rows.get(id);
      return Boolean(row && row.leaseOwner === workerId && row.state === "running");
    },
    async appendEvent(id, workerId, event) {
      const row = rows.get(id);
      if (!row || row.leaseOwner !== workerId || row.state !== "running") return undefined;
      row.events = [...row.events, event];
      return { ...row };
    },
    async complete(id, workerId, _state, event) {
      const row = rows.get(id);
      if (!row || row.leaseOwner !== workerId || row.state !== "running") return undefined;
      row.events = [...row.events, event];
      row.state = "done";
      return { ...row };
    },
    async fail(id, workerId, error, _backoffMs) {
      const row = rows.get(id);
      if (!row || row.leaseOwner !== workerId || row.state !== "running") return undefined;
      row.lastError = error;
      row.state = row.attempts < row.maxAttempts ? "queued" : "error";
      row.leaseOwner = null;
      return { ...row };
    },
    async list(userId) {
      return [...rows.values()].filter((row) => row.userId === userId).map((row) => ({
        id: row.id,
        state: row.state,
        attempts: row.attempts,
        createdAt: row.createdAt,
        events: row.events.length,
      }));
    },
    async countActive(userId) {
      return [...rows.values()].filter(
        (row) => row.userId === userId && (row.state === "queued" || row.state === "running"),
      ).length;
    },
    async get(userId, id) {
      const row = rows.get(id);
      return row && row.userId === userId ? { ...row } : undefined;
    },
  };
  return { queue, rows, heartbeats };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("durable job worker", () => {
  it("claims a job, appends the scan and done events, and completes it", async () => {
    const { queue, rows } = memoryQueue();
    const queued = await queue.enqueue({ userId: "u1", payload: { path: "/repo" } });
    const worker = createJobWorker({
      queue,
      workerId: "w1",
      leaseMs: 300,
      execute: async () => ({ ok: true }),
    });
    expect(await worker.tick()).toBe(true);
    const row = rows.get(queued.id)!;
    expect(row.state).toBe("done");
    expect(row.events.map((event: any) => event.type)).toEqual(["scan", "done"]);
    expect(row.events.map((event: any) => event.seq)).toEqual([1, 2]);
    expect((row.events[1] as any).payload).toEqual({ ok: true });
    expect(await worker.tick()).toBe(false);
  });

  it("requeues a failed attempt with backoff, then succeeds on retry", async () => {
    const { queue, rows } = memoryQueue();
    const queued = await queue.enqueue({ userId: "u1", payload: { path: "/repo" }, maxAttempts: 2 });
    let attempts = 0;
    const worker = createJobWorker({
      queue,
      workerId: "w1",
      execute: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("boom");
        return { ok: true };
      },
    });
    await worker.tick();
    expect(rows.get(queued.id)!.state).toBe("queued");
    expect(rows.get(queued.id)!.lastError).toBe("boom");
    expect(rows.get(queued.id)!.events.map((event: any) => event.type)).toEqual(["scan", "error"]);
    await worker.tick();
    expect(rows.get(queued.id)!.state).toBe("done");
    expect(attempts).toBe(2);
    expect(retryBackoffMs(1)).toBe(1000);
    expect(retryBackoffMs(3)).toBe(4000);
    expect(retryBackoffMs(30)).toBe(60000);
  });

  it("rennews the lease with a heartbeat while a job runs and stops cleanly", async () => {
    const { queue, rows, heartbeats } = memoryQueue();
    const queued = await queue.enqueue({ userId: "u1", payload: { path: "/repo" } });
    const worker = createJobWorker({
      queue,
      workerId: "w1",
      leaseMs: 600,
      pollMs: 20,
      execute: async () => {
        await sleep(450);
        return { ok: true };
      },
    });
    await worker.tick();
    expect(heartbeats.length).toBeGreaterThan(0);
    expect(rows.get(queued.id)!.state).toBe("done");

    const background = createJobWorker({ queue, workerId: "w2", pollMs: 10, execute: async () => ({}) });
    background.start();
    await sleep(30);
    await background.stop();
  });
});
