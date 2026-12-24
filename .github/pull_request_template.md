## What changed

<!-- One or two sentences. Link the issue when there is one: Closes #123. -->

## Affected packages

<!-- e.g. app, core, docs, .github/workflows -->

## Checklist

- [ ] `pnpm typecheck` exits `0` (13 projects)
- [ ] `pnpm lint` exits `0` (`oxlint packages scripts`)
- [ ] `pnpm test` exits `0`, or the affected package's `pnpm nx run <pkg>:test`
- [ ] New behaviour is covered by a test where it is testable offline
- [ ] HTTP changes update `packages/app/src/contract.ts`, `packages/app/src/api-docs.ts`,
  `docs/reference/openapi.yaml` and their tests together
- [ ] `README.md` / `README.tr.md` / `docs/plan/project-summary.md` reflect user-visible
  changes and test counts from a real test run
- [ ] `pnpm check:links` exits `0` after any doc move or rename
- [ ] New files or routes are listed in the `AGENTS.md` "Ne nerede" map
- [ ] No secrets, `.env`, `.architect/cache/` or `.nx/` output committed

## Verification

<!-- Commands you ran and the result, plus anything you could not check (e.g. Docker image). -->

```text
pnpm typecheck
pnpm lint
pnpm test
pnpm check:links
```
