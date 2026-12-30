# MCP directories — listing applications

Prepared listing pack for Architect Studio. Every entry uses the same product
facts and the same short English description; keep it plain and under 100 words.

## Product facts

| Field | Value |
| --- | --- |
| Name | Architect Studio |
| Repository | <https://github.com/furkanarslangray-design/architect-studio> |
| npm package | [`archstudio`](https://www.npmjs.com/package/archstudio) |
| Remote MCP endpoint | <https://architect-studio.onrender.com/mcp> (Streamable HTTP) |
| Official registry name | `io.github.furkanarslangray-design/archstudio` |
| Docs | <https://furkanarslangray-design.github.io/architect-studio/> |
| MCP docs | <https://github.com/furkanarslangray-design/architect-studio/blob/main/docs/reference/mcp.md> |
| Official `server.json` description | `Architecture compiler: idea or repo to a verified agent package, with a canvas and API.` (96 chars; registry limit is 100) |

### Short description (EN)

> Architect Studio turns an idea, an `ArchState` JSON document or an existing
> repository into a verified agent package: an architecture document, ADRs, API
> contracts, a Mermaid diagram, task packets and a deterministic ZIP. It exposes
> four MCP tools over stdio and Streamable HTTP to generate, preview, validate
> and reverse-engineer architectures. A local-first canvas and HTTP API use the
> same pipeline.

No pricing, SLA or benchmark claims; keep it as written in forms that allow
copy-paste.

## Account login summary

| Directory | Account login needed | How the entry goes in |
| --- | --- | --- |
| Official MCP Registry | No in CI (GitHub OIDC); yes for manual CLI login | GitHub Actions workflow `.github/workflows/mcp-publish.yml` |
| Glama | **Yes — GitHub sign-in** | "Add Server" form on glama.ai; then claim the listing |
| awesome-mcp-servers | **Yes — GitHub login/PR** | PR to `punkpeye/awesome-mcp-servers` README; needs Glama listing backlink first |
| mcpservers.org | No login; contact email required | Free submit form at mcpservers.org/submit |
| Docker MCP Registry | **Yes — GitHub login/fork + PR** (currently blocked: upstream repo archived/read-only) | Prepared PR files + fork branch; new Docker target needed |
| Smithery | **Yes — Arcade/Smithery account** | Public directory now powered by Arcade; old self-serve CLI/accounts shut down (see below) |
| Cursor | **Yes — Cursor account/sign-in** | Client config in `.cursor/mcp.json`; directory listing through Cursor's directory/sign-in flow |

## 1. Official MCP Registry

URL: <https://registry.modelcontextprotocol.io> · workflow:
[`.github/workflows/mcp-publish.yml`](../.github/workflows/mcp-publish.yml) ·
`server.json` at the repo root.

Steps (automated, no stored token):

1. `server.json` uses the remote-only form: `name`, `title`, `description`,
   `version`, `repository` and a `remotes` entry for
   `https://architect-studio.onrender.com/mcp`. The `packages` array is not
   required because the server is reachable over Streamable HTTP.
2. `server.json` `version` and `name` are never edited by hand. Run
   `pnpm mcp:manifest` (or `node scripts/mcp-manifest.mjs --write`) to sync them
   from `package.json` (`version` and `mcpName`). The workflow runs this before
   publishing; `consistency-check` fails on drift.
3. Publish by pushing a version tag (`v*`) or run **MCP Registry publish** from
   the Actions tab (`workflow_dispatch`). The job requests `id-token: write`,
   downloads and Sigstore-verifies the pinned `mcp-publisher`, runs
   `mcp-publisher login github-oidc`, then `mcp-publisher publish`.
4. Check the entry at
   <https://registry.modelcontextprotocol.io/v0/servers?search=io.github.furkanarslangray-design/archstudio>.

Manual fallback (needs **GitHub device login**, no password/token stored):

```bash
curl -L "https://github.com/modelcontextprotocol/registry/releases/download/v1.8.62/mcp-publisher_$(uname -s | tr '[:upper:]' '[:lower:]')_$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/').tar.gz" | tar xz mcp-publisher
./mcp-publisher login github
./mcp-publisher publish
```

Account login: **not needed in CI** (OIDC); **needed** for the manual device
login. Official registry requirements: description ≤ 100 chars, name namespace
matches GitHub owner (`io.github.furkanarslangray-design/*`), `server.json` uses
the `2025-12-11` schema.

## 2. Glama

URL: <https://glama.ai/mcp/servers> · account login: **yes, GitHub sign-in**.

Steps:

1. Sign in at <https://glama.ai> with GitHub.
2. On <https://glama.ai/mcp/servers>, click **Add Server** and submit the
   repository URL `https://github.com/furkanarslangray-design/architect-studio`.
3. Wait for the listing and score to appear (search `architect-studio` under
   Architecture / Developer Tools). Claim it if Glama asks for ownership.
4. Copy the score badge from the listing
   (`https://glama.ai/mcp/servers/furkanarslangray-design/architect-studio/badges/score.svg`)
   and add it to the root README. This backlink is a hard requirement for
   awesome-mcp-servers (see below).
5. Add a short note in README linking the Glama listing and mentioning tool
   browsing and the MCP Inspector, as suggested by awesome-mcp-servers.

## 3. awesome-mcp-servers

URL: <https://github.com/punkpeye/awesome-mcp-servers> · account login:
**yes, GitHub login/fork + PR**.

Prerequisite from `CONTRIBUTING.md`: the PR must include a backlink to a Glama
listing (badge or README link). Do step 2 first. Entry format: one line under
`### 📐 <a name="architecture-and-design"></a>Architecture & Design`, kept in
alphabetical order. The exact line and PR text are in
[`mcp-directory-submissions/awesome-mcp-servers.md`](mcp-directory-submissions/awesome-mcp-servers.md).

Steps:

1. Finish the Glama listing and add its badge to the root README; merge that
   README change on `main`.
2. Fork `punkpeye/awesome-mcp-servers`, edit `README.md`, add the prepared line
   in the Architecture & Design section (alphabetical place).
3. Open a PR titled `Add Architect Studio MCP server`; mention the Glama
   listing URL in the PR description.
4. Status: **not opened yet** — blocked on the Glama account sign-in and
   backlink. The prepared line is ready in the submissions file.

## 4. mcpservers.org

URL: <https://mcpservers.org/submit> · account login: **no**; a contact email is
required.

Steps:

1. Open <https://mcpservers.org/submit>.
2. Fill the free form:
   - **Server Name:** `Architect Studio`
   - **Category:** `Development` (or `Design` if you prefer the architecture angle)
   - **Short Description:** use the 100-word description above (shorten to the
     form limit if it truncates).
   - **Repository, Website or Documentation:**
     `https://github.com/furkanarslangray-design/architect-studio`
   - **Official MCP Registry Name (optional):**
     `io.github.furkanarslangray-design/archstudio` (add after the official
     registry entry is published)
   - **This server supports remote connections:** yes —
     `https://architect-studio.onrender.com/mcp`
   - **Contact Email:** your email
3. Submit the free plan (review in up to 2 weeks). Premium is optional and not
   needed for the listing.

## 5. Docker MCP Registry

URL: <https://github.com/docker/mcp-registry> · account login: **yes, GitHub
login/fork + PR**.

The server is remote (`type: remote`, Streamable HTTP, no OAuth), so no
Dockerfile is needed. The registry expects three files under
`servers/architect-studio/`: `server.yaml`, `tools.json` (empty array for
dynamic remote tools) and `readme.md`. Prepared copies live in
[`mcp-directory-submissions/docker-mcp/architect-studio/`](mcp-directory-submissions/docker-mcp/architect-studio/server.yaml);
the PR text is in
[`mcp-directory-submissions/docker-mcp/PR.md`](mcp-directory-submissions/docker-mcp/PR.md).

**Blocked upstream (checked 2026-12-30):** `docker/mcp-registry` is archived
and read-only (`gh pr create` returns `Repository was archived so is
read-only`); `docker/mcp-gateway` is archived too. The fork branch
[`furkanarslangray-design/mcp-registry:add-architect-studio`](https://github.com/furkanarslangray-design/mcp-registry/tree/add-architect-studio/servers/architect-studio)
with all three files is ready. Remaining step: if Docker announces a new
catalog or submission channel, open the PR from that branch with
`PR-body.md`.

Steps:

1. Fork `docker/mcp-registry` with GitHub.
2. Add the three prepared files under `servers/architect-studio/` and open a PR
   titled `Add Architect Studio remote MCP server`.
3. Keep the remote URL `https://architect-studio.onrender.com/mcp` public and
   check it with an MCP client before review. Docker's optional local check is
   `task validate -- --name architect-studio` and
   `task build -- --tools architect-studio` (needs Go, Task and Docker
   Desktop; not available in this environment).
4. Docker team reviews the PR; after approval the entry appears at
   <https://hub.docker.com/mcp> and in Docker Desktop MCP Toolkit.
5. Status: PR could not be opened because the upstream repository is archived;
   see [`mcp-directory-submissions/README.md`](mcp-directory-submissions/README.md)
   and the fork branch link above.

## 6. Smithery

URL: <https://smithery.ai> · account login: **yes — Arcade/Smithery account**.

Status note (checked 2026-12): Smithery shut down its connection management
services on October 31, 2026. Its accounts, API keys, CLI and SDKs are
deprecated; `smithery.ai` remains a public non-proxied MCP directory now powered
by Arcade.dev. There is no normal self-serve “publish server” flow in the old
CLI style anymore.

Steps:

1. Publish to the official MCP Registry first (section 1) so the metadata is
   available to directory aggregators.
2. Open <https://smithery.ai>, sign in if an account/claim flow is offered, and
   search for Architect Studio; if it is missing, use the site's contact/claim
   link or Arcade's contact channel to request inclusion with the repository
   URL, npm package and remote MCP URL.
3. Do not rely on old `smithery` CLI commands or API keys; they stopped working
   on October 31, 2026.

## 7. Cursor

URL: <https://cursor.com/mcp> (product) and <https://cursor.directory> (community
directory; sign-in/verification may be required) · account login: **yes** for
directory submissions; the in-editor client needs no listing.

Steps:

1. Client configuration (works now, no listing needed): add the remote server
   to `.cursor/mcp.json`:
   ```json
   {
     "mcpServers": {
       "architect-studio": {
         "url": "https://architect-studio.onrender.com/mcp"
       }
     }
   }
   ```
   More in [`docs/clients/cursor.md`](clients/cursor.md).
2. Directory listing: open the Cursor MCP directory/community directory, sign
   in with a Cursor account, and submit the server name, repository URL, remote
   MCP URL and the short English description. There is no public PR path;
   submission and review happen in the directory UI/account flow.
3. If the community `cursor.directory` page is used, submit through its web
   form while signed in and link the official docs page.

## Prepared files

| Directory | File |
| --- | --- |
| Status / next single step | [`mcp-directory-submissions/README.md`](mcp-directory-submissions/README.md) |
| awesome-mcp-servers | [`mcp-directory-submissions/awesome-mcp-servers.md`](mcp-directory-submissions/awesome-mcp-servers.md) |
| Docker MCP | [`mcp-directory-submissions/docker-mcp/architect-studio/server.yaml`](mcp-directory-submissions/docker-mcp/architect-studio/server.yaml), [`tools.json`](mcp-directory-submissions/docker-mcp/architect-studio/tools.json), [`readme.md`](mcp-directory-submissions/docker-mcp/architect-studio/readme.md) |
| Docker MCP PR text | [`mcp-directory-submissions/docker-mcp/PR.md`](mcp-directory-submissions/docker-mcp/PR.md) |
