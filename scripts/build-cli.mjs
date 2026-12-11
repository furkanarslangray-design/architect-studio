#!/usr/bin/env node
/**
 * Bundles the CLI for the `archstudio` npm package.
 *
 * Same rules as `build-release.mjs`: first-party workspace packages are bundled,
 * npm dependencies stay external and come from the package's `dependencies` in
 * `packages/cli/package.json`. That list is what keeps `drizzle-orm` and the
 * other runtime packages resolvable after `npx archstudio` installs the tarball.
 *
 *   node scripts/build-cli.mjs
 */

import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outfile = resolve(root, "packages", "cli", "dist", "cli.mjs");

const workspacePrefix = "@architect-studio/";

/** `@architect-studio/db/schema` → `packages/db/src/schema.ts`, etc. */
const workspacePackages = {
  name: "workspace-packages",
  setup(build) {
    build.onResolve({ filter: /^@architect-studio\// }, (args) => {
      const tail = args.path.slice(workspacePrefix.length);
      const [name, ...rest] = tail.split("/");
      const base = resolve(root, "packages", name, "src");
      if (rest.length === 0) return { path: resolve(base, "index.ts") };
      return { path: resolve(base, `${rest.join("/")}.ts`) };
    });
  },
};

export async function buildCli() {
  const pkg = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));

  await build({
    entryPoints: [resolve(root, "packages/app/src/cli-entry.ts")],
    outfile,
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node22",
    // Readable output: this is a tool, not a secret. The release image keeps its
    // own minified build.
    minify: false,
    legalComments: "none",
    external: Object.keys(pkg.dependencies ?? {}),
    plugins: [workspacePackages],
    // `node:sqlite` is reached through a dynamic `require()`; an ESM bundle has
    // no `require` of its own, so give it a real one.
    banner: {
      js: 'import { createRequire as __architectCreateRequire } from "node:module"; const require = __architectCreateRequire(import.meta.url);',
    },
    logLevel: "warning",
  });

  return outfile;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outfile = await buildCli();
  console.log(`cli: ${outfile}`);
}
