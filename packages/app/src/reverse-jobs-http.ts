import type { ServerResponse } from "node:http";

import { summarizeReverse, type CachedReverseResult } from "@architect-studio/reverse";

import type { ReverseJob, ReverseJobEvent } from "./jobs";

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


