# MCP directory submission status

See [`../mcp-directories.md`](../mcp-directories.md) for the full steps, product
facts and the English descriptions.

| Directory | Prepared | Status | Next step |
| --- | --- | --- | --- |
| Official MCP Registry | `server.json`, `.github/workflows/mcp-publish.yml`, `scripts/mcp-manifest.mjs` | Ready | Push a `v*` tag or run the **MCP Registry publish** workflow; no token needed (GitHub OIDC) |
| Glama | Description and badge URL in `../mcp-directories.md` | **Blocked: account login** | Furkan signs in to Glama with GitHub, clicks **Add Server**, submits the repository URL and claims the listing |
| awesome-mcp-servers | Exact README line + PR text in `awesome-mcp-servers.md` | **Blocked: Glama backlink** (upstream rule) | After Glama listing exists, add its badge to README, then fork and open the PR with the prepared line |
| mcpservers.org | Form values in `../mcp-directories.md` | Ready — manual form, no login | Furkan submits the form at <https://mcpservers.org/submit> with a contact email |
| Docker MCP | `docker-mcp/architect-studio/{server.yaml,tools.json,readme.md}`, `docker-mcp/PR.md`; fork image in [add-architect-studio](https://github.com/furkanarslangray-design/mcp-registry/tree/add-architect-studio/servers/architect-studio) | **Blocked upstream: `docker/mcp-registry` is archived/read-only** (PR API: `Repository was archived so is read-only`) | If Docker opens a new catalog/submission target, open the PR from the prepared fork branch or files |
| Smithery | Steps and 2026-10 status in `../mcp-directories.md` | **Blocked: account login / Arcade flow** | Publish official registry first, then request/claim listing on smithery.ai |
| Cursor | Client config + directory steps | **Blocked: account login** | Configure `.cursor/mcp.json`; submit listing in Cursor's signed-in directory flow |

## Docker MCP PR attempt

Tried on 2026-12-30 with `gh` (fork, branch `add-architect-studio` under
`furkanarslangray-design/mcp-registry`, three files committed through the
Contents API). `gh pr create` failed with:

```text
GraphQL: Repository was archived so is read-only (createPullRequest)
```

`docker/mcp-registry` is archived (read-only; last upstream commit 2026-11-19)
and `docker/mcp-gateway` is archived too. The fork branch is ready, so no file
work remains: if Docker announces a new catalog or reopens the repository, open
the PR from `furkanarslangray-design/mcp-registry:add-architect-studio` using
the text in `docker-mcp/PR-body.md`. No local `task validate`/`task build` was
possible (Go/Task/Docker Desktop not installed).
