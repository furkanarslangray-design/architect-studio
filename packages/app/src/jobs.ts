import { randomUUID } from "node:crypto";

import { logger } from "./logger";

/**
 * In-memory job store for `POST /api/reverse/jobs` plus the SSE progress
 * stream. Jobs are deliberately ephemeral: the store keeps finished jobs for a
 * few minutes so a late `GET`/reconnect can replay the events, then drops them.
 *
 * Every job belongs to the user that created it. `get`, `list` and `subscribe`
 * take the caller's id, so another account sees nothing — the route answers 404
 * for a job id it does not own, because existence must not leak.
 */

export type ReverseJobEventType = "scan" | "rea" | "merge" | "validate" | "done" | "error";
export type ReverseJobState = "running" | "done" | "error";

export interface ReverseJobEvent {
  seq: number;
  type: ReverseJobEventType;
  at: string;
  message?: string;
  payload?: unknown;
}

export interface ReverseJob {
  id: string;
  userId: string;
  createdAt: number;
  state: ReverseJobState;
  events: ReverseJobEvent[];
  finishedAt?: number;
}

export interface JobStoreOptions {
  /** How long finished jobs stay replayable (default 5 minutes). */
  ttlMs?: number;
  /** Hard cap on retained finished jobs (default 50). Running jobs are never dropped. */
  maxJobs?: number;
  now?: () => number;
}

export interface CreateJobOptions {
  /** Jobs one user may run at the same time (default 3). */
  maxRunning?: number;
}

/** Thrown when a user already has `maxRunning` jobs in flight. */
export class ReverseJobLimitError extends Error {
  readonly code = "reverse_busy";
  constructor(readonly maxRunning: number) {
    super(`At most ${maxRunning} reverse jobs may run at the same time.`);
    this.name = "ReverseJobLimitError";
  }
}

export type JobListener = (event: ReverseJobEvent) => void;

/** What `GET /api/reverse/jobs` lists, one row per retained job. */
export interface ReverseJobSummary {
  id: string;
  state: ReverseJobState;
  createdAt: string;
  finishedAt?: string;
  events: number;
}

export interface JobStore {
  create(userId: string, options?: CreateJobOptions): ReverseJob;
  emit(id: string, type: ReverseJobEventType, extra?: { message?: string; payload?: unknown }): ReverseJobEvent | undefined;
  finish(id: string, type: "done" | "error", payload?: unknown): void;
  /** The job only when `userId` owns it. */
  get(id: string, userId: string): ReverseJob | undefined;
  /** Newest first; only the caller's jobs, prunes expired jobs before answering. */
  list(userId: string): ReverseJobSummary[];
  /** Subscribes only when `userId` owns the job; otherwise a no-op unsubscribe. */
  subscribe(id: string, userId: string, listener: JobListener): () => void;
  prune(): void;
  readonly size: number;
}

export function createJobStore(options: JobStoreOptions = {}): JobStore {
  const ttlMs = options.ttlMs ?? 5 * 60 * 1000;
  const maxJobs = options.maxJobs ?? 50;
  const now = options.now ?? Date.now;
  const jobs = new Map<string, ReverseJob>();
  const listeners = new Map<string, Set<JobListener>>();

  const prune = () => {
    const cutoff = now() - ttlMs;
    for (const [id, job] of jobs) {
      if (job.state !== "running" && job.finishedAt !== undefined && job.finishedAt < cutoff) {
        jobs.delete(id);
        listeners.delete(id);
      }
    }
    // Only finished jobs count towards the cap: a running job is never pruned.
    const finished = [...jobs.values()].filter((job) => job.state !== "running");
    let excess = finished.length - maxJobs;
    if (excess > 0) {
      finished.sort((a, b) => (a.finishedAt ?? a.createdAt) - (b.finishedAt ?? b.createdAt));
      for (const job of finished) {
        if (excess <= 0) break;
        jobs.delete(job.id);
        listeners.delete(job.id);
        excess -= 1;
      }
    }
  };

  const owned = (id: string, userId: string): ReverseJob | undefined => {
    const job = jobs.get(id);
    return job && job.userId === userId ? job : undefined;
  };

  const store: JobStore = {
    create(userId, createOptions = {}) {
      prune();
      const maxRunning = createOptions.maxRunning ?? 3;
      if (maxRunning > 0) {
        let running = 0;
        for (const job of jobs.values()) {
          if (job.userId === userId && job.state === "running") running += 1;
        }
        if (running >= maxRunning) throw new ReverseJobLimitError(maxRunning);
      }
      const job: ReverseJob = {
        id: randomUUID(),
        userId,
        createdAt: now(),
        state: "running",
        events: [],
      };
      jobs.set(job.id, job);
      logger.info({ event: "reverse_job", jobId: job.id }, "reverse job created");
      return job;
    },

    emit(id, type, extra = {}) {
      const job = jobs.get(id);
      if (!job || job.state !== "running") return undefined;
      const event: ReverseJobEvent = {
        seq: job.events.length + 1,
        type,
        at: new Date(now()).toISOString(),
        ...(extra.message ? { message: extra.message } : {}),
        ...(extra.payload !== undefined ? { payload: extra.payload } : {}),
      };
      job.events.push(event);
      for (const listener of listeners.get(id) ?? []) {
        try {
          listener(event);
        } catch {
          // A broken stream must not break the job.
        }
      }
      return event;
    },

    finish(id, type, payload) {
      const job = jobs.get(id);
      if (!job || job.state !== "running") return;
      store.emit(id, type, payload === undefined ? {} : { payload });
      job.state = type === "done" ? "done" : "error";
      job.finishedAt = now();
      listeners.delete(id);
      if (job.state === "done") {
        logger.info({ event: "reverse_job", jobId: id }, "reverse job finished");
      } else {
        const detail =
          payload && typeof payload === "object" && !Array.isArray(payload)
            ? (payload as Record<string, unknown>)
            : {};
        logger.error({ event: "reverse_job", jobId: id, ...detail }, "reverse job failed");
      }
      prune();
    },

    get(id, userId) {
      return owned(id, userId);
    },

    list(userId) {
      prune();
      return [...jobs.values()]
        .filter((job) => job.userId === userId)
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((job) => ({
          id: job.id,
          state: job.state,
          createdAt: new Date(job.createdAt).toISOString(),
          ...(job.finishedAt !== undefined ? { finishedAt: new Date(job.finishedAt).toISOString() } : {}),
          events: job.events.length,
        }));
    },

    subscribe(id, userId, listener) {
      if (!owned(id, userId)) return () => undefined;
      const set = listeners.get(id) ?? new Set<JobListener>();
      set.add(listener);
      listeners.set(id, set);
      return () => {
        set.delete(listener);
        if (set.size === 0) listeners.delete(id);
      };
    },

    prune,
    get size() {
      return jobs.size;
    },
  };

  return store;
}
