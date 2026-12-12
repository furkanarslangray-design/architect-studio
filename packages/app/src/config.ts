/**
 * Production configuration guard.
 *
 * Every store in this server has a development fallback: no `DATABASE_URL`
 * means an in-memory auth/billing store, no `S3_BUCKET` means no hosted
 * downloads, no `POLAR_ACCESS_TOKEN` means no metering. That is exactly right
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
  "POLAR_ACCESS_TOKEN",
  // Session cookies are signed with their own secret; without one every restart
  // signs every browser out.
  "SESSION_SECRET",
] as const;

/**
 * Variables whose absence only costs durability: the process still authorizes,
 * gates and bills correctly, it just forgets on restart. `OAUTH_ISSUER_URL`,
 * GitHub and Polar stay required even in an ephemeral demo — those change who
 * can act and what is charged, not what survives a restart.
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
 * Every required variable that is unset or blank, in a stable order. Empty
 * outside production, which is what keeps local and test behaviour identical.
 */
export function assertProductionConfig(env: NodeJS.ProcessEnv = process.env): string[] {
  if (!isProduction(env)) return [];
  const ephemeralAllowed = allowsEphemeralState(env);
  return PRODUCTION_REQUIRED_ENV.filter(
    (name) => !(ephemeralAllowed && EPHEMERAL_STATE_ENV.has(name)) && !env[name]?.trim(),
  );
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
