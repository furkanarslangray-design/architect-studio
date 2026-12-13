/**
 * Entry module for the published CLI bundle.
 *
 * `cli.ts` keeps its CommonJS `require.main === module` guard for `tsx`
 * development; the ESM bundle has no `module`, so it imports `main` here and
 * runs it exactly once.
 */

import { main } from "./cli";

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unexpected error");
  process.exit(1);
});
