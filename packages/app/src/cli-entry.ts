/**
 * Installed entry point for the `archstudio` bin.
 *
 * `scripts/build-cli.mjs` bundles this file into `packages/cli/dist/cli.mjs`,
 * which `bin/archstudio.mjs` loads. A bundle is ESM, so `cli.ts` cannot use the
 * CommonJS `require.main === module` check there; this module calls the CLI
 * directly instead, and `cli.ts` keeps its own guarded check for `tsx`.
 */

import { main } from "./cli";

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unexpected error");
  process.exit(1);
});
