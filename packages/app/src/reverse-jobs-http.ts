import type { ServerResponse } from "node:http";
import type { JobQueue, ReverseJobRow } from "@architect-studio/db";

import { summarizeReverse, type CachedReverseResult } from "@architect-studio/reverse";

import type { ReverseJob, ReverseJobEvent, ReverseJobState } from "./jobs";

/** Full `/api/reverse` payload shared by the synchronous route and the SSE done event. */
export function reversePayload(result: CachedReverseResult) {
  return {
    summary: summarizeReverse(result),
    root: result.root,
    state: result.state,
    findings: result.findings,
    warnings: result.warnings,
    scannedFiles: result.scannedFiles,
    cacheHit: result.cacheHit,
    ...(result.model ? { model: result.model } : {}),
    ...(result.rea
      ? {
          rea: {
            engine: result.rea.engine,
            detection: result.rea.detection,
            scannedArtifacts: result.rea.scannedArtifacts,
            warnings: result.rea.warnings,
            findings: result.rea.findings,
          },
        }
      : {}),
  };
}

export function streamJobEvents(
  response: ServerResponse,
  job: ReverseJob,
  store: {
    subscribe: (id: string, userId: string, listener: (event: ReverseJobEvent) => void) => () => void;
  },
  userId: string,
  options: { after?: number } = {},
): void {
  response.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-store",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  // Resume cursor: `?after=N` or the standard `Last-Event-ID` header. Events up
  // to and including N are skipped, so a reconnect never replays a seen event.
  let lastSeq =
    typeof options.after === "number" && Number.isFinite(options.after) && options.after > 0
      ? Math.floor(options.after)
      : 0;
  let finished = false;
  const write = (event: ReverseJobEvent) => {
    if (finished || response.writableEnded) return;
    if (event.seq <= lastSeq) return;
    lastSeq = event.seq;
    response.write(`id: ${event.seq}\ndata: ${JSON.stringify(event)}\n\n`);
    if (event.type === "done" || event.type === "error") {
      finished = true;
      response.end();
    }
  };
  // Subscribe before replaying so a job that finishes in between cannot be lost.
  const unsubscribe = store.subscribe(job.id, userId, write);
  for (const event of job.events) write(event);
  if (finished || job.state !== "running") {
    if (!response.writableEnded) response.end();
    unsubscribe();
    return;
  }
  response.on("close", unsubscribe);
}




/** Maps a durable queue row to the in-memory job shape used by the API. */
export function queueRowAsJob(row: ReverseJobRow): ReverseJob {
  const state: ReverseJobState = row.state === "done" ? "done" : row.state === "error" ? "error" : "running";
  const events = Array.isArray(row.events)
    ? (row.events as ReverseJobEvent[]).filter((event) => event && typeof event === "object")
    : [];
  const createdAt = Date.parse(row.createdAt) || Date.now();
  return {
    id: row.id,
    userId: row.userId,
    createdAt,
    state,
    events,
    ...(state !== "running" ? { finishedAt: Date.parse(row.updatedAt) || createdAt } : {}),
  };
}

/**
 * SSE stream fed from the durable queue row instead of process memory. The row
 * is polled so events survive a restart, and `?after=` / `Last-Event-ID` skip
 * everything the client has already seen.
 */
export function streamQueueJobEvents(
  response: ServerResponse,
  queue: JobQueue,
  userId: string,
  jobId: string,
  options: { after?: number; pollMs?: number } = {},
): void {
  response.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-store",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  let lastSeq =
    typeof options.after === "number" && Number.isFinite(options.after) && options.after > 0
      ? Math.floor(options.after)
      : 0;
  let finished = false;
  let closed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cleanup = () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
    response.off("close", onClose);
  };
  const onClose = () => {
    closed = true;
    cleanup();
  };
  response.on("close", onClose);
  const write = (event: ReverseJobEvent) => {
    if (finished || response.writableEnded) return;
    if (event.seq <= lastSeq) return;
    lastSeq = event.seq;
    response.write(`id: ${event.seq}\ndata: ${JSON.stringify(event)}\n\n`);
    if (event.type === "done" || event.type === "error") {
      finished = true;
      cleanup();
      response.end();
    }
  };
  const poll = async (): Promise<void> => {
    if (closed || finished) return;
    try {
      const row = await queue.get(userId, jobId);
      if (closed || finished) return;
      if (!row) {
        cleanup();
        if (!response.writableEnded) response.end();
        return;
      }
      for (const event of queueRowAsJob(row).events) write(event);
      if (finished) return;
      if (row.state === "done" || row.state === "error") {
        cleanup();
        if (!response.writableEnded) response.end();
        return;
      }
    } catch {
      // A transient database error must not kill the stream; try again.
    }
    if (!closed && !finished) {
      timer = setTimeout(() => void poll(), Math.max(50, options.pollMs ?? 400));
    }
  };
  void poll();
}
