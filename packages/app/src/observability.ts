/**
 * Error tracking beyond logs.
 *
 * `captureError` builds one small event (request id, route, method, status,
 * version, environment and context) and, only when `SENTRY_DSN` is set, posts
 * it to Sentry's envelope API with plain `fetch`. No SDK is installed and no
 * extra dependency is needed.
 *
 * Rules:
 * - No DSN: silent no-op. Nothing leaves the process.
 * - Secrets are masked with the same key rules as the logger and the prompt
 *   redactor before the event is built.
 * - Transport failures never reject and never break a request; they are logged
 *   once per failed send.
 * - The same error with the same request/job/message id is sent only once.
 */

import { randomUUID } from "node:crypto";

import { redactSensitiveText } from "@architect-studio/core";

import { isSensitiveKey, logger, SERVICE_VERSION } from "./logger";

export interface ErrorContext {
  requestId?: string;
  route?: string;
  path?: string;
  method?: string;
  statusCode?: number;
  status?: number;
  jobId?: string;
  messageId?: string;
  source?: string;
  code?: string;
  [key: string]: unknown;
}

export type ErrorReporter = (error: unknown, context?: ErrorContext) => Promise<void>;

export interface CaptureLogger {
  error(fields: Record<string, unknown>, message: string): void;
}

export interface CaptureOptions {
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
  logger?: CaptureLogger;
  now?: () => Date;
  /** Test seam for deterministic sampling; defaults to Math.random. */
  random?: () => number;
}

export interface ParsedSentryDsn {
  endpoint: string;
  publicKey: string;
  secret?: string;
  projectId: string;
  envelopeDsn: string;
}

const CENSOR = "[Redacted]";
const DEDUPE_TTL_MS = 10 * 60 * 1000;
const DEDUPE_MAX = 500;
const SEND_TIMEOUT_MS = 5_000;

const seenEvents = new Map<string, number>();
const seenObjects = new WeakMap<object, number>();

/**
 * Derives the Sentry envelope endpoint and credentials from a DSN such as
 * `https://public_key@o123.ingest.sentry.io/456`. Returns undefined for
 * anything that is not an http(s) DSN with a key and a project id.
 */
export function parseSentryDsn(dsn: string): ParsedSentryDsn | undefined {
  const raw = dsn.trim();
  if (!raw) return undefined;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return undefined;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
  if (!url.username) return undefined;
  const segments = url.pathname.split("/").filter(Boolean);
  const projectId = segments.pop();
  if (!projectId) return undefined;
  const prefix = segments.length > 0 ? `/${segments.join("/")}` : "";
  const endpoint = `${url.protocol}//${url.host}${prefix}/api/${projectId}/envelope/`;
  const publicUrl = new URL(raw);
  publicUrl.password = "";
  return {
    endpoint,
    publicKey: decodeURIComponent(url.username),
    ...(url.password ? { secret: decodeURIComponent(url.password) } : {}),
    projectId,
    envelopeDsn: publicUrl.toString(),
  };
}

/** Reads SENTRY_SAMPLE_RATE (0..1); unset or invalid values mean 1 (send all). */
export function resolveSampleRate(env: NodeJS.ProcessEnv): number {
  const raw = env.SENTRY_SAMPLE_RATE?.trim();
  if (!raw) return 1;
  const rate = Number(raw);
  if (!Number.isFinite(rate) || rate < 0 || rate > 1) return 1;
  return rate;
}

function sanitizeValue(value: unknown, env: NodeJS.ProcessEnv, seen: WeakSet<object>): unknown {
  if (typeof value === "string") return redactSensitiveText(value, env);
  if (value === null || value === undefined) return value;
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "symbol" || typeof value === "function") return String(value);
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) return `[Buffer ${value.length} bytes]`;
  if (value instanceof Error) {
    const record: Record<string, unknown> = {
      name: value.name,
      message: redactSensitiveText(value.message, env),
    };
    if (value.stack) record.stack = redactSensitiveText(value.stack, env);
    const code = (value as { code?: unknown }).code;
    if (typeof code === "string") record.code = code;
    const cause = (value as { cause?: unknown }).cause;
    if (cause !== undefined) record.cause = sanitizeValue(cause, env, seen);
    return record;
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) return "[Circular]";
    seen.add(value);
    return value.map((entry) => sanitizeValue(entry, env, seen));
  }
  if (typeof value === "object") {
    if (seen.has(value)) return "[Circular]";
    seen.add(value);
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return String(value);
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      out[key] = isSensitiveKey(key) ? CENSOR : sanitizeValue(entry, env, seen);
    }
    return out;
  }
  return String(value);
}

/** Public seam for tests and debug tools: masks one value with logger rules. */
export function sanitizeErrorData(value: unknown, env: NodeJS.ProcessEnv = process.env): unknown {
  return sanitizeValue(value, env, new WeakSet<object>());
}

function stackFrames(stack: string | undefined): Array<Record<string, unknown>> {
  if (!stack) return [];
  const frames: Array<Record<string, unknown>> = [];
  for (const line of stack.split("\n").slice(1)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("at ")) continue;
    let rest = trimmed.slice(3);
    let fn = "";
    const open = rest.indexOf(" (");
    if (open !== -1 && rest.endsWith(")")) {
      fn = rest.slice(0, open);
      rest = rest.slice(open + 2, -1);
    }
    const parts = rest.split(":");
    if (parts.length < 3) continue;
    const col = parts.pop() ?? "";
    const lineno = parts.pop() ?? "";
    const filename = parts.join(":");
    if (!filename || !/^\d+$/.test(lineno) || !/^\d+$/.test(col)) continue;
    const frame: Record<string, unknown> = {
      filename,
      lineno: Number(lineno),
      colno: Number(col),
    };
    if (fn) frame.function = fn;
    frames.push(frame);
  }
  return frames.reverse();
}

function errorShape(error: unknown, env: NodeJS.ProcessEnv): { type: string; value: string; stack?: string } {
  if (error instanceof Error) {
    const value = redactSensitiveText(error.message || error.name, env);
    const stack = error.stack ? redactSensitiveText(error.stack, env) : undefined;
    return { type: error.name || "Error", value, ...(stack ? { stack } : {}) };
  }
  return { type: typeof error, value: redactSensitiveText(String(error), env) };
}

function contextIdentity(context: ErrorContext): string | undefined {
  const candidate = context.requestId ?? context.jobId ?? context.messageId ?? context.id;
  return typeof candidate === "string" && candidate.trim() ? candidate.trim() : undefined;
}

function isDuplicate(error: unknown, context: ErrorContext, env: NodeJS.ProcessEnv, nowMs: number): boolean {
  const identity = contextIdentity(context);
  const shape = errorShape(error, env);
  if (identity) {
    const key = `${identity}:${shape.type}:${shape.value}`;
    for (const [seenKey, at] of seenEvents) {
      if (nowMs - at > DEDUPE_TTL_MS) seenEvents.delete(seenKey);
    }
    const at = seenEvents.get(key);
    if (at !== undefined && nowMs - at <= DEDUPE_TTL_MS) return true;
    if (seenEvents.size >= DEDUPE_MAX) {
      const oldest = seenEvents.keys().next();
      if (!oldest.done) seenEvents.delete(oldest.value);
    }
    seenEvents.set(key, nowMs);
    return false;
  }
  if (error && typeof error === "object") {
    const at = seenObjects.get(error);
    if (at !== undefined && nowMs - at <= DEDUPE_TTL_MS) return true;
    seenObjects.set(error, nowMs);
  }
  return false;
}

function buildEvent(
  error: unknown,
  context: ErrorContext,
  env: NodeJS.ProcessEnv,
  now: Date,
  eventId: string,
): Record<string, unknown> {
  const environment = env.SENTRY_ENVIRONMENT?.trim() || env.NODE_ENV?.trim() || "development";
  const release = env.SENTRY_RELEASE?.trim() || `architect-studio@${SERVICE_VERSION}`;
  const requestId = typeof context.requestId === "string" ? context.requestId : undefined;
  const route = String(context.route ?? context.path ?? "unknown");
  const method = String(context.method ?? "unknown").toUpperCase();
  const statusCode = context.statusCode ?? context.status;
  const shape = errorShape(error, env);
  const frames = stackFrames(shape.stack);
  const sanitizedContext = sanitizeValue(context, env, new WeakSet<object>()) as Record<string, unknown>;
  const tags: Record<string, string> = {
    route,
    method,
    version: SERVICE_VERSION,
    environment,
  };
  if (requestId) tags.requestId = requestId;
  if (context.jobId) tags.jobId = String(context.jobId);
  if (context.messageId) tags.messageId = String(context.messageId);
  if (statusCode !== undefined) tags.statusCode = String(statusCode);
  if (context.source) tags.source = String(context.source);
  if (context.code) tags.code = String(context.code);

  return {
    event_id: eventId,
    timestamp: now.toISOString(),
    platform: "node",
    level: "error",
    environment,
    release,
    transaction: route,
    request: { method, url: route },
    tags,
    sdk: { name: "architect-studio", version: SERVICE_VERSION },
    exception: {
      values: [
        {
          type: shape.type,
          value: shape.value,
          ...(frames.length > 0 ? { stacktrace: { frames } } : {}),
        },
      ],
    },
    extra: {
      ...sanitizedContext,
      requestId,
      route,
      method,
      statusCode,
      version: SERVICE_VERSION,
      environment,
      release,
      error: sanitizeValue(error, env, new WeakSet<object>()),
    },
    // Top-level aliases keep the event easy to read in custom receivers.
    requestId,
    route,
    method,
    statusCode,
    version: SERVICE_VERSION,
  };
}

function buildEnvelope(parsed: ParsedSentryDsn, event: Record<string, unknown>, eventId: string, now: Date): string {
  return [
    JSON.stringify({ event_id: eventId, sent_at: now.toISOString(), dsn: parsed.envelopeDsn }),
    JSON.stringify({ type: "event", content_type: "application/json" }),
    JSON.stringify(event),
    "",
  ].join("\n");
}

function sentryAuth(parsed: ParsedSentryDsn): string {
  const parts = [
    "sentry_version=7",
    `sentry_key=${encodeURIComponent(parsed.publicKey)}`,
    `sentry_client=architect-studio/${SERVICE_VERSION}`,
  ];
  if (parsed.secret) parts.push(`sentry_secret=${encodeURIComponent(parsed.secret)}`);
  return `Sentry ${parts.join(", ")}`;
}

async function captureInternal(
  error: unknown,
  context: ErrorContext,
  options: CaptureOptions,
): Promise<void> {
  const env = options.env ?? process.env;
  const dsn = env.SENTRY_DSN?.trim();
  if (!dsn) return;
  const parsed = parseSentryDsn(dsn);
  if (!parsed) return;
  const sampleRate = resolveSampleRate(env);
  if (sampleRate <= 0) return;
  if (sampleRate < 1 && (options.random ?? Math.random)() >= sampleRate) return;
  const now = options.now?.() ?? new Date();
  if (isDuplicate(error, context, env, now.getTime())) return;

  const eventId = randomUUID().replace(/-/g, "");
  const event = buildEvent(error, context, env, now, eventId);
  const envelope = buildEnvelope(parsed, event, eventId, now);
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  try {
    if (typeof fetchFn !== "function") throw new Error("fetch is not available");
    const response = await fetchFn(parsed.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Sentry-Auth": sentryAuth(parsed),
      },
      body: envelope,
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Sentry returned HTTP ${response.status}`);
  } catch (failure) {
    const message = failure instanceof Error ? failure.message : String(failure);
    const log = options.logger ?? logger;
    try {
      log.error(
        {
          event: "observability_send_failed",
          error: redactSensitiveText(message, env),
          projectId: parsed.projectId,
        },
        "failed to send error event to Sentry",
      );
    } catch {
      // A broken logger must never break the caller either.
    }
  }
}

/**
 * Reports one error to Sentry when configured. Never rejects.
 * `captureError(err, { requestId, route, method, statusCode })`.
 */
export async function captureError(
  error: unknown,
  context: ErrorContext = {},
  options: CaptureOptions = {},
): Promise<void> {
  try {
    await captureInternal(error, context, options);
  } catch (failure) {
    try {
      const log = options.logger ?? logger;
      const message = failure instanceof Error ? failure.message : String(failure);
      log.error({ event: "observability_failed", error: message }, "error capture failed");
    } catch {
      // Never let error reporting throw into the caller.
    }
  }
}

export interface ProcessErrorHandlerOptions {
  capture?: ErrorReporter;
  logger?: CaptureLogger;
}

let removeProcessHandlers: (() => void) | undefined;

/**
 * Installs `unhandledRejection` and `uncaughtException` listeners. Calling it
 * again replaces the previous pair, so tests can inject a capture seam. The
 * module installs the default pair on import; a server never needs a second
 * call.
 */
export function installProcessErrorHandlers(options: ProcessErrorHandlerOptions = {}): () => void {
  removeProcessHandlers?.();
  const report = options.capture ?? captureError;
  const log = options.logger ?? logger;

  const onUnhandledRejection = (reason: unknown) => {
    try {
      log.error({ err: reason, event: "process_error", source: "unhandledRejection" }, "unhandled rejection");
    } catch {
      // ignore broken logger
    }
    void report(reason, {
      source: "unhandledRejection",
      route: "process",
      method: "none",
      statusCode: 500,
    });
  };
  const onUncaughtException = (error: unknown) => {
    try {
      log.error({ err: error, event: "process_error", source: "uncaughtException" }, "uncaught exception");
    } catch {
      // ignore broken logger
    }
    void report(error, {
      source: "uncaughtException",
      route: "process",
      method: "none",
      statusCode: 500,
    });
  };

  process.on("unhandledRejection", onUnhandledRejection);
  process.on("uncaughtException", onUncaughtException);
  const uninstall = () => {
    process.removeListener("unhandledRejection", onUnhandledRejection);
    process.removeListener("uncaughtException", onUncaughtException);
    if (removeProcessHandlers === uninstall) removeProcessHandlers = undefined;
  };
  removeProcessHandlers = uninstall;
  return uninstall;
}

// The safety net is active as soon as the server module graph loads.
installProcessErrorHandlers();
