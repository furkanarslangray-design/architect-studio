# Resume state: S3 prompt injection

Not started. The wrapper, the system rule and the schema parse do not exist.

## Evidence

- Plan: `docs/plan/batchV2/README.md` (S3 section, S1 to S4 gates).
- Missing files the plan names: `packages/core/src/prompt.ts`,
  `packages/core/src/schema.ts`; tests `packages/core/tests/prompt-vault.test.ts`
  and `packages/core/tests/schema.test.ts`.
- `packages/core/src/` has `state-schema.ts`, but no model-answer wrapper and
  no `<untrusted_repo_content>` tag in the reverse path.

## What to do

Wrap every repository file body sent to the model, state that the text is data,
and parse every model answer with Zod. Keep credentials out of tool arguments
and log paths only.

## First three steps

1. Add `prompt.ts` with the wrapper and the system rule.
2. Route the reverse path through it; fail a scan test on a raw prompt build.
3. Add the Zod reply schema and drop unknown fields.

## Tests that must be green

`packages/core/tests/prompt-vault.test.ts`, `packages/core/tests/schema.test.ts`,
`app:test`, `db:test`, `billing:test`, `docs:build`, `check:links`.

## Decision needed

None. The owner already fixed the scope in the S3 plan section.
