import { createServer as createHttpServer } from "node:http";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import {
  normalizeLocale,
  t,
  trimTrailingSlashes,
  type Locale,
} from "@architect-studio/core";
import {
  repoToStateCached,
  type CachedReverseResult,
  type ReversePhase,
} from "@architect-studio/reverse";
import { createJobStore, type ReverseJob } from "./jobs";
import { reversePayload } from "./reverse-jobs-http";
import { createJobWorker } from "./job-worker";
import { UPLOAD_LIMITS } from "./limits";
import {
  createStoreFromEnv as createObjectStoreFromEnv,
  presignTtlSeconds,
} from "@architect-studio/cloud";
import { createStoreFromEnv, type StoreFromEnv } from "./store";
import {
  HttpError,
  addBounded,
  applySecurityHeaders,
  enforceRateLimit,
  numberFromEnv,
  sendJson,
} from "./http";
import {
  createPostgresJobQueue,
  type AuthStore,
  type JobQueue,
  type RateLimitDecision,
  type TenantProjectStore,
} from "@architect-studio/db";
import { PUBLIC_ORIGIN } from "./site-assets";
import { isLoopbackHost, resolveListenHost } from "./listen-host";
import { parseReverseRoots, resolveReversePath, ReversePathError } from "./reverse-guard";
import { createReverseQueue, ReverseQueueError } from "./reverse-queue";
import { gateMessage, paymentRequiredBody, type ToolName } from "./billing";
import {
  createAccountService,
  type AccountService,
} from "./accounts";
import { createApiKeyRegistry } from "./api-keys";
import { createAuthenticator, postgresTenantId } from "./auth";
import { createAuthStoreFromEnv } from "./auth-store";
import { createBillingFromEnv } from "./billing";
import { assertNoEphemeralFallback, assertProductionReady, assertRateLimitEnv, isProduction } from "./config";
import { flushLogger, logger } from "./logger";
import { captureError as defaultCaptureError, type ErrorReporter } from "./observability";
import {
  createMailerFromEnv,
  type MailMessage,
  type MailSender,
  type MailTemplateId,
} from "./mail";
import { createOAuthServer, OAuthError, type GithubConfig } from "./oauth";
import { createSessionService, type SessionService } from "./sessions";
import { createGuestService, type GuestService } from "./guest";
import { reverseOptionsFrom } from "./request-build";
import {
  assertCsrf,
  assertScope,
  isProtectedPath,
  readModelBaseUrl,
  tenantView,
} from "./routes/shared";
import { handleAccountRoutes } from "./routes/account";
import { handleAuthRoutes } from "./routes/auth";
import { handleBillingRoutes } from "./routes/billing";
import { handleCanvasRoutes } from "./routes/canvas";
import { handleDocsRoutes } from "./routes/docs";
import { handleGenerateRoutes } from "./routes/generate";
import { handleMcpRoutes } from "./routes/mcp";
import { handleReverseRoutes } from "./routes/reverse";
import { handleStaticRoutes } from "./routes/static";
import type { AppRuntime, RouteScope } from "./routes/types";

export const APP_VERSION = "2.10.0";

export interface ServerOptions {
  rateLimitPerMinute?: number;
  /** Test seam: overrides the shared rate-limit counter (Postgres by default when configured). */
  rateLimitCounter?: (key: string, limit: number, windowMs: number) => Promise<RateLimitDecision>;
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
  objects?: import("@architect-studio/cloud").ObjectStore;
  /** Overrides the Polar billing wiring (tests, embedding). */
  billing?: import("./billing").BillingSetup;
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
    options.rateLimitCounter ??
    (projectStore.kind === "postgres" ? projectStore.store.rateLimit.bind(projectStore.store) : undefined);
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
  // Accounts and sessions need the store in local mode too, and a Postgres
  // project store needs it to create a tenant's `users` row.
  const authStore: AuthStore =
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

  const runtime: AppRuntime = {
    rateLimit,
    expensiveRateLimit,
    guestRateLimit,
    authRateLimit,
    enforceRate,
    projectStore,
    ensuredTenants,
    objectStore,
    presignSeconds,
    billing,
    ...(jobQueue ? { jobQueue } : {}),
    jobs,
    reverseQueue,
    reverseRoots,
    ...(reverseCacheDir ? { reverseCacheDir } : {}),
    listenHost,
    reverseDisabled,
    issuerUrl,
    welcomeOrigin,
    authStore,
    apiKeys,
    ...(oauth ? { oauth } : {}),
    sessions,
    guests,
    accounts,
    mail,
    reportError,
    authenticator,
    startReverseJob,
    reverseTargetOrThrow,
    runReverseScan,
  };

  const maintenanceTimer =
    projectStore.kind === "postgres"
      ? setInterval(() => {
          void projectStore.store.pruneRateLimitHits().catch(() => undefined);
          void authStore.pruneSessions(new Date().toISOString()).catch(() => undefined);
        }, 5 * 60_000)
      : undefined;
  maintenanceTimer?.unref?.();

  const server = createHttpServer(async (request, response) => {
    let locale: Locale = normalizeLocale(request.headers["accept-language"]);
    let requestId = "";
    let route = "/";
    let requestLog = logger;
    let scope: RouteScope | undefined;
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
      const mailLocale = (value: string): "en" | "tr" => (value === "tr" ? "tr" : "en");
      const uuidId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      const scopeRef: RouteScope = {
        request,
        response,
        pathname,
        requestId,
        route,
        requestLog,
        locale,
        runtime,
        redirectTo,
        authRequired,
        sendMail(message: Omit<MailMessage, "locale"> & { template: MailTemplateId }) {
          void mail
            .send({ ...message, locale: mailLocale(scopeRef.locale) })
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
        },
        sendAccount(status, result) {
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
        },
        async projectOwned(projects: TenantProjectStore, projectId: string): Promise<boolean> {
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
        },
        missingShape: (id: string | undefined): boolean => id !== undefined && !uuidId.test(id),
        async tenant(): Promise<TenantProjectStore> {
          if (!scopeRef.context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
          if (projectStore.kind === "sqlite") return tenantView(projectStore.store, scopeRef.context.userId);
          // `projects.user_id` references `users`, so the tenant row has to exist.
          // `postgresTenantId` is the only place that gives the local user a uuid;
          // signed-in subjects pass through unchanged.
          const userId = postgresTenantId(scopeRef.context.userId);
          if (authStore && !ensuredTenants.has(userId)) {
            await authStore.ensureUser(userId);
            addBounded(ensuredTenants, userId);
          }
          return projectStore.store.forUser(userId);
        },
        async allowTool(tool: ToolName): Promise<boolean> {
          if (!scopeRef.context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
          // The plan is read per request so an expired trial is enforced here,
          // not whenever a token happened to be minted.
          const plan = await billing.planFor(scopeRef.context.userId, scopeRef.context.plan);
          const decision = await billing.authorize({ userId: scopeRef.context.userId, plan, requestId }, tool);
          if (decision.ok) return true;
          sendJson(response, 402, { error: gateMessage(decision), ...paymentRequiredBody(decision), requestId });
          return false;
        },
        noteUsage(tool: ToolName, meta?: Record<string, unknown>): void {
          if (!scopeRef.context) return;
          void billing.record(scopeRef.context.userId, tool, { ...meta, requestId }).catch(() => undefined);
        },
      };
      scope = scopeRef;

      if (await handleAuthRoutes(scope)) return;
      if (await handleBillingRoutes(scope)) return;

      // Everything tenant-scoped resolves a context before touching data, and
      // every read or write of project history goes through the route helpers:
      // dropping the context would let one signed-in account see every other
      // account's projects.
      scope.context = isProtectedPath(pathname) ? await authenticator.resolve(request) : undefined;
      // A cookie session must echo its CSRF token on every write. Bearer callers
      // are unaffected: a header cannot be sent by a cross-site form.
      if (scope.context) assertCsrf(request, scope.context);
      // OAuth scopes are enforced on the server: a read-only token may not call
      // a state-changing route. Session and API-key contexts carry `*` or both.
      const requestMethod = (request.method ?? "GET").toUpperCase();
      if (
        scope.context &&
        requestMethod !== "GET" &&
        requestMethod !== "HEAD" &&
        requestMethod !== "OPTIONS"
      ) {
        assertScope(scope.context, "architect:write");
      }

      if (await handleAccountRoutes(scope)) return;
      if (await handleMcpRoutes(scope)) return;
      if (await handleDocsRoutes(scope, APP_VERSION)) return;
      if (await handleStaticRoutes(scope)) return;
      if (await handleCanvasRoutes(scope)) return;
      if (await handleReverseRoutes(scope)) return;
      if (await handleGenerateRoutes(scope)) return;

      throw new HttpError(404, { key: "error.notFound", code: "not_found" });
    } catch (error) {
      const errorLocale = scope?.locale ?? locale;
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
          { error: error.key ? t(errorLocale, error.key, error.vars) : message, code: error.code },
          error.headers,
        );
        return;
      }
      if (error instanceof SandboxUnavailableError) {
        sendError(400, {
          error: t(errorLocale, "error.sandboxUnavailable", { detail: message }),
          code: "sandbox_unavailable",
          details: error.details,
        });
        return;
      }
      if (message.startsWith("Invalid architecture state")) {
        sendError(400, {
          error: t(errorLocale, "error.invalidState", { detail: message.replace(/^Invalid architecture state:?\\s*/, "") }),
          code: "invalid_state",
        });
        return;
      }
      if (message.startsWith("LLM ")) {
        sendError(502, {
          error: t(errorLocale, "error.llmFailed", { detail: message }),
          code: "llm_failed",
        });
        return;
      }
      if (message.startsWith("Unsupported ")) {
        sendError(400, { error: message, code: "unsupported_runtime" });
        return;
      }
      sendError(500, {
        error: t(errorLocale, "error.internal"),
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
    if (maintenanceTimer) clearInterval(maintenanceTimer);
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
