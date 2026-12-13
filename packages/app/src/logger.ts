/**
 * The process logger.
 *
 * One JSON object per line, written synchronously to stdout, so a log collector
 * can index the fields instead of guessing at a sentence. The level comes from
 * `LOG_LEVEL`; with no level set a test run stays silent, because a suite must
 * not print and must not depend on printed text.
 *
 * Silent is the default under `NODE_ENV=test` only. A development or production
 * process logs at `info`.
 */

import pino from "pino";

function resolveLevel(env: NodeJS.ProcessEnv): string {
  const requested = env.LOG_LEVEL?.trim();
  if (requested) return requested;
  return env.NODE_ENV?.trim().toLowerCase() === "test" ? "silent" : "info";
}

export const logger = pino(
  {
    level: resolveLevel(process.env),
    base: { service: "architect-studio" },
  },
  // Synchronous destination: no worker thread, so a short-lived process (a CLI
  // run, a test suite) cannot hang waiting for a flush that never comes.
  pino.destination({ dest: 1, sync: true }),
);
