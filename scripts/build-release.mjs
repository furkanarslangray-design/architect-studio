/**
 * Production bundle for the published image.
 *
 * The repository stays readable: this only affects the artifact that ships.
 * First-party workspace packages are bundled (they are not published), npm
 * dependencies stay external and are installed with `--prod` in the image.
 * Minification is an obfuscation step that raises the cost of reverse
 * engineering; it is not a security boundary and nothing secret lives in the
 * bundle.
 */

import { rm, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outfile = resolve(root, "dist", "server.js");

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

const pkg = JSON.parse(await (await import("node:fs/promises")).readFile(resolve(root, "package.json"), "utf8"));

await rm(resolve(root, "dist"), { recursive: true, force: true });
await mkdir(resolve(root, "dist"), { recursive: true });

await build({
  entryPoints: [resolve(root, "packages/app/src/main.ts")],
  outfile,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  // Production only: no names, no maps, no comments.
  minify: true,
  keepNames: false,
  sourcemap: false,
  legalComments: "none",
  // npm dependencies stay external and come from the image's prod install.
  external: Object.keys(pkg.dependencies ?? {}),
  plugins: [workspacePackages],
  // A few dependencies are only reachable through a dynamic `require()`
  // (`node:sqlite` for the local store). Give the ESM bundle a real one.
  banner: {
    js: 'import { createRequire as __architectCreateRequire } from "node:module"; const require = __architectCreateRequire(import.meta.url);',
  },
  logLevel: "info",
});

console.log(`release: ${outfile}`);
