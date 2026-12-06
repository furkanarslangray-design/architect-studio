# Architect Studio — Multi-Tenant Remote MCP Server: Execution Playbook

**Status:** planning document only. Nothing in here has been implemented yet.
**Target release:** `2.4.0` (additive; no breaking changes to the local/stdio/HTTP-API surface).
**Audience:** the implementer (human or agent) that will execute this file task by task.

---

## 0. How to use this file

1. Read §1 (baseline truth) and §2 (global rules) once.
2. Execute Tasks 1 → 8 **in order**. They are dependency-ordered, not preference-ordered.
3. After each task: run the verification command, fix everything red, then commit and push that task alone.
4. Never skip a task's verification because a later task "will prove it anyway".
5. §11–§15 are appendices (stack and pinned versions, env vars, Nx cheat sheet, backlog, open questions).
   §11 is the version authority: when an install command in a task and §11 disagree, §11 wins and one
   of them is a bug worth fixing.
6. Do not implement the backlog (§14).

---

## 1. Baseline truth (verified against the working copy, 2026-11-29)

Corrections to the mission brief — use these numbers, not the brief's:

| Fact | Actual value | Note |
|---|---|---|
| Test count | **358 tests / 45 files / 8 projects with tests** | The brief says 338. That number is stale. |
| Nx projects | **9** (`core`, `generators`, `validators`, `packager`, `app`, `reverse`, `sandbox`, `mcp`, `nx-plugin`) | |
| Root package | `architect-studio@2.4.0`, ESM-off (`module: CommonJS`), TS 5.8, Vitest 5.1, zod 4.6 | |
| Node | `.nvmrc` 24.22.1, `engines` `^22.23.4 || ^24.22.1 || >=26.12.1`, `devEngines.runtime` 24.22.1 | Do not move these pins. |
| Package manager | pnpm 12, workspace `packages/*` | `allowBuilds` already set for `esbuild`/`nx`. |
| Root scripts | `test` → `nx run-many -t test`; `typecheck` → `nx run-many -t typecheck`; `build` → `run-many -t typecheck test`; `mcp` → `tsx packages/mcp/src/index.ts` | Reuse these; do not add parallel names. |
| Imports | Every package is imported as `@architect-studio/<pkg>` via `tsconfig.base.json` `paths` | Deep imports and `../../core/src/...` are test-enforced. |
| Server | `packages/app/src/server.ts` — raw `node:http`, hand-rolled routing, `createServer(options)` factory, no framework | Add routes into this router; do not introduce Express/Fastify. |
| Store | `packages/app/src/store.ts` — `node:sqlite` `DatabaseSync`, in-memory fallback, `PRAGMA user_version` migration list | Postgres must be additive, never a replacement. |
| MCP | `packages/mcp/src/index.ts` — `createMcpServer()` registers 4 tools; `main()` wires `StdioServerTransport` | Keep stdio byte-for-byte compatible. |
| `.env.example` | First line is literally `[TEMPLATE]` | Preserve it; it is asserted by tests/docs. |

### Two live traps in the current repo

1. **The package generator does not touch `tsconfig.base.json` or `package.json`.**
   `packages/nx-plugin/src/generators/package/generator.ts` writes only
   `project.json`, `tsconfig.json`, `src/index.ts`, `tests/<name>.test.ts`.
   After every `nx g`, you must manually add:
   - a `paths` entry in `tsconfig.base.json` (`"@architect-studio/<name>": ["./packages/<name>/src/index.ts"]`),
   - a `packages/<name>/package.json` with `"name": "@architect-studio/<name>"` and its `workspace:*` deps.
   Without the first, every import of the new package fails typecheck; without the second, Nx
   ordering and the module-boundary test treat it as invisible.

2. **`packages/app/tests/module-boundaries.test.ts` hard-codes the package list.**
   Its relative-cross-import regex is `\.\.\/\.\.\/(?:core|generators|packager|validators|reverse|sandbox)\/src`.
   Add each new package name to that alternation in the same commit that creates it, otherwise the
   enforcement silently stops covering the new package.

---

## 2. Global rules (apply to every task)

### 2.1 Nx is the only orchestrator

- Create packages **only** through the local generator:
  ```bash
  pnpm nx g @architect-studio/workspace-plugin:package billing --description="Polar.sh billing, auth, and cloud storage adapters"
  ```
  The generator accepts exactly two options (`name`, kebab-case; `description`). It rejects
  duplicate directories and non-kebab names. Do not hand-scaffold a package.
- Run work through Nx targets, never raw `tsc`/`vitest` invocations for verification:
  - touched projects: `pnpm nx affected -t typecheck test`
  - everything: `pnpm nx run-many -t typecheck test`
  - one project (fast loop, saves CPU): `pnpm nx run app:typecheck` / `pnpm nx run app:test`
- Keep the Nx cache warm. Do **not** pass `--skip-nx-cache` unless you are diagnosing a suspected
  stale-cache bug; it multiplies CPU cost with no benefit otherwise.

### 2.2 Module boundaries

- Import only through `@architect-studio/<pkg>` (plus declared subpaths such as
  `@architect-studio/sandbox/types`). No `@architect-studio/core/src/...`, no `../../core/...`.
- Allowed dependency direction after this mission (keep it acyclic):

  ```
  app  ──> db, cloud, billing, mcp, core, generators, packager, reverse, sandbox, validators
  mcp  ──> db, cloud, billing, core, generators, packager, reverse, validators
  billing ──> db            cloud ──> (nothing internal)
  db   ──> core
  ```
  `mcp` today has no edge to `app`, so `app → mcp` is safe (no cycle). Do **not** add `mcp → app`;
  put shared HTTP/auth plumbing in `db`/`billing`/`cloud` or in `app`, never in `mcp → app`.

### 2.3 Backward compatibility contract

These must all still be true at the end, with zero cloud env vars set:

- `pnpm mcp` speaks stdio MCP, 4 tools, same schemas.
- `pnpm dev` serves the same `/api/*` routes with the same bodies, codes and headers.
- `pnpm test` passes **offline**, with no Postgres, no S3, no Polar, no GitHub token.
- `POST /api/reverse { path }` keeps its allowlist + queue + SSE behaviour.
- Package determinism (`sha256`, fixed mtimes, store/deflate profiles) is untouched.
- `.env.example` stays additive; no existing variable changes meaning.

The rule of thumb: **new capability must be opt-in by env var, and absent env must degrade to
today's behaviour silently, never to an error.**

### 2.4 Minimal CPU and network budget

This is a hard requirement, not a nicety.

- **Batch installs.** At most one `pnpm add` per task, and prefer dependency-free designs first.
  Use `--prefer-offline`; add `--frozen-lockfile` only for `install`, never for `add`.
- **One lockfile touch per task.** Run `pnpm install` once at the end of a task, not after every file edit.
- **No new test framework, no new bundler, no new HTTP framework, no ORM CLI in the request path.**
- **Network in tests is forbidden by default.** Every cloud-backed test must be either:
  - a unit test with an injected fake (`send` mock, `fetch` mock, in-memory object store), or
  - an integration test gated by `describe.skipIf(!process.env.<X>)`.
  `pnpm test` must remain green with the network unplugged.
- **Do not call vendor APIs per request.** Entitlement checks read local tables; Polar is contacted
  only on webhook receipt and on batched usage ingestion. S3 is contacted only on generate.
- **Never buffer what you can stream.** The ZIP path already streams; keep it streaming into S3.
- **Reuse existing machinery.** LRU (`packages/core/src/lru.ts`), the reverse queue, the job store,
  and `withTimeout` already exist — extend them instead of writing new ones.

### 2.5 Per-task definition of done

A task is done only when all of these hold:

1. New/changed code compiles: `pnpm nx affected -t typecheck` → 0 errors, 0 projects skipped by accident.
2. Tests pass: `pnpm nx affected -t test` (or the affected set it selects) → all green.
3. New behaviour is covered by at least one assertion that **fails without the change**.
4. Boundary test still green (`packages/app/tests/module-boundaries.test.ts`).
5. `docs`/README text that the change contradicts is updated in the same commit.
6. `git status` shows only intended files. No `.env`, no `*.db`, no `node_modules`, no
   `package-lock.json`, no temp dirs.
7. Commit + push (see §2.6).

### 2.6 Commit and push discipline

- One commit per task, conventional-commit subject, body that names the invariant added.
- Push after every task; do not batch pushes.
- Never write a token into a file, the commit, or the chat. If the project secret is not reachable
  from the shell, use the machine's already-authenticated identity via a one-shot credential helper:

  ```bash
  git -c credential.helper='!f() { echo username=x-access-token; echo "password=$(gh auth token)"; }; f' \
      push origin HEAD:main
  ```

  (This is the same mechanism used for the v2.3.0 release; it keeps the token out of the repo and
  out of shell history as a literal.)
- Suggested subjects:
  1. `feat(db): add postgres tenant store beside the sqlite fallback`
  2. `feat(auth): add oauth 2.1 and personal api key authentication`
  3. `feat(mcp): serve the four tools over streamable http`
  4. `feat(cloud): store generated packages in s3/r2 with presigned downloads`
  5. `feat(billing): handle polar subscription webhooks`
  6. `feat(billing): gate tools by entitlement and meter usage`
  7. `feat(reverse): clone remote github repositories safely`
  8. `feat(sandbox): require container isolation in remote mode`
  Final: `feat: add multi-tenant remote MCP, OAuth 2.1, R2 storage, and Polar.sh billing`

---

## 3. Package plan

Create exactly **three** new packages, all via the generator; do not create more.

| Package | Purpose | Allowed internal deps |
|---|---|---|
| `packages/db` | Drizzle schema, Postgres store, API-key hashing, tenant scoping, entitlement reads | `core` |
| `packages/cloud` | S3/R2 object store adapter + presigner, in-memory adapter | — |
| `packages/billing` | Polar client wrapper, webhook verification, plan mapping, usage meter buffer | `db` |

Everything HTTP-shaped (routes, middleware, request auth) stays in `packages/app`.
Everything tool-shaped stays in `packages/mcp`.

```bash
pnpm nx g @architect-studio/workspace-plugin:package db \
  --description="Drizzle schema, postgres tenant store and api key hashing"
pnpm nx g @architect-studio/workspace-plugin:package cloud \
  --description="S3 and Cloudflare R2 object storage adapters with presigned downloads"
pnpm nx g @architect-studio/workspace-plugin:package billing \
  --description="Polar.sh subscriptions, entitlement checks and usage metering"
```

Then, per package: add the `tsconfig.base.json` path, add `package.json` (`@architect-studio/db`
etc. + `workspace:*` deps), and extend the module-boundary regex alternation (§1, trap 2).

---

## 4. Task 1 — Workspace packages & multi-tenant PostgreSQL store

**Goal:** persistence can be Postgres, without changing any local behaviour or existing signature.

### Install (one command set, one lockfile touch)

```bash
pnpm add -w postgres@4.1.1 drizzle-orm@0.45.4 --prefer-offline
pnpm add -Dw drizzle-kit@0.31.11 --prefer-offline
pnpm install --prefer-offline
```

Versions are pinned per §11.2 (verified on the npm registry 2026-11-29); the lockfile keeps the exact
resolved build. Notes:
- `drizzle-orm` is imported but only *used* when `DATABASE_URL` exists — import it lazily inside the
  Postgres factory so the sqlite path never pays for loading it.
- `drizzle-kit` is a dev tool only. It must never be imported by runtime code (add that to the
  module-boundary expectations).
- `drizzle-orm@0.45.4` and `drizzle-kit@0.31.11` are separate release trains. **Smoke-test the pair
  before declaring the task done:** run `pnpm drizzle-kit generate` once against the new schema. If the
  kit cannot read the 0.45 metadata, hold `drizzle-orm` at the newest `0.44.x` the kit supports (check
  with `pnpm view drizzle-orm versions --json | tail -40`) and keep the kit at 0.31.11 — never upgrade
  the kit to chase the ORM in this task.

### Schema (`packages/db/src/schema.ts`)

Tables, all with `id uuid primary key default gen_random_uuid()` unless noted:

| Table | Key columns | Notes |
|---|---|---|
| `users` | `id`, `github_id` (unique, nullable), `github_login`, `email`, `created_at`, `plan` (`free`/`pro`/`team`, default `free`), `plan_period_end` | `plan` is a denormalized cache of billing state; `billing` writes it. |
| `api_keys` | `id`, `user_id` (FK, `on delete cascade`), `name`, `prefix` (first 12 chars, indexed), `token_hash` (sha256 hex, unique), `created_at`, `last_used_at`, `revoked_at` | Plaintext tokens are never stored. |
| `projects` | `id`, `user_id` (FK), `name`, `created_at` | indexed `(user_id, created_at desc)` |
| `revisions` | `id`, `project_id` (FK cascade), `state_json` (jsonb), `message`, `source`, `created_at` | indexed `(project_id, created_at desc)` |
| `packages` | `id`, `project_id` (FK cascade), `revision_id` (nullable), `sha256`, `bytes`, `object_key` (nullable), `created_at` | `object_key` is new; sqlite ignores it. |
| `oauth_clients` | `client_id` pk, `client_name`, `redirect_uris` (jsonb), `created_at`, `ip` | DCR records; cap length + count. |
| `oauth_tokens` | `token_hash` pk, `client_id`, `user_id`, `scopes`, `expires_at`, `refresh_hash`, `revoked_at` | Store hashes only. |
| `billing_events` | `event_id` pk, `type`, `received_at` | Idempotency for webhook replays. |
| `usage_events` | `id`, `user_id`, `tool` (`architect.generate` etc.), `units`, `meta` jsonb, `created_at` | Source of truth for quota counting. |

Indexes matter here: every tenant query is `where user_id = $1`, so
`(user_id, created_at desc)` on projects and `(user_id, created_at)` on `usage_events` are load-bearing.

### Tenant scoping design — avoid a signature break

Do **not** rewrite `ProjectStore`'s methods with a new first parameter; that would touch every call
site and every existing test. Instead:

```ts
export interface TenantedStore {
  forUser(userId: string): ProjectStore;
}
```

- `packages/db/src/store.ts` implements `createPostgresStore({ connectionString })` returning a
  `TenantedStore`; `forUser` returns a `ProjectStore`-shaped facade whose every query is filtered by
  that `userId` (inserts set it, reads add `where eq(projects.userId, id)`).
- The existing sqlite store gains the same `forUser` method: it ignores the id when the local user is
  the only writer, so local tests and CLI behaviour are unchanged.
- `packages/app/src/store.ts` exports `createStoreFromEnv()`:
  - `DATABASE_URL` set → `createPostgresStore(...)` (fail fast with a clear message if it cannot connect)
  - else → today's `createProjectStore({ path: ARCHITECT_DB })`

**Hard invariant:** a store facade obtained with `forUser(a)` must never be able to read or write a
row owned by `b`. Add a test with two users and identical project names that asserts 0/1 visibility
both ways, plus a test that `getProject(<id of b>)` returns `undefined` for `a`.

### API keys (`packages/db/src/keys.ts`)

- Format: `arch_live_` + 32 bytes from `crypto.randomBytes` encoded base64url (no padding) →
  `^arch_live_[A-Za-z0-9_-]{43}$`.
- Store `sha256(token)` hex + `prefix` = first 12 characters of the full string.
- Verify: look up by hash, compare with `crypto.timingSafeEqual` on the hex buffers, reject if
  `revoked_at` is set.
- `last_used_at`: update at most once per key per 60 s (compare-and-set in memory first) to avoid a
  write per request.
- Never log the token, prefix included-in-error-text is fine, the secret never is.

### Migrations

- `drizzle-kit generate` output lives in `packages/db/drizzle/`; commit it.
- Apply **only** through an explicit command (`pnpm db:migrate`, a small script in `packages/db`),
  or automatically at boot when `ARCHITECT_MIGRATE=1`. Never migrate inside a request handler.
- The sqlite `PRAGMA user_version` framework stays as-is; the two schemas evolve independently.

### Tests (no database required)

- `packages/db/tests/schema.test.ts`: table/column presence, index names, `not null`/FK/cascade
  by inspecting the exported Drizzle table objects (pure, offline, fast).
- `packages/db/tests/keys.test.ts`: format, hash stability, timing-safe verify, revoked key,
  malformed key.
- `packages/db/tests/tenant.test.ts`: `describe.skipIf(!process.env.TEST_DATABASE_URL)` — two-tenant
  isolation, project/revision/package round-trip, `forUser` cannot cross read.

### Verify & ship

```bash
pnpm nx run-many -t typecheck test
git add -A && git commit -m "feat(db): add postgres tenant store beside the sqlite fallback"
git -c credential.helper='!f() { echo username=x-access-token; echo "password=$(gh auth token)"; }; f' push origin HEAD:main
```

**Risks:** a `postgres` import at module top would break offline tests and the sqlite path → import
lazily. Drizzle version drift against `drizzle-kit` → record both resolved versions in the commit body.

---

## 5. Task 2 — OAuth 2.1 and personal API keys

**Goal:** every protected route resolves an auth context, or answers 401 with a discoverable challenge.

### Dependency decision (minimal-deps rule)

Use the SDK's built-in router — **do not** add `@openauthjs/openauth`:

```ts
import { mcpAuthRouter } from "@modelcontextprotocol/sdk/server/auth/router.js";
```

`mcpAuthRouter` already serves `/.well-known/oauth-authorization-server`,
`/.well-known/oauth-protected-resource`, `/authorize`, `/token`, `/register` and `/revoke`, and
validates PKCE. You supply an `OAuthServerProvider` implementation backed by `db`:

| Provider method | Behaviour |
|---|---|
| `clientsStore.getClient` / `registerClient` | DCR into `oauth_clients`; reject non-https redirect URIs except `http://127.0.0.1`/`localhost`; cap 10 clients per IP per hour; cap `redirect_uris` at 5 and names at 80 chars. |
| `authorize` | Redirect to GitHub OAuth (`GITHUB_CLIENT_ID`/`GITHUB_CLIENT_SECRET`) with our own `state`; on callback, upsert `users` by `github_id`, mint a code (60 s TTL, single use, bound to `code_challenge`), redirect back with `code`+`state`. |
| `challengeForAuthorizationCode` | Return the stored `code_challenge`; only `S256` accepted — reject `plain` with `invalid_request`. |
| `exchangeAuthorizationCode` | Verify PKCE verifier hash, issue access token (1 h) + refresh token (30 d), store **hashes** only. |
| `exchangeRefreshToken` | Rotate: revoke the old refresh token, issue a new pair. |
| `verifyAccessToken` | Hash lookup, check `expires_at`/`revoked_at`, return `AuthInfo { token, clientId, scopes, expiresAt, extra: { userId, plan } }`. |

GitHub login is only used for identity; the GitHub token is stored encrypted or, better, **not at
all** unless the user explicitly grants `repo` scope for private clones (Task 7). Default: request
`read:user user:email` only, and do not persist the GitHub token.

### Dual authentication

Resolve order in one place, `packages/app/src/auth.ts`:

```
Authorization: Bearer <token>
  ├─ starts with "arch_live_" → API key path  → db.verifyApiKey()      → kind: "api_key"
  ├─ otherwise                → OAuth path    → provider.verifyAccessToken() → kind: "oauth"
  └─ absent / invalid         → 401 with WWW-Authenticate
```

`WWW-Authenticate` must carry resource metadata so MCP clients can auto-discover:

```
WWW-Authenticate: Bearer resource_metadata="<OAUTH_ISSUER_URL>/.well-known/oauth-protected-resource"
```

Resolved context, used everywhere:

```ts
export interface AuthContext {
  userId: string;
  kind: "oauth" | "api_key";
  plan: "free" | "pro" | "team";
  scopes: string[];
  githubToken?: string; // present only when the user explicitly granted repo scope
}
```

**Local mode:** when `OAUTH_ISSUER_URL` is unset, auth is disabled and every request resolves to
`{ userId: LOCAL_USER_ID, kind: "oauth", plan: "pro", scopes: ["*"] }` so the 358 existing tests and
`pnpm dev` keep working unchanged. That single constant is the compatibility seam — do not scatter
`if (remote)` checks.

**Attach, don't hide.** Prefer an explicit `context` argument flowing down through route handlers and
MCP tool wrappers over a module-global. For the MCP HTTP transport, the SDK already exposes the
decoded auth on the request object (`req.auth` as `AuthInfo`); put `userId`/`plan` into
`AuthInfo.extra` so tool handlers receive it without extra plumbing.

### Routes to protect

`/mcp`, `/api/generate`, `/api/preview`, `/api/reverse*`, `/api/sandbox`, `/api/projects*`,
`/api/chat`. Leave public: `/`, `/api/health`, `/api/version`, `/api/i18n`, `/.well-known/*`,
`/api/webhooks/polar` (signature-authenticated instead).

### Tests

`packages/app/tests/auth.test.ts` (offline, fake provider + fake DB):
- missing header → 401 + `WWW-Authenticate` containing `resource_metadata`
- malformed scheme (`Basic`, `Bearer` with junk) → 401
- random token → 401, no DB timing hint, no token echo in body
- `arch_live_` key, valid → 200 and `userId` extracted correctly
- `arch_live_` key, revoked → 401
- OAuth access token, valid → 200, `kind: "oauth"`
- OAuth token expired → 401
- auth disabled (no `OAUTH_ISSUER_URL`) → local user, 200

PKCE unit tests: `plain` rejected, wrong verifier rejected, reused code rejected, expired code rejected.

### Verify & ship

```bash
pnpm nx affected -t typecheck test
git add -A && git commit -m "feat(auth): add oauth 2.1 and personal api key authentication"
git push   # with the credential-helper form from §2.6
```

**Risks:** the SDK's auth router expects specific paths and JSON error shapes — mount it before the
generic 404 handler and let it own its subpaths. Do not rate-limit `/token` by IP so aggressively that
legitimate token refreshes fail; 60/min is enough.

---

## 6. Task 3 — Remote MCP transport (Streamable HTTP)

**Goal:** the same 4 tools over `POST/GET/DELETE /mcp`, tenant-scoped, with stdio untouched.

### Implementation

1. `packages/mcp/src/index.ts` — keep `createMcpServer()` but give it an optional context:
   ```ts
   export interface McpRequestContext { userId: string; plan: string; locale?: string }
   export function createMcpServer(context?: McpRequestContext): McpServer
   ```
   Tool registration closes over `context`; handlers pass `userId` into `architectGenerate` etc.
   Cost is trivial (no I/O in construction), so one server instance per request is acceptable and is
   the simplest correct way to scope tenants — no shared mutable state between users.
2. Export a stdio-safe entry that keeps `main()` semantics exactly as today (no context → local user).
3. `packages/app/src/mcp-http.ts` — mount in `createServer`:
   ```ts
   const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined }); // stateless
   const server = createMcpServer(ctxFrom(req));
   await server.connect(transport);
   await transport.handleRequest(req, res, parsedBody?);
   ```
   - **Stateless by default** (`sessionIdGenerator: undefined`): no session table, no memory growth,
     works behind any number of instances, and each request re-authenticates — exactly what a
     multi-tenant remote server wants. `DELETE /mcp` answers `405` in this mode; document that.
   - Stateful mode (a `sessionIdGenerator` + `Map` bounded by the existing LRU, 30 min idle TTL,
     max 1000 sessions) stays available behind `MCP_STATEFUL=1` for clients that need it. Without the
     bound, this map is a memory leak under load.
   - **Critical:** the transport must consume the request body itself. Do not call `readJsonBody`
     (which buffers) before handing the request to the transport, and do not apply the per-IP
     bucket *before* the body is read in a way that leaves an unread socket.

### Verify (integration, offline)

`packages/app/tests/mcp-http.test.ts`:
- bind on `127.0.0.1:0`, get the port from `server.address()`
- connect with the SDK's `Client` + `StreamableHTTPClientTransport` and a stubbed `fetch` header
  injection (`Authorization: Bearer arch_test_...` against the fake auth provider)
- assert `initialize` → `serverInfo.name === "architect-studio"`, `tools/list` → exactly 4 tools with
  the current names, `tools/call` for `architect_preview` returns a result
- assert unauthenticated `POST /mcp` → 401, not 500
- assert `GET /mcp` without an `Accept: text/event-stream` behaves per SDK (400/405, documented)
- assert stdio still works (existing test already covers `initialize`/`tools/list`; keep it)

### Verify & ship

```bash
pnpm nx affected -t typecheck test
git add -A && git commit -m "feat(mcp): serve the four tools over streamable http"
```

**Risks:** double body reads (hang), and unbounded sessions. Both are covered by the notes above.

---

## 7. Task 4 — Cloud object storage for generated ZIPs

**Goal:** in remote mode, `architect_generate` uploads the streamed ZIP and returns a 24 h presigned URL.

### Install

```bash
pnpm add -w @aws-sdk/client-s3@3.1179.0 @aws-sdk/s3-request-presigner@3.1179.0 --prefer-offline
pnpm install --prefer-offline
```

Both packages ship from the same AWS SDK v3 release train (`aws/aws-sdk-js-v3`); their versions must
stay **identical** (here `3.1179.0`), otherwise the presigner pulls a second core. Do **not** add
`@aws-sdk/lib-storage`: `PutObjectCommand` accepts a `Readable` in Node, so the already-streaming ZIP
can go straight through without a second dependency or an extra buffer.

### Adapter (`packages/cloud/src/index.ts`)

```ts
export interface ObjectStore {
  put(key: string, body: NodeJS.ReadableStream | Buffer, opts: { contentType: string; contentLength: number }): Promise<void>;
  presignGet(key: string, opts: { expiresInSeconds: number; downloadName?: string }): Promise<string>;
  head(key: string): Promise<{ size: number } | undefined>;
}
```

- `createS3Store({ endpoint, region, bucket, accessKeyId, secretAccessKey })` — `forcePathStyle: true`
  (required for R2 and MinIO), `region` defaults to `"auto"`.
- `createMemoryStore()` — used by tests and by local/demo mode; keys map to Buffers in an LRU
  (reuse `packages/core/src/lru.ts`, 32 entries).
- `createStoreFromEnv()` returns `undefined` when `S3_BUCKET` is absent → caller keeps today's
  behaviour (write the ZIP to `outputPath` / stream it to the HTTP response).

### Key layout and dedupe

- Key: `packages/{userId}/{sha256}.zip` (content-addressed inside the tenant).
- Before upload, `head(key)`; if present, skip the `put` and reuse. This saves CPU *and* bandwidth on
  repeated generations — directly serves the minimal-load requirement.
- Upload: `ContentType: application/zip`, `ContentLength: sizeBytes` (we already measure it),
  `ContentDisposition: attachment; filename="agent-package.zip"`, `CacheControl: private, max-age=0`.

### Response shape

`architect_generate` in remote mode returns, alongside the manifest summary it already returns:

```json
{
  "package": {
    "sha256": "…",
    "bytes": 231884,
    "downloadUrl": "https://…",
    "expiresAt": "2026-11-30T12:00:00.000Z",
    "deduped": true
  }
}
```

Also set the existing `X-Package-SHA256` header on the HTTP path. Never log a presigned URL (it is a
bearer credential for the object).

### Tests

`packages/cloud/tests/store.test.ts` (fully offline):
- memory store put/head/presign round-trip; presign uses a deterministic fake
- S3 store with a mocked `S3Client.send`: asserts `Bucket`/`Key`/`ContentType`/`ContentLength`,
  that `head` short-circuits `put` on a hit, and that the presigned expiry is ≤ 86400 (S3 caps at 7 days)
- `createStoreFromEnv()` returns `undefined` without `S3_BUCKET` (compat guard)
- app-level test: `architect_generate` with an injected fake store returns `downloadUrl` and records
  the right key; without a store it behaves exactly as today

### Verify & ship

```bash
pnpm nx affected -t typecheck test
git add -A && git commit -m "feat(cloud): store generated packages in s3/r2 with presigned downloads"
```

---

## 8. Task 5 — Polar.sh subscriptions and usage webhooks

**Goal:** subscription lifecycle events land in Postgres and drive `users.plan`.

### Install

```bash
pnpm add -w @polar-sh/sdk@1.3.3 --prefer-offline
pnpm install --prefer-offline
```

`@polar-sh/sdk@1.3.3` is the TypeScript SDK generated from the Polar OpenAPI spec
(`polarsource/polar`, directory `sdk/typescript`). It is 1.x (stable); do not pin a 0.x line.

### Webhook route

`POST /api/webhooks/polar` in `packages/app/src/server.ts`:

1. Read the **raw** body. The current `readJsonBody` parses; add `readRawBody(request, MAX_BODY_BYTES)`
   beside it and use that here. Signature verification over re-serialized JSON fails subtly.
2. Verify with `POLAR_WEBHOOK_SECRET` (SDK helper, e.g. `validateEvent(rawBody, headers, secret)`).
   Invalid/missing signature → `400` with `code: "invalid_signature"`. Do not reveal which part failed.
3. Dedupe on `event.id` via `billing_events` (insert-or-ignore); a duplicate returns `200` and does nothing.
   Polar retries; without this, retries double-apply state.
4. Apply transitions, then respond `200` fast (target < 50 ms, no vendor round-trips inside the handler).

State mapping (`packages/billing/src/plans.ts`, table-driven):

| Event | Effect on `users` |
|---|---|
| `subscription.created` / `subscription.active` | `plan` ← product map, `plan_period_end` ← `current_period_end` |
| `subscription.updated` | re-map plan, update period end |
| `subscription.canceled` | keep plan until `plan_period_end` (grace period), flag `cancel_at_period_end` |
| `subscription.revoked` | `plan` ← `free`, clear period end |
| unknown type | recorded in `billing_events`, no state change, `200` |

Product → plan mapping from env (`POLAR_PRODUCT_PRO`, `POLAR_PRODUCT_TEAM`), so product ids never
live in code.

### Tests (no network)

- valid signature + `subscription.active` → user plan becomes `pro`
- tampered body / missing header / wrong secret → `400 invalid_signature`
- replay of the same `event.id` → `200`, plan unchanged, one row in `billing_events`
- table-driven lifecycle: active → canceled → revoked walks plan through `pro → pro (grace) → free`
- unknown event type → `200`, no change
- oversized body → `413`/`400` per existing `MAX_BODY_BYTES` behaviour

### Verify & ship

```bash
pnpm nx affected -t typecheck test
git add -A && git commit -m "feat(billing): handle polar subscription webhooks"
```

**Risks:** webhook route must be exempt from bearer auth (it is, in the public list from Task 2) and
must not inherit a body-size cap smaller than Polar's largest event.

---

## 9. Task 6 — Entitlement gate and usage meter

**Goal:** paid capability is gated locally, and usage is reported to Polar without adding latency.

### Entitlements (`packages/billing/src/entitlements.ts`)

Free tier (tunable via env, defaults chosen to be generous enough for demos):

| Action | free | pro | team |
|---|---|---|---|
| `architect_preview` / `architect_validate` | unlimited (cheap, no LLM) | unlimited | unlimited |
| `architect_generate` | 20 / month | 1 000 / month | 10 000 / month |
| `architect_reverse_engineer` | 10 / month | 500 / month | 5 000 / month |
| `architect_sandbox` | **disabled** | 200 / month | 2 000 / month |

- Counting reads `usage_events` for the current calendar month (`select count(*) where user_id = $1
  and tool = $2 and created_at >= month_start`). No vendor call, no cache needed; the index from
  Task 1 makes it a single index scan.
- A cheap in-process memo (existing LRU, 30 s TTL, keyed `userId:tool`) keeps a burst from re-querying;
  entitlement correctness tolerance of 30 s is acceptable and documented.

### Gate middleware

One function, called by both surfaces:

```ts
export async function authorizeTool(ctx: AuthContext, tool: ToolName): Promise<GateDecision>;
// { ok: true } | { ok: false; reason: "quota_exhausted" | "plan_required" | "unauthenticated"; checkoutUrl?: string }
```

- **HTTP:** `402 Payment Required` with `{ code: "payment_required", reason, checkoutUrl, upgrade }`.
- **MCP:** there is no per-call HTTP status. Return a tool result with `isError: true`,
  human-readable `content`, and `structuredContent: { code: "payment_required", reason, checkoutUrl }`.
  Document this shape in `docs/reference/mcp.md` — it is the contract clients will key off.
- Never gate before authentication; 401 wins over 402.

### Meter (after success only)

- Emit events `architect.generate`, `architect.preview` (optional), `architect.validate` (optional),
  `architect.reverse`, `architect.sandbox` via `polar.events.ingest({ events: [...] })` with
  `externalCustomerId: userId`, `name`, `metadata: { tokens, durationMs, sha256? }`.
- **Buffer, don't await:** push into an in-process queue, flush on size (25) or time (10 s);
  drop-oldest on overflow with a counter log. The response is sent before any vendor call.
- **Idempotency:** metadata carries `idempotencyKey = ${userId}:${requestId}` so a retry cannot double-bill.
- Local mode: `POLAR_ACCESS_TOKEN` absent → meter is a no-op, quota uses the same local table (so
  tests can exercise quota without any vendor).
- Failure to ingest must never fail a tool call: log once per flush window, keep going.

### Tests

- quota: 20 free generates pass, 21st returns `payment_required` with a `checkoutUrl`
- `architect_sandbox` on free → `plan_required` immediately
- `pro` user over the pro cap → blocked
- meter flush on size and on timer with a mocked `events.ingest`; asserts `externalCustomerId` and
  the tool name mapping
- vendor throw → tool call still succeeds, no unhandled rejection
- 401 (unauthenticated) is not converted to 402

### Verify & ship

```bash
pnpm nx affected -t typecheck test
git add -A && git commit -m "feat(billing): gate tools by entitlement and meter usage"
```

---

## 10. Tasks 7 & 8 — Remote reverse engineering and sandbox isolation

### Task 7 — `repoUrl` cloning (`packages/reverse/src/clone.ts` + app/mcp wiring)

**Accepted input:** `owner/repo`, `https://github.com/owner/repo`, `https://github.com/owner/repo.git`.
Note: the mission's example `https://github.com` is truncated — accept it only as part of a full path.

**Validation (pure function, no I/O, unit-tested first):**
- `new URL()`; require `https:`; require hostname exactly `github.com` (or one of `GIT_CLONE_ALLOWED_HOSTS`,
  empty by default); reject any `username`/`password` in the URL; reject a non-default `port`;
  reject query/fragment; path must match `^/[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}(\.git)?$`;
  reject `..`, leading `-`, and anything that survives into argv unharmed. Rebuild the URL from the
  parsed components — never pass the user's original string to `spawn`.

**Clone invocation:**
```ts
spawn("git", [
  "-c", "credential.helper=", "-c", "http.followRedirects=false",
  "clone", "--depth", "1", "--single-branch", "--no-tags", "--no-hardlinks",
  url, dir,
], { shell: false, env: SAFE_ENV });
```
- `SAFE_ENV`: `PATH`, `HOME` (isolated), `LANG`, plus `GIT_TERMINAL_PROMPT=0` so a private repo never
  blocks on a prompt.
- **Private repos:** do not put the token in the URL (it appears in `ps`). Write a `GIT_ASKPASS`
  script into a `0700` temp dir that echoes `$GIT_TOKEN`, pass `GIT_ASKPASS=<path>` via env, and
  delete the dir in `finally`. `GIT_USERNAME=x-access-token`, `GIT_TOKEN=<githubToken>`.
- Timeout (default 60 s, `GIT_CLONE_TIMEOUT_MS`) via `withTimeout`; kill the child on timeout.
- Post-clone size guard before scanning: walk the clone, abort if > `GIT_CLONE_MAX_BYTES` (default
  200 MB) or > `GIT_CLONE_MAX_FILES` (default 20 000). Abort = structured error, not a crash.
- Serve through the existing reverse queue (concurrency 2) so clones cannot starve `/api/reverse`.
- **Cleanup guarantee:** `const dir = await mkdtemp(join(tmpdir(), "architect-clone-"))` then
  `try { … } finally { await rm(dir, { recursive: true, force: true }) }`, with a prefix assertion
  before `rm` as defence in depth.

**Wiring:** `architect_reverse_engineer` and `POST /api/reverse` accept `repoUrl` (mutually exclusive
with `path`; both or neither → `400 invalid_target`). Remote mode refuses `path` entirely
(`path_not_allowed`) — a multi-tenant server must never read the host filesystem for a caller.

**Tests (no network, `clone` injected):**
- 10+ URL validation cases (accept/reject tables) including `https://github.com` alone, `git://`,
  `file://`, `https://user:pw@github.com/…`, `https://github.com:8443/…`, `owner/repo/../../etc`,
  `-oProxyCommand=…`
- argv assertion: `--depth 1` present, `shell: false`, no token in argv
- private repo without token → structured error, no prompt hang
- cleanup on success, on throw, and on timeout: temp dir gone, `rm` called
- oversized clone → structured error, cleanup happened

**Commit:** `feat(reverse): clone remote github repositories safely`
**Verify:** `pnpm nx affected -t typecheck test`

### Task 8 — Sandbox isolation in remote mode + env/docs

**Rule:** when `ARCHITECT_REMOTE_MODE=1` (set automatically by the remote server bootstrap), only
container drivers are eligible: `docker` or `podman`. `temp-dir`, `bwrap`, `firejail`, `systemd-run`
are excluded — the first executes untrusted code on the host, the others are not a multi-tenant
boundary against a hostile package.

Container flags (both drivers):
```
--network none
--memory 512m --memory-swap 512m
--cpus 1
--read-only
--tmpfs /tmp:size=64m,noexec,nosuid
--pids-limit 256
--cap-drop ALL --security-opt no-new-privileges
--user 65534:65534
--workdir /workspace
```
No host env passthrough beyond the existing allowlist; no volume mounts other than the generated
package's temp dir (read-only).

When no container runtime is available in remote mode: throw
`SandboxUnavailableError` with `code: "remote_isolation_required"` and a message naming the missing
runtime. **Never** silently fall back to `temp-dir` — that is the whole point of the task.

**Docs:** update `.env.example` (additive, keep `[TEMPLATE]` as line 1) and `README.md` /
`README.tr.md` with the new variables and the statement that remote mode requires a container runtime.
Keep the versioning policy text intact; call this an additive 2.4 change.

**Tests:** remote mode rejects `temp-dir` even when it is the only available driver; remote mode
picks docker over podman per documented order (or vice versa — pick one, assert it); container argv
contains every flag above; local mode still resolves `auto → temp-dir`; error code asserted.

**Commit:** `feat(sandbox): require container isolation in remote mode`
**Verify:** `pnpm nx run-many -t typecheck test` (full suite, as the mission requires at the end)

### Final step

```bash
git status                    # only intended files; no .env, no *.db, no lockfile churn beyond pnpm-lock.yaml
git add -A
git commit -m "feat: add multi-tenant remote MCP, OAuth 2.1, R2 storage, and Polar.sh billing"
git -c credential.helper='!f() { echo username=x-access-token; echo "password=$(gh auth token)"; }; f' push origin HEAD:main
gh run list --limit 3         # confirm CI is green; fix and re-push if red
```

---

## 11. Appendix A — Technology stack, upstream repositories and pinned versions

Every version below was read from the npm registry (`https://registry.npmjs.org/<pkg>/latest`) and
from GitHub on **2026-11-29**, the date this plan was written. The repository declares caret ranges
(`^x.y.z`); `pnpm-lock.yaml` records the exact resolved build. The tables give both the range to
declare and the version resolved at writing time.

Re-verify any row with one cheap call (no install):

```bash
curl -s https://registry.npmjs.org/<pkg>/latest | grep -o '"version":"[^"]*"' | head -1
```

### 11.1 Runtime and toolchain already in the repo (do not change)

| Component | Declared | Source repository | Notes |
|---|---|---|---|
| Node.js | `24.22.1` (`.nvmrc`, `devEngines.runtime`) | `github.com/nodejs/node` | `engines`: `^22.23.4 || ^24.22.1 || >=26.12.1`. `node:sqlite` needs ≥22.5, so the floor is safe. |
| pnpm | 12.x | `github.com/pnpm/pnpm` | `pnpm-workspace.yaml` already lists `packages/*` and `allowBuilds`. |
| TypeScript | `^5.8.3` | `github.com/microsoft/TypeScript` | `module: CommonJS`, `moduleResolution: Node`, `strict`, `noEmit`. |
| Nx | `^24.0.6` | `github.com/nrwl/nx` | All orchestration goes through it (§2.1). |
| Vitest | `^5.1.2` | `github.com/vitest-dev/vitest` | Per-package `test` targets call `vitest run packages/<pkg>`. |
| tsx | `^4.20.0` | `github.com/privatenumber/tsx` | Runs `packages/app/src/cli.ts` and `packages/mcp/src/index.ts`. |
| zod | `^4.6.7` | `github.com/colinhacks/zod` | Schemas for state, contract and MCP tool inputs. |
| @modelcontextprotocol/sdk | `^1.32.2` | `github.com/modelcontextprotocol/typescript-sdk` | Provides `McpServer`, `StdioServerTransport`, `StreamableHTTPServerTransport` and `mcpAuthRouter`. |
| jszip | `^3.10.1` | `github.com/Stuk/jszip` | Streaming ZIP; do not replace during this mission. |
| yaml | `^2.8.1` | `github.com/eemeli/yaml` | OpenAPI/AsyncAPI output. |
| gpt-tokenizer | `^4.1.2` | `github.com/niieani/gpt-tokenizer` | Token metrics in the manifest. |
| mermaid | `^12.3.0` | `github.com/mermaid-js/mermaid` | Diagram tests use `mermaid.parse` under jsdom. |
| jsdom | `^31.0.1` (dev) | `github.com/jsdom/jsdom` | Only for the README diagram test. |
| rea-agents | `6.10.1` (dev) | `github.com/morluto/rea` | Optional reverse engine; `frida` build deliberately skipped. |

### 11.2 New dependencies, by task (pin these exact versions)

| Task | Package | Version | Upstream repository | Why this one |
|---|---|---|---|---|
| 1 | `postgres` | `4.1.1` | `github.com/porsager/postgres` | Postgres.js: single dependency, built-in pooling, tagged-template SQL, no extra `pg`/`pg-pool`. |
| 1 | `drizzle-orm` | `0.45.4` | `github.com/drizzle-team/drizzle-orm` | Typed schema + queries over Postgres.js; zero runtime codegen. |
| 1 | `drizzle-kit` | `0.31.11` (dev) | `github.com/drizzle-team/drizzle-orm` (`drizzle-kit/`) | Generates the SQL migration files that get committed. Dev-only; never imported at runtime. |
| 4 | `@aws-sdk/client-s3` | `3.1179.0` | `github.com/aws/aws-sdk-js-v3` (`clients/client-s3`) | Works with AWS S3, Cloudflare R2 and any path-style S3 endpoint. |
| 4 | `@aws-sdk/s3-request-presigner` | `3.1179.0` | `github.com/aws/aws-sdk-js-v3` (`packages/s3-request-presigner`) | SigV4 presigned GET without hand-rolling crypto. Must match the client version exactly. |
| 5 | `@polar-sh/sdk` | `1.3.3` | `github.com/polarsource/polar` (`sdk/typescript`) | Official SDK: `validateEvent` for webhooks, `events.ingest` for metering. |

Total added footprint: **5 runtime packages + 1 dev package**, nothing else. That is the entire
network cost of this mission (`pnpm add` once per task, §2.4).

### 11.3 Considered and rejected (with the version that was evaluated)

| Package | Version seen | Decision | Reason |
|---|---|---|---|
| `@openauthjs/openauth` | `0.4.3` | **Rejected** | The SDK's `mcpAuthRouter` already serves discovery, DCR, PKCE and token endpoints; adding a 0.x auth framework duplicates that and increases the trust boundary. (Repo note: `sst/openauth` now redirects to `github.com/anomalyco/openauth`; either way, not used here.) |
| `better-sqlite3` | n/a | Rejected earlier, still rejected | Native build; `node:sqlite` is already in the runtime. |
| `express` / `fastify` | n/a | Rejected | The server is a hand-rolled `node:http` router with contract tests; a framework would rewrite the surface for no gain. |
| `@aws-sdk/lib-storage` | n/a | Rejected | `PutObjectCommand` accepts a `Readable`; the ZIP already streams, so no multipart helper is needed. |
| `minio` JS client | n/a | Rejected | S3 API coverage is enough for R2 and MinIO; one less dependency. |
| `ajv` + spec meta-schemas | n/a | Deferred | Backlog §14 item 9, not this mission. |
| `pg` / `pg-pool` | n/a | Rejected | Postgres.js owns pooling; mixing both doubles connection handling. |

### 11.4 Reference repositories (read for patterns; nothing is installed from them)

| Repository | Used for |
|---|---|
| `github.com/modelcontextprotocol/typescript-sdk` | Exact `StreamableHTTPServerTransport`, `mcpAuthRouter` and `OAuthServerProvider` signatures. Read the source of the installed `1.32.2`, not `main`. |
| `github.com/modelcontextprotocol/servers` | Conventions for tool names, `inputSchema` descriptions and `structuredContent` payloads. |
| `github.com/modelcontextprotocol/modelcontextprotocol` | Authorization spec revision and the `2025-06-18`-era transport rules the SDK implements. |
| `github.com/drizzle-team/drizzle-orm` | `pg-core` schema helpers, `drizzle-kit generate` config shape, jsonb/uuid column recipes. |
| `github.com/porsager/postgres` | Connection-string options, `max` pool size, `idle_timeout`, `prepare` behaviour (important for transaction-mode poolers). |
| `github.com/aws/aws-sdk-js-v3` | `getSignedUrl` usage and `forcePathStyle` for R2. |
| `github.com/polarsource/polar` and `github.com/polarsource/polar-js` | Webhook payloads, `validateEvent` signature, `events.ingest` event shape, product/price model. |
| `github.com/anomalyco/openauth` (formerly `sst/openauth`) | Only if the OAuth decision in §5 is ever revisited. |
| `git-scm.com/docs/git-clone` | `--depth`, `--single-branch`, `GIT_ASKPASS`, `--filter` semantics used in Task 7. |

### 11.5 Container images

| Image | Tag | Used by | Note |
|---|---|---|---|
| `postgres` | `18-alpine` (`18.4-alpine` exists) | local dev / CI integration tests | Not committed as a deployment file; run it ad hoc (below). |
| `node` | `24-alpine` | existing `Dockerfile` | Already pinned to the `.nvmrc` major. |
| `docker.io/library/postgres` | `17-alpine` | fallback if a managed provider is on 17 | Only if the DSN target is 17. |

Local database for the gated integration tests (one command, no compose file committed):

```bash
docker run --rm -d --name architect-pg -p 5432:5432 \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=architect postgres:18-alpine
export TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/architect
```

No MinIO image is pinned: development and tests use the in-memory object store (§7), production uses
Cloudflare R2. That removes a container from the loop entirely.

### 11.6 Specifications the implementation must satisfy

| Spec | Applies to |
|---|---|
| OAuth 2.1 (draft) | Only `S256` PKCE, no implicit grant, no password grant. |
| RFC 9728 — OAuth 2.0 Protected Resource Metadata | `/.well-known/oauth-protected-resource`; referenced from `WWW-Authenticate`. |
| RFC 8414 — Authorization Server Metadata | `/.well-known/oauth-authorization-server`. |
| RFC 7591 — Dynamic Client Registration | `/register`, rate-limited and capped (§5). |
| RFC 7636 — PKCE | `code_challenge`/`code_verifier`, `plain` rejected. |
| RFC 8707 — Resource Indicators | Optional but recommended: bind tokens to the `resource` of this server. |
| RFC 6750 — Bearer Token Usage | `401` + `WWW-Authenticate` shape, `invalid_token` on expiry. |
| MCP authorization spec (revision shipped with SDK `1.32.2`) | Discovery URLs, metadata fields, token audience checks. |

### 11.7 Version-pinning policy for this mission

1. **Declare carets, commit the lockfile.** `package.json` gets `^x.y.z`; `pnpm-lock.yaml` is the
   authority and must be committed in the same commit as the manifest change.
2. **Same-train pairs must match exactly:** `@aws-sdk/client-s3` ↔ `@aws-sdk/s3-request-presigner`
   (both `3.1179.0` today); `drizzle-orm` ↔ `drizzle-kit` are smoke-tested together (§4).
3. **A 0.x dependency needs a reason.** `drizzle-orm@0.45.4` is pre-1.0: if a patch breaks the build,
   pin the last working patch exactly rather than floating the caret.
4. **No dependency bumps that are not required by a task.** Do not opportunistically upgrade
   TypeScript, Vitest, Nx, zod or the MCP SDK during this mission — a version bump is its own commit
   with its own evidence.
5. **Every new dependency is recorded in §11.2 in the same commit** that adds it, with the resolved
   version, so the next reader does not have to diff the lockfile.

---

## 12. Appendix B — Environment variables

All optional. Absent ⇒ today's behaviour.

| Variable | Default | Purpose | Introduced |
|---|---|---|---|
| `DATABASE_URL` | unset | Postgres connection; unset ⇒ sqlite/memory store | Task 1 |
| `ARCHITECT_MIGRATE` | unset | `1` applies drizzle migrations at boot | Task 1 |
| `TEST_DATABASE_URL` | unset | Gates real-Postgres tests | Task 1 |
| `OAUTH_ISSUER_URL` | unset | Public origin of this server; unset ⇒ auth disabled (local user) | Task 2 |
| `GITHUB_CLIENT_ID` | unset | GitHub OAuth app id | Task 2 |
| `GITHUB_CLIENT_SECRET` | unset | GitHub OAuth app secret | Task 2 |
| `API_KEY_PEPPER` | unset | Extra secret mixed into key hashing (recommended in prod) | Task 1 |
| `MCP_STATEFUL` | unset | `1` enables sessionful `/mcp` | Task 3 |
| `S3_ENDPOINT` | unset | R2/MinIO endpoint | Task 4 |
| `S3_REGION` | `auto` | Bucket region | Task 4 |
| `S3_BUCKET` | unset | Enables cloud storage when set | Task 4 |
| `S3_ACCESS_KEY_ID` | unset | Credential | Task 4 |
| `S3_SECRET_ACCESS_KEY` | unset | Credential | Task 4 |
| `S3_PRESIGN_TTL_SECONDS` | `86400` | Download URL lifetime (≤ 604800) | Task 4 |
| `POLAR_ACCESS_TOKEN` | unset | Enables metering | Task 5/6 |
| `POLAR_WEBHOOK_SECRET` | unset | Webhook signature verification | Task 5 |
| `POLAR_PRODUCT_PRO` | unset | Product id → `pro` | Task 5 |
| `POLAR_PRODUCT_TEAM` | unset | Product id → `team` | Task 5 |
| `POLAR_CHECKOUT_URL` | unset | Where `402` responses point users | Task 6 |
| `ARCHITECT_REMOTE_MODE` | unset | `1` enforces auth, container sandbox, no host `path` | Tasks 7/8 |
| `GIT_CLONE_TIMEOUT_MS` | `60000` | Clone time budget | Task 7 |
| `GIT_CLONE_MAX_BYTES` | `209715200` | Clone size guard | Task 7 |
| `GIT_CLONE_MAX_FILES` | `20000` | Clone file-count guard | Task 7 |
| `GIT_CLONE_ALLOWED_HOSTS` | unset | Extra clone hosts (comma-separated), empty = github.com only | Task 7 |

Secrets rules: never commit real values; use the project secret store / host env; never echo a value
into chat or logs; `*.db`, `.env`, and any presigned URL must not end up in a commit.

---

## 13. Appendix C — Nx cheat sheet for this mission

```bash
# scaffold (only way to create a package)
pnpm nx g @architect-studio/workspace-plugin:package <kebab-name> --description="<one line>"

# fast loop on one project (lowest CPU)
pnpm nx run app:typecheck
pnpm nx run app:test
pnpm nx run db:test

# what a task must run before committing
pnpm nx affected -t typecheck test

# full gate (task 8 and the final check)
pnpm nx run-many -t typecheck test

# graph / affected scope inspection
pnpm nx show projects
pnpm nx affected -t test --dry-run   # low cost: prints what would run
```

Rules of thumb:
- Never `pnpm test` (whole workspace) while iterating on a single package; use the project target.
- `NX_DAEMON=false` if you see daemon flakiness in CI-like shells; it costs a little CPU, so keep the
  daemon on locally.
- Do not add a new root script; extend the existing `typecheck` / `test` / `build`.

---

## 14. Appendix D — Ranked follow-up backlog (do not implement in this mission)

Ranked by value / effort. The 8 tasks above come first; these are next.

1. **End-to-end MCP client contract test from a real client.** Today only `initialize` + `tools/list`
   are covered on stdio; a full `tools/call` → ZIP → download path against a real client is the
   highest-risk untested surface now that MCP is the primary interface. *High value, medium effort.*
2. **Per-tool concurrency budgets and configurable timeouts.** `withTimeout` exists but budgets are
   fixed and process-wide; a long reverse blocks other tools. *High value, low-medium effort.*
3. **API ↔ MCP surface parity test.** Table-driven: every `/api/*` endpoint has an MCP equivalent and
   vice versa, so the two entrances cannot drift. *High value, low effort.*
4. **Sandbox `install + test` verification profiles.** Closes the "verified package" promise; needs a
   network policy decision, so it is gated on container isolation landing first. *High value, high effort.*
5. **`structuredContent` + `outputSchema` for all 4 tools.** Machine-consumable tool results instead
   of prose the model must re-parse; also makes the `payment_required` shape from Task 6 uniform.
   *High value, low effort.*
6. **Fair-share scheduling across tenants.** Today's reverse queue is FIFO process-wide; one heavy
   tenant can starve others. Per-tenant round-robin over the same queue. *High value in multi-tenant,
   medium effort.*
7. **Tenant audit trail.** An append-only `audit_events` table (who ran what, when, from which IP/key)
   for billing disputes and incident response. Cheap once `usage_events` exists. *Medium-high value,
   low effort.*
8. **`nx-plugin` generator/executor templates.** Standardize the second and third most common
   contribution shapes. *Medium value, low effort.*
9. **Full OpenAPI/AsyncAPI meta-schema validation (ajv).** Prevents third-party tool rejection of
   generated contracts; costs a dependency and schema weight. *Medium value, medium effort.*
10. **SQL/DDL entity extraction in reverse.** OpenAPI is done; migrations and raw DDL are not, and they
    are where most real entities live. *Medium value, medium effort.*
11. **API-key management endpoints** (create/list/revoke via HTTP + MCP), so users never need a DB
    console. Natural sequel to Task 2. *Medium value, low effort.*
12. **Rate-limit headers (`X-RateLimit-Limit/Remaining/Reset`) and a per-tenant metrics endpoint.**
    Makes quotas observable without a vendor APM. *Medium value, low effort.*
13. **Content-addressed download dedupe across a tenant** (already partly in Task 4 via `head`):
    expose "this package already exists" so agents skip regeneration entirely. *Medium value, low effort.*
14. **Tool schema versioning and deprecation policy.** `tools/list` stability contract, `_meta`
    hints, and a documented window before renaming a tool. *Medium value, low effort.*
15. **`architect init --remote` / `doctor` awareness of a remote endpoint.** Writes the remote MCP URL
    and OAuth metadata into client configs instead of a local stdio command. *Medium value, low effort.*
16. **Move the module-boundary rule from test to lint** (`@nx/enforce-module-boundaries`) for instant
    editor feedback. *Low-medium value, low effort.*
17. **Secret scanning as a mandatory CI step.** It was a manual gate; making it a permanent job catches
    `.env`/token leaks early. *Medium value, very low effort.*
18. **Real-key validation of the unverifiable paths** (`--record`, Tavily/Brave, live S3, live Polar
    sandbox). Code exists; only evidence is missing. *Low risk, near-zero effort once keys exist.*
19. **Docs: a "remote deployment" chapter** covering Postgres, R2, Polar, OAuth app setup and the
    `ARCHITECT_REMOTE_MODE` contract end to end. *Medium value, low effort.*

---

## 15. Appendix E — Open questions to settle before starting

1. **Plan limits** in §9 are proposals; confirm the free-tier numbers before shipping, they are the
   commercial decision, not a technical one.
2. **GitHub token persistence:** default is "never persist". If private-clone-after-first-login is a
   requirement, that needs an encryption-at-rest decision and a key-rotation story.
3. **Storage retention:** are `packages/{userId}/{sha256}.zip` objects kept forever? An R2 lifecycle
   rule (e.g. 30 days) is cheaper than application cleanup, but changes the "re-download later" promise.
4. **Idempotency of usage events** across restarts (the buffer is in-process) — acceptable at first,
   document the at-most-once loss window.
5. **Region/sovereignty** for Postgres and R2 — affects `S3_REGION` and DSN choice only, no code.
