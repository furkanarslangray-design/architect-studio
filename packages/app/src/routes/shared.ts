import type { IncomingMessage } from "node:http";

import type { ArchState } from "@architect-studio/core";
import type { TenantProjectStore } from "@architect-studio/db";

import type { AuthContext } from "../auth";
import { modelBaseUrlSchema } from "../contract";
import { HttpError } from "../http";
import { OAuthError } from "../oauth";
import { tokensEqual } from "../sessions";
import type { ProjectStore } from "../store";

/** Adds `stateWarnings` to a JSON body only when a migration produced notes. */
export function withStateWarnings(warnings: string[] | undefined) {
  return warnings && warnings.length > 0 ? { stateWarnings: warnings } : {};
}

/**
 * Canvas saves keep the graph consistent: an edge that points at a missing node
 * (for example after a node is deleted) or loops back to itself is dropped.
 */
export function sanitizeCanvasState(state: ArchState): { state: ArchState; droppedEdges: number } {
  const nodeIds = new Set(state.nodes.map((node) => node.id));
  const edges = state.edges.filter(
    (edge) => edge.from !== edge.to && nodeIds.has(edge.from) && nodeIds.has(edge.to),
  );
  if (edges.length === state.edges.length) return { state, droppedEdges: 0 };
  return { state: { ...state, edges }, droppedEdges: state.edges.length - edges.length };
}

export function researchOf(result: {
  research?: { provider: string; query: string; results: unknown[] };
  searchNote?: string;
}) {
  return {
    ...(result.research
      ? {
          research: {
            provider: result.research.provider,
            query: result.research.query,
            results: result.research.results,
          },
        }
      : {}),
    ...(result.searchNote ? { searchNote: result.searchNote } : {}),
  };
}

/** Routes that need an `AuthContext`; everything else stays public. */
const PROTECTED_PATHS = new Set([
  "/mcp",
  "/api/generate",
  "/api/preview",
  "/api/chat",
  "/api/sandbox",
  "/api/me",
  "/api/credits",
  "/api/quota",
  "/api/trial",
]);
const PROTECTED_PREFIXES = ["/api/reverse", "/api/projects", "/api/workspaces", "/api/settings"];

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATHS.has(pathname) || PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/**
 * Exact route match (or one of its subpaths). The comparison lives in one
 * helper so the router never branches on the raw request URL itself: the
 * branch condition is this function's result, not a user-supplied string.
 */
export function routeMatches(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

/** The authorization endpoint only supports the code flow; anything else is refused. */
const SUPPORTED_RESPONSE_TYPES: readonly string[] = ["code"];

export function requireAuthorizationResponseType(value: string | null): void {
  if (!SUPPORTED_RESPONSE_TYPES.includes(value ?? "")) {
    throw new OAuthError(400, "unsupported_response_type", "Only response_type=code is supported.");
  }
}

/** Strips the hash and the owner from a key record before it leaves the process. */
export function publicKey(record: {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}) {
  const { id, name, prefix, createdAt, lastUsedAt, revokedAt } = record;
  return { id, name, prefix, createdAt, lastUsedAt, revokedAt };
}

/**
 * One tenant view with async methods over the sqlite store, so route handlers
 * do not care which backend answered. `await` on the sqlite values is free.
 */
export function tenantView(store: ProjectStore, userId: string): TenantProjectStore {
  const tenant = store.forUser(userId);
  return {
    userId,
    createProject: async (name) => tenant.createProject(name),
    listProjects: async () => tenant.listProjects(),
    getProject: async (id) => tenant.getProject(id),
    renameProject: async (id, name) => tenant.renameProject(id, name),
    deleteProject: async (id) => tenant.deleteProject(id),
    listRevisions: async (projectId) => tenant.listRevisions(projectId),
    getRevision: async (projectId, revisionId) => tenant.getRevision(projectId, revisionId),
    addRevision: async (projectId, input) => tenant.addRevision(projectId, input),
    restoreRevision: async (projectId, revisionId) => tenant.restoreRevision(projectId, revisionId),
    addPackage: async (input) => tenant.addPackage(input),
    countPackages: async (projectId) => tenant.countPackages(projectId),
  };
}

/**
 * Cookie-authenticated writes must echo the session's CSRF token.
 *
 * A bearer token is not a cookie, so an API key or OAuth client is unchanged;
 * only `kind: "session"` is checked, and only for a method that changes state.
 */
export function assertCsrf(request: IncomingMessage, context: AuthContext): void {
  if (context.kind !== "session") return;
  const method = (request.method ?? "GET").toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;
  const header = request.headers["x-csrf-token"];
  const token = (Array.isArray(header) ? header[0] : header)?.trim();
  if (!token || !context.csrfToken || !tokensEqual(token, context.csrfToken)) {
    throw new HttpError(403, { message: "Missing or invalid CSRF token.", code: "csrf_failed" });
  }
}

/** Local mode, browser sessions and API keys carry `*`; OAuth tokens carry granted scopes. */
export function hasScope(context: AuthContext, scope: string): boolean {
  return context.scopes.includes("*") || context.scopes.includes(scope);
}

export function assertScope(context: AuthContext, scope: string): void {
  if (hasScope(context, scope)) return;
  throw new HttpError(403, {
    message: `This token lacks the required scope (${scope}).`,
    code: "insufficient_scope",
  });
}

/**
 * One shape check for `baseUrl` at every acceptance point (`/api/chat`,
 * `/api/generate`, `/api/preview`, `/api/reverse`, `/api/reverse/jobs`). The
 * allowlist and private-network/DNS checks live in the prompt gateway.
 */
export function readModelBaseUrl(body: Record<string, unknown>): string | undefined {
  if (body.baseUrl === undefined || body.baseUrl === null || body.baseUrl === "") return undefined;
  const parsed = modelBaseUrlSchema.safeParse(body.baseUrl);
  if (!parsed.success) {
    throw new HttpError(400, {
      message: "LLM baseUrl must be an absolute http(s) URL on port 80/443 without credentials",
      code: "invalid_request",
    });
  }
  return parsed.data;
}
