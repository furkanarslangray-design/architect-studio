/**
 * Usage meter: buffered Polar event ingestion.
 *
 * A tool call must never wait on Polar, and a Polar outage must never fail a
 * tool call, so `record` only enqueues. The queue flushes on size (25) or every
 * few seconds; a failed flush is logged once and dropped — the local
 * `usage_events` row is the source of truth for quota, the vendor copy is for
 * billing analytics.
 */

import { randomUUID } from "node:crypto";

import type { ToolName } from "./entitlements";

/** The vendor event name for each metered tool. */
export const POLAR_EVENT_NAMES: Record<ToolName, string> = {
  architect_generate: "architect.generate",
  architect_preview: "architect.preview",
  architect_validate: "architect.validate",
  architect_reverse_engineer: "architect.reverse",
  architect_chat: "architect.chat",
  architect_sandbox: "architect.sandbox",
};

export interface MeterEvent {
  name: string;
  externalCustomerId: string;
  metadata: Record<string, unknown>;
}

export type MeterIngest = (events: MeterEvent[]) => Promise<void>;

export interface MeterOptions {
  /** Absent in local mode: events are queued, counted and dropped. */
  ingest?: MeterIngest;
  /** Flush threshold; the timer covers the low-volume case. */
  maxBatch?: number;
  flushIntervalMs?: number;
  /** Called at most once per flush window, so a vendor outage is one log line. */
  onError?: (error: unknown, dropped: number) => void;
}

export interface Meter {
  record(event: { name: string; userId: string; meta?: Record<string, unknown> }): void;
  /** Sends what is queued now. Never rejects. */
  flush(): Promise<void>;
  readonly pending: number;
  /** Events discarded because the queue overflowed. */
  readonly dropped: number;
  close(): Promise<void>;
}

const DEFAULT_MAX_BATCH = 25;
const DEFAULT_FLUSH_MS = 10_000;
/** Overflow: drop the oldest, keep at most this many batches.
 *  A vendor outage must not grow the heap with an unbounded queue. */
const OVERFLOW_FACTOR = 4;

export function createMeter(options: MeterOptions = {}): Meter {
  const maxBatch = Math.max(1, options.maxBatch ?? DEFAULT_MAX_BATCH);
  const buffer: MeterEvent[] = [];
  let dropped = 0;
  let flushing = false;
  const report = (error: unknown) => {
    try {
      options.onError?.(error, dropped);
    } catch {
      // A broken logger must not break a tool call either.
    }
  };

  const meter: Meter = {
    get pending() {
      return buffer.length;
    },
    get dropped() {
      return dropped;
    },

    record(event) {
      buffer.push({
        name: event.name,
        externalCustomerId: event.userId,
        metadata: {
          ...event.meta,
          // A retried tool call carries the same key, so it cannot bill twice.
          idempotencyKey:
            typeof event.meta?.requestId === "string"
              ? `${event.userId}:${event.meta.requestId}`
              : `${event.userId}:${randomUUID()}`,
        },
      });
      while (buffer.length > maxBatch * OVERFLOW_FACTOR) {
        buffer.shift();
        dropped += 1;
      }
      if (buffer.length >= maxBatch) void meter.flush();
    },

    async flush() {
      // One request in flight at a time: a slow vendor must not turn every
      // record() into another concurrent POST. Skipping here is also what makes
      // the overflow guard below reachable.
      if (flushing) return;
      const batch = buffer.splice(0, buffer.length);
      const droppedInWindow = dropped;
      dropped = 0;
      if (batch.length === 0 || !options.ingest) return;
      flushing = true;
      try {
        await options.ingest(batch);
      } catch (error) {
        // Never propagate: the tool call already succeeded.
        if (droppedInWindow > 0) report(new Error(`${String(error)} (${droppedInWindow} events dropped)`));
        else report(error);
      } finally {
        flushing = false;
      }
    },

    async close() {
      clearInterval(timer);
      await meter.flush();
    },
  };

  const timer = setInterval(() => void meter.flush(), options.flushIntervalMs ?? DEFAULT_FLUSH_MS);
  // An idle server should be free to exit.
  timer.unref?.();

  return meter;
}

/**
 * Polar's `events.ingest`. Loaded through `require` for the same reason the
 * webhook helper is: the SDK only resolves its entry point through `exports`.
 * v1 of the SDK moved `createPolar` to the dated subpath; the root export no
 * longer has it, so requiring the root crashed every boot with a token set.
 */
export function createPolarIngest(accessToken: string): MeterIngest {
  const sdk = require("@polar-sh/sdk/2026-10") as {
    createPolar: (token: string) => {
      events: { ingest: (input: { events: MeterEvent[] }) => Promise<unknown> };
    };
  };
  const polar = sdk.createPolar(accessToken);
  return async (events) => {
    await polar.events.ingest({ events });
  };
}

/**
 * `POLAR_ACCESS_TOKEN` absent means "local mode": no vendor calls at all.
 * The caller wires `onError` to its logger; this package has no logger of its own.
 */
export function meterFromEnv(
  env: NodeJS.ProcessEnv = process.env,
  onError?: (error: unknown, dropped: number) => void,
): Meter {
  const token = env.POLAR_ACCESS_TOKEN?.trim();
  return createMeter(
    token ? { ingest: createPolarIngest(token), ...(onError ? { onError } : {}) } : {},
  );
}
