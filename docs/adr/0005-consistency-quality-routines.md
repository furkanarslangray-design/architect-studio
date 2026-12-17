# ADR 0005: Consistency and quality routines with schedules

## Context

Code, documentation, environment examples and the archived legal texts drift
apart as features land. A one-off review is not enough, and a check driven by a
fixed list of files misses new pages. CodeQL also flagged two sanitisation
patterns in the routine scripts (Markdown table escaping and HTML tag
stripping).

## Decision

- Run two repository routines: `scripts/consistency-check.mjs` cross-reads code
  against docs/env/routes/versions/legal texts, and `scripts/quality-check.mjs`
  adds link, Mermaid, TR/EN pair, placeholder, leftover-marker, unused-export,
  swallowed-exception, copy-paste and accessibility checks.
- Discover current documentation from the repository instead of a fixed list;
  exclude historical plans, reports, changelog and generated package README.
- Run full-repository scans on pushes to `main`, weekly schedules and manual
  dispatches; pull requests scan the changed files.
- Keep report output under `docs/reports/` and comment on pull requests.
- Use single-pass character helpers for Markdown table cells and tag stripping
  so the scripts stay clean under CodeQL.

## Consequences

- A new page that mentions a missing env variable, route or file is found
  without editing the script.
- Hard contradictions fail the run; warnings remain visible in the report.
- Both workflows run without dependencies, network or AI keys; the quality
  workflow installs dependencies for typecheck and Mermaid validation.
- CI documentation lives in [`../operations/ci-cd.md`](../operations/ci-cd.md).

## Status

Accepted.
