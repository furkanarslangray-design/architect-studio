---
name: Bug report
about: Report a defect in the CLI, HTTP API, package output or sandbox
title: "[bug] "
labels: bug
assignees: ""
---

## Summary

<!-- One or two sentences: what is broken? -->

## Environment

| Field | Value |
|---|---|
| Project version (`package.json` or `GET /api/version`) | |
| Node version (`node -v`) | |
| OS / distribution | |
| pnpm version | |
| Install method (source / Docker) | |

## Command or request

<!-- The exact CLI command, or the HTTP request (method, path, body). Redact API keys. -->

```bash
# CLI
```

```http
POST /api/...
Content-Type: application/json

{}
```

## Expected behavior

<!-- What should have happened? -->

## Actual behavior

<!-- What happened instead? Include the full error output or response body. -->

```text
```

## Additional context

<!-- Relevant logs, state snippets, whether `--use-rea`, `--sandbox` or `demo` was used. -->

<!-- Already checked? README → Troubleshooting, docs/plan/known-issues.md, `GET /api/docs` for the HTTP surface and `pnpm architect doctor .` -->
