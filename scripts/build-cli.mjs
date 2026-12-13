/**
 * Bundle for `npx architect-studio`.
 *
 * Same shape as `build-release.mjs`: first-party workspace packages are bundled
 * (they are never published), npm dependencies stay external and are declared by
 * `packages/cli/package.json`, so `npm exec` installs them from the registry.
 */

import { chmod, copyFile, mkdir, readFile, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packageDir = resolve(root, "packages/cli");
const outfile = resolve(packageDir, "dist/cli.js");

const workspacePrefix = "@architect-studio/";

/** `@architect-studio/core` → `packages/core/src/index.ts`, etc. */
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

const rootPkg = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));

await rm(resolve(packageDir, "dist"), { recursive: true, force: true });
await mkdir(resolve(packageDir, "dist"), { recursive: true });

await build({
  entryPoints: [resolve(root, "packages/app/src/cli-entry.ts")],
  outfile,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  // Readable stack traces for a CLI people run directly; no source maps inside
  // the tarball.
  minify: false,
  sourcemap: false,
  legalComments: "none",
  external: Object.keys(rootPkg.dependencies ?? {}),
  plugins: [workspacePackages],
  // `node:sqlite` is reached through a dynamic `require()` in the local store;
  // the ESM bundle needs a real one.
  banner: {
    js: '#!/usr/bin/env node\nimport { createRequire as __architectCreateRequire } from "node:module"; const require = __architectCreateRequire(import.meta.url);',
  },
  logLevel: "info",
});

await chmod(outfile, 0o755);
await copyFile(resolve(root, "README.md"), resolve(packageDir, "README.md"));
await copyFile(resolve(root, "LICENSE"), resolve(packageDir, "LICENSE"));

console.log(`cli: ${outfile}`);
