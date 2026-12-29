/**
 * Production configuration guard.
 *
 * Every store in this server has a development fallback: no `DATABASE_URL`
 * means an in-memory auth/billing store, no `S3_BUCKET` means no hosted
 * downloads, no billing provider means no metering. That is exactly right
 * for `pnpm dev` and for the offline test suite, and exactly wrong for a
 * production deployment where a restart would silently sign everyone out and
 * drop every plan and download link.
 *
 * So production is opt-in in both directions: it must be configured, or the
 * operator must say out loud — `ARCHITECT_ALLOW_EPHEMERAL_STATE=1` — that
 * in-memory state is intended (a demo box, a staging spike).
 *
 * The decision is collected in one place and returned as a list, so a boot
 * failure names every missing variable at once instead of one per restart.
 */

import { billingEnabled } from "@architect-studio/billing";

/** Always required in production, whether or not a payment provider is wired. */
export const PRODUCTION_REQUIRED_ENV = [
  "DATABASE_URL",
  // The app connects as the non-superuser role, never as the migration owner.
  "APP_DATABASE_URL",
  "OAUTH_ISSUER_URL",
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  // Session cookies are signed with their own secret; without one every restart
  // signs every browser out.
  "SESSION_SECRET",
  // A production server must name the model hosts it is willing to call. Leaving
  // the allowlist empty allows any public host and makes a DNS-rebinding or
  // open-redirect mistake at the provider side reachable; local development can
  // still leave it unset.
  "LLM_ALLOWED_HOSTS",
] as const;

/**
 * Required only while the payment path is on. `BILLING_ENABLED` is off by
 * default, so an install with no payment provider boots without a provider
 * token instead of refusing to start.
 */
export const BILLING_REQUIRED_ENV = ["POLAR_ACCESS_TOKEN"] as const;

/**
 * Variables whose absence only costs durability: the process still authorizes,
 * gates and bills correctly, it just forgets on restart. `OAUTH_ISSUER_URL` and
 * GitHub stay required even in an ephemeral demo — those change who can act and
 * what is charged, not what survives a restart.
 */
const EPHEMERAL_STATE_ENV: ReadonlySet<string> = new Set([
  "DATABASE_URL",
  "APP_DATABASE_URL",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "SESSION_SECRET",
]);

export function isProduction(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV?.trim().toLowerCase() === "production";
}

/** `ARCHITECT_ALLOW_EPHEMERAL_STATE=1`: an explicit "memory is fine here". */
export function allowsEphemeralState(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.ARCHITECT_ALLOW_EPHEMERAL_STATE?.trim() === "1";
}

/**
 * Everything the current mode needs, in a stable order: the base list, plus the
 * provider variables only while the payment path is on.
 */
export function requiredEnv(env: NodeJS.ProcessEnv = process.env): string[] {
  return billingEnabled(env)
    ? [...PRODUCTION_REQUIRED_ENV, ...BILLING_REQUIRED_ENV]
    : [...PRODUCTION_REQUIRED_ENV];
}

export function assertProductionConfig(env: NodeJS.ProcessEnv = process.env): string[] {
  if (!isProduction(env)) return [];
  const ephemeralAllowed = allowsEphemeralState(env);
  return requiredEnv(env).filter(
    (name) => !(ephemeralAllowed && EPHEMERAL_STATE_ENV.has(name)) && !env[name]?.trim(),
  );
}

/** Rate-limit variables that, when set, must be a finite non-negative number. */
export const RATE_LIMIT_ENV = [
  "RATE_LIMIT_PER_MIN",
  "RATE_LIMIT_EXPENSIVE_PER_MIN",
  "RATE_LIMIT_GUEST_PER_MIN",
  "RATE_LIMIT_AUTH_PER_MIN",
] as const;

/** Names of rate-limit variables with a value that is not a finite number >= 0. */
export function invalidRateLimitEnv(env: NodeJS.ProcessEnv = process.env): string[] {
  return RATE_LIMIT_ENV.filter((name) => {
    const raw = env[name];
    if (raw === undefined || raw.trim() === "") return false;
    const parsed = Number(raw);
    return !Number.isFinite(parsed) || parsed < 0;
  });
}

/** Production refuses a typo that would silently disable rate limiting. */
export function assertRateLimitEnv(env: NodeJS.ProcessEnv = process.env): void {
  if (!isProduction(env)) return;
  const invalid = invalidRateLimitEnv(env);
  if (invalid.length > 0) {
    throw new Error(
      `Refusing to start with NODE_ENV=production: invalid rate-limit value for ${invalid.join(", ")}. ` +
        "Use a finite number >= 0 (0 disables the limiter on purpose).",
    );
  }
}

export function productionConfigMessage(missing: readonly string[]): string {
  return (
    `Refusing to start with NODE_ENV=production: ${missing.length} required environment ` +
    `${missing.length === 1 ? "variable is" : "variables are"} missing: ${missing.join(", ")}. ` +
    "Memory-backed state is not allowed in production; set the variables above, or set " +
    "ARCHITECT_ALLOW_EPHEMERAL_STATE=1 for a deliberately ephemeral demo."
  );
}

/** Throws the single, complete boot error; a no-op outside production. */
export function assertProductionReady(env: NodeJS.ProcessEnv = process.env): void {
  const missing = assertProductionConfig(env);
  if (missing.length > 0) throw new Error(productionConfigMessage(missing));
}

/**
 * Last line of defence for a store constructor reached outside `createServer`
 * (the CLI, an embedding, a test harness): a memory fallback under
 * `NODE_ENV=production` is refused unless the operator opted in.
 */
export function assertNoEphemeralFallback(
  env: NodeJS.ProcessEnv,
  component: string,
  variable: string,
): void {
  if (!isProduction(env) || allowsEphemeralState(env)) return;
  throw new Error(
    `NODE_ENV=production does not allow the in-memory ${component}: set ${variable}, ` +
      "or set ARCHITECT_ALLOW_EPHEMERAL_STATE=1 to run a deliberately ephemeral demo.",
  );
}
