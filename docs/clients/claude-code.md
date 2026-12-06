# Claude Code

Claude Code accepts a stdio server on the command line or from a project
`.mcp.json`.

## Register the server

```bash
claude mcp add architect-studio -- \
  node --import tsx /path/to/architect-studio/packages/mcp/src/index.ts
```

Omit `--` if your shell already passes the arguments through unchanged. The
command must be an absolute path to the clone: the server imports its own
packages relative to `packages/mcp/src/index.ts`.

## Or commit a project config

```bash
pnpm architect init . --client claude
```

writes `.mcp.json` in the target repository:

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

## Check it

Ask the agent to list tools; it should report `architect_generate`,
`architect_preview`, `architect_validate` and `architect_reverse_engineer`.
`architect_generate` writes its ZIP to `outputPath` (default
`out/agent-package.zip` relative to `cwd`), so keep `cwd` inside a directory the
agent may write to.

Tool inputs and the `payment_required` result shape:
[`../reference/mcp.md`](../reference/mcp.md).
