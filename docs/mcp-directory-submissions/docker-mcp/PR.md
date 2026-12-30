# Docker MCP Registry — prepared PR

Repository: <https://github.com/docker/mcp-registry> (archived/read-only as of
2026-12; PR creation failed with `Repository was archived so is read-only`).

Prepared fork branch:
<https://github.com/furkanarslangray-design/mcp-registry/tree/add-architect-studio/servers/architect-studio>

When a new Docker catalog/submission target exists, open the PR from that
branch with the title and body below.

Files to add under `servers/architect-studio/`:

- `server.yaml` (copy of `architect-studio/server.yaml`)
- `tools.json` (copy of `architect-studio/tools.json`, `[]` for dynamic remote tools)
- `readme.md` (copy of `architect-studio/readme.md`)

## PR title

`Add Architect Studio remote MCP server`

## PR body

```markdown
## MCP Server Information

**Server Name:** Architect Studio
**Repository URL:** https://github.com/furkanarslangray-design/architect-studio
**Brief Description:** Architecture compiler from an idea or repository to a verified agent package, exposed over Streamable HTTP MCP.

## Basic Requirements

- [x] **Open Source**: Apache-2.0
- [x] **MCP Compliant**: Implements the MCP streamable-http transport with four tools
- [x] **Active Development**: Maintained repository with current releases
- [ ] **Docker Artifact**: Not applicable — remote server (no Dockerfile or container needed)
- [x] **Documentation**: README and docs/reference/mcp.md
- [x] **Security Contact**: SECURITY.md

## Submitter Checklist

- [x] This server meets the basic requirements listed above
- [x] I understand this will undergo automated and manual review.
- [ ] I have tested the MCP Server using `task validate -- --name architect-studio` (remote entry; Go/Task/Docker Desktop not available in the submitting environment)
- [ ] I have built the MCP Server using `task build -- --tools architect-studio` (same reason)
- [x] No credentials are required to test the remote endpoint
```
