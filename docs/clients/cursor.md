# Cursor

Cursor reads project-level MCP servers from `.cursor/mcp.json`.

## Let the repo write it

```bash
pnpm architect init . --client cursor
```

creates `.cursor/mcp.json` with the same `mcpServers` block shown below, plus
`.architect/config.json` and the `AGENTS.md` block.

## Or add it by hand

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

Reload the window (or toggle the server in Cursor's MCP settings) after editing.
The server is stdio-only by default: the four tools appear once the handshake
completes.

- Keep `cwd` writable: `architect_generate` writes `out/agent-package.zip` under
  it unless `outputPath` says otherwise.
- For a hosted deployment, point Cursor at `https://<host>/mcp` instead; OAuth
  discovery and the `401` challenge are described in
  [`../reference/mcp.md`](../reference/mcp.md).
