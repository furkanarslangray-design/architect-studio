# VS Code

VS Code's MCP support reads a workspace file at `.vscode/mcp.json`, using a
`servers` object instead of `mcpServers`:

```json
{
  "servers": {
    "architect-studio": {
      "type": "stdio",
      "command": "node",
      "args": ["--import", "tsx", "/path/to/architect-studio/packages/mcp/src/index.ts"],
      "cwd": "/path/to/architect-studio"
    }
  }
}
```

- `type: "stdio"` selects the local transport; use `"http"` with a `url` for a
  hosted deployment (`https://<host>/mcp`).
- `pnpm architect init` currently writes Cursor, Claude Code and OpenCode
  configs, not `.vscode/mcp.json`; create the file by hand.
- Start the server from the MCP view and check the tool list shows
  `architect_generate`, `architect_preview`, `architect_validate` and
  `architect_reverse_engineer`.

Tool inputs and error shapes: [`../reference/mcp.md`](../reference/mcp.md). If
the server does not appear, run the command in a terminal once: a missing `tsx`,
a wrong path or a Node version outside the supported range is reported on
stderr.
