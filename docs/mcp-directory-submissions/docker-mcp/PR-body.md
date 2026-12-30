## MCP Server Information

**Server Name:** Architect Studio
**Repository URL:** https://github.com/furkanarslangray-design/architect-studio
**Brief Description:** Architecture compiler from an idea or repository to a verified agent package, exposed over Streamable HTTP MCP.

## Basic Requirements

- [x] **Open Source**: Apache-2.0
- [x] **MCP Compliant**: Implements the MCP streamable-http transport with four tools
- [x] **Active Development**: Maintained repository with current releases
- [ ] **Docker Artifact**: Not applicable — remote server (`type: remote`), no Dockerfile or container needed
- [x] **Documentation**: README and docs/reference/mcp.md
- [x] **Security Contact**: SECURITY.md

## Submitter Checklist

- [x] This server meets the basic requirements listed above
- [x] I understand this will undergo automated and manual review.
- [ ] I have tested the MCP Server using `task validate -- --name architect-studio` (remote entry; Go/Task/Docker Desktop are not available in the submitting environment)
- [ ] I have built the MCP Server using `task build -- --tools architect-studio` (same reason)
- [x] No credentials are required to test the remote endpoint (no shared test credentials needed)
