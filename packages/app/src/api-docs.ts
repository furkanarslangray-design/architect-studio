import { BRAND } from "./brand";
import { SITE_HEAD_TAGS } from "./site-assets";
import { TOKENS_CSS } from "./tokens";
import { THEME_BOOT_SCRIPT } from "./ui-shell";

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
  { method: "GET", path: "/api/health", tag: "System", summary: "Liveness probe: `{ ok, version }`", auth: "none" },
  { method: "GET", path: "/api/version", tag: "System", summary: "Version, tokenizer and locales: `{ name, version, tokenizer, locales }`", auth: "none" },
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
        "200":
          route.path === "/api/health"
            ? {
                description: "Success.",
                content: {
                  "application/json": {
                    schema: {
                      type: "object",
                      required: ["ok", "version"],
                      properties: { ok: { type: "boolean" }, version: { type: "string" } },
                    },
                  },
                },
              }
            : route.path === "/api/version"
              ? {
                  description: "Success.",
                  content: {
                    "application/json": {
                      schema: {
                        type: "object",
                        required: ["name", "version", "tokenizer", "locales"],
                        properties: {
                          name: { type: "string" },
                          version: { type: "string" },
                          tokenizer: { type: "string" },
                          locales: { type: "array", items: { type: "string" } },
                        },
                      },
                    },
                  },
                }
              : { description: "Success." },
        default: {
          description: "Error envelope `{ error, code, requestId, details? }`; see the error table in the README.",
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
      title: `${BRAND.name} HTTP API`,
      version,
      description:
        "Endpoints served by packages/app/src/server.ts and packages/app/src/routes/*. Every route is listed in packages/app/src/api-docs.ts and matches the router; browser pages (/giris, /workspace, /canvas, /hesap/plan, /hesap/ayarlar) and the OAuth discovery routes are HTML/protocol surfaces documented in FRONTEND.md.",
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
          required: ["error", "code", "requestId"],
          properties: {
            error: { type: "string" },
            code: { type: "string" },
            requestId: { type: "string" },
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
${SITE_HEAD_TAGS}<title>${escapeHtml(BRAND.name)} API docs ${escapeHtml(version)}</title>
<style>
${TOKENS_CSS}
html { color-scheme: dark; }
html[data-theme="light"] { color-scheme: light; }
@keyframes page-enter { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
* { box-sizing: border-box; }
body {
  margin: 0; padding: 40px 20px 72px; min-height: 100vh;
  background:
    radial-gradient(1000px 520px at 82% -12%, rgb(94 234 212 / 0.13), transparent 62%),
    var(--bg);
  color: var(--text-primary);
  font-family: "Inter", "Geist", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  font: 15px/1.6 "Inter", "Geist", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  font-size: 15px;
}
main { max-width: 1020px; margin: 0 auto; animation: page-enter var(--duration-slow) var(--ease) both; }
h1 { margin: 0 0 8px; font-size: clamp(28px, 4vw, 38px); font-weight: 650; letter-spacing: -0.03em; line-height: 1.08; }
h2 { margin: 36px 0 12px; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--accent); }
p { margin: 0 0 14px; color: var(--text-secondary); max-width: 78ch; }
a { color: var(--accent-hover); text-underline-offset: 3px; }
a:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; border-radius: 4px; }
code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; color: var(--text-primary); }
.table-wrap { overflow-x: auto; border-radius: 20px; border: 1px solid var(--border-subtle); background: var(--surface-panel); -webkit-backdrop-filter: blur(var(--glass-blur)); backdrop-filter: blur(var(--glass-blur)); box-shadow: var(--shadow-sm), inset 0 1px 0 var(--glass-highlight); }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 12px 16px; border-bottom: 1px solid var(--border-subtle); text-align: left; vertical-align: top; }
th { font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--text-tertiary); font-weight: 600; }
tr:last-child td { border-bottom: 0; }
tbody tr:hover td { background: var(--accent-soft); }
.auth { color: var(--text-secondary); font-size: 13px; }
.m { display: inline-block; min-width: 58px; text-align: center; padding: 3px 10px; border-radius: 999px; border: 1px solid var(--border-glass); font: 600 11px/1.5 ui-monospace, Menlo, Consolas, monospace; }
.m-get { background: rgb(52 211 153 / 0.14); color: var(--success); }
.m-post { background: var(--accent-soft); color: var(--accent-hover); }
.m-put, .m-patch { background: rgb(251 191 36 / 0.14); color: var(--warning); }
.m-delete { background: var(--danger-bg); color: var(--danger); }
footer { margin-top: 28px; color: var(--text-tertiary); font-size: 13px; }
/* CAD v4: mat zemin, 1px kenar, küçük yarıçap, animasyon yok. */
* { animation: none !important; }
body { background: var(--bg); font-family: system-ui, -apple-system, "Segoe UI", sans-serif; font-size: 14px; padding: 28px 16px 56px; }
main { animation: none; }
h1 { font-size: 24px; letter-spacing: 0; font-weight: 600; }
h2 { font-size: 11px; letter-spacing: 0.1em; color: var(--text-tertiary); margin: 24px 0 8px; }
a { color: var(--text-primary); text-decoration-color: var(--border-strong); text-underline-offset: 2px; }
a:hover { text-decoration-color: var(--accent); }
.table-wrap { border-radius: var(--radius-lg); background: var(--surface-panel); border: 1px solid var(--border-subtle); -webkit-backdrop-filter: none; backdrop-filter: none; box-shadow: none; }
th, td { padding: 8px 10px; font-size: 13px; }
th { font-size: 10px; letter-spacing: 0.1em; color: var(--text-tertiary); }
tbody tr:hover td { background: var(--card-hover); }
.m { border-radius: var(--radius-sm); border: 1px solid var(--border-subtle); min-width: 54px; font-size: 10px; padding: 2px 6px; }
.m-post { background: var(--card-hover); color: var(--text-secondary); }
td code, th code { font-variant-numeric: tabular-nums; }
@media (max-width: 640px) {
  body { padding: 24px 14px 56px; }
  th, td { padding: 10px 12px; }
}
@media (prefers-reduced-motion: reduce) {
  main { animation: none !important; }
}
</style>
</head>
<body data-design="D01 D02 D03 D04 D05 D06 D07 D08 D09 D10 D23 D29 D30">
<main>
<h1>${escapeHtml(BRAND.name)} HTTP API</h1>
<p>Version ${escapeHtml(version)} · ${API_ROUTES.length} operations · generated from the route table in <code>packages/app/src/api-docs.ts</code>.</p>
<p>Error answers share one envelope: <code>{ error, code, requestId, details? }</code>. Every response also carries an <code>x-request-id</code> header.</p>
<p>Machine-readable contract: <a href="https://github.com/furkanarslangray-design/architect-studio/blob/main/docs/reference/openapi.yaml">OpenAPI 3.1 YAML</a> · error codes and shared body fields: <a href="https://github.com/furkanarslangray-design/architect-studio/blob/main/README.md#http-api">README → HTTP API</a>.</p>
<p>Request bodies are limited to 256 KB and write endpoints use a per-IP per-minute budget. Browser pages (<code>/giris</code>, <code>/workspace</code>, <code>/canvas</code>, <code>/hesap/plan</code>, <code>/hesap/ayarlar</code>) are HTML screens described in <code>FRONTEND.md</code>.</p>
<div class="table-wrap">
${sections}
</div>
<footer>Auth: session cookie <code>architect_session</code> with <code>X-CSRF-Token</code> on writes, or <code>Authorization: Bearer arch_live_*</code>. Errors use <code>{ error, code, details? }</code>.</footer>
</main>
<script>${THEME_BOOT_SCRIPT}</script>
</body>
</html>`;
}
