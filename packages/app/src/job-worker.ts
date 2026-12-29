/**
 * Durable reverse job worker.
 *
 * Polls a `JobQueue` (Postgres in production), claims one row at a time with
 * `SKIP LOCKED` inside the queue, keeps its lease alive with a heartbeat, and
 * turns failures into retries with exponential backoff. Events and the final
 * payload are written to the queue row so a client can reconnect with
 * `?after=` / `Last-Event-ID` even after the process restarts.
 */
import type { JobQueue, ReverseJobRow } from "@architect-studio/db";

export type JobEventEmitter = (
  type: "scan" | "rea" | "merge" | "validate" | "done" | "error",
  extra?: { message?: string; payload?: unknown },
) => Promise<void>;

export interface JobWorkerOptions {
  queue: JobQueue;
  workerId: string;
  /** Lease length; the heartbeat renews it every `leaseMs / 3`. */
  leaseMs?: number;
  /** Delay between empty polls. */
  pollMs?: number;
  /** Runs one claimed job. The returned value is the `done` event payload. */
  execute(job: ReverseJobRow, emit: JobEventEmitter): Promise<unknown>;
  now?: () => number;
  onError?: (error: unknown, job: ReverseJobRow) => void;
}

export interface JobWorker {
  /** Starts the background loop. Safe to call once. */
  start(): void;
  /** Stops polling and waits for an in-flight job to settle. */
  stop(): Promise<void>;
  /** Claims and runs at most one job; returns false when the queue is empty. */
  tick(): Promise<boolean>;
}

export function retryBackoffMs(attempts: number): number {
  return Math.min(60_000, 1_000 * 2 ** Math.max(0, attempts - 1));
}

export function createJobWorker(options: JobWorkerOptions): JobWorker {
  const queue = options.queue;
  const leaseMs = Math.max(1_000, options.leaseMs ?? 30_000);
  const pollMs = Math.max(10, options.pollMs ?? 1_000);
  const now = options.now ?? Date.now;
  let running = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let inflight: Promise<void> | undefined;

  const runClaimed = async (job: ReverseJobRow): Promise<void> => {
    let seq = job.events.length;
    const nextEvent = (
      type: "scan" | "rea" | "merge" | "validate" | "done" | "error",
      extra: { message?: string; payload?: unknown } = {},
    ) => ({
      seq: ++seq,
      type,
      at: new Date(now()).toISOString(),
      ...(extra.message ? { message: extra.message } : {}),
      ...(extra.payload !== undefined ? { payload: extra.payload } : {}),
    });
    const emit: JobEventEmitter = async (type, extra = {}) => {
      await queue.appendEvent(job.id, options.workerId, nextEvent(type, extra));
    };
    const heartbeat = setInterval(() => {
      void queue.heartbeat(job.id, options.workerId, leaseMs).catch(() => undefined);
    }, Math.max(200, Math.floor(leaseMs / 3)));
    try {
      await emit("scan");
      const payload = await options.execute(job, emit);
      await queue.complete(job.id, options.workerId, "done", nextEvent("done", { payload }));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      try {
        await queue.appendEvent(job.id, options.workerId, nextEvent("error", { message }));
        await queue.fail(job.id, options.workerId, message, retryBackoffMs(job.attempts));
      } catch (persistError) {
        options.onError?.(persistError, job);
      }
      options.onError?.(error, job);
    } finally {
      clearInterval(heartbeat);
    }
  };

  const tick = async (): Promise<boolean> => {
    const job = await queue.claim(options.workerId, leaseMs);
    if (!job) return false;
    inflight = runClaimed(job).finally(() => {
      inflight = undefined;
    });
    await inflight;
    return true;
  };

  const loop = async () => {
    while (!stopped) {
      let worked = false;
      try {
        worked = await tick();
      } catch (error) {
        options.onError?.(error, undefined as unknown as ReverseJobRow);
      }
      if (stopped) break;
      if (!worked) await new Promise<void>((resolve) => {
        timer = setTimeout(resolve, pollMs);
      });
    }
  };

  return {
    start() {
      if (running) return;
      running = true;
      void loop();
    },
    async stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
      if (inflight) await inflight.catch(() => undefined);
    },
    tick,
  };
}
