# SonarCloud

Project: `furkanarslangray-design_architect-studio` on SonarCloud. The root
`sonar-project.properties` connects automatic analysis to that project and
documents the only rule exception: rule `secrets:S6698` is ignored for the CI
PostgreSQL service container (`.github/workflows/ci.yml`) and the local test
services script (`scripts/dev-services.sh`). Those passwords are disposable
test fixtures, not production secrets.

## What stays clean

- Regular expressions in `packages/` avoid nested or ambiguous repetition;
  scripts parse Markdown and output with string checks where a pattern was
  prone to backtracking (S8786).
- Every `.sort()` uses an explicit comparator (S2871).
- Workflows grant write permissions only to the job that needs them (S8233).
- No control-character regexes in `scripts/build-docs.mjs` (S6324).
- `Number.parseInt` / `Number.NaN` instead of the legacy globals (S7773).
- Loopback detection handles IPv4-mapped addresses without a hard-coded
  mapped IP literal (S1313).

## Local checks

```bash
./node_modules/.bin/vitest run
for p in packages/*/tsconfig.json; do ./node_modules/.bin/tsc --noEmit -p "$p"; done
./node_modules/.bin/oxlint packages scripts
node scripts/check-links.mjs
```

The next SonarCloud scan after a push to `main` closes the issues fixed in the
commit; the ignored test-credential findings stay suppressed by the properties
file.
