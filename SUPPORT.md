# Support

## Start with the docs

| Question | Where |
|---|---|
| How do I install and generate a first package? | [`docs/getting-started/`](docs/getting-started/README.md) |
| How does a specific flag or endpoint work? | [README](README.md), [`docs/reference/`](docs/reference/README.md) |
| How do I connect Claude Code, Cursor or VS Code? | [`docs/clients/`](docs/clients/README.md) |
| How do I deploy it? | [`docs/operations/`](docs/operations/README.md) |
| Why did this error happen? | [README → Troubleshooting](README.md#troubleshooting) and [`docs/status/known-issues.md`](docs/status/known-issues.md) |

Run `pnpm architect doctor .` in a wired repository and `pnpm check:links` after
editing docs; both are offline.

## Ask a question

- **GitHub Discussions** — usage questions, design ideas and "how do I…".
- **GitHub Issues** — reproducible bugs and concrete feature requests. Use the
  issue templates and include your Node version, OS and the exact command or
  request.

## Report a vulnerability

Do **not** open an issue. Follow [`SECURITY.md`](SECURITY.md).

## What is not supported

- npm registry installation: the root package is `private: true`; use a source
  checkout (or the published container image).
- The removed Studio web UI (2.3.0 and later ship the API, MCP server and CLI
  only).
- A hosted instance without the required production variables — the server
  refuses to boot by design.
- Editing generated task packets by hand as a long-term workflow; regenerate
  from the state instead.
