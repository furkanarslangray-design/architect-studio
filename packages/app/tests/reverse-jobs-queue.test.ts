// @vitest-environment node
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { JobQueue, ReverseJobRow } from "@architect-studio/db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createServer } from "../src/server";

/**
 * In-memory stand-in for the SQL queue with the same claim/lease/retry state
 * machine. The server tests only need the JobQueue contract, not Postgres.
 */
function memoryQueue() {
  const rows = new Map<string, ReverseJobRow>();
  const queue: JobQueue = {
    async enqueue(input) {
      const now = new Date().toISOString();
      const row: ReverseJobRow = {
        id: randomUUID(),
        userId: input.userId,
        idempotencyKey: input.idempotencyKey ?? null,
        payload: input.payload,
        state: "queued",
        attempts: 0,
        maxAttempts: input.maxAttempts ?? 3,
        runAfter: now,
        leaseOwner: null,
        leaseExpiresAt: null,
        lastError: null,
        events: [],
        createdAt: now,
        updatedAt: now,
      };
      rows.set(row.id, row);
      return { ...row };
    },
    async claim(workerId) {
      const row = [...rows.values()].find((entry) => entry.state === "queued");
      if (!row) return undefined;
      row.state = "running";
      row.attempts += 1;
      row.leaseOwner = workerId;
      row.updatedAt = new Date().toISOString();
      return { ...row, events: [...row.events] };
    },
    async heartbeat(id, workerId) {
      const row = rows.get(id);
      return Boolean(row && row.leaseOwner === workerId && row.state === "running");
    },
    async appendEvent(id, workerId, event) {
      const row = rows.get(id);
      if (!row || row.leaseOwner !== workerId || row.state !== "running") return undefined;
      row.events = [...row.events, event];
      row.updatedAt = new Date().toISOString();
      return { ...row, events: [...row.events] };
    },
    async complete(id, workerId, state, event) {
      const row = rows.get(id);
      if (!row || row.leaseOwner !== workerId || row.state !== "running") return undefined;
      row.events = [...row.events, event];
      row.state = state;
      row.leaseOwner = null;
      row.updatedAt = new Date().toISOString();
      return { ...row, events: [...row.events] };
    },
    async fail(id, workerId, error, _backoffMs) {
      const row = rows.get(id);
      if (!row || row.leaseOwner !== workerId || row.state !== "running") return undefined;
      row.lastError = error;
      row.state = row.attempts < row.maxAttempts ? "queued" : "error";
      row.leaseOwner = null;
      row.updatedAt = new Date().toISOString();
      return { ...row, events: [...row.events] };
    },
    async list(userId, limit = 50) {
      return [...rows.values()]
        .filter((row) => row.userId === userId)
        .slice(0, limit)
        .map((row) => ({
          id: row.id,
          state: row.state,
          attempts: row.attempts,
          createdAt: row.createdAt,
          ...(row.state === "done" || row.state === "error" ? { finishedAt: row.updatedAt } : {}),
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
      return row && row.userId === userId ? { ...row, events: [...row.events] } : undefined;
    },
  };
  return { queue, rows };
}

async function listen(server: Server): Promise<string> {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

async function close(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
}

const fixtures = mkdtempSync(join(tmpdir(), "queue-fixtures-"));
let repoRoot = "";

beforeAll(() => {
  repoRoot = join(fixtures, "service");
  mkdirSync(join(repoRoot, "prisma"), { recursive: true });
  writeFileSync(
    join(repoRoot, "package.json"),
    JSON.stringify({ name: "service", dependencies: { express: "^4.0.0", "@prisma/client": "^5.0.0" } }),
  );
  writeFileSync(join(repoRoot, "prisma/schema.prisma"), "model Invoice {\n  id String @id\n}\n");
});

afterAll(() => {
  rmSync(fixtures, { recursive: true, force: true });
});

describe("durable reverse jobs", () => {
  it("enqueues through the queue, lets the worker finish it and streams stored events", async () => {
    const { queue, rows } = memoryQueue();
    const server = createServer({
      rateLimitPerMinute: 0,
      reverseRoots: [fixtures],
      reverseCacheDir: join(fixtures, "cache-1"),
      jobQueue: queue,
      jobPollMs: 20,
    });
    const baseUrl = await listen(server);
    try {
      const created = await fetch(`${baseUrl}/api/reverse/jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: repoRoot }),
      });
      expect(created.status).toBe(202);
      const { jobId } = (await created.json()) as { jobId: string };
      expect(jobId).toMatch(/^[0-9a-f-]{36}$/);

      const stream = await fetch(`${baseUrl}/api/reverse/jobs/${jobId}/events`);
      expect(stream.status).toBe(200);
      expect(stream.headers.get("content-type")).toContain("text/event-stream");
      const body = await stream.text();
      expect(body).toContain('"type":"scan"');
      expect(body).toContain('"type":"done"');
      expect(body).toContain('"state"');

      const status = await fetch(`${baseUrl}/api/reverse/jobs/${jobId}`);
      const job = (await status.json()) as { jobId: string; state: string; events: Array<{ type: string }> };
      expect(job.jobId).toBe(jobId);
      expect(job.state).toBe("done");
      expect(job.events.at(-1)?.type).toBe("done");

      const listed = await fetch(`${baseUrl}/api/reverse/jobs`);
      const list = (await listed.json()) as { jobs: Array<{ id: string; state: string; events: number }> };
      expect(list.jobs[0]).toMatchObject({ id: jobId, state: "done" });
      expect(list.jobs[0].events).toBe(job.events.length);

      // The queued payload never stores a BYOK key.
      const row = rows.get(jobId)!;
      expect(row.payload).not.toHaveProperty("apiKey");
      const stored = JSON.stringify(row.payload).toLowerCase();
      expect(stored).not.toContain("apikey");
    } finally {
      await close(server);
    }
  }, 30_000);

  it("resumes SSE from ?after= and Last-Event-ID without replaying seen events", async () => {
    const { queue } = memoryQueue();
    const server = createServer({
      rateLimitPerMinute: 0,
      reverseRoots: [fixtures],
      reverseCacheDir: join(fixtures, "cache-2"),
      jobQueue: queue,
      jobPollMs: 20,
    });
    const baseUrl = await listen(server);
    try {
      const created = await fetch(`${baseUrl}/api/reverse/jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: repoRoot }),
      });
      const { jobId } = (await created.json()) as { jobId: string };
      const full = await (await fetch(`${baseUrl}/api/reverse/jobs/${jobId}/events`)).text();
      expect(full).toContain('id: 1');

      const afterOne = await (await fetch(`${baseUrl}/api/reverse/jobs/${jobId}/events?after=1`)).text();
      expect(afterOne).not.toContain("id: 1\n");
      expect(afterOne).toContain('id: 2');
      expect(afterOne).toContain('"type":"done"');

      const lastId = await (
        await fetch(`${baseUrl}/api/reverse/jobs/${jobId}/events?after=1`, { headers: { "Last-Event-ID": "2" } })
      ).text();
      expect(lastId).not.toContain("id: 2\n");
      expect(lastId).not.toContain('"type":"done"');
    } finally {
      await close(server);
    }
  }, 30_000);

  it("picks up a job that was queued before the server started (restart survival)", async () => {
    const { queue } = memoryQueue();
    const queued = await queue.enqueue({
      userId: "00000000-0000-0000-0000-000000000000",
      payload: { path: repoRoot },
    });
    // A restarted process starts a fresh worker over the same queue rows.
    const server = createServer({
      rateLimitPerMinute: 0,
      reverseRoots: [fixtures],
      reverseCacheDir: join(fixtures, "cache-3"),
      jobQueue: queue,
      jobPollMs: 20,
    });
    const baseUrl = await listen(server);
    try {
      // The worker claims it without any POST in this process.
      let row = await queue.get(queued.userId, queued.id);
      for (let i = 0; i < 100 && row && row.state !== "done" && row.state !== "error"; i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 50));
        row = await queue.get(queued.userId, queued.id);
      }
      expect(row && row.state).toBe("done");
      const last = ((row && row.events) as Array<{ type: string; payload?: unknown }>).at(-1);
      expect(last && last.type).toBe("done");
      expect(last && last.payload).toHaveProperty("state");
      // Unrelated accounts cannot read the row through the API.
      const otherRows = await queue.list("someone-else");
      expect(otherRows).toEqual([]);
      void baseUrl;
    } finally {
      await close(server);
    }
  }, 30_000);
});
