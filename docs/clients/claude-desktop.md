# Claude Desktop

Claude Desktop reads MCP servers from `claude_desktop_config.json` inside its
application-data folder (macOS: `~/Library/Application Support/Claude/`,
Windows: `%APPDATA%\Claude\`). Confirm the location in the app's own MCP
documentation for your version before editing.

Add the server under `mcpServers`:

```json
{
  "mcpServers": {
    "architect-studio": {
      "command": "node",
      "args": ["--import", "tsx", "/path/to/architect-studio/packages/mcp/src/index.ts"],
      "cwd": "/path/to/architect-studio"
    }
  }
}
```

- Use absolute paths for both the script and `cwd`; Desktop does not inherit
  your shell's working directory.
- Restart the app after changing the file. A malformed JSON file silently
  disables every server, so validate it first.
- `pnpm architect init` does not write this file (it owns repository files, not
  app config). Copy the block above by hand.

Same tools, same inputs as the stdio server:
[`../reference/mcp.md`](../reference/mcp.md). If the server exits immediately,
run the command once in a terminal — stdout is JSON-RPC, so a plain run should
wait for input rather than print a banner.
