import {
  applyCodeToCanvas,
  compareCanvasWithCode,
  emptyState,
  safeParseStateReport,
  type ArchState,
} from "@architect-studio/core";
import { summarizeReverse } from "@architect-studio/reverse";

import { canvasSaveRequestSchema, workspaceWriteSchema } from "../contract";
import { HttpError, clientKey, readJsonBody, sendJson } from "../http";
import { assertCanvasLimits } from "../limits";
import { routeMatches, sanitizeCanvasState, withStateWarnings } from "./shared";
import type { RouteScope } from "./types";

/**
 * Project/workspace CRUD and the canvas save, restore and code-drift routes.
 * All of them run after auth and use the tenant facade built by the scope.
 */
export async function handleCanvasRoutes(scope: RouteScope): Promise<boolean> {
  const { request, response, pathname, requestId, runtime: rt } = scope;
  const { enforceRate, expensiveRateLimit, projectStore } = rt;
  const { tenant, projectOwned, missingShape, allowTool, noteUsage } = scope;

  if (routeMatches(pathname, "/api/projects")) {
    const projects = await tenant();

    if (request.method === "GET" && pathname === "/api/projects") {
      sendJson(response, 200, {
        projects: await projects.listProjects(),
        mode: projectStore.kind === "postgres" ? "postgres" : projectStore.store.mode,
      });
      return true;
    }

    if (request.method === "POST" && pathname === "/api/projects") {
      await enforceRate(clientKey(request));
      const body = await readJsonBody(request);
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (name.length === 0 || name.length > 80) {
        throw new HttpError(400, { key: "error.invalidName", code: "invalid_name" });
      }
      sendJson(response, 201, { project: await projects.createProject(name) });
      return true;
    }

    const match = /^\/api\/projects\/([^/]+)(?:\/(revisions|restore|canvas|drift)\/?([^/]*))?$/.exec(pathname);
    if (!match) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
    const projectId = decodeURIComponent(match[1]);
    const section = match[2];
    const revisionId = match[3] ? decodeURIComponent(match[3]) : undefined;
    if (missingShape(projectId)) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
    // 403 for another account's project, 404 only when nobody owns the id.
    if (!(await projectOwned(projects, projectId))) {
      throw new HttpError(404, { key: "error.notFound", code: "not_found" });
    }
    const project = await projects.getProject(projectId);
    if (!project) throw new HttpError(404, { key: "error.notFound", code: "not_found" });

    // The owner check above must stay first, so a stranger sees 403, not 404.
    if (section === "restore" && missingShape(revisionId)) {
      throw new HttpError(404, { key: "error.notFound", code: "not_found" });
    }

    if (!section && request.method === "GET") {
      sendJson(response, 200, {
        project,
        revisions: await projects.listRevisions(projectId),
        packages: await projects.countPackages(projectId),
      });
      return true;
    }

    if (section === "revisions" && request.method === "GET") {
      sendJson(response, 200, {
        project,
        revisions: await projects.listRevisions(projectId),
        packages: await projects.countPackages(projectId),
      });
      return true;
    }

    if (section === "revisions" && request.method === "POST") {
      await enforceRate(clientKey(request));
      const body = await readJsonBody(request);
      const parsed = safeParseStateReport(body.state);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const detail = issue ? `${issue.path.join(".") || "root"}: ${issue.message}` : "schema error";
        throw new HttpError(400, { key: "error.invalidState", vars: { detail }, code: "invalid_state" });
      }
      assertCanvasLimits(parsed.data);
      const sanitized = sanitizeCanvasState(parsed.data);
      const revision = await projects.addRevision(projectId, {
        state: sanitized.state,
        message: typeof body.message === "string" ? body.message.slice(0, 500) : "",
        source:
          typeof body.source === "string" && body.source.length > 0 ? body.source.slice(0, 40) : "manual",
      });
      if (!revision) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
      sendJson(response, 201, {
        revision,
        ...(sanitized.droppedEdges > 0 ? { droppedEdges: sanitized.droppedEdges } : {}),
        ...withStateWarnings(parsed.warnings),
      });
      return true;
    }

    if (section === "canvas" && request.method === "GET") {
      const revisions = await projects.listRevisions(projectId);
      const latestSummary = revisions[0];
      const latest = latestSummary ? await projects.getRevision(projectId, latestSummary.id) : undefined;
      sendJson(response, 200, {
        project,
        version: latestSummary?.id ?? null,
        revisionId: latestSummary?.id ?? null,
        state: latest?.state ?? null,
        revisions,
        packages: await projects.countPackages(projectId),
      });
      return true;
    }

    if (section === "canvas" && request.method === "PUT") {
      await enforceRate(clientKey(request));
      const body = await readJsonBody(request);
      const requestBody = canvasSaveRequestSchema.safeParse(body);
      if (!requestBody.success) {
        const issue = requestBody.error.issues[0];
        const detail = issue ? `${issue.path.join(".") || "root"}: ${issue.message}` : "schema error";
        throw new HttpError(400, { message: `Invalid canvas body: ${detail}`, code: "invalid_request" });
      }
      const revisions = await projects.listRevisions(projectId);
      const currentVersion = revisions[0]?.id ?? null;
      if (requestBody.data.version !== currentVersion) {
        const currentRevision = currentVersion
          ? await projects.getRevision(projectId, currentVersion)
          : undefined;
        sendJson(response, 409, {
          error: "The canvas changed in another tab. Reload the latest version before saving.",
          code: "version_conflict",
          currentVersion,
          currentRevisionId: currentVersion,
          currentState: currentRevision?.state ?? null,
          requestId,
        });
        return true;
      }
      const parsed = safeParseStateReport(requestBody.data.state);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const detail = issue ? `${issue.path.join(".") || "root"}: ${issue.message}` : "schema error";
        throw new HttpError(400, { key: "error.invalidState", vars: { detail }, code: "invalid_state" });
      }
      assertCanvasLimits(parsed.data);
      const sanitized = sanitizeCanvasState(parsed.data);
      const revision = await projects.addRevision(projectId, {
        state: sanitized.state,
        message: requestBody.data.message ?? "Tuvalden kaydedildi",
        source: requestBody.data.source ?? "canvas",
      });
      if (!revision) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
      sendJson(response, 201, {
        revision,
        version: revision.id,
        revisionId: revision.id,
        ...(sanitized.droppedEdges > 0 ? { droppedEdges: sanitized.droppedEdges } : {}),
        ...withStateWarnings(parsed.warnings),
      });
      return true;
    }

    if (section === "drift" && request.method === "POST") {
      await enforceRate(clientKey(request), expensiveRateLimit);
      const body = await readJsonBody(request);
      if (!(await allowTool("architect_reverse_engineer"))) return true;
      const { pathValue, target } = rt.reverseTargetOrThrow(body);

      // The page sends its unsaved canvas so the diff covers what the user
      // sees; without it the last saved revision is the canvas side.
      let canvasState: ArchState;
      if (body.state !== undefined) {
        const parsed = safeParseStateReport(body.state);
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          const detail = issue ? `${issue.path.join(".") || "root"}: ${issue.message}` : "schema error";
          throw new HttpError(400, { key: "error.invalidState", vars: { detail }, code: "invalid_state" });
        }
        canvasState = sanitizeCanvasState(parsed.data).state;
      } else {
        const revisions = await projects.listRevisions(projectId);
        const latest = revisions[0] ? await projects.getRevision(projectId, revisions[0].id) : undefined;
        canvasState = latest?.state ?? emptyState();
      }

      const scan = await rt.runReverseScan(target, pathValue, body, noteUsage);

      noteUsage("architect_reverse_engineer");
      const drift = compareCanvasWithCode(canvasState, scan.state);
      const merged = applyCodeToCanvas(canvasState, scan.state);
      sendJson(response, 200, {
        path: target,
        drift,
        merged: {
          state: merged.state,
          addedNodes: merged.addedNodes,
          updatedNodes: merged.updatedNodes,
          addedEdges: merged.addedEdges,
          keptCanvasOnly: merged.keptCanvasOnly,
        },
        code: {
          nodes: scan.state.nodes.length,
          edges: scan.state.edges.length,
          scannedFiles: scan.scannedFiles,
          summary: summarizeReverse(scan),
        },
      });
      return true;
    }

    if (section === "restore" && request.method === "POST" && revisionId) {
      await enforceRate(clientKey(request));
      const revision = await projects.restoreRevision(projectId, revisionId);
      if (!revision) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
      sendJson(response, 201, { revision, restoredFrom: revisionId });
      return true;
    }

    throw new HttpError(404, { key: "error.notFound", code: "not_found" });
  }

  if (routeMatches(pathname, "/api/workspaces")) {
    const projects = await tenant();
    const mode = projectStore.kind === "postgres" ? "postgres" : projectStore.store.mode;

    if (request.method === "GET" && pathname === "/api/workspaces") {
      const workspaces = await projects.listProjects();
      sendJson(response, 200, { workspaces, count: workspaces.length, empty: workspaces.length === 0, mode });
      return true;
    }

    if (request.method === "POST" && pathname === "/api/workspaces") {
      await enforceRate(clientKey(request));
      const body = await readJsonBody(request);
      const parsed = workspaceWriteSchema.safeParse(body);
      if (!parsed.success) {
        throw new HttpError(400, { key: "error.invalidName", code: "invalid_name" });
      }
      sendJson(response, 201, { workspace: await projects.createProject(parsed.data.name) });
      return true;
    }

    const match = /^\/api\/workspaces\/([^/]+)$/.exec(pathname);
    if (!match) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
    const workspaceId = decodeURIComponent(match[1]);
    if (missingShape(workspaceId)) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
    if (!(await projectOwned(projects, workspaceId))) {
      throw new HttpError(404, { key: "error.notFound", code: "not_found" });
    }

    if (request.method === "GET") {
      const workspace = await projects.getProject(workspaceId);
      if (!workspace) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
      sendJson(response, 200, {
        workspace,
        revisions: await projects.listRevisions(workspaceId),
        packages: await projects.countPackages(workspaceId),
      });
      return true;
    }

    if (request.method === "PATCH") {
      await enforceRate(clientKey(request));
      const body = await readJsonBody(request);
      const parsed = workspaceWriteSchema.safeParse(body);
      if (!parsed.success) {
        throw new HttpError(400, { key: "error.invalidName", code: "invalid_name" });
      }
      const workspace = await projects.renameProject(workspaceId, parsed.data.name);
      if (!workspace) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
      sendJson(response, 200, { workspace });
      return true;
    }

    if (request.method === "DELETE") {
      await enforceRate(clientKey(request));
      const deleted = await projects.deleteProject(workspaceId);
      if (!deleted) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
      sendJson(response, 200, { deleted: true, workspaceId });
      return true;
    }

    throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
  }

  return false;
}
