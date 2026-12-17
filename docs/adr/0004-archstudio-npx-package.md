# ADR 0004: Distribute the CLI as `npx archstudio`

## Context

The repository is a private pnpm workspace with source packages that are never
published. Users still need a one-line install without cloning the workspace.
The earlier package name and bin (`architect-studio`, `dist/cli.js`) did not
match the documented `npx archstudio` command.

## Decision

- Publish the CLI package from `packages/cli` as **`archstudio`**.
- Ship `bin/archstudio.mjs`, which loads the single ESM bundle
  `dist/cli.mjs`, and include both in the package `files`.
- Build the bundle with `scripts/build-cli.mjs`: first-party workspace packages
  are bundled, npm dependencies stay external and are declared by
  `packages/cli/package.json`.
- Verify locally with `pnpm check:npx` (`scripts/check-npx.mjs`): it builds,
  packs with `npm pack`, runs `npm exec` in a temp directory and checks
  `--version`.
- Skip the generated package README in `check:links`, because its relative
  links resolve against the repository, not the package root.

## Consequences

- `npx archstudio --version` and the README quick start use the same command
  and package name.
- The tarball contains only `bin/`, `dist/`, `README.md`, `LICENSE` and
  `package.json`; no TypeScript sources or source maps are shipped.
- Publishing to npm remains an owner step; the local proof is ready.

## Status

Accepted.
