# awesome-mcp-servers — prepared entry

Repository: <https://github.com/punkpeye/awesome-mcp-servers>

Upstream rule (`CONTRIBUTING.md`, checked 2026-12): a PR must include a
backlink to the server's `https://glama.ai/mcp/servers` listing — either from
the project website or as a badge in the project README. Maintainers check
backlinks before merging. A Glama listing does not exist yet, so the PR was
**not opened**; opening it now would fail that check.

## Prerequisite (single remaining login step)

1. Sign in to <https://glama.ai> with GitHub and add
   `https://github.com/furkanarslangray-design/architect-studio` through
   **Add Server** on <https://glama.ai/mcp/servers>.
2. Add this badge to the root `README.md` (and `README.tr.md` if desired):
   ```markdown
   [![Architect Studio MCP server on Glama](https://glama.ai/mcp/servers/furkanarslangray-design/architect-studio/badges/score.svg)](https://glama.ai/mcp/servers/furkanarslangray-design/architect-studio)
   ```
3. Merge that README change on `main`.

## README line (insert under Architecture & Design)

Target: `README.md`, section
`### 📐 <a name="architecture-and-design"></a>Architecture & Design`.
Keep the list's alphabetical order (near other `f...` entries). The line uses
the repository badge format from the surrounding entries:

```markdown
- [furkanarslangray-design/architect-studio](https://github.com/furkanarslangray-design/architect-studio) [![furkanarslangray-design/architect-studio MCP server](https://glama.ai/mcp/servers/furkanarslangray-design/architect-studio/badges/score.svg)](https://glama.ai/mcp/servers/furkanarslangray-design/architect-studio) 📇 ☁️ - Architecture compiler from an idea or existing repository to a verified agent package: architecture document, ADRs, API contracts, Mermaid diagram, task packets and deterministic ZIP.
```

Legend: 📇 TypeScript/JavaScript, ☁️ Cloud service (remote MCP endpoint plus
local CLI).

## PR text

Title: `Add Architect Studio MCP server`

Body:

```markdown
Adds Architect Studio, an architecture compiler MCP server with four tools
(architect_generate, architect_preview, architect_validate,
architect_reverse_engineer) over stdio and Streamable HTTP.

- Repository: https://github.com/furkanarslangray-design/architect-studio
- npm: https://www.npmjs.com/package/archstudio
- Remote MCP: https://architect-studio.onrender.com/mcp
- Glama listing: https://glama.ai/mcp/servers/furkanarslangray-design/architect-studio
- Backlink: Glama badge is in the repository README (merged on main)

The PR adds one line under Architecture & Design in alphabetical order.
```

## PR commands (after the Glama badge is merged)

```bash
gh repo fork punkpeye/awesome-mcp-servers --clone=false
# Edit README.md on a fork branch with the line above, then:
gh pr create --repo punkpeye/awesome-mcp-servers \
  --title "Add Architect Studio MCP server" \
  --body-file <path-to-pr-body.md>
```
