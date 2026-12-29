/**
 * The process logger.
 *
 * One JSON object per line, written synchronously to stdout, so a log collector
 * can index the fields instead of guessing at a sentence. The level comes from
 * `LOG_LEVEL`; with no level set a test run stays silent, because a suite must
 * not print and must not depend on printed text.
 *
 * Defaults: `silent` under `NODE_ENV=test`, `debug` under `development`, and
 * `info` everywhere else. Secrets are redacted by pino `redact` (known keys and
 * header paths) and by the log formatter (any `*_KEY`, `*_SECRET`, `*_TOKEN`
 * and camelCase password/token/secret/key field at any depth).
 */

import pino, { type DestinationStream, type Logger } from "pino";

export const SERVICE_VERSION = "2.10.0";

const CENSOR = "[Redacted]";

const REDACT_PATHS = [
  "password",
  "token",
  "accessToken",
  "refreshToken",
  "authorization",
  "cookie",
  "set-cookie",
  "apiKey",
  "secret",
  "DATABASE_URL",
  "APP_DATABASE_URL",
  "*.password",
  "*.token",
  "*.accessToken",
  "*.refreshToken",
  "*.authorization",
  "*.cookie",
  "*.set-cookie",
  "*.apiKey",
  "*.secret",
  "*.DATABASE_URL",
  "*.APP_DATABASE_URL",
  "headers.authorization",
  "headers.cookie",
  'headers["set-cookie"]',
  "request.headers.authorization",
  "request.headers.cookie",
  'request.headers["set-cookie"]',
  'response.headers["set-cookie"]',
  "*.headers.authorization",
  "*.headers.cookie",
  '*.headers["set-cookie"]',
];

/** True for a key that may carry a credential (exact, suffix or camelCase). */
export function isSensitiveKey(key: string): boolean {
  if (/^(database_url|app_database_url)$/i.test(key)) return true;
  if (/(^|[_-])(password|passwd|token|secret|key|cookie|authorization)$/i.test(key)) return true;
  return /(Password|Token|Secret|Key|Authorization|Cookie)$/.test(key);
}

/**
 * Masks sensitive keys at every depth, because pino `redact` paths cannot name
 * arbitrary `*_KEY` / `*_TOKEN` / `*_SECRET` fields. Errors, dates and buffers
 * are returned untouched so pino serializes them as usual.
 */
function redactLogObject(object: Record<string, unknown>): Record<string, unknown> {
  const seen = new WeakSet<object>();
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === "object") {
      if (value instanceof Error || value instanceof Date || Buffer.isBuffer(value)) return value;
      const proto = Object.getPrototypeOf(value);
      if (proto !== Object.prototype && proto !== null) return value;
      if (seen.has(value)) return "[Circular]";
      seen.add(value);
      const out: Record<string, unknown> = {};
      for (const [key, entry] of Object.entries(value)) {
        out[key] = isSensitiveKey(key) ? CENSOR : walk(entry);
      }
      return out;
    }
    return value;
  };
  return walk(object) as Record<string, unknown>;
}

export function resolveLevel(env: NodeJS.ProcessEnv): string {
  const requested = env.LOG_LEVEL?.trim();
  if (requested) return requested;
  const nodeEnv = env.NODE_ENV?.trim().toLowerCase();
  if (nodeEnv === "test") return "silent";
  if (nodeEnv === "development") return "debug";
  return "info";
}

export interface LoggerOptions {
  env?: NodeJS.ProcessEnv;
  /** Test seam: a capture stream instead of stdout. */
  destination?: DestinationStream;
}

export function createLogger(options: LoggerOptions = {}): Logger {
  const env = options.env ?? process.env;
  return pino(
    {
      level: resolveLevel(env),
      base: {
        service: "architect-studio",
        env: env.NODE_ENV?.trim() || "development",
        version: SERVICE_VERSION,
        pid: process.pid,
      },
      redact: { paths: REDACT_PATHS, censor: CENSOR },
      formatters: { log: redactLogObject },
    },
    // Synchronous destination: no worker thread, so a short-lived process (a CLI
    // run, a test suite) cannot hang waiting for a flush that never comes.
    options.destination ?? pino.destination({ dest: 1, sync: true }),
  );
}

export const logger = createLogger();

/** Flushes any buffered log line before the process exits. */
export function flushLogger(target: Logger = logger): Promise<void> {
  return new Promise((resolve, reject) => {
    target.flush((error) => (error ? reject(error) : resolve()));
  });
}
