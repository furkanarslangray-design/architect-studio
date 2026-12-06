# MCP clients

Architect Studio speaks the Model Context Protocol over stdio (and, for hosted
deployments, over Streamable HTTP at `POST /mcp`). Any MCP client can start it
with the same command; only the config file differs.

```bash
# absolute path to your clone
node --import tsx /path/to/architect-studio/packages/mcp/src/index.ts
```

`pnpm mcp` from the repository root runs exactly that command. stdout is reserved
for JSON-RPC; diagnostics go to stderr.

| Client | Page | Wired by `architect init`? |
|---|---|---|
| Claude Code | [`claude-code.md`](claude-code.md) | yes — `.mcp.json` |
| Claude Desktop | [`claude-desktop.md`](claude-desktop.md) | no — app config file |
| Cursor | [`cursor.md`](cursor.md) | yes — `.cursor/mcp.json` |
| VS Code | [`vscode.md`](vscode.md) | no — `.vscode/mcp.json` |
| OpenCode | [README → MCP server](../../README.md#mcp-server) | yes — `opencode.json` |
| Freebuff | [README → MCP server](../../README.md#mcp-server) | no — add from the MCP screen |

The four tools and their inputs are documented in
[`../reference/mcp.md`](../reference/mcp.md). The hosted transport
(`POST /mcp`, stateless by default, `MCP_STATEFUL=1` for sessions) is described
there too.

Run `pnpm architect init . --client <claude|cursor|opencode|all>` in a target
repository to write the file the client reads, plus the shared `AGENTS.md`
block. It is idempotent: a second run reports `unchanged`.
