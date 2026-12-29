import { createServer as createHttpServer, type IncomingMessage } from "node:http";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { applyCodeToCanvas, compareCanvasWithCode, emptyState, safeParseStateReport, type ArchState } from "@architect-studio/core";
import {
  PACKAGE_MANAGERS,
  TEST_RUNNERS,
  type PackageManager,
  type TaskBuildOptions,
  type TestRunner,
} from "@architect-studio/core";
import { TOKENIZER_ID, trimTrailingSlashes } from "@architect-studio/core";
import {
  DEFAULT_LOCALE,
  isLocale,
  localeNames,
  messagesFor,
  normalizeLocale,
  t,
  type Locale,
} from "@architect-studio/core";
import { buildPackage, type PackageResult } from "@architect-studio/packager";
import { generateMermaid } from "@architect-studio/generators";
import {
  detectRea,
  repoToStateCached,
  summarizeReverse,
  type CachedReverseResult,
  type ReverseOptions,
} from "@architect-studio/reverse";
import { createJobStore, ReverseJobLimitError, type ReverseJob } from "./jobs";
import { reversePayload, streamJobEvents, streamQueueJobEvents } from "./reverse-jobs-http";
import { createJobWorker } from "./job-worker";
import { UPLOAD_LIMITS, assertCanvasLimits } from "./limits";
import {
  createStoreFromEnv as createObjectStoreFromEnv,
  presignTtlSeconds,
  type ObjectStore,
} from "@architect-studio/cloud";
import { createStoreFromEnv, type ProjectStore, type StoreFromEnv } from "./store";
import type { ReversePhase } from "@architect-studio/reverse";
import { isSandboxType, type SandboxType } from "@architect-studio/sandbox/types";
import {
  HttpError,
  addBounded,
  applySecurityHeaders,
  clientKey,
  enforceRateLimit,
  numberFromEnv,
  readFormBody,
  readJsonBody,
  readRawBody,
  sendHtml,
  sendJson,
} from "./http";
import { createPostgresJobQueue, type AuthStore, type JobQueue, type TenantProjectStore } from "@architect-studio/db";
import { architectChat } from "./chat";
import { renderApiDocsPage } from "./api-docs";
import {
  PUBLIC_ORIGIN,
  MANIFEST_WEBMANIFEST,
  ROBOTS_TXT,
  SITE_ICON_SVG,
  SITEMAP_XML,
} from "./site-assets";
import { runPipeline, type PipelineOptions, type PipelineResult } from "./pipeline";
import { isSearchProvider, type WebSearchResult } from "./web-search";
import { isLoopbackHost, resolveListenHost } from "./listen-host";
import { parseReverseRoots, resolveReversePath, ReversePathError } from "./reverse-guard";
import { createReverseQueue, ReverseQueueError } from "./reverse-queue";
import {
  apiKeyCreateSchema,
  canvasSaveRequestSchema,
  modelBaseUrlSchema,
  profileUpdateSchema,
  workspaceWriteSchema,
} from "./contract";
import { periodEnd, periodStart } from "@architect-studio/billing";
import { renderAuthPage } from "./auth-page";
import { renderCanvasPage } from "./canvas-page";
import { renderPlanPage } from "./plan-page";
import { renderSettingsPage } from "./settings-page";
import { renderWorkspacesPage } from "./workspaces-page";
import {
  PASSWORD_MIN_LENGTH,
  createAccountService,
  normalizeEmail,
  type AccountService,
} from "./accounts";
import { createApiKeyRegistry } from "./api-keys";
import { createAuthenticator, postgresTenantId, type AuthContext } from "./auth";
import { createAuthStoreFromEnv } from "./auth-store";
import {
  BILLING_DISABLED_BODY,
  MAX_DEVICE_ID_LENGTH,
  TRIAL_DAYS,
  createBillingFromEnv,
  type BillingSetup,
} from "./billing";
import { gateMessage, paymentRequiredBody, type ToolName } from "./billing";
import { assertNoEphemeralFallback, assertProductionReady, assertRateLimitEnv, isProduction } from "./config";
import { flushLogger, logger } from "./logger";
import { captureError as defaultCaptureError, type ErrorReporter } from "./observability";
import {
  createMailerFromEnv,
  type MailMessage,
  type MailSender,
  type MailTemplateId,
} from "./mail";
import { serveMcpHttp } from "./mcp-http";
import { createOAuthServer, OAuthError, type GithubConfig } from "./oauth";
import { createSessionService, parseCookies, tokensEqual, type SessionService } from "./sessions";
import { createGuestService, type GuestService } from "./guest";

export const APP_VERSION = "2.10.0";

type BuiltPackage = PackageResult & {
  state: ArchState;
  /** Migration notes for a `state` body (e.g. a versionless legacy file). */
  stateWarnings?: string[];
  research?: WebSearchResult;
  searchNote?: string;
};

/** Adds `stateWarnings` to a JSON body only when a migration produced notes. */
function withStateWarnings(warnings: string[] | undefined) {
  return warnings && warnings.length > 0 ? { stateWarnings: warnings } : {};
}

/**
 * Canvas saves keep the graph consistent: an edge that points at a missing node
 * (for example after a node is deleted) or loops back to itself is dropped.
 */
function sanitizeCanvasState(state: ArchState): { state: ArchState; droppedEdges: number } {
  const nodeIds = new Set(state.nodes.map((node) => node.id));
  const edges = state.edges.filter(
    (edge) => edge.from !== edge.to && nodeIds.has(edge.from) && nodeIds.has(edge.to),
  );
  if (edges.length === state.edges.length) return { state, droppedEdges: 0 };
  return { state: { ...state, edges }, droppedEdges: state.edges.length - edges.length };
}

function researchOf(result: BuiltPackage | PipelineResult) {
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

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATHS.has(pathname) || PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/**
 * Exact route match (or one of its subpaths). The comparison lives in one
 * helper so the router never branches on the raw request URL itself: the
 * branch condition is this function's result, not a user-supplied string.
 */
function routeMatches(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

/** The authorization endpoint only supports the code flow; anything else is refused. */
const SUPPORTED_RESPONSE_TYPES: readonly string[] = ["code"];

function requireAuthorizationResponseType(value: string | null): void {
  if (!SUPPORTED_RESPONSE_TYPES.includes(value ?? "")) {
    throw new OAuthError(400, "unsupported_response_type", "Only response_type=code is supported.");
  }
}

/** Strips the hash and the owner from a key record before it leaves the process. */
function publicKey(record: {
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
function tenantView(store: ProjectStore, userId: string): TenantProjectStore {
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

export interface ServerOptions {
  rateLimitPerMinute?: number;
  /** Absolute directories `/api/reverse` may read. Empty keeps the legacy permissive mode. */
  reverseRoots?: string[];
  reverseConcurrency?: number;
  reverseQueueTimeoutMs?: number;
  reverseTimeoutMs?: number;
  /** Address the server is bound to; non-loopback disables `/api/reverse` without roots. */
  host?: string;
  /** Overrides the content-hash cache directory (default `<cwd>/.architect/cache/reverse`). */
  reverseCacheDir?: string;
  /** SQLite file for projects/revisions; omitted keeps the store in memory. */
  dbPath?: string;
  /** Overrides `DATABASE_URL`; when either is set, project history lives in Postgres. */
  databaseUrl?: string;
  /** Overrides `APP_DATABASE_URL`: the app role, which row level security applies to. */
  appDatabaseUrl?: string;
  /** Overrides the `S3_*` object store (tests, embedding). */
  objects?: ObjectStore;
  /** Overrides the Polar billing wiring (tests, embedding). */
  billing?: BillingSetup;
  /** Newest revisions kept per project (default 50). */
  maxRevisions?: number;
  /** Overrides the auth configuration read from the environment (tests, embedding). */
  auth?: ServerAuthOptions;
  /** Overrides the mail sender (tests use capture mode in a temp directory). */
  mail?: MailSender;
  /** Overrides error reporting (tests can inject a recorder). */
  captureError?: ErrorReporter;
  /** Overrides the durable reverse job queue (tests); Postgres builds one when the store is Postgres. */
  jobQueue?: JobQueue;
  /** Delay between durable worker polls (tests); default 1000 ms. */
  jobPollMs?: number;
  /** Lease length for durable worker claims; default 30 s. */
  jobLeaseMs?: number;
}

export interface ServerAuthOptions {
  /** Enables remote auth; without it every request is the local user. */
  issuerUrl?: string;
  github?: GithubConfig;
  /** Durable auth state; defaults to the env-selected store. */
  store?: AuthStore;
  /** Cookie signing secret; defaults to `SESSION_SECRET`. */
  sessionSecret?: string;
}

/**
 * Cookie-authenticated writes must echo the session's CSRF token.
 *
 * A bearer token is not a cookie, so an API key or OAuth client is unchanged;
 * only `kind: "session"` is checked, and only for a method that changes state.
 */
function assertCsrf(request: IncomingMessage, context: AuthContext): void {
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
function hasScope(context: AuthContext, scope: string): boolean {
  return context.scopes.includes("*") || context.scopes.includes(scope);
}

function assertScope(context: AuthContext, scope: string): void {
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
function readModelBaseUrl(body: Record<string, unknown>): string | undefined {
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

export function createServer(options: ServerOptions = {}) {
  // Before any store is built: production must be configured, and the failure
  // must name every missing variable in one message.
  assertProductionReady();
  // A typo such as `abc` would silently disable the limiter in production.
  assertRateLimitEnv();
  const rateLimit = options.rateLimitPerMinute ?? numberFromEnv(process.env.RATE_LIMIT_PER_MIN, 120);
  const buckets = new Map<string, number[]>();
  const reverseRoots = options.reverseRoots ?? parseReverseRoots(process.env.REVERSE_ROOTS);
  const reverseQueue = createReverseQueue({
    concurrency: options.reverseConcurrency ?? numberFromEnv(process.env.REVERSE_CONCURRENCY, 2),
    queueTimeoutMs: options.reverseQueueTimeoutMs ?? numberFromEnv(process.env.REVERSE_QUEUE_TIMEOUT_MS, 30_000),
    timeoutMs: options.reverseTimeoutMs ?? numberFromEnv(process.env.REVERSE_TIMEOUT_MS, 120_000),
  });
  const jobs = createJobStore();
  // One decision, in `createStoreFromEnv`: a connection string moves project
  // history to Postgres (`dbPath` then only applies to a sqlite-backed server),
  // and without one nothing changes — the sqlite file or memory, as before.
  const connectionString = options.databaseUrl?.trim() || process.env.DATABASE_URL?.trim();
  const appConnectionString =
    options.appDatabaseUrl?.trim() || process.env.APP_DATABASE_URL?.trim() || undefined;
  if (connectionString && !appConnectionString) {
    // The owner connection runs migrations; the app must not use it, or every
    // policy is bypassed. Refuse to start instead of falling back silently.
    throw new Error(
      "APP_DATABASE_URL is required when DATABASE_URL is set: the app connects as the " +
        "non-superuser architect_app role, and migrations keep the owner connection. " +
        "Run `pnpm db:app-role` once, then set APP_DATABASE_URL.",
    );
  }
  const projectStore: StoreFromEnv = createStoreFromEnv(process.env, {
    connectionString: appConnectionString,
    path: options.dbPath,
    maxRevisions: options.maxRevisions,
  });
  /** Tenants whose `users` row is already known to exist in Postgres (bounded). */
  const ensuredTenants = new Set<string>();
  /**
   * One limiter for the whole deployment. With Postgres the counter lives in
   * the shared `rate_limit_hits` table, so a second instance does not double
   * the allowance; without Postgres the window is per process, which is only
   * correct for a single instance.
   */
  const sharedRateLimit =
    projectStore.kind === "postgres" ? projectStore.store.rateLimit.bind(projectStore.store) : undefined;
  /**
   * Model calls and repository scans cost the most; they get a tighter window.
   * It never exceeds the general limit, and a disabled limit (`0`) disables
   * both: one switch turns the whole limiter off for a test or a demo box.
   */
  const expensiveRateLimit = Math.min(
    rateLimit,
    numberFromEnv(process.env.RATE_LIMIT_EXPENSIVE_PER_MIN, 20),
  );
  /** Guest page opens and guest-session requests get their own tighter window. */
  const guestRateLimit = Math.min(rateLimit, numberFromEnv(process.env.RATE_LIMIT_GUEST_PER_MIN, 30));
  /** Sign-in and registration get a tighter window than general API traffic. */
  const authRateLimit = Math.min(rateLimit, numberFromEnv(process.env.RATE_LIMIT_AUTH_PER_MIN, 10));
  const enforceRate = async (key: string, limit: number = rateLimit): Promise<void> => {
    if (!Number.isFinite(limit) || limit <= 0) return;
    if (sharedRateLimit) {
      try {
        const decision = await sharedRateLimit(key, limit, 60_000);
        if (decision.allowed) return;
        throw new HttpError(429, {
          key: "error.rateLimited",
          code: "rate_limited",
          headers: { "Retry-After": String(Math.max(1, Math.ceil(decision.retryAfterMs / 1000))) },
        });
      } catch (error) {
        // A briefly unreachable counter table must not fail the request: the
        // in-process window still refuses a burst, and the next call retries.
        if (error instanceof HttpError) throw error;
      }
    }
    enforceRateLimit(buckets, limit, key);
  };
  // `S3_BUCKET` turns on hosted downloads; without it `architect_generate`
  // keeps writing the ZIP to a local path, exactly as before.
  const objectStore = options.objects ?? createObjectStoreFromEnv();
  if (!objectStore) {
    assertNoEphemeralFallback(process.env, "object store (downloads would point at nothing)", "S3_BUCKET");
  }
  const presignSeconds = presignTtlSeconds();
  // `POLAR_WEBHOOK_SECRET` enables the webhook; without it the route is closed.
  const billing = options.billing ?? createBillingFromEnv(process.env, { connectionString: appConnectionString });
  // Durable reverse jobs live in Postgres when the app already uses Postgres;
  // embedding and tests can inject a queue. Without one the in-memory store
  // below stays the default (local and sqlite mode).
  const ownedJobQueue =
    !options.jobQueue && projectStore.kind === "postgres" && appConnectionString
      ? createPostgresJobQueue({ connectionString: appConnectionString })
      : undefined;
  const jobQueue: JobQueue | undefined = options.jobQueue ?? ownedJobQueue;
  const reverseCacheDir = options.reverseCacheDir;
  const listenHost = options.host ?? resolveListenHost(process.env);

  // Auth is on only when a remote deployment is configured; otherwise every
  // request resolves to the local user and the API behaves exactly as before.
  // With auth on, clients, tokens and keys live in `DATABASE_URL` when it is
  // set, so a restart no longer signs clients out; without it they stay in
  // memory.
  const issuerUrl = options.auth?.issuerUrl?.trim() || (process.env.OAUTH_ISSUER_URL?.trim() ?? "");
  /** Public base URL for links in mail; never derived from the request Host header. */
  const welcomeOrigin = (): string =>
    trimTrailingSlashes(issuerUrl || process.env.PUBLIC_ORIGIN?.trim() || PUBLIC_ORIGIN);
  // The auth store is also what creates a hosted tenant's `users` row, so a
  // Postgres project store needs it even when sign-in is disabled (local mode
  // still owns its own history).
  // Accounts and sessions need the store in local mode too, and a Postgres
  // project store needs it to create a tenant's `users` row.
  const authStore =
    options.auth?.store ??
    createAuthStoreFromEnv(process.env, { connectionString: appConnectionString }).store;
  const github =
    options.auth?.github ??
    (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
      ? {
          clientId: process.env.GITHUB_CLIENT_ID,
          clientSecret: process.env.GITHUB_CLIENT_SECRET,
        }
      : undefined);
  const apiKeys = createApiKeyRegistry({ store: authStore });
  const oauth = issuerUrl ? createOAuthServer({ issuerUrl, github, store: authStore }) : undefined;
  // `SESSION_SECRET` signs the cookie; without one the service generates a
  // per-process secret, which invalidates every session on restart. Production
  // requires the variable, so that only affects a dev or test process.
  const sessionSecret = options.auth?.sessionSecret?.trim() || process.env.SESSION_SECRET?.trim() || undefined;
  const sessions: SessionService = createSessionService({
    store: authStore,
    ...(sessionSecret ? { secret: sessionSecret } : {}),
    secure: Boolean(issuerUrl) || isProduction(),
  });
  // Guest identity is a signed cookie only; it never grants an account or a tenant.
  const guests: GuestService = createGuestService({
    ...(sessionSecret ? { secret: sessionSecret } : {}),
    secure: Boolean(issuerUrl) || isProduction(),
  });
  const accounts: AccountService = createAccountService({ store: authStore, sessions });
  const mail: MailSender = options.mail ?? createMailerFromEnv(process.env);
  const reportError: ErrorReporter = options.captureError ?? defaultCaptureError;
  const authenticator = createAuthenticator({
    issuerUrl: issuerUrl || undefined,
    apiKeys,
    oauth,
    sessions,
  });

  const startReverseJob = (
    job: ReverseJob,
    target: string,
    body: Record<string, unknown>,
    onDone?: () => void,
    onFailed?: () => void,
    requestId?: string,
  ) => {
    const reverseOptions = {
      ...reverseOptionsFrom(body, reverseQueue.timeoutMs, reverseCacheDir),
      onPhase: (phase: ReversePhase) => jobs.emit(job.id, phase),
      onModelPaths: (paths: string[]) => {
        logger.info({ paths }, "reverse scan paths sent to model");
      },
    };
    void reverseQueue
      .run(() => repoToStateCached(target, reverseOptions), { jobId: job.id })
      .then((result) => {
        jobs.finish(job.id, "done", reversePayload(result));
        onDone?.();
      })
      .catch((error: unknown) => {
        const code = error instanceof ReverseQueueError ? error.code : "reverse_failed";
        jobs.finish(job.id, "error", {
          code,
          message: error instanceof Error ? error.message : "unknown error",
        });
        void reportError(error, {
          ...(requestId ? { requestId } : {}),
          jobId: job.id,
          route: "/api/reverse/jobs",
          method: "POST",
          statusCode: 500,
          code,
          source: "reverse_job",
        });
        onFailed?.();
      });
  };
  const jobWorker = jobQueue
    ? createJobWorker({
        queue: jobQueue,
        workerId: `architect-${process.pid}-${randomUUID().slice(0, 8)}`,
        ...(options.jobLeaseMs !== undefined ? { leaseMs: options.jobLeaseMs } : {}),
        ...(options.jobPollMs !== undefined ? { pollMs: options.jobPollMs } : {}),
        async execute(job, emit) {
          const payload = job.payload ?? {};
          const pathValue = typeof payload.path === "string" ? payload.path.trim() : "";
          if (!pathValue) throw new Error("Queued reverse job has no path.");
          const target = resolveReversePath(pathValue, reverseRoots);
          const reverseOptions = {
            ...reverseOptionsFrom(payload, reverseQueue.timeoutMs, reverseCacheDir),
            onPhase: (phase: ReversePhase) => {
              if (phase === "scan" || phase === "done") return;
              void emit(phase).catch(() => undefined);
            },
            onModelPaths: (paths: string[]) => {
              logger.info({ paths }, "reverse scan paths sent to model");
            },
          };
          const result = await reverseQueue.run(() => repoToStateCached(target, reverseOptions), {
            jobId: job.id,
          });
          void billing
            .record(job.userId, "architect_reverse_engineer", { source: "reverse_job" })
            .catch(() => undefined);
          return reversePayload(result);
        },
        onError(error, job) {
          if (job && job.attempts >= job.maxAttempts) {
            void billing
              .record(job.userId, "architect_reverse_engineer", {
                failed: true,
                reason: "killed_or_failed",
                source: "reverse_job",
              })
              .catch(() => undefined);
          }
          void reportError(error, {
            ...(job ? { jobId: job.id } : {}),
            route: "/api/reverse/jobs",
            method: "POST",
            statusCode: 500,
            source: "reverse_job",
          });
        },
      })
    : undefined;
  // An unauthenticated path reader must never be reachable from the network
  // without an allowlist: no roots + a wide bind is a misconfiguration, not a
  // warning.
  const reverseDisabled = !isLoopbackHost(listenHost) && reverseRoots.length === 0;

  // /api/reverse and the drift endpoint take the same body and must fail the
  // same way: one helper keeps the checks and the error mapping in one place.
  const reverseTargetOrThrow = (body: Record<string, unknown>): { pathValue: string; target: string } => {
    readModelBaseUrl(body);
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
    try {
      return { pathValue, target: resolveReversePath(pathValue, reverseRoots) };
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
  };

  const runReverseScan = async (
    target: string,
    pathValue: string,
    body: Record<string, unknown>,
    noteUsage: (tool: ToolName, meta?: Record<string, unknown>) => void,
    onModelPaths?: (paths: string[]) => void,
  ): Promise<CachedReverseResult> => {
    try {
      return await reverseQueue.run(() =>
        repoToStateCached(target, {
          ...reverseOptionsFrom(body, reverseQueue.timeoutMs, reverseCacheDir),
          ...(onModelPaths ? { onModelPaths } : {}),
        }),
      );
    } catch (error) {
      const countedFailure = !(error instanceof ReverseQueueError && error.code === "reverse_busy");
      if (countedFailure) {
        noteUsage("architect_reverse_engineer", {
          failed: true,
          reason: error instanceof ReverseQueueError ? error.code : "scan_failed",
        });
      }
      if (error instanceof ReverseQueueError) {
        if (error.code === "reverse_busy") {
          throw new HttpError(429, {
            key: "error.rateLimited",
            code: "reverse_busy",
            headers: { "Retry-After": "1" },
          });
        }
        throw new HttpError(504, {
          key: "error.reverseFailed",
          vars: { detail: error.message },
          code: "reverse_timeout",
        });
      }
      const detail = error instanceof Error ? error.message : "unknown error";
      const key = /does not exist or is not a directory/i.test(detail) ? "error.invalidPath" : "error.reverseFailed";
      throw new HttpError(400, {
        key,
        vars: key === "error.invalidPath" ? { path: pathValue } : { detail },
        code: "invalid_path",
      });
    }
  };

  const server = createHttpServer(async (request, response) => {
    let locale = normalizeLocale(request.headers["accept-language"]);
    let requestId = "";
    let route = "/";
    let requestLog = logger;
    try {
      applySecurityHeaders(response);
      /** One id per request; a retry that reuses it cannot double-bill. */
      const requestHeader = request.headers["x-request-id"];
      requestId = (Array.isArray(requestHeader) ? requestHeader[0] : requestHeader)?.trim() || randomUUID();
      response.setHeader("x-request-id", requestId);
      requestLog = logger.child({ requestId });

      const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
      route = pathname;
      const redirectTo = (location: string) => {
        response.writeHead(302, { Location: location, "Cache-Control": "no-store" });
        response.end();
      };
      const authRequired = () =>
        new HttpError(404, { message: "Authentication is not configured", code: "auth_disabled" });

      /** Mail uses the interface's two languages; every other locale reads English. */
      const mailLocale = (value: string): "en" | "tr" => (value === "tr" ? "tr" : "en");
      /**
       * A message is sent after the work succeeded and never fails the request:
       * the delivery already retries once and logs without personal data.
       */
      const sendMail = (message: Omit<MailMessage, "locale"> & { template: MailTemplateId }) => {
        void mail
          .send({ ...message, locale: mailLocale(locale) })
          .catch((error: unknown) => {
            requestLog.error({ err: error, code: "mail_failed" }, "mail send failed");
            void reportError(error, {
              ...(requestId ? { requestId } : {}),
              route: "mail.send",
              method: "POST",
              statusCode: 500,
              code: "mail_failed",
              source: "mail",
            });
          });
      };

      /** 201 for a new account, 200 for a sign-in; both set the session cookie. */
      const sendAccount = (
        status: number,
        result: {
          account: { id: string; email: string; plan: string };
          session: { cookie: string; csrfToken: string; expiresAt: string };
        },
      ) => {
        sendJson(
          response,
          status,
          {
            user: {
              id: result.account.id,
              email: result.account.email,
              plan: result.account.plan,
              authenticated: true,
            },
            csrfToken: result.session.csrfToken,
            expiresAt: result.session.expiresAt,
          },
          { "Set-Cookie": result.session.cookie },
        );
      };

      if (request.method === "POST" && pathname === "/api/auth/register") {
        await enforceRate("auth:" + clientKey(request), authRateLimit);
        const body = await readJsonBody(request);
        const result = await accounts.register({ email: body.email, password: body.password });
        if (!result.ok) {
          if (result.reason === "email_taken") {
            throw new HttpError(409, {
              message: "This email address already has an account.",
              code: "email_taken",
            });
          }
          if (result.reason === "invalid_password") {
            throw new HttpError(400, {
              message: `The password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
              code: "invalid_password",
            });
          }
          throw new HttpError(400, { message: "Enter a valid email address.", code: "invalid_email" });
        }
        // The one message that is tied to an event today: an account was created.
        sendMail({
          template: "welcome",
          to: result.account.email,
          data: {
            name: result.account.email.split("@")[0],
            // Never the request Host header: it is attacker-controlled.
            url: welcomeOrigin(),
          },
        });
        sendAccount(201, result);
        return;
      }

      if (request.method === "POST" && pathname === "/api/auth/login") {
        await enforceRate("auth:" + clientKey(request), authRateLimit);
        const body = await readJsonBody(request);
        const result = await accounts.login({
          email: body.email,
          password: body.password,
          ip: clientKey(request),
        });
        if (!result.ok) {
          if (result.reason === "rate_limited") {
            throw new HttpError(429, {
              message: "Too many sign-in attempts. Try again later.",
              code: "rate_limited",
              headers: { "Retry-After": "900" },
            });
          }
          // The same answer for an unknown address and a wrong password.
          throw new HttpError(401, { message: "Wrong email or password.", code: "invalid_credentials" });
        }
        sendAccount(200, result);
        return;
      }

      if (request.method === "POST" && pathname === "/api/auth/logout") {
        const session = await sessions.resolve(request);
        if (session) {
          assertCsrf(request, {
            userId: session.userId,
            kind: "session",
            plan: "free",
            scopes: ["*"],
            csrfToken: session.csrfToken,
          });
        }
        await sessions.revokeRequest(request);
        sendJson(response, 200, { ok: true }, { "Set-Cookie": sessions.clearCookie() });
        return;
      }

      // Discovery first: an MCP client must find these before it holds a token.
      if (pathname.startsWith("/.well-known/")) {
        if (!oauth) throw authRequired();
        if (request.method !== "GET") {
          throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
        }
        const metadata =
          pathname === "/.well-known/oauth-protected-resource"
            ? oauth.protectedResourceMetadata()
            : pathname === "/.well-known/oauth-authorization-server"
              ? oauth.authorizationServerMetadata()
              : undefined;
        if (!metadata) throw new HttpError(404, { message: "Unknown metadata document", code: "not_found" });
        sendJson(response, 200, metadata);
        return;
      }

      if (request.method === "POST" && pathname === "/register") {
        if (!oauth) throw authRequired();
        await enforceRate(`register:${clientKey(request)}`);
        const body = await readJsonBody(request);
        const client = await oauth.registerClient({
          clientName: typeof body.client_name === "string" ? body.client_name : undefined,
          redirectUris: body.redirect_uris,
          ip: clientKey(request),
        });
        sendJson(response, 201, {
          client_id: client.clientId,
          client_name: client.clientName,
          redirect_uris: client.redirectUris,
          token_endpoint_auth_method: "none",
          grant_types: ["authorization_code", "refresh_token"],
          response_types: ["code"],
        });
        return;
      }

      if (request.method === "GET" && pathname === "/authorize") {
        if (!oauth) throw authRequired();
        const url = new URL(request.url ?? "/authorize", "http://localhost");
        requireAuthorizationResponseType(url.searchParams.get("response_type"));
        const authorization = await oauth.createAuthorizationRequest({
          clientId: url.searchParams.get("client_id") ?? "",
          redirectUri: url.searchParams.get("redirect_uri") ?? "",
          codeChallenge: url.searchParams.get("code_challenge") ?? "",
          codeChallengeMethod: url.searchParams.get("code_challenge_method") ?? "",
          scopes: (url.searchParams.get("scope") ?? "").split(/\s+/).filter(Boolean),
          clientState: url.searchParams.get("state") ?? undefined,
        });
        redirectTo(authorization.redirectUrl);
        return;
      }

      if (request.method === "GET" && pathname === "/oauth/callback") {
        if (!oauth) throw authRequired();
        const url = new URL(request.url ?? "/oauth/callback", "http://localhost");
        const callback = await oauth.handleGithubCallback({
          code: url.searchParams.get("code") ?? "",
          state: url.searchParams.get("state") ?? "",
        });
        redirectTo(callback.redirectUrl);
        return;
      }

      if (request.method === "POST" && pathname === "/token") {
        if (!oauth) throw authRequired();
        await enforceRate(`token:${clientKey(request)}`);
        const body = await readFormBody(request);
        const grantType = body.grant_type ?? "";
        const tokens =
          grantType === "authorization_code"
            ? await oauth.exchangeAuthorizationCode({
                code: body.code ?? "",
                codeVerifier: body.code_verifier ?? "",
                clientId: body.client_id ?? "",
                redirectUri: body.redirect_uri,
              })
            : grantType === "refresh_token"
              ? await oauth.exchangeRefreshToken({
                  refreshToken: body.refresh_token ?? "",
                  clientId: body.client_id,
                })
              : (() => {
                  throw new OAuthError(400, "unsupported_grant_type", "Use authorization_code or refresh_token.");
                })();
        sendJson(response, 200, tokens);
        return;
      }

      if (request.method === "POST" && pathname === "/revoke") {
        if (!oauth) throw authRequired();
        const body = await readFormBody(request);
        await oauth.revoke(body.token ?? "");
        sendJson(response, 200, {});
        return;
      }

      if (pathname === "/api/keys" || pathname.startsWith("/api/keys/")) {
        const context = await authenticator.resolve(request);
        assertCsrf(request, context);
        if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS") {
          assertScope(context, "architect:write");
        }
        if (request.method === "GET" && pathname === "/api/keys") {
          sendJson(response, 200, { keys: (await apiKeys.list(context.userId)).map(publicKey) });
          return;
        }
        if (request.method === "POST" && pathname === "/api/keys") {
          await enforceRate(clientKey(request));
          const body = await readJsonBody(request);
          const parsed = apiKeyCreateSchema.safeParse(body);
          if (!parsed.success) {
            throw new HttpError(400, { message: "Invalid API key name", code: "invalid_request" });
          }
          const created = await apiKeys.issue(context.userId, parsed.data.name ?? "");
          const owner = await authStore.getAccount(context.userId);
          if (owner) {
            sendMail({
              template: "key_created",
              to: owner.email,
              data: {
                name: owner.email.split("@")[0],
                keyName: created.key.name || "API key",
                keyPrefix: created.key.prefix,
              },
            });
          }
          // The token is in this response and nowhere else, ever.
          sendJson(response, 201, { token: created.token, key: publicKey(created.key) });
          return;
        }
        const keyMatch = /^\/api\/keys\/([^/]+)$/.exec(pathname);
        if (request.method === "DELETE" && keyMatch) {
          const keyId = decodeURIComponent(keyMatch[1]);
          // Read the name before the row changes, so the message can name the key.
          const keyName = (await apiKeys.list(context.userId)).find((key) => key.id === keyId)?.name;
          const revoked = await apiKeys.revoke(context.userId, keyId);
          if (!revoked) throw new HttpError(404, { message: "Unknown key", code: "not_found" });
          const owner = await authStore.getAccount(context.userId);
          if (owner) {
            sendMail({
              template: "key_revoked",
              to: owner.email,
              data: { name: owner.email.split("@")[0], keyName: keyName || "API key" },
            });
          }
          sendJson(response, 200, { revoked: true });
          return;
        }
        throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
      }

      // Public: the provider signs the body instead of presenting a bearer token.
      if (pathname === "/api/webhooks/polar") {
        if (request.method !== "POST") {
          throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
        }
        // Closed before the signature check: with the payment path off there is
        // nothing to verify and nothing to apply, so no signed body is read.
        if (!billing.enabled) throw new HttpError(503, BILLING_DISABLED_BODY);
        // Money enters here: one address cannot hammer the door, even with
        // garbage signatures. The key names the route so it never shares a
        // window with ordinary API writes.
        await enforceRate(`webhook:${clientKey(request)}`);
        const handle = billing.handle;
        if (!handle) {
          throw new HttpError(503, { message: "Billing is not configured", code: "billing_disabled" });
        }
        // The raw bytes are what the signature covers; never re-serialize them.
        const raw = await readRawBody(request);
        const result = await handle(raw, request.headers);
        // Webhook failures keep the same envelope as every other JSON error.
        sendJson(
          response,
          result.status,
          result.status >= 400 && result.body && typeof result.body === "object"
            ? { ...result.body, requestId }
            : result.body,
        );
        return;
      }

      /**
       * The provider's hosted checkout page. This is the only route that hands
       * out a payment link, so it is the one place the master switch has to
       * answer for: with billing off it refuses instead of redirecting.
       */
      if (pathname === "/api/billing/checkout") {
        if (request.method !== "POST") {
          throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
        }
        if (!billing.enabled) throw new HttpError(503, BILLING_DISABLED_BODY);
        const checkoutUrl = billing.checkoutUrl;
        if (!checkoutUrl) {
          throw new HttpError(503, {
            message: "No checkout URL is configured",
            code: "checkout_unavailable",
          });
        }
        sendJson(response, 200, { checkoutUrl });
        return;
      }

      // Everything tenant-scoped resolves a context before touching data, and
      // every read or write of project history goes through the facade built
      // here: dropping the context would let one signed-in account see every
      // other account's projects.
      const context = isProtectedPath(pathname) ? await authenticator.resolve(request) : undefined;
      // A cookie session must echo its CSRF token on every write. Bearer callers
      // are unaffected: a header cannot be sent by a cross-site form.
      if (context) assertCsrf(request, context);
      // OAuth scopes are enforced on the server: a read-only token may not call
      // a state-changing route. Session and API-key contexts carry `*` or both.
      const requestMethod = (request.method ?? "GET").toUpperCase();
      if (context && requestMethod !== "GET" && requestMethod !== "HEAD" && requestMethod !== "OPTIONS") {
        assertScope(context, "architect:write");
      }
      /**
       * True when the caller's tenant owns the project. A project that exists for
       * someone else is 403, never 404: the caller may not read or write it, and
       * the answer must say which of the two happened.
       */
      const projectOwned = async (projects: TenantProjectStore, projectId: string): Promise<boolean> => {
        if (await projects.getProject(projectId)) return true;
        const exists =
          projectStore.kind === "sqlite"
            ? Boolean(projectStore.store.getProject(projectId))
            : await projectStore.store.projectExists(projectId);
        if (exists) {
          throw new HttpError(403, {
            message: "This project belongs to another account.",
            code: "forbidden",
          });
        }
        return false;
      };
      /**
       * Project, workspace and revision ids are uuids in every store. Text in
       * another shape cannot name a row, and Postgres answers a query on a uuid
       * column with `22P02`; such an id must read as "not found", not as 500.
       */
      const uuidId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const missingShape = (id: string | undefined): boolean => id !== undefined && !uuidId.test(id);
      const tenant = async (): Promise<TenantProjectStore> => {
        if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
        if (projectStore.kind === "sqlite") return tenantView(projectStore.store, context.userId);
        // `projects.user_id` references `users`, so the tenant row has to exist.
        // `postgresTenantId` is the only place that gives the local user a uuid;
        // signed-in subjects pass through unchanged.
        const userId = postgresTenantId(context.userId);
        if (authStore && !ensuredTenants.has(userId)) {
          await authStore.ensureUser(userId);
          addBounded(ensuredTenants, userId);
        }
        return projectStore.store.forUser(userId);
      };

      /**
       * The gate every metered route calls before doing work. Authentication has
       * already run (401 wins over 402), so this only answers "allowed" or sends
       * the `402 payment_required` body documented in `docs/mcp.md`.
       */
      const allowTool = async (tool: ToolName): Promise<boolean> => {
        if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
        // The plan is read per request so an expired trial is enforced here,
        // not whenever a token happened to be minted.
        const plan = await billing.planFor(context.userId, context.plan);
        const decision = await billing.authorize({ userId: context.userId, plan, requestId }, tool);
        if (decision.ok) return true;
        sendJson(response, 402, { error: gateMessage(decision), ...paymentRequiredBody(decision), requestId });
        return false;
      };

      /**
       * Usage is written only after a successful call and only once the response
       * is on the wire: `record` appends the ledger row and queues the meter
       * batch, so neither the vendor nor the ledger can change what the caller
       * received. Quota reservations made by `authorize` already hold the slot.
       */
      const noteUsage = (tool: ToolName, meta?: Record<string, unknown>): void => {
        if (!context) return;
        void billing.record(context.userId, tool, { ...meta, requestId }).catch(() => undefined);
      };

      if (pathname === "/api/settings/profile") {
        if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
        const cookieLocale = parseCookies(request.headers.cookie).get("arch_locale");
        const localeCookieHeader = (locale: string) =>
          `arch_locale=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
        if (request.method === "GET") {
          const plan = await billing.planFor(context.userId, context.plan);
          const account = await authStore.getAccount(context.userId);
          const savedLocale = isLocale(account?.locale) ? account.locale : isLocale(cookieLocale) ? cookieLocale : undefined;
          sendJson(response, 200, {
            profile: {
              id: context.userId,
              name: account?.name ?? null,
              email: account?.email ?? null,
              plan,
              ...(savedLocale ? { locale: savedLocale } : {}),
            },
          });
          return;
        }
        if (request.method === "PATCH") {
          await enforceRate(clientKey(request));
          const body = await readJsonBody(request);
          const parsed = profileUpdateSchema.safeParse(body);
          if (!parsed.success) {
            throw new HttpError(400, { message: "Invalid profile update", code: "invalid_profile" });
          }
          const update: { name?: string | null; email?: string; locale?: string } = {};
          if (parsed.data.name !== undefined) update.name = parsed.data.name;
          if (parsed.data.email !== undefined) {
            const email = normalizeEmail(parsed.data.email);
            if (!email) {
              throw new HttpError(400, { message: "Enter a valid email address.", code: "invalid_email" });
            }
            update.email = email;
          }
          if (parsed.data.locale !== undefined) update.locale = parsed.data.locale;
          const result = await authStore.updateAccount(context.userId, update);
          if (!result.ok) {
            // Local mode has no account row: the language choice still sticks
            // through the locale cookie, while other profile fields stay 404.
            if (result.reason === "not_found" && update.locale && update.name === undefined && update.email === undefined) {
              const plan = await billing.planFor(context.userId, context.plan);
              sendJson(
                response,
                200,
                {
                  profile: {
                    id: context.userId,
                    name: null,
                    email: null,
                    plan,
                    locale: update.locale,
                  },
                },
                { "Set-Cookie": localeCookieHeader(update.locale) },
              );
              return;
            }
            if (result.reason === "email_taken") {
              throw new HttpError(409, {
                message: "This email address already has an account.",
                code: "email_taken",
              });
            }
            throw new HttpError(404, { message: "Profile not found", code: "not_found" });
          }
          const plan = await billing.planFor(context.userId, context.plan);
          const headers: Record<string, string> = {};
          if (update.locale) headers["Set-Cookie"] = localeCookieHeader(update.locale);
          sendJson(
            response,
            200,
            {
              profile: {
                id: result.account.id,
                name: result.account.name,
                email: result.account.email,
                plan,
                ...(isLocale(result.account.locale) ? { locale: result.account.locale } : {}),
              },
            },
            headers,
          );
          return;
        }
        throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
      }

      if (pathname === "/api/settings/sessions") {
        if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
        if (request.method === "GET") {
          const records = await authStore.listSessions(context.userId);
          sendJson(response, 200, {
            sessions: records.map((record) => ({
              id: record.id,
              createdAt: record.createdAt,
              expiresAt: record.expiresAt,
              revokedAt: record.revokedAt,
              current: context.sessionId === record.id,
            })),
          });
          return;
        }
        throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
      }

      if (pathname === "/api/settings/sessions/revoke-others") {
        if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
        if (request.method !== "POST") {
          throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
        }
        await enforceRate(clientKey(request));
        const revoked = await authStore.revokeAllUserSessions(
          context.userId,
          context.sessionId,
          new Date().toISOString(),
        );
        sendJson(response, 200, { revoked });
        return;
      }

      const sessionMatch = /^\/api\/settings\/sessions\/([^/]+)$/.exec(pathname);
      if (sessionMatch) {
        if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
        if (request.method !== "DELETE") {
          throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
        }
        await enforceRate(clientKey(request));
        const sessionId = decodeURIComponent(sessionMatch[1]);
        const revoked = await authStore.revokeUserSession(
          context.userId,
          sessionId,
          new Date().toISOString(),
        );
        if (!revoked) throw new HttpError(404, { message: "Unknown session", code: "not_found" });
        const headers: Record<string, string> =
          context.sessionId === sessionId ? { "Set-Cookie": sessions.clearCookie() } : {};
        sendJson(response, 200, { revoked: true, sessionId }, headers);
        return;
      }

      if (pathname === "/api/me" && request.method === "GET") {
        if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
        const plan = await billing.planFor(context.userId, context.plan);
        const trial = await billing.trial(context.userId);
        const account = await authStore.getAccount(context.userId);
        const endsAt = trial?.endsAt ?? null;
        sendJson(response, 200, {
          user: {
            id: context.userId,
            plan,
            // Present only for an account that signed in with an email; the local
            // single user and an API key have no address of their own.
            email: account?.email ?? null,
            authenticated: context.kind === "session",
          },
          // The value the browser echoes in `X-CSRF-Token` on writes.
          ...(context.csrfToken ? { csrfToken: context.csrfToken } : {}),
          // `active` is computed from the stored end, so a trial that ran out
          // while the process kept running still reads as over immediately.
          trial: { endsAt, active: endsAt ? Date.parse(endsAt) > billing.now() : false },
          quotas: billing.quotas(plan),
        });
        return;
      }

      if (pathname === "/api/credits" && request.method === "GET") {
        if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
        sendJson(response, 200, { balance: await billing.credits(context.userId) });
        return;
      }

      if (pathname === "/api/quota" && request.method === "GET") {
        if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
        const plan = await billing.planFor(context.userId, context.plan);
        const limits = billing.quotas(plan);
        const nowMs = billing.now();
        const start = periodStart(nowMs);
        const resetsAt = periodEnd(nowMs).toISOString();
        const daySince = new Date(nowMs - 24 * 60 * 60 * 1000);
        const weekSince = new Date(nowMs - 7 * 24 * 60 * 60 * 1000);
        const actions = [
          ["generate", "architect_generate"],
          ["chat", "architect_chat"],
          ["reverse", "architect_reverse_engineer"],
          ["sandbox", "architect_sandbox"],
        ] as const;
        const quota = {} as Record<
          (typeof actions)[number][0],
          { limit: number; used: number; remaining: number }
        >;
        let dailyUsed = 0;
        let weeklyUsed = 0;
        const tools = actions.map(([, tool]) => tool);
        // Three grouped counts instead of twelve round trips (4 actions x 3 windows).
        const [periodCounts, dayCounts, weekCounts] = await Promise.all([
          billing.countUsageByTool(context.userId, tools, start),
          billing.countUsageByTool(context.userId, tools, daySince),
          billing.countUsageByTool(context.userId, tools, weekSince),
        ]);
        for (const [action, tool] of actions) {
          const limit = limits[action];
          const used = periodCounts[tool] ?? 0;
          quota[action] = { limit, used, remaining: Math.max(0, limit - used) };
          dailyUsed += dayCounts[tool] ?? 0;
          weeklyUsed += weekCounts[tool] ?? 0;
        }
        const balance = await billing.credits(context.userId);
        sendJson(response, 200, {
          plan,
          period: { start: start.toISOString(), end: resetsAt },
          resetsAt,
          quota,
          credits: { balance },
          usage: {
            daily: { used: dailyUsed, since: daySince.toISOString() },
            weekly: { used: weeklyUsed, since: weekSince.toISOString() },
          },
        });
        return;
      }

      if (pathname === "/api/trial" && request.method === "POST") {
        if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
        await enforceRate(clientKey(request));
        const body = await readJsonBody(request);
        const email = typeof body.email === "string" ? body.email.trim() : undefined;
        // Client-chosen fingerprint: hashed with the pepper-derived salt before
        // it is stored, and never echoed back or logged.
        const deviceId = typeof body.deviceId === "string" ? body.deviceId.trim() : "";
        if (deviceId.length > MAX_DEVICE_ID_LENGTH) {
          throw new HttpError(400, { message: "Invalid device id", code: "invalid_device" });
        }
        const started = await billing.startTrial(context.userId, email, deviceId || null);
        if (!started.ok) {
          sendJson(response, started.reason === "unknown_user" ? 404 : 409, {
            code:
              started.reason === "unknown_user"
                ? "not_found"
                : started.reason === "device_used"
                  ? "device_used"
                  : "trial_unavailable",
            reason: started.reason,
            message:
              started.reason === "email_used"
                ? "This email address has already used its trial."
                : started.reason === "device_used"
                  ? "This device has already used its trial."
                  : started.reason === "already_used"
                    ? "This account has already used its trial."
                    : "Unknown account.",
          });
          return;
        }
        sendJson(response, 201, { plan: "pro", trial: { endsAt: started.endsAt, active: true, days: TRIAL_DAYS } });
        return;
      }

      if (pathname === "/mcp") {
        if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
        // Every MCP tool acts for the account (generates, scans, records usage).
        assertScope(context, "architect:write");
        const plan = await billing.planFor(context.userId, context.plan);
        // The transport reads the request stream itself; buffering it first hangs.
        await serveMcpHttp(request, response, {
          userId: context.userId,
          plan,
          storage: objectStore,
          presignSeconds,
          billing: {
            authorize: (tool) => billing.authorize({ userId: context.userId, plan, requestId }, tool),
            record: (tool, meta) => billing.record(context.userId, tool, meta),
          },
        });
        return;
      }

      if (request.method === "GET" && request.url === "/api/health") {
        sendJson(response, 200, { ok: true, version: APP_VERSION });
        return;
      }

      if (request.method === "GET" && request.url === "/api/version") {
        sendJson(response, 200, {
          name: "architect-studio",
          version: APP_VERSION,
          tokenizer: TOKENIZER_ID,
          locales: localeNames(),
        });
        return;
      }

      if (request.method === "GET" && request.url === "/api/docs") {
        sendHtml(response, 200, renderApiDocsPage(APP_VERSION));
        return;
      }

      // Public site assets: icon, manifest, robots and sitemap. Served before
      // auth so crawlers and browsers get them without an account.
      const siteAsset =
        request.method === "GET"
          ? pathname === "/favicon.ico"
            ? { body: SITE_ICON_SVG, type: "image/svg+xml; charset=utf-8", cache: "public, max-age=86400" }
            : pathname === "/manifest.webmanifest"
              ? { body: MANIFEST_WEBMANIFEST, type: "application/manifest+json; charset=utf-8", cache: "public, max-age=3600" }
              : pathname === "/robots.txt"
                ? { body: ROBOTS_TXT, type: "text/plain; charset=utf-8", cache: "public, max-age=3600" }
                : pathname === "/sitemap.xml"
                  ? { body: SITEMAP_XML, type: "application/xml; charset=utf-8", cache: "public, max-age=3600" }
                  : null
          : null;
      if (siteAsset) {
        response.writeHead(200, {
          "Content-Type": siteAsset.type,
          "Content-Length": String(Buffer.byteLength(siteAsset.body)),
          "Cache-Control": siteAsset.cache,
        });
        response.end(siteAsset.body);
        return;
      }

      // Anonymous guest identity for the open canvas: a signed cookie, no account.
      // Public on purpose, so the rate limit is the door.
      if (request.method === "POST" && pathname === "/api/guest/session") {
        await enforceRate(`guest:${clientKey(request)}`, guestRateLimit);
        const ensured = guests.ensure(request);
        const headers: Record<string, string> = ensured.cookie ? { "Set-Cookie": ensured.cookie } : {};
        sendJson(response, 200, { guest: { active: true, expiresAt: ensured.guest.expiresAt } }, headers);
        return;
      }

      if (request.method === "GET" && request.url?.startsWith("/api/i18n")) {
        await enforceRate(clientKey(request));
        const url = new URL(request.url, "http://localhost");
        const requestedParam = url.searchParams.get("locale");
        let savedLocale: string | undefined;
        const cookieLocale = parseCookies(request.headers.cookie).get("arch_locale");
        if (isLocale(cookieLocale)) savedLocale = cookieLocale;
        if (!requestedParam && !savedLocale) {
          // Only a browser session carries a saved account locale; without its
          // cookie there is nothing to resolve and no store read to make.
          const hasSessionCookie = parseCookies(request.headers.cookie).has(sessions.cookieName);
          if (hasSessionCookie) {
            try {
              const ctx = await authenticator.resolve(request);
              savedLocale = (await authStore.getAccount(ctx.userId))?.locale ?? undefined;
            } catch {
              savedLocale = undefined;
            }
          }
        }
        const requested = isLocale(requestedParam)
          ? requestedParam
          : isLocale(savedLocale)
            ? savedLocale
            : normalizeLocale(requestedParam ?? request.headers["accept-language"], DEFAULT_LOCALE);
        sendJson(response, 200, {
          locale: requested,
          defaultLocale: DEFAULT_LOCALE,
          locales: localeNames(),
          messages: messagesFor(requested),
        });
        return;
      }

      if (request.method === "GET" && request.url === "/api/sandboxes") {
        // Driver probing spawns child processes; load it only when asked for.
        const { detectSandboxes } = await import("@architect-studio/sandbox");
        const sandboxes = await detectSandboxes();
        sendJson(response, 200, { sandboxes });
        return;
      }

      if (request.method === "GET" && request.url === "/api/rea") {
        const detection = await detectRea(true);
        sendJson(response, 200, { detection });
        return;
      }

      // The app screens (FRONTEND.md §2, §6). Every page is static; every
      // read and write it makes goes through the API routes above.
      if (request.method === "GET") {
        const pagePath =
          pathname === "/giris" ||
          pathname === "/workspace" ||
          pathname === "/hesap/plan" ||
          pathname === "/hesap/ayarlar" ||
          pathname === "/canvas" ||
          pathname.startsWith("/workspace/");
        if (pagePath) {
          await enforceRate(`page:${clientKey(request)}`, guestRateLimit);
          let savedLocale: string | undefined;
          let signedIn = false;
          const cookies = parseCookies(request.headers.cookie);
          // No session cookie means no session lookup and no account read.
          if (cookies.has(sessions.cookieName)) {
            try {
              const ctx = await authenticator.resolve(request);
              signedIn = true;
              savedLocale = (await authStore.getAccount(ctx.userId))?.locale ?? undefined;
            } catch {
              signedIn = false;
              savedLocale = undefined;
            }
          }
          const cookieLocale = cookies.get("arch_locale");
          const pageLocale: Locale = isLocale(savedLocale)
            ? savedLocale
            : isLocale(cookieLocale)
              ? cookieLocale
              : normalizeLocale(request.headers["accept-language"], "tr");
          if (pathname === "/giris") {
            sendHtml(response, 200, renderAuthPage(pageLocale));
            return;
          }
          if (pathname === "/workspace") {
            sendHtml(response, 200, renderWorkspacesPage(pageLocale));
            return;
          }
          if (pathname === "/hesap/plan") {
            sendHtml(response, 200, renderPlanPage(pageLocale));
            return;
          }
          if (pathname === "/hesap/ayarlar") {
            sendHtml(response, 200, renderSettingsPage(pageLocale));
            return;
          }
          // The open canvas: a visitor without an account gets a guest cookie and
          // a browser-only canvas. Signed-in users keep the normal save flow.
          let guest = false;
          if (!signedIn && issuerUrl) {
            await enforceRate(`guest:${clientKey(request)}`, guestRateLimit);
            const ensured = guests.ensure(request);
            if (ensured.cookie) response.setHeader("Set-Cookie", ensured.cookie);
            guest = true;
          }
          sendHtml(response, 200, renderCanvasPage(pageLocale, { guest }));
          return;
        }
      }

      // A browser that opens the bare host lands on a page, not on the API
      // route list. `/api/*` keeps its JSON answers.
      if (request.method === "GET" && request.url === "/") {
        redirectTo("/giris");
        return;
      }

      if (routeMatches(pathname, "/api/projects")) {
        const projects = await tenant();

        if (request.method === "GET" && pathname === "/api/projects") {
          sendJson(response, 200, {
            projects: await projects.listProjects(),
            mode: projectStore.kind === "postgres" ? "postgres" : projectStore.store.mode,
          });
          return;
        }

        if (request.method === "POST" && pathname === "/api/projects") {
          await enforceRate(clientKey(request));
          const body = await readJsonBody(request);
          const name = typeof body.name === "string" ? body.name.trim() : "";
          if (name.length === 0 || name.length > 80) {
            throw new HttpError(400, { key: "error.invalidName", code: "invalid_name" });
          }
          sendJson(response, 201, { project: await projects.createProject(name) });
          return;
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
          return;
        }

        if (section === "revisions" && request.method === "GET") {
          sendJson(response, 200, {
            project,
            revisions: await projects.listRevisions(projectId),
            packages: await projects.countPackages(projectId),
          });
          return;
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
          return;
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
          return;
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
            return;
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
          return;
        }

        if (section === "drift" && request.method === "POST") {
          await enforceRate(clientKey(request), expensiveRateLimit);
          const body = await readJsonBody(request);
          if (!(await allowTool("architect_reverse_engineer"))) return;
          const { pathValue, target } = reverseTargetOrThrow(body);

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

          const scan = await runReverseScan(target, pathValue, body, noteUsage);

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
          return;
        }

        if (section === "restore" && request.method === "POST" && revisionId) {
          await enforceRate(clientKey(request));
          const revision = await projects.restoreRevision(projectId, revisionId);
          if (!revision) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
          sendJson(response, 201, { revision, restoredFrom: revisionId });
          return;
        }

        throw new HttpError(404, { key: "error.notFound", code: "not_found" });
      }

      if (routeMatches(pathname, "/api/workspaces")) {
        const projects = await tenant();
        const mode = projectStore.kind === "postgres" ? "postgres" : projectStore.store.mode;

        if (request.method === "GET" && pathname === "/api/workspaces") {
          const workspaces = await projects.listProjects();
          sendJson(response, 200, { workspaces, count: workspaces.length, empty: workspaces.length === 0, mode });
          return;
        }

        if (request.method === "POST" && pathname === "/api/workspaces") {
          await enforceRate(clientKey(request));
          const body = await readJsonBody(request);
          const parsed = workspaceWriteSchema.safeParse(body);
          if (!parsed.success) {
            throw new HttpError(400, { key: "error.invalidName", code: "invalid_name" });
          }
          sendJson(response, 201, { workspace: await projects.createProject(parsed.data.name) });
          return;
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
          return;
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
          return;
        }

        if (request.method === "DELETE") {
          await enforceRate(clientKey(request));
          const deleted = await projects.deleteProject(workspaceId);
          if (!deleted) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
          sendJson(response, 200, { deleted: true, workspaceId });
          return;
        }

        throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
      }

      if (request.method === "POST" && request.url === "/api/reverse/jobs") {
        await enforceRate(clientKey(request), expensiveRateLimit);
        const body = await readJsonBody(request);
        readModelBaseUrl(body);
        if (!(await allowTool("architect_reverse_engineer"))) return;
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
          const active = (await jobQueue.list(queueUser, 200)).filter(
            (row) => row.state === "queued" || row.state === "running",
          ).length;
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
          return;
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
        return;
      }

      if (request.method === "GET" && request.url === "/api/reverse/jobs") {
        if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
        if (jobQueue) {
          sendJson(response, 200, { jobs: await jobQueue.list(postgresTenantId(context.userId), 50) });
          return;
        }
        sendJson(response, 200, { jobs: jobs.list(context.userId) });
        return;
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
            return;
          }
          const rawCursor = request.headers["last-event-id"] ?? jobUrl.searchParams.get("after");
          const cursorText = Array.isArray(rawCursor) ? rawCursor[0] : rawCursor;
          const afterQueue = cursorText && /^\d+$/.test(cursorText.trim()) ? Number(cursorText.trim()) : 0;
          streamQueueJobEvents(response, jobQueue, queueUser, jobId, { after: afterQueue });
          return;
        }
        const job = jobs.get(jobId, context.userId);
        if (!job) throw new HttpError(404, { key: "error.notFound", code: "not_found" });
        if (!match[2]) {
          sendJson(response, 200, {
            jobId: job.id,
            state: job.state,
            createdAt: new Date(job.createdAt).toISOString(),
            events: job.events,
          });
          return;
        }
        const rawAfter = request.headers["last-event-id"] ?? jobUrl.searchParams.get("after");
        const afterText = Array.isArray(rawAfter) ? rawAfter[0] : rawAfter;
        const after = afterText && /^\d+$/.test(afterText.trim()) ? Number(afterText.trim()) : 0;
        streamJobEvents(response, job, jobs, context.userId, { after });
        return;
      }

      if (request.method === "POST" && request.url === "/api/reverse") {
        await enforceRate(clientKey(request), expensiveRateLimit);
        const body = await readJsonBody(request);
        if (!(await allowTool("architect_reverse_engineer"))) return;
        const { pathValue, target } = reverseTargetOrThrow(body);
        const result = await runReverseScan(target, pathValue, body, noteUsage, (paths: string[]) => {
          logger.info({ paths }, "reverse scan paths sent to model");
        });
        sendJson(response, 200, reversePayload(result));
        noteUsage("architect_reverse_engineer");
        return;
      }

      if (request.method === "POST" && routeMatches(pathname, "/api/sandbox")) {
        await enforceRate(clientKey(request), expensiveRateLimit);
        const body = await readJsonBody(request);
        if (!(await allowTool("architect_sandbox"))) return;
        locale = normalizeLocale(typeof body.locale === "string" ? body.locale : request.headers["accept-language"], locale);
        const taskOptions = readTaskOptions(body);
        const result = await buildFromBody(body, { ...taskOptions, locale });
        const envSandbox = process.env.SANDBOX?.trim();
        const defaultSandbox: SandboxType = envSandbox && isSandboxType(envSandbox) ? envSandbox : "auto";
        const requested: SandboxType =
          body.sandbox === undefined ? defaultSandbox : isSandboxType(body.sandbox) ? body.sandbox : "auto";
        if (body.sandbox !== undefined && !isSandboxType(body.sandbox)) {
          throw new HttpError(400, {
            key: "error.sandboxUnavailable",
            vars: { detail: `Unsupported sandbox: ${String(body.sandbox)}` },
            code: "invalid_sandbox",
          });
        }
        try {
          const { verifyPackage } = await import("@architect-studio/sandbox");
          const run = await verifyPackage(result.files, {
            sandbox: requested,
            fallback: body.fallback !== false,
          });
          sendJson(response, 200, { ...run, ...withStateWarnings(result.stateWarnings), validation: result.validation });
          noteUsage("architect_sandbox", { sandbox: requested });
        } catch (error) {
          const { SandboxUnavailableError } = await import("@architect-studio/sandbox");
          if (error instanceof SandboxUnavailableError) throw error;
          // A killed or timed-out run still spent a slot; record it so a
          // hostile job cannot retry for free.
          noteUsage("architect_sandbox", { sandbox: requested, failed: true });
          throw new HttpError(400, {
            key: "error.sandboxFailed",
            vars: { detail: error instanceof Error ? error.message : "unknown error" },
            code: "sandbox_failed",
          });
        }
        return;
      }

      if (request.method === "POST" && request.url === "/api/chat") {
        await enforceRate(clientKey(request), expensiveRateLimit);
        // Chat is model-backed like generate: one counter for both surfaces.
        if (!(await allowTool("architect_chat"))) return;
        const body = await readJsonBody(request);
        locale = normalizeLocale(
          typeof body.locale === "string" ? body.locale : request.headers["accept-language"],
          locale,
        );
        const parsed = safeParseStateReport(body.state);
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          const detail = issue ? `${issue.path.join(".") || "root"}: ${issue.message}` : "schema error";
          throw new HttpError(400, { key: "error.invalidState", vars: { detail }, code: "invalid_state" });
        }
        const message = typeof body.message === "string" ? body.message.trim() : "";
        if (message.length === 0) {
          throw new HttpError(400, { key: "error.emptyMessage", code: "empty_message" });
        }
        const taskOptions = readTaskOptions(body);
        const chat = await architectChat(parsed.data, message, {
          locale,
          demo: body.demo === true,
          apiKey: typeof body.apiKey === "string" && body.apiKey.length > 0 ? body.apiKey : undefined,
          baseUrl: typeof body.baseUrl === "string" && body.baseUrl.length > 0 ? body.baseUrl : undefined,
          model: typeof body.model === "string" && body.model.length > 0 ? body.model : undefined,
        });
        const built = await buildFromBody({ state: chat.state }, { ...taskOptions, locale });
        noteUsage("architect_chat", { source: chat.source, intent: chat.intent });
        sendJson(response, 200, {
          ...previewPayload(built, locale),
          ...withStateWarnings(parsed.warnings),
          chat: {
            reply: chat.reply,
            changes: chat.changes,
            source: chat.source,
            intent: chat.intent,
            notes: chat.notes,
          },
        });
        return;
      }

      if (request.method === "POST" && (request.url === "/api/generate" || request.url === "/api/preview")) {
        await enforceRate(clientKey(request), expensiveRateLimit);
        const body = await readJsonBody(request);
        // Preview is cheap and unlimited; generate is the metered one.
        if (!(await allowTool(request.url === "/api/preview" ? "architect_preview" : "architect_generate"))) {
          return;
        }
        locale = normalizeLocale(
          typeof body.locale === "string" ? body.locale : request.headers["accept-language"],
          locale,
        );
        const taskOptions = readTaskOptions(body);
        const result = await buildFromBody(body, { ...taskOptions, locale });

        if (request.url === "/api/preview") {
          const sandbox = await describeSandbox(body.sandbox);
          sendJson(response, 200, {
            ...previewPayload(result, locale),
            ...(sandbox ? { sandbox } : {}),
          });
          return;
        }

        if (typeof body.projectId === "string") {
          const projects = await tenant();
          await projects.addPackage({
            projectId: body.projectId,
            revisionId: typeof body.revisionId === "string" ? body.revisionId : undefined,
            sha256: result.zip.sha256,
            bytes: result.zip.sizeBytes,
          });
        }

        const passed = result.metrics.filter((metric) => metric.pass).length;
        const taskCount = Object.keys(result.files).filter((path) => path.startsWith("tasks/")).length;
        response.writeHead(200, {
          "Content-Type": "application/zip",
          "Content-Disposition": 'attachment; filename="agent-package.zip"',
          "Content-Length": String(result.zip.sizeBytes),
          "Cache-Control": "no-store",
          "X-Metrics-Passed": `${passed}/${result.metrics.length}`,
          "X-Package-SHA256": result.zip.sha256,
          "X-Task-Count": String(taskCount),
          "X-Validation": result.validation.ok ? "ok" : "failed",
          "X-Entities": String(result.state.entities.length),
          "X-State-Warnings": String(result.stateWarnings?.length ?? 0),
          "X-Tokenizer": TOKENIZER_ID,
          "X-Locale": locale,
        });
        const archive = result.zip.stream();
        archive.on("error", (error) => response.destroy(error));
        archive.pipe(response);
        noteUsage("architect_generate", { sha256: result.zip.sha256, bytes: result.zip.sizeBytes });
        return;
      }

      throw new HttpError(404, { key: "error.notFound", code: "not_found" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error";
      const { SandboxUnavailableError } = await import("@architect-studio/sandbox");
      let status = 500;
      let code = "internal_error";
      if (error instanceof OAuthError) {
        status = error.status;
        code = error.code;
      } else if (error instanceof HttpError) {
        status = error.status;
        code = error.code;
      } else if (error instanceof SandboxUnavailableError) {
        status = 400;
        code = "sandbox_unavailable";
      } else if (message.startsWith("Invalid architecture state")) {
        status = 400;
        code = "invalid_state";
      } else if (message.startsWith("LLM ")) {
        status = 502;
        code = "llm_failed";
      } else if (message.startsWith("Unsupported ")) {
        status = 400;
        code = "unsupported_runtime";
      }
      // One structured line per failed request, tied to its request id.
      const fields = { err: error, code, status };
      if (status >= 500) {
        requestLog.error(fields, "request failed");
        void reportError(error, {
          ...(requestId ? { requestId } : {}),
          route,
          method: request.method ?? "GET",
          statusCode: status,
          code,
          source: "http",
        });
      } else requestLog.warn(fields, "request failed");

      // Every JSON error carries the same fields: error, code and requestId.
      const sendError = (status: number, payload: Record<string, unknown>, headers: Record<string, string> = {}) =>
        sendJson(response, status, { ...payload, requestId }, headers);
      if (error instanceof OAuthError) {
        sendError(error.status, error.toJSON() as Record<string, unknown>, error.headers);
        return;
      }
      if (error instanceof HttpError) {
        sendError(
          error.status,
          { error: error.key ? t(locale, error.key, error.vars) : message, code: error.code },
          error.headers,
        );
        return;
      }
      if (error instanceof SandboxUnavailableError) {
        sendError(400, {
          error: t(locale, "error.sandboxUnavailable", { detail: message }),
          code: "sandbox_unavailable",
          details: error.details,
        });
        return;
      }
      if (message.startsWith("Invalid architecture state")) {
        sendError(400, {
          error: t(locale, "error.invalidState", { detail: message.replace(/^Invalid architecture state:?\s*/, "") }),
          code: "invalid_state",
        });
        return;
      }
      if (message.startsWith("LLM ")) {
        sendError(502, {
          error: t(locale, "error.llmFailed", { detail: message }),
          code: "llm_failed",
        });
        return;
      }
      if (message.startsWith("Unsupported ")) {
        sendError(400, { error: message, code: "unsupported_runtime" });
        return;
      }
      sendError(500, {
        error: t(locale, "error.internal"),
        code: "internal_error",
        detail: process.env.NODE_ENV === "production" ? undefined : message,
      });
    }
  });

  // A slow or silent client must not hold a socket: Node answers 408 once the
  // whole request (headers plus body) outlives these limits. The body reader
  // caps the size at `MAX_BODY_BYTES`; this caps the time.
  server.requestTimeout = UPLOAD_LIMITS.timeoutMs;
  server.headersTimeout = 15_000;
  server.keepAliveTimeout = 5_000;
  server.on("close", () => {
    if (projectStore.kind === "postgres") void projectStore.store.close().catch(() => undefined);
    else projectStore.store.close();
    void jobWorker?.stop().catch(() => undefined);
    void ownedJobQueue?.close().catch(() => undefined);
    void authStore?.close().catch(() => undefined);
    void billing?.close().catch(() => undefined);
    void flushLogger().catch(() => undefined);
  });
  jobWorker?.start();
  return server;
}

export function startServer(
  port = Number(process.env.PORT ?? 3000),
  host = resolveListenHost(process.env),
): void {
  const server = createServer({
    host,
    // The long-running server persists by default; library use and tests stay in memory.
    dbPath: process.env.ARCHITECT_DB ?? join(process.cwd(), ".architect", "architect.db"),
  });
  const roots = parseReverseRoots(process.env.REVERSE_ROOTS);
  server.listen(port, host, () => {
    logger.info({ host, port, url: `http://${host}:${port}` }, "AI Principal Architect running");
    if (!isLoopbackHost(host) && roots.length === 0) {
      logger.warn(
        { host, reverseRoots: roots.length },
        `[architect] HOST=${host} is reachable from the network but REVERSE_ROOTS is unset: ` +
          "/api/reverse is disabled (403 reverse_disabled). Set REVERSE_ROOTS to enable it.",
      );
    }
  });
}

// The production bundle is ESM, where neither `require` nor `module` exists;
// `packages/app/src/main.ts` calls `startServer()` there instead.
function isEntryModule(): boolean {
  return typeof require !== "undefined" && typeof module !== "undefined" && require.main === module;
}

if (isEntryModule()) {
  startServer();
}

async function buildFromBody(
  body: Record<string, unknown>,
  taskOptions: TaskBuildOptions,
): Promise<BuiltPackage> {
  if (body.state !== undefined) {
    const parsed = safeParseStateReport(body.state);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const detail = issue ? `${issue.path.join(".") || "root"}: ${issue.message}` : "schema error";
      throw new HttpError(400, { key: "error.invalidState", vars: { detail }, code: "invalid_state" });
    }
    const result = await buildPackage(parsed.data, { taskOptions, locale: taskOptions.locale });
    return { state: parsed.data, ...result, ...withStateWarnings(parsed.warnings) };
  }

  const idea = typeof body.idea === "string" ? body.idea.trim() : "";
  if (idea.length < 3) {
    throw new HttpError(400, { key: "error.invalidIdea", code: "invalid_idea" });
  }

  const options: PipelineOptions = {
    demo: body.demo === true,
    apiKey: typeof body.apiKey === "string" && body.apiKey.length > 0 ? body.apiKey : undefined,
    baseUrl: typeof body.baseUrl === "string" && body.baseUrl.length > 0 ? body.baseUrl : undefined,
    model: typeof body.model === "string" && body.model.length > 0 ? body.model : undefined,
    taskOptions,
    locale: taskOptions.locale,
    webSearch: body.webSearch === true,
    searchProvider: isSearchProvider(body.searchProvider) ? body.searchProvider : undefined,
    searchApiKey:
      typeof body.searchApiKey === "string" && body.searchApiKey.length > 0 ? body.searchApiKey : undefined,
  };
  return runPipeline(idea, options);
}

async function describeSandbox(requested: unknown) {
  if (requested === undefined) return undefined;
  const type: SandboxType = isSandboxType(requested) ? requested : "auto";
  const { resolveSandbox } = await import("@architect-studio/sandbox");
  const resolved = await resolveSandbox(type, { fallback: true });
  return {
    requested: type,
    resolved: resolved.id,
    fallback: resolved.fallback,
    drivers: resolved.details.map((item) => ({
      id: item.id,
      available: item.available,
      isolation: item.isolation,
      version: item.version,
    })),
  };
}

function reverseOptionsFrom(
  body: Record<string, unknown>,
  timeoutMs: number,
  cacheDir: string | undefined,
): ReverseOptions {
  const baseUrl = readModelBaseUrl(body);
  return {
    maxFiles: typeof body.maxFiles === "number" ? body.maxFiles : undefined,
    maxDepth: typeof body.maxDepth === "number" ? body.maxDepth : undefined,
    ...(timeoutMs > 0 ? { rea: { timeoutMs } } : {}),
    ...(typeof body.apiKey === "string" && body.apiKey.length > 0
      ? {
          model: {
            apiKey: body.apiKey,
            baseUrl,
            model: typeof body.model === "string" && body.model.length > 0 ? body.model : undefined,
          },
        }
      : {}),
    ...(body.cache === false
      ? { cache: { enabled: false } }
      : cacheDir
        ? { cache: { dir: cacheDir } }
        : {}),
  };
}

function previewPayload(result: BuiltPackage, locale: Locale) {
  return {
    locale,
    ...researchOf(result),
    ...withStateWarnings(result.stateWarnings),
    state: result.state,
    diagram: generateMermaid(result.state),
    files: result.files,
    summary: {
      nodes: result.state.nodes.length,
      edges: result.state.edges.length,
      entities: result.state.entities.length,
      decisions: result.state.decisions.length,
      tasks: result.packets.length,
      waves: new Set(result.packets.map((packet) => packet.parallelGroup)).size,
      tokenizer: TOKENIZER_ID,
    },
    tasks: result.packets.map((packet) => ({
      id: packet.id,
      title: packet.title,
      dependsOn: packet.dependsOn,
      wave: packet.parallelGroup,
      files: packet.files,
      tokens: packet.tokenCount,
      entities: packet.entities,
    })),
    metrics: result.metrics,
    validation: {
      ok: result.validation.ok,
      passRate: result.validation.passRate,
      unresolvedRefs: result.validation.unresolvedRefs,
      deterministicCoverage: result.validation.deterministicCoverage,
      checksRun: result.validation.checksRun,
      issues: result.validation.issues,
    },
    artifacts: Object.keys(result.files).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
  };
}

function readTaskOptions(body: Record<string, unknown>): TaskBuildOptions {
  readModelBaseUrl(body);
  const packageManager = body.packageManager;
  const testRunner = body.testRunner;
  if (packageManager !== undefined && !PACKAGE_MANAGERS.includes(packageManager as PackageManager)) {
    throw new HttpError(400, {
      key: "error.invalidPackageManager",
      vars: { values: PACKAGE_MANAGERS.join(", ") },
      code: "invalid_package_manager",
    });
  }
  if (testRunner !== undefined && !TEST_RUNNERS.includes(testRunner as TestRunner)) {
    throw new HttpError(400, {
      key: "error.invalidTestRunner",
      vars: { values: TEST_RUNNERS.join(", ") },
      code: "invalid_test_runner",
    });
  }
  return {
    packageManager: packageManager as PackageManager | undefined,
    testRunner: testRunner as TestRunner | undefined,
  };
}
