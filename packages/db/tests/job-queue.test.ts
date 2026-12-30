import { describe, expect, it } from "vitest";

import { createJobQueue, sanitizeJobPayload, type QueryExecutor } from "../src/job-queue";

const baseRow = {
  id: "job-1",
  user_id: "user-1",
  idempotency_key: "key-1",
  payload: { path: "/repo" },
  state: "queued",
  attempts: 0,
  max_attempts: 3,
  run_after: new Date("2026-12-29T00:00:00Z"),
  lease_owner: null,
  lease_expires_at: null,
  last_error: null,
  events: [],
  created_at: new Date("2026-12-29T00:00:00Z"),
  updated_at: new Date("2026-12-29T00:00:00Z"),
};

function recorder(rows: Record<string, unknown>[] = []) {
  const calls: Array<{ query: string; params: unknown[] }> = [];
  const exec: QueryExecutor = async (query, params = []) => {
    calls.push({ query, params });
    return rows;
  };
  return { calls, exec };
}

describe("reverse job queue SQL surface", () => {
  it("sanitizes secrets at every depth before persistence", () => {
    const clean = sanitizeJobPayload({
      path: "/repo",
      apiKey: "secret",
      nested: { token: "t", model: "gpt", list: [{ password: "p", keep: 1 }] },
    });
    expect(clean).toEqual({ path: "/repo", nested: { model: "gpt", list: [{ keep: 1 }] } });
  });

  it("enqueues with an idempotent conflict clause and stores sanitized payload", async () => {
    const { calls, exec } = recorder([baseRow]);
    const queue = createJobQueue(exec);
    const row = await queue.enqueue({ userId: "user-1", idempotencyKey: "key-1", payload: { path: "/repo", apiKey: "x" } });
    expect(row.id).toBe("job-1");
    expect(calls[0]!.query).toContain("on conflict (user_id, idempotency_key)");
    expect(calls[0]!.params[2]).toBe('{"path":"/repo"}');
    expect(calls[0]!.params[3]).toBe(3);
  });

  it("claims with SKIP LOCKED, a lease and an attempt increment", async () => {
    const { calls, exec } = recorder([{ ...baseRow, state: "running", attempts: 1, lease_owner: "w1" }]);
    const queue = createJobQueue(exec);
    const claimed = await queue.claim("w1", 30_000);
    expect(claimed?.attempts).toBe(1);
    expect(calls[0]!.query).toContain("for update skip locked");
    expect(calls[0]!.query).toContain("lease_expires_at < now()");
    expect(calls[0]!.query).toContain("attempts = r.attempts + 1");
    expect(calls[0]!.params).toEqual(["w1", 30000]);
  });

  it("heartbeat and events are owner-scoped", async () => {
    const { calls, exec } = recorder([{ ...baseRow, state: "running", lease_owner: "w1" }]);
    const queue = createJobQueue(exec);
    expect(await queue.heartbeat("job-1", "w1", 5000)).toBe(true);
    expect(calls[0]!.query).toContain("lease_owner = $2");
    await queue.appendEvent("job-1", "w1", { seq: 1, type: "scan" });
    expect(calls[1]!.query).toContain("events = events || $3::jsonb");
    expect(calls[1]!.query).toContain("lease_owner = $2");
    await queue.complete("job-1", "w1", "done", { seq: 2, type: "done" });
    expect(calls[2]!.params[2]).toBe("done");
  });

  it("requeues with backoff until max_attempts is spent", async () => {
    const { calls, exec } = recorder([{ ...baseRow, state: "error", attempts: 3, last_error: "boom" }]);
    const queue = createJobQueue(exec);
    const row = await queue.fail("job-1", "w1", "boom", 2000);
    expect(row?.state).toBe("error");
    expect(calls[0]!.query).toContain("case when attempts < max_attempts then 'queued' else 'error' end");
    expect(calls[0]!.query).toContain("run_after");
    expect(calls[0]!.params).toEqual(["job-1", "w1", "boom", 2000]);
  });

  it("counts only queued/running rows for one user without a list cap", async () => {
    const { calls, exec } = recorder([{ active: 2 }]);
    const queue = createJobQueue(exec);
    expect(await queue.countActive("user-1")).toBe(2);
    expect(calls[0]!.query).toContain("state in ('queued', 'running')");
    expect(calls[0]!.params).toEqual(["user-1"]);
  });

  it("lists only the caller's jobs with an event count", async () => {
    const { calls, exec } = recorder([
      { ...baseRow, events: [{ seq: 1 }, { seq: 2 }], updated_at: new Date("2026-12-29T00:01:00Z") },
    ]);
    const queue = createJobQueue(exec);
    const rows = await queue.list("user-1");
    expect(rows).toEqual([
      {
        id: "job-1",
        state: "queued",
        attempts: 0,
        createdAt: "2026-12-29T00:00:00.000Z",
        events: 2,
      },
    ]);
    expect(calls[0]!.params).toEqual(["user-1", 50]);
    expect(calls[0]!.query).toContain("where user_id = $1");
  });
});
