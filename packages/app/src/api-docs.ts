/**
 * Machine-readable API contract: one route table drives both the OpenAPI 3.1
 * document (committed at `docs/reference/openapi.yaml`) and the `/api/docs`
 * page. Routes mirror the handlers in `server.ts`; `api-docs.test.ts` checks
 * that every `ENDPOINTS` entry from `contract.ts` is present and that the
 * committed YAML matches this table for the current version.
 *
 * Regenerate the YAML after a route or version change:
 *   pnpm exec tsx -e "import { writeFileSync } from 'node:fs'; import { buildOpenApiDocument } from './packages/app/src/api-docs.ts'; import { APP_VERSION } from './packages/app/src/server.ts'; writeFileSync('docs/reference/openapi.yaml', stringify(buildOpenApiDocument(APP_VERSION)));"
 * (use `yaml`'s stringify; see the test for the exact comparison).
 */

export type ApiMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ApiRoute {
  method: ApiMethod;
  path: string;
  tag: string;
  summary: string;
  auth: "none" | "session" | "session-or-key" | "key" | "signature";
  /** JSON request body is accepted (not for streamed or form endpoints). */
  body?: boolean;
}

export const API_ROUTES: readonly ApiRoute[] = [
  { method: "GET", path: "/api/health", tag: "System", summary: "Liveness probe with the server version", auth: "none" },
  { method: "GET", path: "/api/version", tag: "System", summary: "Version, tokenizer and locales", auth: "none" },
  { method: "GET", path: "/api/docs", tag: "System", summary: "This API reference page (HTML)", auth: "none" },
  { method: "POST", path: "/api/guest/session", tag: "Auth", summary: "Issue or reuse a signed guest cookie for the open canvas", auth: "none" },
  { method: "GET", path: "/api/i18n", tag: "System", summary: "Message catalog for a locale", auth: "none" },
  { method: "GET", path: "/api/sandboxes", tag: "System", summary: "Detected sandbox drivers and versions", auth: "none" },
  { method: "GET", path: "/api/rea", tag: "System", summary: "`rea` / `rea-agents` detection result", auth: "none" },
  { method: "POST", path: "/api/preview", tag: "Pipeline", summary: "State, diagram, files, tasks, metrics and validation without a ZIP", auth: "session-or-key", body: true },
  { method: "POST", path: "/api/generate", tag: "Pipeline", summary: "Stream a deterministic agent package ZIP", auth: "session-or-key", body: true },
  { method: "POST", path: "/api/chat", tag: "Pipeline", summary: "Apply a natural-language edit to a state", auth: "session-or-key", body: true },
  { method: "POST", path: "/api/sandbox", tag: "Pipeline", summary: "Verify a package in the selected sandbox driver", auth: "session-or-key", body: true },
  { method: "POST", path: "/api/reverse", tag: "Reverse", summary: "Derive an ArchState from a repository path", auth: "session-or-key", body: true },
  { method: "POST", path: "/api/reverse/jobs", tag: "Reverse", summary: "Start an asynchronous reverse job", auth: "session-or-key", body: true },
  { method: "GET", path: "/api/reverse/jobs", tag: "Reverse", summary: "List retained reverse jobs", auth: "session-or-key" },
  { method: "GET", path: "/api/reverse/jobs/{id}", tag: "Reverse", summary: "Job status and event history", auth: "session-or-key" },
  { method: "GET", path: "/api/reverse/jobs/{id}/events", tag: "Reverse", summary: "Progress stream (`text/event-stream`)", auth: "session-or-key" },
  { method: "GET", path: "/api/projects", tag: "Projects", summary: "Projects with revision counts (compatibility alias)", auth: "session-or-key" },
  { method: "POST", path: "/api/projects", tag: "Projects", summary: "Create a project", auth: "session-or-key", body: true },
  { method: "GET", path: "/api/projects/{id}", tag: "Projects", summary: "Project, revisions and package count", auth: "session-or-key" },
  { method: "GET", path: "/api/projects/{id}/revisions", tag: "Projects", summary: "Revision history, newest first", auth: "session-or-key" },
  { method: "POST", path: "/api/projects/{id}/revisions", tag: "Projects", summary: "Save a new revision", auth: "session-or-key", body: true },
  { method: "GET", path: "/api/projects/{id}/canvas", tag: "Projects", summary: "Current canvas state, version and revisions", auth: "session-or-key" },
  { method: "PUT", path: "/api/projects/{id}/canvas", tag: "Projects", summary: "Save the canvas revision; a stale `version` answers 409", auth: "session-or-key", body: true },
  { method: "POST", path: "/api/projects/{id}/drift", tag: "Projects", summary: "Report canvas ↔ code drift without writing", auth: "session-or-key", body: true },
  { method: "POST", path: "/api/projects/{id}/restore/{revisionId}", tag: "Projects", summary: "Restore a revision as a new revision", auth: "session-or-key" },
  { method: "GET", path: "/api/workspaces", tag: "Workspaces", summary: "Workspaces with revision counts and store mode", auth: "session-or-key" },
  { method: "POST", path: "/api/workspaces", tag: "Workspaces", summary: "Create a workspace", auth: "session-or-key", body: true },
  { method: "GET", path: "/api/workspaces/{id}", tag: "Workspaces", summary: "One workspace with revisions and package count", auth: "session-or-key" },
  { method: "PATCH", path: "/api/workspaces/{id}", tag: "Workspaces", summary: "Rename a workspace", auth: "session-or-key", body: true },
  { method: "DELETE", path: "/api/workspaces/{id}", tag: "Workspaces", summary: "Delete a workspace and its revisions", auth: "session-or-key" },
  { method: "POST", path: "/api/auth/register", tag: "Auth", summary: "Create an account and a session", auth: "none", body: true },
  { method: "POST", path: "/api/auth/login", tag: "Auth", summary: "Sign in and set the session cookie", auth: "none", body: true },
  { method: "POST", path: "/api/auth/logout", tag: "Auth", summary: "Revoke the current session", auth: "session" },
  { method: "GET", path: "/api/me", tag: "Account", summary: "Account, plan, trial and quotas", auth: "session-or-key" },
  { method: "GET", path: "/api/credits", tag: "Account", summary: "Credit balance beside the monthly quota", auth: "session-or-key" },
  { method: "GET", path: "/api/quota", tag: "Account", summary: "Plan, monthly quota, credits, reset date and usage", auth: "session-or-key" },
  { method: "POST", path: "/api/trial", tag: "Account", summary: "Start the trial where available", auth: "session-or-key", body: true },
  { method: "POST", path: "/api/billing/checkout", tag: "Billing", summary: "Checkout link, or 503 while billing is disabled", auth: "session-or-key", body: true },
  { method: "POST", path: "/api/webhooks/polar", tag: "Billing", summary: "Polar webhook; the signature is verified in-process", auth: "signature" },
  { method: "GET", path: "/api/keys", tag: "Settings", summary: "Personal API keys by prefix only", auth: "session-or-key" },
  { method: "POST", path: "/api/keys", tag: "Settings", summary: "Create an `arch_live_*` key (plain token shown once)", auth: "session-or-key", body: true },
  { method: "DELETE", path: "/api/keys/{id}", tag: "Settings", summary: "Revoke an API key", auth: "session-or-key" },
  { method: "GET", path: "/api/settings/profile", tag: "Settings", summary: "Account profile", auth: "session-or-key" },
  { method: "PATCH", path: "/api/settings/profile", tag: "Settings", summary: "Update name, email or interface locale", auth: "session-or-key", body: true },
  { method: "GET", path: "/api/settings/sessions", tag: "Settings", summary: "Browser sessions without token hashes", auth: "session-or-key" },
  { method: "DELETE", path: "/api/settings/sessions/{id}", tag: "Settings", summary: "Revoke one session", auth: "session-or-key" },
  { method: "POST", path: "/api/settings/sessions/revoke-others", tag: "Settings", summary: "Revoke every session except the current one", auth: "session-or-key" },
  { method: "POST", path: "/mcp", tag: "MCP", summary: "Streamable HTTP MCP transport", auth: "key", body: true },
];

const AUTH_TEXT: Record<ApiRoute["auth"], string> = {
  none: "Public.",
  session: "Browser session cookie; writes also send `X-CSRF-Token`.",
  "session-or-key": "Browser session cookie or `Authorization: Bearer arch_live_*`.",
  key: "`Authorization: Bearer arch_live_*` (or an OAuth token).",
  signature: "No bearer token: the vendor signature is verified over the raw body.",
};

function pathParameters(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
}

/** OpenAPI 3.1 document built from `API_ROUTES`. */
export function buildOpenApiDocument(version: string): Record<string, unknown> {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const route of API_ROUTES) {
    const operationId = `${route.method.toLowerCase()}_${route.path
      .replace(/^\//, "")
      .replace(/[{}]/g, "")
      .replace(/[^A-Za-z0-9]+/g, "_")}`;
    const operation: Record<string, unknown> = {
      operationId,
      tags: [route.tag],
      summary: route.summary,
      description: AUTH_TEXT[route.auth],
      ...(pathParameters(route.path).length > 0
        ? {
            parameters: pathParameters(route.path).map((name) => ({
              name,
              in: "path",
              required: true,
              schema: { type: "string" },
            })),
          }
        : {}),
      ...(route.body
        ? {
            requestBody: {
              required: route.method !== "DELETE",
              content: { "application/json": { schema: { type: "object" } } },
            },
          }
        : {}),
      responses: {
        "200": { description: "Success." },
        default: {
          description: "Error envelope `{ error, code, details? }`; see the error table in the README.",
          content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
        },
      },
    };
    const existing = paths[route.path];
    paths[route.path] = existing ? { ...existing, [route.method.toLowerCase()]: operation } : { [route.method.toLowerCase()]: operation };
  }
  return {
    openapi: "3.1.0",
    info: {
      title: "Architect Studio HTTP API",
      version,
      description:
        "Endpoints served by packages/app/src/server.ts. Every route is listed in packages/app/src/api-docs.ts and matches the router; browser pages (/giris, /workspace, /canvas, /hesap/plan, /hesap/ayarlar) and the OAuth discovery routes are HTML/protocol surfaces documented in FRONTEND.md.",
    },
    servers: [{ url: "http://127.0.0.1:3000", description: "Local default" }],
    paths,
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "arch_live_*" },
        cookieAuth: { type: "apiKey", in: "cookie", name: "architect_session" },
      },
      schemas: {
        Error: {
          type: "object",
          required: ["error", "code"],
          properties: {
            error: { type: "string" },
            code: { type: "string" },
            details: {},
            detail: { type: "string" },
          },
        },
      },
    },
  };
}

function escapeHtml(value: string): string {
  let out = "";
  for (const char of value) {
    if (char === "&") out += "&amp;";
    else if (char === "<") out += "&lt;";
    else if (char === ">") out += "&gt;";
    else if (char === '"') out += "&quot;";
    else out += char;
  }
  return out;
}

/** `/api/docs`: a static HTML reference built from the same route table. */
export function renderApiDocsPage(version: string): string {
  const tags = [...new Set(API_ROUTES.map((route) => route.tag))];
  const sections = tags
    .map((tag) => {
      const rows = API_ROUTES.filter((route) => route.tag === tag)
        .map(
          (route) =>
            `<tr><td><span class="m m-${route.method.toLowerCase()}">${route.method}</span></td>` +
            `<td><code>${escapeHtml(route.path)}</code></td>` +
            `<td>${escapeHtml(route.summary)}</td>` +
            `<td class="auth">${escapeHtml(AUTH_TEXT[route.auth])}</td></tr>`,
        )
        .join("\n");
      return `<section><h2>${escapeHtml(tag)}</h2><table><thead><tr><th>Method</th><th>Path</th><th>What it does</th><th>Auth</th></tr></thead><tbody>
${rows}
</tbody></table></section>`;
    })
    .join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Architect Studio API docs ${escapeHtml(version)}</title>
<style>
:root { color-scheme: dark; }
body { margin: 0; padding: 32px 20px 64px; background: #0b0f14; color: #d5dde5; font: 15px/1.5 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
main { max-width: 980px; margin: 0 auto; }
h1 { margin: 0 0 4px; font-size: 26px; color: #eef3f8; }
h2 { margin: 32px 0 10px; font-size: 17px; color: #8fb8e8; }
p { margin: 0 0 12px; color: #9aa7b4; }
a { color: #6cb6ff; }
code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; color: #e6edf3; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; background: #11161d; border: 1px solid #232c36; border-radius: 8px; }
th, td { padding: 9px 12px; border-bottom: 1px solid #232c36; text-align: left; vertical-align: top; }
th { font-size: 12px; letter-spacing: .06em; text-transform: uppercase; color: #8b98a5; }
tr:last-child td { border-bottom: 0; }
.auth { color: #9aa7b4; font-size: 13px; }
.m { display: inline-block; min-width: 54px; text-align: center; padding: 2px 6px; border-radius: 4px; font: 600 12px/1.4 ui-monospace, Menlo, Consolas, monospace; }
.m-get { background: #163a2a; color: #56d364; }
.m-post { background: #1a3350; color: #6cb6ff; }
.m-put, .m-patch { background: #3a2f15; color: #e3b341; }
.m-delete { background: #3d1d21; color: #ff7b72; }
footer { margin-top: 28px; color: #7d8b99; font-size: 13px; }
</style>
</head>
<body>
<main>
<h1>Architect Studio HTTP API</h1>
<p>Version ${escapeHtml(version)} · ${API_ROUTES.length} operations · generated from the route table in <code>packages/app/src/api-docs.ts</code>.</p>
<p>Machine-readable contract: <a href="https://github.com/furkanarslangray-design/architect-studio/blob/main/docs/reference/openapi.yaml">OpenAPI 3.1 YAML</a> · error codes and shared body fields: <a href="https://github.com/furkanarslangray-design/architect-studio/blob/main/README.md#http-api">README → HTTP API</a>.</p>
<p>Request bodies are limited to 256 KB and write endpoints use a per-IP per-minute budget. Browser pages (<code>/giris</code>, <code>/workspace</code>, <code>/canvas</code>, <code>/hesap/plan</code>, <code>/hesap/ayarlar</code>) are HTML screens described in <code>FRONTEND.md</code>.</p>
<div class="table-wrap">
${sections}
</div>
<footer>Auth: session cookie <code>architect_session</code> with <code>X-CSRF-Token</code> on writes, or <code>Authorization: Bearer arch_live_*</code>. Errors use <code>{ error, code, details? }</code>.</footer>
</main>
</body>
</html>`;
}
