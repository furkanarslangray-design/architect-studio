#!/usr/bin/env node
/**
 * `npx archstudio` and the `archstudio` command.
 *
 * The CLI itself is one bundle in `../dist/cli.mjs`. Node cannot run the
 * TypeScript sources from an installed package, so the bundle is built before
 * `npm pack`/`npm publish` (`prepack`) and shipped inside the tarball.
 */

import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const entry = join(dirname(fileURLToPath(import.meta.url)), "..", "dist", "cli.mjs");

if (!existsSync(entry)) {
  console.error("archstudio: dist/cli.mjs is missing. Run `pnpm build:cli` in the repository.");
  process.exit(1);
}

await import(pathToFileURL(entry).href);
