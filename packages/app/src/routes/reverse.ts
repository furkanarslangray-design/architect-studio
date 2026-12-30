import { HttpError, addBounded, clientKey, readJsonBody, sendJson } from "../http";
import { postgresTenantId } from "../auth";
import { ReverseJobLimitError } from "../jobs";
import { logger } from "../logger";
import { ReversePathError, resolveReversePath } from "../reverse-guard";
import { reversePayload, streamJobEvents, streamQueueJobEvents } from "../reverse-jobs-http";
import { readModelBaseUrl } from "./shared";
import type { RouteScope } from "./types";

/** Both the synchronous reverse scan and the job/SSE queue endpoints. */
export async function handleReverseRoutes(scope: RouteScope): Promise<boolean> {
  const { request, response, pathname, requestId, context, runtime: rt } = scope;
  const {
    enforceRate,
    expensiveRateLimit,
    reverseDisabled,
    listenHost,
    reverseRoots,
    jobQueue,
    jobs,
    jobs: jobStore,
    authStore,
    ensuredTenants,
    reverseTargetOrThrow,
    runReverseScan,
    startReverseJob,
  } = rt;
  const { allowTool, noteUsage, missingShape } = scope;

  if (request.method === "POST" && request.url === "/api/reverse/jobs") {
    await enforceRate(clientKey(request), expensiveRateLimit);
    const body = await readJsonBody(request);
    readModelBaseUrl(body);
    if (!(await allowTool("architect_reverse_engineer"))) return true;
    const pathValue = typeof body.path === "string" ? body.path.trim() : "";
    if (!pathValue) {
      throw new HttpError(400, { key: "error.invalidPath", vars: { path: "" }, code: "invalid_path" });
    }
    if (reverseDisabled) {
      throw new HttpError(403, {
        key: "error.reverseFailed",
        vars: {
          detail: `REVERSE_ROOTS must be set when the server is not bound to loopback (HOST=${listenHost})`,
        },
        code: "reverse_disabled",
      });
    }
    let target: string;
    try {
      target = resolveReversePath(pathValue, reverseRoots);
    } catch (error) {
      if (error instanceof ReversePathError && error.code === "path_not_allowed") {
        throw new HttpError(400, {
          key: "error.reverseFailed",
          vars: { detail: `${error.message} (see REVERSE_ROOTS)` },
          code: "path_not_allowed",
        });
      }
      throw new HttpError(400, {
        key: "error.invalidPath",
        vars: { path: pathValue },
        code: "invalid_path",
      });
    }

    if (jobQueue) {
      const queueUser = postgresTenantId(context!.userId);
      if (authStore && !ensuredTenants.has(queueUser)) {
        await authStore.ensureUser(queueUser);
        addBounded(ensuredTenants, queueUser);
      }
      const active = await jobQueue.countActive(queueUser);
      if (active >= 3) {
        throw new HttpError(429, {
          key: "error.rateLimited",
          code: "reverse_busy",
          headers: { "Retry-After": "1" },
        });
      }
      const queued = await jobQueue.enqueue({
        userId: queueUser,
        payload: { ...body, path: pathValue, baseUrl: body.baseUrl },
        maxAttempts: 3,
      });
      sendJson(response, 202, {
        jobId: queued.id,
        status: `/api/reverse/jobs/${queued.id}`,
        events: `/api/reverse/jobs/${queued.id}/events`,
      });
      return true;
    }
    const job = (() => {
      try {
        return jobs.create(context!.userId, { maxRunning: 3 });
      } catch (error) {
        if (error instanceof ReverseJobLimitError) {
          throw new HttpError(429, {
            key: "error.rateLimited",
            code: "reverse_busy",
            headers: { "Retry-After": "1" },
          });
        }
        throw error;
      }
    })();
    sendJson(response, 202, {
      jobId: job.id,
      status: `/api/reverse/jobs/${job.id}`,
      events: `/api/reverse/jobs/${job.id}/events`,
    });
    startReverseJob(
      job,
      target,
      body,
      () => noteUsage("architect_reverse_engineer"),
      () =>
        noteUsage("architect_reverse_engineer", {
          failed: true,
          reason: "killed_or_failed",
        }),
      requestId,
    );
    return true;
  }

  if (request.method === "GET" && request.url === "/api/reverse/jobs") {
    if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
    if (jobQueue) {
      sendJson(response, 200, { jobs: await jobQueue.list(postgresTenantId(context.userId), 50) });
      return true;
    }
    sendJson(response, 200, { jobs: jobStore.list(context.userId) });
    return true;
  }

  if (request.method === "GET" && request.url?.startsWith("/api/reverse/jobs/")) {
    if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
    const jobUrl = new URL(request.url, "http://localhost");
    const match = /^\/api\/reverse\/jobs\/([^/]+)(\/events)?$/.exec(jobUrl.pathname);
    if (!match) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
    // Another account's job is 404, exactly like an unknown id: existence
    // must not leak. `get` and `subscribe` both take the caller's id.
    const jobId = decodeURIComponent(match[1]);
    if (jobQueue) {
      const queueUser = postgresTenantId(context.userId);
      if (missingShape(jobId)) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
      const row = await jobQueue.get(queueUser, jobId);
      if (!row) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
      if (!match[2]) {
        sendJson(response, 200, {
          jobId: row.id,
          state: row.state,
          createdAt: row.createdAt,
          events: row.events,
        });
        return true;
      }
      const rawCursor = request.headers["last-event-id"] ?? jobUrl.searchParams.get("after");
      const cursorText = Array.isArray(rawCursor) ? rawCursor[0] : rawCursor;
      const afterQueue = cursorText && /^\d+$/.test(cursorText.trim()) ? Number(cursorText.trim()) : 0;
      streamQueueJobEvents(response, jobQueue, queueUser, jobId, { after: afterQueue });
      return true;
    }
    const job = jobStore.get(jobId, context.userId);
    if (!job) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
    if (!match[2]) {
      sendJson(response, 200, {
        jobId: job.id,
        state: job.state,
        createdAt: new Date(job.createdAt).toISOString(),
        events: job.events,
      });
      return true;
    }
    const rawAfter = request.headers["last-event-id"] ?? jobUrl.searchParams.get("after");
    const afterText = Array.isArray(rawAfter) ? rawAfter[0] : rawAfter;
    const after = afterText && /^\d+$/.test(afterText.trim()) ? Number(afterText.trim()) : 0;
    streamJobEvents(response, job, jobStore, context.userId, { after });
    return true;
  }

  if (request.method === "POST" && request.url === "/api/reverse") {
    await enforceRate(clientKey(request), expensiveRateLimit);
    const body = await readJsonBody(request);
    if (!(await allowTool("architect_reverse_engineer"))) return true;
    const { pathValue, target } = reverseTargetOrThrow(body);
    const result = await runReverseScan(target, pathValue, body, noteUsage, (paths: string[]) => {
      logger.info({ paths }, "reverse scan paths sent to model");
    });
    sendJson(response, 200, reversePayload(result));
    noteUsage("architect_reverse_engineer");
    return true;
  }

  // Keep pathname referenced for parity with the router call site.
  void pathname;
  return false;
}
