# Release builds

The repository is open; the artifact that ships is minified. The difference
matters and so does its limit.

## What ships

`pnpm build:release` bundles `packages/app/src/server.ts` with esbuild and writes
one file, `dist/server.cjs`:

| Setting | Value | Why |
|---|---|---|
| `minify` | `true` | identifiers, whitespace and comments are stripped |
| `keepNames` | `false` | no original function or class names survive |
| `sourcemap` | `false` | no `dist/**/*.map` is produced |
| `legalComments` | `none` | licence banners are not carried into the bundle |

First-party workspace packages are bundled in; npm dependencies stay external and
are installed in the image with `pnpm install --prod`. The Docker image is
multi-stage: the build stage has the sources and devDependencies, the runtime
stage gets `dist/` plus the production dependency tree only. `node:test`-style
inspection of the image in CI fails if it contains `packages/*/src`, TypeScript
sources under `dist/`, a `package.json` is missing, a `.map` exists, or
`typescript`/`vitest` is present in `node_modules`.

## What it is worth

Minification **raises the cost of reverse engineering; it is not a security
boundary.** A determined reader can still recover behaviour, and no secret is
hidden in the bundle: the server reads every credential from the environment at
run time. Do not put a key, a password or an algorithm you need to keep secret in
the code and rely on this step.

Two related guarantees are enforced by tests rather than by the bundler:

- With `NODE_ENV=production`, a 500 response carries `error`, `code` and nothing
  else — no `detail`, no stack (`packages/app/tests/error-redaction.test.ts`).
- The production boot guard refuses to start with missing configuration, so a
  minified image cannot silently fall back to memory-backed state.
