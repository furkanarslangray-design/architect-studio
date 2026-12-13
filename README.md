<div align="center">

# AI Principal Architect

**Turn an idea — or an existing repository — into a verified, low-token agent package that coding agents can build from.**

![Architect Studio: an idea becomes a layered, verified agent package — MCP server and HTTP API](docs/assets/social-preview.png)

[![CI status](https://github.com/furkanarslangray-design/architect-studio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/furkanarslangray-design/architect-studio/actions/workflows/ci.yml)
[![Docs site status](https://github.com/furkanarslangray-design/architect-studio/actions/workflows/docs.yml/badge.svg?branch=main)](https://furkanarslangray-design.github.io/architect-studio/)
[![Latest release](https://img.shields.io/github/v/release/furkanarslangray-design/architect-studio?sort=semver&display_name=tag)](https://github.com/furkanarslangray-design/architect-studio/releases)
[![Last commit](https://img.shields.io/github/last-commit/furkanarslangray-design/architect-studio)](https://github.com/furkanarslangray-design/architect-studio/commits/main)
[![Commit activity](https://img.shields.io/github/commit-activity/total/furkanarslangray-design/architect-studio)](https://github.com/furkanarslangray-design/architect-studio/graphs/commit-activity)
[![Open issues](https://img.shields.io/github/issues/furkanarslangray-design/architect-studio)](https://github.com/furkanarslangray-design/architect-studio/issues)
[![Open pull requests](https://img.shields.io/github/issues-pr/furkanarslangray-design/architect-studio)](https://github.com/furkanarslangray-design/architect-studio/pulls)
[![Stars](https://img.shields.io/github/stars/furkanarslangray-design/architect-studio)](https://github.com/furkanarslangray-design/architect-studio/stargazers)
[![License](https://img.shields.io/github/license/furkanarslangray-design/architect-studio)](LICENSE)
[![Node version](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Ffurkanarslangray-design%2Farchitect-studio%2Fmain%2Fpackage.json&query=%24.devEngines.runtime.version&label=node&logo=node.js&logoColor=white&color=339933)](package.json)
[![CodeQL status](https://github.com/furkanarslangray-design/architect-studio/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/furkanarslangray-design/architect-studio/actions/workflows/codeql.yml)
[![Semgrep status](https://github.com/furkanarslangray-design/architect-studio/actions/workflows/semgrep.yml/badge.svg?branch=main)](https://github.com/furkanarslangray-design/architect-studio/actions/workflows/semgrep.yml)
[![M8ven Verified](https://m8ven.ai/badge/mcp/furkanarslangray-design-architect-studio-hx6k8f?variant=verified)](https://m8ven.ai/mcp/furkanarslangray-design-architect-studio-hx6k8f?s=readme)

<<<<<<< HEAD
> **Language / Dil:** [English](README.md) | [Türkçe](README.tr.md)
=======
| Yetenek | Özet |
|---|---|
| **Stream ZIP** | Node `Readable` + backpressure; arşiv tek buffer'a alınmaz. 24 MB'lık paket profili testte doğrulanır. |
| **8 dil** | `tr`, `en`, `de`, `es`, `fr`, `pt`, `ja`, `zh`; API hataları ve üretilen dokümanlar seçilen dilde. |
| **Studio sözleşmesi** | Arayüz kodu depoda tutulmaz; 11 ekran, bileşen/etkileşim listesi, tasarım token'ları ve tam API sözleşmesi [`FRONTEND_SPEC.md`](FRONTEND_SPEC.md) içindedir. |
| **REA** | `repoToState`: `package.json`, workspace'ler, Prisma, `docker-compose`, ADR'ler ve bileşen dosyalarından `ArchState`. |
| **Multi-Sandbox** | `temp-dir`, `bwrap`, `podman`, `docker`, `firejail`, `systemd-run`; otomatik algılama ve güvenli fallback. |
| **MCP** | `architect_generate`, `architect_preview`, `architect_validate`, `architect_reverse_engineer`. |
| **Web arama** | Tavily/Brave anahtarıyla veya anahtarsız DuckDuckGo fallback'iyle güncel referanslar. |
| **Nx monorepo** | 9 proje, `nx run-many` ile önbellekli `test`/`typecheck`, `nx graph` mimari haritası ve yerel `package` generator'ı. |
>>>>>>> backup/pre-edges-merge

</div>

Architect Studio is an open-source, BYOK-first **architecture compiler**. It takes a
sentence, an `ArchState` JSON or an existing repository and produces a package a coding
agent can build from: an architecture document, ADRs, OpenAPI/AsyncAPI/Prisma contracts, a
Mermaid diagram, self-contained task packets with token budgets, and a deterministic,
streamed ZIP. The same pipeline is exposed as a CLI, an HTTP API and an MCP server — there
is no bundled web UI.

### Why Architect Studio

- **Idea → architecture → package.** One pipeline, one contract (`ArchState`), byte-identical
  output from every interface.
- **Repository in, architecture out.** `repoToState` reads manifests, Prisma, Compose, ADRs
  and component files; an optional `morluto/rea` bridge adds binary-level findings.
- **MCP-first.** Four tools over stdio and Streamable HTTP, so Claude Code, Claude Desktop,
  Cursor, VS Code and OpenCode build from the same package the CLI does.
- **Deterministic and verified.** Fixed ZIP timestamps and ordering, a stable `sha256`,
  deterministic validation with self-heal, and optional sandbox verification.
- **Local-first, hosted when you want.** Loopback by default with no vendor calls; the
  hosted path adds Postgres tenancy, accounts and sessions, transactional email,
  OAuth 2.1/API keys, R2/S3 downloads, Polar billing and webhook security.

### Quick start

```bash
<<<<<<< HEAD
npx archstudio --idea "Postgres, Redis events, React storefront" --demo --extract out/package
=======
pnpm install
pnpm dev          # nx run app:dev → http://localhost:3000
pnpm test         # nx run-many -t test
pnpm typecheck    # nx run-many -t typecheck
pnpm nx graph     # mimari harita (proje grafiği), http://127.0.0.1:4211
>>>>>>> backup/pre-edges-merge
```

`archstudio` is the package in `packages/cli`; `pnpm build:cli` builds the bundle it ships and
`pnpm check:npx` runs the packed bin. From a clean checkout:

```bash
git clone https://github.com/furkanarslangray-design/architect-studio.git && cd architect-studio && pnpm install
pnpm generate -- --idea "Postgres, Redis events, React storefront" --demo --extract out/package
pnpm mcp                # the same pipeline as four MCP tools over stdio
```

Demo mode needs no API key. Node 24.22.1 and pnpm 12.21.0 are pinned in
[`.nvmrc`](.nvmrc) and `devEngines.runtime`; the npm path and every flag are below.

![Terminal: pnpm architect doctor reports no drift, then pnpm generate writes a 23-file package with metrics 18/18 and validation ok](docs/assets/terminal-demo.svg)

![Animated demo: the generate command, its real package output, and the extracted out/package file tree](docs/assets/demo.svg)

### Documentation

| Start here | What it answers |
|---|---|
| [**Documentation site**](https://furkanarslangray-design.github.io/architect-studio/) | the same pages, published with search and a sidebar |
| [`docs/getting-started/`](docs/getting-started/README.md) | install, first generate, first MCP connection |
| [Local vs hosted](docs/getting-started/local-vs-hosted.md) | what changes when you self-host or pay: identity, tenancy, storage, quotas |
| [`docs/guides/`](docs/guides/README.md) | idea → package, repo → state, chat edits, sandbox |
| [`docs/reference/`](docs/reference/README.md) | endpoints, MCP tools, `ArchState`, environment |
| [`docs/architecture.md`](docs/architecture.md) | component, request and multi-tenant diagrams |
| [`docs/operations/`](docs/operations/README.md) | deploy, migrations, backup, health |
| [`docs/security/`](docs/security/README.md) | threat model and secret management |
| [`docs/clients/`](docs/clients/README.md) | Claude Code, Claude Desktop, Cursor, VS Code |
| [`docs/plan/`](docs/plan/README.md) | batches, progress log, roadmap, mission playbooks, handover and known issues |
| [`CHANGELOG.md`](CHANGELOG.md) | what shipped |

The sections below are the long-form guide: pipeline, CLI, HTTP API, reverse engineering,
projects, sandboxes, MCP, configuration, tests and troubleshooting.

## Architecture

The component graph, the request lifecycle and the multi-tenant data path have their own
page: [`docs/architecture.md`](docs/architecture.md). All interfaces share one pipeline
(`packages/app/src/pipeline.ts`), so the CLI, HTTP server and MCP tools produce
byte-identical packages for the same input. The workspace dependency graph is under
[Workspace layout](#workspace-layout); `pnpm nx graph` renders the live one.

## Requirements and installation

| Requirement | Version | Where it is pinned |
|---|---|---|
| Node.js | **24.22.1** | `.nvmrc`, `package.json` → `devEngines.runtime` |
| Node.js range | `^22.23.4 \|\| ^24.22.1 \|\| >=26.12.1` | `package.json` → `engines.node` |
| pnpm | 12.21.0 | `package.json` → `packageManager`, `pnpm-lock.yaml`, CI (`pnpm/action-setup@v6`) |
| OS | Linux, macOS, Windows | Sandbox drivers are optional and auto-detected |

The root `package.json` stays `private: true`. The one-line install lives in
`packages/cli` as the `archstudio` package (`bin` → `bin/archstudio.mjs`, `dist/cli.mjs` built by
`scripts/build-cli.mjs`), and the source checkout remains the reference path. Two supported
package-manager paths:

### pnpm — the reference path

```bash
git clone https://github.com/furkanarslangray-design/architect-studio.git
cd architect-studio
pnpm install            # installs the workspace and downloads the pinned Node when needed
pnpm exec node -v       # v24.22.1
```

`pnpm` is the only manager that understands `pnpm-workspace.yaml` and
`pnpm-lock.yaml`, and CI runs `pnpm install --frozen-lockfile`. Use it unless you have a
reason not to.

### npm — supported for running an existing checkout

All runtime and development dependencies live in the **single root** `package.json`; the
`packages/*` manifests declare no dependencies of their own. That flat layout is what makes
npm usable for a checkout:

```bash
git clone https://github.com/furkanarslangray-design/architect-studio.git
cd architect-studio
npm install                       # one dependency tree at the root
npm run --force typecheck         # nx run-many -t typecheck
npm run --force test              # nx run-many -t test
npm run --force dev               # nx run app:dev → http://127.0.0.1:3000
npm run --force architect -- projects list
```

`--force` is required, not cosmetic: npm 11 validates `devEngines.runtime` and the pin uses
`onFail: "download"`, a pnpm-only value, so a plain `npm run <script>` stops with
`EBADDEVENGINES`. With `--force` the script runs under the `node` on your `PATH` — npm does
not download the pinned runtime, so `nvm use` / `fnm use` first if you need the REA bridge.
The commands above were verified on npm 10.9.8 with `npm install` + `npm run --force
typecheck` exiting 0.

| pnpm script | npm equivalent |
|---|---|
| `pnpm install` | `npm install` |
| `pnpm dev` / `pnpm start` | `npm run --force dev` / `npm run --force start` |
| `pnpm test` / `pnpm typecheck` | `npm run --force test` / `npm run --force typecheck` |
| `pnpm architect <args>` | `npm run --force architect -- <args>` |
| `pnpm generate -- <args>` | `npm run --force generate -- <args>` |
| `pnpm mcp` | `npm run --force mcp` |
| `pnpm nx <target>` | `npx nx <target>` |

Notes on the npm path:

- Keep `pnpm-lock.yaml` as the lockfile. `npm install` writes `package-lock.json`; do not
  commit it — the repo is a pnpm workspace and CI installs from the pnpm lockfile.
- npm enforces `devEngines.runtime` but cannot download it, hence `--force` above. Under
  `--force` the active `node` is used, so a version outside
  `^22.23.4 || ^24.22.1 || >=26.12.1` silently disables the REA bridge
  (`rea.engine: "static"`). `pnpm exec node -v` reports the runtime pnpm would use.
- Yarn and Bun read the same root scripts and do not implement `devEngines` download either;
  `tsx` and `nx` are the only entry points involved, so behaviour matches the npm row.

### After installing

```bash
pnpm architect init .   # .architect/config.json + client MCP files + AGENTS.md block
cp .env.example .env    # optional: HOST, PORT, ARCHITECT_DB, REVERSE_ROOTS
```

`pnpm architect init .` is idempotent: a second run reports `unchanged` for every file and
only rewrites its own `<!-- architect:start --> … <!-- architect:end -->` block in
`AGENTS.md`.

## Development commands

```bash
pnpm dev                # nx run app:dev → http://127.0.0.1:3000
pnpm test               # nx run-many -t test
pnpm typecheck          # nx run-many -t typecheck
pnpm nx graph --host 127.0.0.1 --port 4211   # live project graph
```

Demo mode is on by default and needs no API key. The first useful command is usually:

```bash
pnpm generate -- --idea "Postgres, Redis events, React storefront" --demo --extract out/package
```

## Pipeline

1. **State.** A natural-language idea becomes an `ArchState` (`ideaToState`), an existing
   JSON is parsed and migrated (`parseStateReport`), or a repository is analysed
   (`repoToState`). Optional web search enriches the prompt first.
2. **Generation.** OpenAPI 3.1 (entity CRUD), Prisma, AsyncAPI 2.6, a Mermaid diagram,
   `ARCHITECTURE.md`, `WHITEPAPER.md` and ADRs are produced from the state alone.
3. **Validation.** Every artifact is checked deterministically; repairable issues are fixed
   without an LLM, and the remaining issues are reported.
4. **Slicing.** Work becomes a `TASKS.md` index plus self-contained `tasks/T-*.md` packets
   with dependency waves and token budgets.
5. **Packaging.** `metrics.json`, `MANIFEST.md`, `.opencode/agents/*.md` and the artifacts
   are streamed into a ZIP with constant memory and a stable hash.
6. **Verification (optional).** The package is checked inside an isolated sandbox driver.

### Capabilities

| Capability | Summary |
|---|---|
| **Stream ZIP** | Node `Readable` + backpressure; the archive is never buffered whole. A 24 MB package profile is verified in tests. |
| **8 languages** | `tr`, `en`, `de`, `es`, `fr`, `pt`, `ja`, `zh`; API errors and generated documents follow the selected language. |
| **Hardened MCP** | Strict input schemas, reverse-path allowlists, output confinement, per-call timeouts and masked failures in `packages/mcp/src/security.ts`. |
| **REA** | `repoToState` derives an `ArchState` from `package.json`, workspaces, Prisma, `docker-compose`, ADRs and component files; an optional `morluto/rea` bridge adds binary/bundle findings. |
| **Multi-Sandbox** | `temp-dir`, `bwrap`, `podman`, `docker`, `firejail`, `systemd-run`; auto-detection and safe fallback. |
| **Projects** | SQLite-backed project, revision and package history with a WAL database that several processes can write to. |
| **MCP** | `architect_generate`, `architect_preview`, `architect_validate`, `architect_reverse_engineer`. |
| **Web search** | Fresh references through Tavily/Brave keys or a keyless DuckDuckGo fallback. |
| **Nx monorepo** | 9 projects, cached `test`/`typecheck` through `nx run-many`, an `nx graph` architecture map and a local `package` generator. |

### Node version and the REA launcher

The `rea-agents` launcher requires Node **`^22.23.4 || ^24.22.1 || >=26.12.1`** in its own
`engines` field; outside those versions the REA bridge does not run and `rea.engine`
silently falls back to `static`. The requirement is therefore pinned at the repository
level:

| Location | Value |
|---|---|
| `.nvmrc` | `24.22.1` |
| `package.json` → `engines.node` | `^22.23.4 \|\| ^24.22.1 \|\| >=26.12.1` |
| `package.json` → `devEngines.runtime` | `node 24.22.1` (`pnpm runtime set node 24.22.1 -D`) |
| `.github/workflows/ci.yml` | `actions/setup-node` → `node-version-file: .nvmrc` |

```bash
pnpm install                # also downloads the pinned runtime when needed
pnpm exec node -v           # v24.22.1 — scripts always use the project runtime
```

`devEngines.runtime` means `pnpm <script>` runs under 24.22.1 even when the system `node`
is older, so the REA bridge works without changing the machine-wide Node. `nvm install &&
nvm use` still works for an interactive shell. If neither is possible, skip the REA bridge
(run without `useRea`, `rea.engine: "static"`) or point `ARCHITECT_REA_BIN=/path/to/rea` at
a launcher that runs under a supported Node.

Sunucu **yalnızca HTTP API** sunar. Studio arayüzünün kaynak dosyaları (`web/*`) depoda
yoktur; arayüz `FRONTEND_SPEC.md` sözleşmesine göre ayrıca yazılır, o yüzden `GET /` bu
depoda `500` döner. `GET /api/*` uçlarının tamamı çalışır.

### BYOK

<<<<<<< HEAD
The client disables demo mode; the API key, model and OpenAI-compatible base URL travel in
the request body (`apiKey`, `model`, `baseUrl`). The key is used only for that request; it
is not written to disk, never logged and never placed in the package.

## CLI

```bash
pnpm architect init [dir] [--client cursor|claude|opencode|freebuff|all] [--force]
pnpm architect doctor [dir] [--state <path>] [--json] [--fail-on-drift] [--write]
pnpm architect projects list|show|save|restore [--db <path>]
pnpm generate -- --idea "<text>" [flags]
```
=======
İstemci demo modunu kapatır; API anahtarı, model ve OpenAI-uyumlu base URL istek gövdesinde
(`apiKey`, `model`, `baseUrl`) gönderilir. Anahtar yalnızca istek süresince kullanılır;
diske yazılmaz, loglanmaz ve pakete konmaz.

## Arayüz sözleşmesi (`FRONTEND_SPEC.md`)

Studio arayüzü bu depoda kod olarak bulunmaz; sözleşmesi kök dizindeki
[`FRONTEND_SPEC.md`](FRONTEND_SPEC.md) dosyasındadır ve backend ona göre sabitlenmiştir:

- **5 bölüm:** ürün özeti/akışlar, ekran + bileşen/etkileşim listesi, tasarım sistemi
  (HEX palet, tipografi, dark/light, layout, responsive), tam API sözleşmesi, hata ve
  yüklenme durumları.
- **11 ekran/bileşen:** `IdeaComposer`, `ArchitectureCanvas` (Mermaid), `EntityTable`,
  `ChatPanel`, `TaskBoard`, `MetricsGrid`, `ValidationPanel`, `ArtifactExplorer`,
  `ReverseForm`, `SandboxPanel`, `SettingsDrawer`.
- **Bağlandığı uçlar:** `GET /api/health|version|i18n|sandboxes|rea`,
  `POST /api/preview|chat|generate|reverse|sandbox`.
- Arayüz yeni bir uç nokta gerektirmez; sözleşme mevcut backend ile birebir eşleşir.

Mimari sohbeti (`POST /api/chat`) doğal dil komutlarını (`Redis cache ekle`,
`Order entity'sine status alanı koy`, `Mikroservislere böl`) deterministik olarak
`ArchState`'e uygular; BYOK modunda LLM devreye girer, hata verirse deterministik motora
düşer. Alan ekleme yalnızca açık alan ifadesi, tip belirten identifier veya
camelCase/snake_case identifier ile tetiklenir; "ekle" geçen her cümle alan sayılmaz.
Mikroservis bölme yalnızca `mikroservis`/`microservices` ya da servis kelimesi +
`böl|split|ayır` ile çalışır.

## Nx çalışma alanı

Depo, Nx 24 üzerinde pnpm workspace olarak yapılandırılmıştır. Her paket kendi
`project.json` (`typecheck`, varsa `test` hedefleri) ve `tsconfig.json` dosyasına sahiptir;
ortak derleyici ayarları `tsconfig.base.json` içindedir.

| Proje | Rol |
|---|---|
| `core` | state, diff, i18n, tokenizer, metrikler, task packet |
| `generators` | OpenAPI / Prisma / AsyncAPI / Mermaid / doküman üreticileri |
| `validators` | deterministik doğrulama + self-heal |
| `packager` | stream ZIP, metrikler, manifest, OpenCode ajanları |
| `app` | pipeline, sohbet, web arama, HTTP sunucusu, CLI |
| `reverse` | `repoToState` + morluto/rea köprüsü |
| `sandbox` | çoklu sandbox sürücüleri |
| `mcp` | MCP araçları + stdio sunucusu |
| `nx-plugin` | yerel Nx generator'ları (bkz. aşağıdaki bölüm) |

```bash
pnpm test                      # nx run-many -t test (önbellekli)
pnpm typecheck                 # nx run-many -t typecheck
pnpm build                     # typecheck + test
pnpm affected                  # nx affected -t typecheck test (defaultBase: main)
pnpm nx graph --host 127.0.0.1 --port 4211   # canlı proje grafiği
pnpm nx graph --file=graph.html              # statik grafik çıktısı
pnpm nx show projects          # proje listesi
pnpm nx run app:dev            # tek proje hedefi
```

`nx.json` içinde `useDaemonProcess: false` (CI/konteyner dostu), `analytics: false` ve
`test`/`typecheck` hedefleri için `cache: true` ayarlıdır. Görev çıktıları `.nx/` altında
tutulur ve bu dizin git'e girmez.

Paketler birbirini göreli yolla (`../../core/src/state`) import ettiği için Nx bağımlılık
kenarlarını kendiliğinden çıkarmaz; gerçek bağımlılıklar her `project.json` içindeki
`implicitDependencies` alanında bildirilir ve `nx graph` haritası bu kenarları gösterir.

### Yerel Nx generator'ı

`packages/nx-plugin`, `@architect-studio/workspace-plugin` adıyla bir Nx plugin'idir
(`generators.json` + `tsconfig.base.json` içindeki path eşlemesi). Yeni bir kütüphane
paketini depo kurallarıyla (project.json hedefleri, tsconfig, kaynak, Vitest paketi)
üretir:

```bash
pnpm nx g @architect-studio/workspace-plugin:package order-flow \
  --description="Order flow orchestration"

# Önizleme: hiçbir dosya yazılmaz
pnpm nx g @architect-studio/workspace-plugin:package order-flow --dry-run
```

Üretilen dosyalar: `packages/<ad>/project.json`, `packages/<ad>/tsconfig.json`,
`packages/<ad>/src/index.ts`, `packages/<ad>/tests/<ad>.test.ts`. Geçersiz ad (kebab-case
değil) ve var olan paket adı reddedilir.
>>>>>>> backup/pre-edges-merge

### `architect init`

Connects a target repo to the MCP server in one command:

```bash
pnpm architect init .                     # all clients
pnpm architect init . --client opencode   # a single client
pnpm architect init . --force             # overwrite existing files
```

It writes `.architect/config.json` (client, MCP command, `reverseRoots`, package/test
runner), `.cursor/mcp.json`, `.mcp.json`, `opencode.json` and the
`<!-- architect:start --> … <!-- architect:end -->` block inside `AGENTS.md`. It never
touches files it does not own without `--force`. For Freebuff it writes no files and
leaves a note to add the server from the MCP screen.

### `architect doctor`

<<<<<<< HEAD
Compares the saved architecture (`.architect/state.json`) with the repository as it is
today:
=======
`node_modules`, `.git`, `dist`, `build`, `out`, `coverage`, `vendor`, `target` gibi dizinler
ve 512 KB üstü dosyalar atlanır. Sonuç `validateState` ile doğrulanır ve doğrudan
paketlenebilir. CLI: `--reverse <dir>`, API: `POST /api/reverse`, arayüz: `ReverseForm`
(`FRONTEND_SPEC.md` §2.2).
>>>>>>> backup/pre-edges-merge

```bash
pnpm architect doctor .                  # human-readable report
pnpm architect doctor . --json           # machine-readable report
pnpm architect doctor . --fail-on-drift  # exit 1 on drift (for CI)
pnpm architect doctor . --state out/state.json
pnpm architect doctor . --write          # write today's repo state to .architect/state.json
```

<<<<<<< HEAD
Drift types: `node`, `edge`, `entity`, `field`, `decision` × `added|removed|updated`. A
missing or corrupt state file exits **2**, a clean comparison **0**, and with
`--fail-on-drift` drift exits **1**. `validateState` errors are reported too. Limit:
generated `openapi.yaml` / `ARCHITECTURE.md` are not parsed back; the comparison is
structural and the report says so. The typical flow is `doctor --write` → edit →
`doctor --fail-on-drift`.

### `architect projects`
=======
`--use-rea` (API'de `useRea: true`, MCP'de `useRea`) [`morluto/rea`](https://github.com/morluto/rea)
ile köprü kurar:

- `rea` veya `rea-agents` PATH'te varsa `rea analyze-javascript-application <path> --json`
  (gerekirse `rea analyze` / `rea inspect`) çalıştırılır; stdout 54 KB'lık bir
  `--filter-output` projeksiyonundan geçirilir (tam zarf ~34 MB), REA'nın
  `normalized_result` dokümanı modül/asset/paket/endpoint/Electron bulgularına çevrilir.
- Kurulu değilse yerleşik analizör devreye girer: dosya imzaları (ELF/PE/Mach-O/WASM/SQLite),
  Electron `.asar` başlığı, minified bundle imzaları, `.env.example` anahtar adları (değerler
  okunmaz), Dockerfile taban tabanı ve dış endpoint'ler. Bulgular aynı `evidence` şemasındadır,
  böylece alt katman hangi motorun çalıştığını bilmek zorunda kalmaz.
- Belirli bir kurulumu işaret etmek için `ARCHITECT_REA_BIN=/path/to/rea` kullan.
  `rea-agents` launcher'ı Node `^22.23.4 || ^24.22.1 || >=26.12.1` ister.
- REA bulguları `mergeReaFindings` ile `ArchState`'e katılır: veritabanı, kuyruk ve dış servis
  düğümleri kanıt yollarıyla (`props.evidence`) eklenir; mevcut adlar tekrar eklenmez.
- Yanıtta motor `rea.engine` (`rea` | `rea-agents` | `static`), `rea.findings`,
  `rea.scannedArtifacts` ve `rea.warnings` (REA sınırlamaları) döner. `GET /api/rea`
  yalnızca algılama sonucunu verir.
>>>>>>> backup/pre-edges-merge

See [Projects and revisions](#projects-and-revisions-sqlite).

### `architect generate`

```bash
# Demo package
pnpm generate -- --idea "Postgres, Redis events, React storefront" --demo

# Package from an existing state + extract to a directory
pnpm generate -- --json examples/architecture.json --out out/package.zip --extract out/package

# Reverse engineering + sandbox verification
pnpm generate -- --reverse ../my-project --use-rea --sandbox auto --out out/reverse.zip

# Turkish output + live web search
pnpm generate -- --idea "..." --demo --locale tr --web-search --search-provider auto

# BYOK + target runtime
pnpm generate -- --idea "..." --api-key sk-... --model gpt-4o-mini \
  --package-manager npm --test-runner jest

# Preview only (writes no ZIP)
pnpm generate -- --json examples/architecture.json --preview
```

| Flag | Meaning |
|---|---|
| `--idea <text>` | Natural-language architecture idea |
| `--json <path>` | Import an existing `ArchState` file |
| `--reverse <dir>` | Derive the state from a repository |
| `--use-rea` | Bridge `morluto/rea` when installed |
| `--out <path>` | Output ZIP (default `out/agent-package.zip`) |
| `--extract <dir>` | Also write every package file into a directory |
| `--preview` | Print state, tasks, metrics and validation as JSON |
| `--demo` | Deterministic state producer, no API key |
| `--api-key`, `--base-url`, `--model` | BYOK settings, never written to disk |
| `--package-manager` | `pnpm \| npm \| yarn \| bun` for the generated package (default `pnpm`) |
| `--test-runner` | `vitest \| jest \| node` (default `vitest`) |
| `--locale` | `tr \| en \| de \| es \| fr \| pt \| ja \| zh` |
| `--sandbox`, `--sandbox-command` | Verification driver and custom command |
| `--web-search`, `--search-provider` | Reference lookup before generation |
| `--reproducible` | Zero the duration metric so hashes match across runs |

`--package-manager npm` matters for the *generated* package: the task packets then show
`npm install` / `npm test` commands instead of pnpm ones. The variable is documented per
target so a downstream agent does not mix managers.

## HTTP API

| Method | Path | Description |
|---|---|---|
| GET | `/` | API welcome JSON (`name`, `version`, `mode`, `endpoints`) |
| GET | `/api/health` | `{ ok, version }` |
| GET | `/api/version` | Version, tokenizer and languages |
| GET | `/api/i18n?locale=tr` | Message catalog |
| GET | `/api/sandboxes` | Detected sandbox drivers |
| POST | `/api/preview` | State + diagram + files + tasks + metrics + validation |
| POST | `/api/generate` | ZIP (`application/zip`, `Content-Length` measured while streaming) |
| GET | `/api/rea` | `rea` / `rea-agents` detection (version, mode) |
| POST | `/api/chat` | `{ state, message }` → updated state, diagram, files, change list |
| POST | `/api/reverse` | `{ path, useRea? }` → `ArchState`, findings, summary, REA report |
| POST | `/api/reverse/jobs` | Same body as `/api/reverse`; `202 { jobId, status, events }` |
| GET | `/api/reverse/jobs` | Retained jobs (`{ jobs: [{ id, state, createdAt, events }] }`) |
| GET | `/api/reverse/jobs/{id}` | Job state plus the full event history |
| GET | `/api/reverse/jobs/{id}/events` | `text/event-stream`: `scan → rea → merge → validate → done\|error` |
| GET | `/api/projects` | Projects with revision counts (`mode: file\|memory`) |
| POST | `/api/projects` | `{ name }` → `201 { project }` |
| GET | `/api/projects/{id}` | Project, revision history and package count |
| POST | `/api/projects/{id}/revisions` | `{ state, message? }` → `201 { revision }` |
| GET | `/api/projects/{id}/revisions` | Revision history, newest first (no state) |
| POST | `/api/projects/{id}/restore/{revisionId}` | Restores a revision as a new revision |
| POST | `/api/sandbox` | Verifies the package in the selected sandbox |

<<<<<<< HEAD
Shared body fields: `idea` **or** `state`, `demo`, `apiKey`, `baseUrl`, `model`,
`packageManager`, `testRunner`, `locale`, `sandbox`, `webSearch`. Request bodies are
limited to 256 KB; write endpoints are protected by a per-IP per-minute budget
(`RATE_LIMIT_PER_MIN`, default 120).
=======
`auto` sırası: `bwrap → podman → docker → firejail → systemd-run → temp-dir`. Kurulu
olmayan bir sürücü açıkça seçilirse net hata döner; `fallback` etkinse `temp-dir`'e düşer.
CLI `--sandbox <tür>` / `--sandbox-command <cmd>`, API `POST /api/sandbox` ve arayüzdeki
`SandboxPanel` aynı sürücüleri kullanır. `GET /api/sandboxes` kurulu motorları ve
sürümlerini listeler.
>>>>>>> backup/pre-edges-merge

| Status | Meaning |
|---|---|
| `400` | Invalid input, state, path or sandbox (including `path_not_allowed`, `invalid_name`) |
| `403` | `reverse_disabled` — unbounded reverse on a network-facing bind |
| `413` | Body too large |
| `429` | Rate limit or `reverse_busy` queue timeout |
| `502` | LLM provider failure |
| `504` | `reverse_timeout` |

### State migration warnings

Old states are upgraded by `parseStateReport`. Warnings are surfaced instead of dropped:
`/api/preview`, `/api/chat` and `/api/sandbox` return them in `stateWarnings`,
`/api/generate` in the `X-State-Warnings` header (it streams a ZIP, so there is no JSON
body), and the CLI prints `State migration: …` on stderr so `--preview` JSON on stdout
stays machine-readable.

### Architecture chat

The architecture chat (`POST /api/chat`) applies natural-language commands (`add Redis
cache`, `add a status field to the Order entity`, `split into microservices`) to the
`ArchState` deterministically; in BYOK mode the LLM takes over and falls back to the
deterministic engine on failure. Field insertion only triggers on an explicit field
phrase, a typed identifier or a camelCase/snake_case identifier — a sentence that merely
contains "add" is not treated as a field. Microservice splitting only runs for
`microservice(s)` or a service word plus `split|böl|ayır`.

## Reverse engineering (REA)

```mermaid
flowchart LR
    R["Repository path"] --> W["Single walk<br/>inventory + hashes"]
    W --> K{"Content-hash cache hit?"}
    K -- yes --> H["cached ArchState<br/>cacheHit: true"]
    K -- no --> P["Manifests · Prisma · Compose · ADRs · .env.example · Dockerfile"]
    P --> B{"rea installed?"}
    B -- yes --> E["rea analyze-javascript-application<br/>54 KB filtered output"]
    B -- no --> S["Built-in analyzer<br/>signatures · asar · endpoints"]
    E --> M["mergeReaFindings"]
    S --> M
    M --> V["validateState"]
    V --> O["ArchState + findings + rea.engine"]
```

`repoToState(root)` scans:

- root and workspace `package.json` files → framework, database, queue and external
  services,
- `prisma/schema.prisma` → entities, fields, primary/unique and relations,
- `docker-compose.y(a)ml` / `compose.y(a)ml` → service, database and queue nodes,
- `docs/adr/**`, `adr/**`, `decisions/**` → ADR decisions,
- component files under `src/app|pages|components` → a UI node (when no framework is
  found).

Directories such as `node_modules`, `.git`, `dist`, `build`, `out`, `coverage`, `vendor`,
`target` and files above 512 KB are skipped. The result is validated with `validateState`
and can be packaged directly. CLI: `--reverse <dir>`, API: `POST /api/reverse`, MCP:
`architect_reverse_engineer`.

### morluto/rea bridge

`--use-rea` (API `useRea: true`, MCP `useRea`) bridges to
[`morluto/rea`](https://github.com/morluto/rea):

- If `rea` or `rea-agents` is on `PATH`, it runs `rea analyze-javascript-application
  <path> --json` (`rea analyze` / `rea inspect` when needed); stdout passes through a
  54 KB `--filter-output` projection (the full envelope is ~34 MB), and REA's
  `normalized_result` document is converted into module/asset/package/endpoint/Electron
  findings.
- If REA is not installed, the built-in analyzer takes over: file signatures
  (ELF/PE/Mach-O/WASM/SQLite), the Electron `.asar` header, minified bundle signatures,
  `.env.example` key names (values are never read), the Dockerfile base image and external
  endpoints. Findings share the same `evidence` schema, so the layer above never needs to
  know which engine ran.
- Use `ARCHITECT_REA_BIN=/path/to/rea` to point at a specific installation.
- REA is slow on big trees: with the pinned runtime it analysed a two-file fixture in ~6.5 s
  (engine `rea`, 6.10.1), while this repository (153 files) exceeded a 5-minute budget.
  Keep `maxFiles`/`maxDepth` small for large targets; the bridge passes
  `REVERSE_TIMEOUT_MS` to the `rea` child process.
- The response carries `rea.engine` (`rea` | `rea-agents` | `static`), `rea.findings`,
  `rea.scannedArtifacts` and `rea.warnings`. `GET /api/rea` returns only the detection
  result.

### Incremental reverse (content-hash cache)

`repoToStateCached` keys its result by the hash of the file inventory (path, size, mtime)
plus the SHA-256 content of the files the analyzer actually reads (manifests, Prisma,
Compose, ADRs, `.env.example`, Dockerfile; ≤64 KB) plus the options that affect the result
(path base, `useRea`, `maxFiles`, `maxDepth`, `ignore`). On a hit the result is read from
`.architect/cache/reverse/<key>.json`: manifest parsing, merging, validation and the `rea`
child process are all skipped, and the response reports `cacheHit: true`.

- `POST /api/reverse { cache: false }` bypasses the cache; use `ARCHITECT_CACHE_DIR` for a
  different directory and `REVERSE_CACHE=0` to disable it. TTL is 24 hours.
- When inputs change (manifest content, an added/removed file, options) the key changes and
  the first request recomputes. `.architect/cache/` is not committed.
- **Measurement** (this machine, `tsx`): a 391-file fixture (8 Prisma models, Compose, 5
  ADRs, 380 components) went from cold **104.9 ms** to a warm median of **16.3 ms** = 6.4x;
  this repo (125 files) 60.3 ms → 9.5 ms = 6.3x.
- **CPU/RAM optimization:** a single directory walk, `mtimeMs` from the `stat` result, a
  content-digest memo (4096 entries), an in-process result memo (LRU, 8 entries, 5-minute
  TTL) and a `skipped` list capped at 200. Cold **110.5 → 52.9 ms**, warm **18.7 → 5.8 ms**,
  file reads on the warm path **12 → 0**, heap flat at ~11–13 MB.
- Tokenizer lookups (LRU, 2,000 entries, 30-minute TTL) and Mermaid rendering (per-state
  `WeakMap`) use the same bounded-memo approach.

### Progress stream (SSE)

`POST /api/reverse/jobs` takes the same body as `/api/reverse` and returns `202 { jobId,
status, events }`. `GET /api/reverse/jobs/<id>/events` streams `scan → rea → merge →
validate → done|error` as `text/event-stream`; the `done` event's `payload` is the full
`/api/reverse` response. `GET /api/reverse/jobs/<id>` returns the status and the whole
history; finished jobs are kept for 5 minutes. The same queue and security limits apply.

## Projects and revisions (SQLite)

`packages/app/src/store.ts` keeps projects, revisions and generated packages so a session
can be reopened where it stopped. It uses the built-in `node:sqlite` (`DatabaseSync`)
instead of `better-sqlite3`: no dependency or native build is added and the pinned Node
range already ships it.

```mermaid
erDiagram
    PROJECTS ||--o{ REVISIONS : "keeps newest 50"
    PROJECTS ||--o{ PACKAGES : "records"
    REVISIONS ||--o{ PACKAGES : "optional origin"

    PROJECTS {
        string id PK
        string name
        string created_at
    }
    REVISIONS {
        string id PK
        string project_id FK
        string state_json
        string message
        string source
        string created_at
    }
    PACKAGES {
        string id PK
        string project_id FK
        string revision_id FK
        string sha256
        number bytes
        string created_at
    }
```

```mermaid
flowchart LR
    A["CLI / second server / test worker"] -->|writes| W[("WAL journal")]
    B["server.ts reads"] -->|never blocked| W
    W -->|busy_timeout 5000 ms| C["SQLite busy handler<br/>waits, then errors"]
```

- `ARCHITECT_DB=/path/to/architect.db` opens a file; `pnpm start` / `pnpm dev` default to
  `.architect/architect.db`. Without the variable (library use and tests) the store stays
  in memory and `GET /api/projects` reports `mode: "memory"`, so the old behavior is
  unchanged.
- An unopenable path also falls back to memory instead of failing requests.
- `POST /api/generate` with `projectId` (and optional `revisionId`) records the ZIP's
  `sha256` and byte size against the project.
- **Concurrent writers:** the database opens with `journal_mode = WAL`, `synchronous =
  NORMAL` and `busy_timeout = 5000`. Waiting is left to SQLite's own busy handler — there
  is no JavaScript retry loop, so a lock conflict has exactly one place to look. A store
  test spawns two worker processes that each add ten revisions to one file and expects all
  twenty.
- `projects` CLI:

```bash
pnpm architect projects list
pnpm architect projects show <projectId>
pnpm architect projects save <projectId> state.json --message "add db"
pnpm architect projects restore <projectId> <revisionId>
pnpm architect projects list --db /tmp/other.sqlite   # overrides ARCHITECT_DB
```

`save` prints the new revision id, `restore` prints the restored state JSON, `list` prints
`id<TAB>revisionCount<TAB>name`. Exit codes match `doctor`: `0` ok, `1` usage error, `2`
missing/invalid input.

## Sandbox drivers

`packages/sandbox` exposes a modular `SandboxDriver` interface. Every driver runs the
command in an isolated temporary working directory with only safe environment variables
(`PATH`, `LANG`, `HOME`, `TMPDIR`; API keys never pass through). Commands are executed with
`spawn(file, args, { shell: false })`, so metacharacters in an argument stay literal.

```mermaid
flowchart TD
    S["verifyPackage(package, { sandbox })"] --> T{"explicit driver?"}
    T -- yes --> D{"installed?"}
    D -- yes --> RUN["run in isolated cwd"]
    D -- no --> F{"fallback?"}
    F -- yes --> TD["temp-dir"]
    F -- no --> ERR["clear error to the caller"]
    T -- no --> AUTO["auto: bwrap → podman → docker → firejail → systemd-run → temp-dir"]
    AUTO --> RUN
    TD --> RUN
```

| Type | Isolation | Requirement |
|---|---|---|
| `temp-dir` | Directory + restricted env | Always available |
| `bwrap` | Linux namespaces | Bubblewrap |
| `podman` | Rootless container | Podman + a `node:22-alpine` image |
| `docker` | Container | Docker + image |
| `firejail` | Process jail | Firejail |
| `systemd-run` | Transient systemd scope | systemd user session |

CLI `--sandbox <type>` / `--sandbox-command <cmd>`, API `POST /api/sandbox` and the MCP
`architect_validate` tool all use the same drivers. `GET /api/sandboxes` lists the installed engines
and their versions. A version probe is a health check, so it is capped at 2 s and a timed-out
probe kills the whole process tree (POSIX process group): an installed but hanging binary
reports itself unavailable instead of stalling the request or the test run.

## MCP server

```bash
pnpm mcp
```

<<<<<<< HEAD
```mermaid
sequenceDiagram
    participant A as Coding agent / scanner
    participant M as pnpm mcp (tsx)
    A->>M: initialize
    M-->>A: serverInfo (2.5.0), capabilities
    A->>M: tools/list
    M-->>A: architect_generate, architect_preview,<br/>architect_validate, architect_reverse_engineer
    A->>M: tools/call architect_generate
    M-->>A: package summary + paths
=======
Dört araç stdio üzerinden sunulur: `architect_generate`, `architect_preview`,
`architect_validate`, `architect_reverse_engineer` (`useRea: true` ile morluto/rea köprüsü).
Claude Code, Cursor, OpenCode ve Freebuff yapılandırma örnekleri: [`docs/mcp.md`](docs/mcp.md).

## Web araması

`ideaToState`'ten önce opsiyonel bir arama katmanı çalışır. Sağlayıcı `auto` iken
`TAVILY_API_KEY` veya `BRAVE_API_KEY` varsa o servis, yoksa anahtarsız DuckDuckGo
instant-answer API'si kullanılır. Sonuçlar 4.000 karakterle sınırlı bir bağlam bloğu
olarak prompt'a eklenir. CLI `--web-search --search-provider <auto|tavily|brave|duckduckgo>`,
API gövdesinde `webSearch: true`, arayüzde `SettingsDrawer`/`IdeaComposer` anahtarı
(`FRONTEND_SPEC.md` §2.2).

## HTTP API

| Yöntem | Yol | Açıklama |
|---|---|---|
| GET | `/api/health` | `{ ok, version }` |
| GET | `/api/version` | Sürüm, tokenizer ve diller |
| GET | `/api/i18n?locale=tr` | Mesaj kataloğu |
| GET | `/api/sandboxes` | Algılanan sandbox sürücüleri |
| POST | `/api/preview` | State + diyagram + dosyalar + görevler + metrikler + doğrulama |
| POST | `/api/generate` | ZIP (`application/zip`, `Content-Length` akıştan ölçülür) |
| GET | `/api/rea` | `rea` / `rea-agents` algılama sonucu (sürüm, mod) |
| POST | `/api/chat` | `{ state, message }` → güncel state, diyagram, dosyalar, değişiklik listesi |
| POST | `/api/reverse` | `{ path, useRea? }` → `ArchState`, bulgular, özet, REA raporu |
| POST | `/api/sandbox` | Paketi seçilen sandbox'ta doğrular |

Ortak gövde alanları: `idea` **veya** `state`, `demo`, `apiKey`, `baseUrl`, `model`,
`packageManager`, `testRunner`, `locale`, `sandbox`, `webSearch`. İstek gövdesi 256 KB ile
sınırlıdır; yazma uçları IP başına dakikalık bütçeyle korunur (`RATE_LIMIT_PER_MIN`,
varsayılan 120). Hata kodları: `400` geçersiz girdi/state/path/sandbox, `413` gövde çok
büyük, `429` rate limit, `502` LLM sağlayıcı hatası.

## CLI

```bash
# Demo paket
pnpm generate -- --idea "Postgres, Redis events, React storefront" --demo

# Mevcut state'ten paket + dizine aç
pnpm generate -- --json examples/architecture.json --out out/package.zip --extract out/package

# Tersine mühendislik + sandbox doğrulaması
pnpm generate -- --reverse ../my-project --use-rea --sandbox auto --out out/reverse.zip

# Türkçe çıktı + canlı web araması
pnpm generate -- --idea "..." --demo --locale tr --web-search --search-provider auto

# BYOK + hedef runtime
pnpm generate -- --idea "..." --api-key sk-... --model gpt-4o-mini \
  --package-manager npm --test-runner jest

# Sadece önizleme (ZIP yazmaz)
pnpm generate -- --json examples/architecture.json --preview
>>>>>>> backup/pre-edges-merge
```

Four tools are exposed over stdio. `pnpm mcp` starts the server directly with `tsx`; no
build step is needed, and a test performs the real `initialize` + `tools/list` handshake
through `pnpm mcp` so an automated scanner sees the same tool surface. Configuration
examples for Claude Code, Cursor, OpenCode and Freebuff: [`docs/reference/mcp.md`](docs/reference/mcp.md)
and [`docs/clients/`](docs/clients/README.md).

Tool inputs are validated with strict zod schemas; reverse paths must fall inside
`REVERSE_ROOTS` (default: the current directory), forbidden directories are rejected,
output paths stay under the working directory or temp dir, calls time out, and failures
are returned with masked messages (`packages/mcp/src/security.ts`).

## Web search

An optional search layer runs before `ideaToState`. With provider `auto` it uses
`TAVILY_API_KEY` or `BRAVE_API_KEY` when present, otherwise the keyless DuckDuckGo
instant-answer API. Results are added to the prompt as a context block capped at 4,000
characters. CLI `--web-search --search-provider <auto|tavily|brave|duckduckgo>`, body field
`webSearch: true`, and the `architect_generate` / `architect_preview` MCP tools.

## Language support (i18n)

The single source is `packages/core/src/i18n/locales/en.ts`; other languages are compiled
with `MessageKey` parity. The `Accept-Language` header, the body `locale` field and the CLI
`--locale` flag all use the same catalog. Missing translations fall back to English and
placeholders are preserved.

## Workspace layout

```mermaid
flowchart LR
    app["app<br/>pipeline · server · CLI"]
    mcp["mcp<br/>stdio tools"]
    packager["packager<br/>ZIP · metrics"]
    validators["validators<br/>checks · self-heal"]
    generators["generators<br/>contracts · docs"]
    core["core<br/>state · i18n · tokens"]
    reverse["reverse<br/>repoToState · REA"]
    sandbox["sandbox<br/>drivers"]
    nxplugin["nx-plugin<br/>generators"]

    app --> core
    app --> packager
    app --> reverse
    app --> sandbox
    app --> generators
    app --> validators
    mcp --> core
    mcp --> packager
    mcp --> reverse
    packager --> core
    packager --> generators
    packager --> validators
    generators --> core
    validators --> core
    reverse --> core
```

| Project | Role |
|---|---|
| `core` | state, diff, i18n, tokenizer, metrics, task packets |
| `generators` | OpenAPI / Prisma / AsyncAPI / Mermaid / document generators |
| `validators` | deterministic validation + self-heal |
| `packager` | stream ZIP, metrics, manifest, OpenCode agents |
| `app` | pipeline, chat, web search, HTTP server, CLI |
| `reverse` | `repoToState` + morluto/rea bridge |
| `sandbox` | multi-sandbox drivers |
| `mcp` | MCP tools + stdio server |
| `nx-plugin` | local Nx generators |

Every package has its own `project.json` (`typecheck`, plus `test` where applicable) and
`tsconfig.json`; shared compiler settings live in `tsconfig.base.json`.

```bash
pnpm test                      # nx run-many -t test (cached)
pnpm typecheck                 # nx run-many -t typecheck
pnpm build                     # typecheck + test
pnpm affected                  # nx affected -t typecheck test (defaultBase: main)
pnpm nx graph --host 127.0.0.1 --port 4211   # live project graph
pnpm nx graph --file=graph.html              # static graph output
pnpm nx show projects          # project list
pnpm nx run app:dev            # a single project target
```

`nx.json` sets `useDaemonProcess: false` (CI/container friendly), `analytics: false` and
`cache: true` for the `test`/`typecheck` targets. Task output lives under `.nx/`, which is
not committed. Because packages import each other by relative path
(`../../core/src/state`), Nx does not infer the edges itself; real dependencies are declared
in each `project.json` under `implicitDependencies`, and the diagram above mirrors them.

### Local Nx generator

`packages/nx-plugin` is an Nx plugin named `@architect-studio/workspace-plugin`
(`generators.json` + a path mapping in `tsconfig.base.json`). It scaffolds a new library
package with the repo's conventions (project.json targets, tsconfig, source, Vitest suite):

```bash
pnpm nx g @architect-studio/workspace-plugin:package order-flow \
  --description="Order flow orchestration"

pnpm nx g @architect-studio/workspace-plugin:package order-flow --dry-run  # no files written
```

Generated files: `packages/<name>/project.json`, `packages/<name>/tsconfig.json`,
`packages/<name>/src/index.ts`, `packages/<name>/tests/<name>.test.ts`. Invalid names (not
kebab-case) and existing package names are rejected.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `HOST` | `127.0.0.1` | Bind address; a network bind with empty `REVERSE_ROOTS` warns and disables reverse |
| `PORT` | `3000` | HTTP port |
| `ARCHITECT_DB` | unset (memory) / `.architect/architect.db` for `pnpm dev` / `pnpm start` | SQLite file for projects and revisions |
| `ARCHITECT_CACHE_DIR` | `.architect/cache` | Reverse cache directory |
| `REVERSE_CACHE` | enabled | `0` disables the reverse cache |
| `REVERSE_ROOTS` | empty | Colon-separated allowlist for `/api/reverse` |
| `REVERSE_CONCURRENCY` | `2` | Parallel reverse jobs; extras wait in a FIFO queue |
| `REVERSE_QUEUE_TIMEOUT_MS` | `30000` | Queue budget before `429 reverse_busy` |
| `REVERSE_TIMEOUT_MS` | `120000` | Job budget before `504 reverse_timeout`, also passed to `rea` |
| `RATE_LIMIT_PER_MIN` | `120` | Per-IP write budget |
| `ARCHITECT_REA_BIN` | auto-detected | Explicit `rea` launcher path |
| `TAVILY_API_KEY`, `BRAVE_API_KEY` | unset | Web search providers (`auto` falls back to DuckDuckGo) |
| `REPRODUCIBLE` | unset | `1` zeros the duration metric for stable hashes |
| `UPDATE_CORPUS` | unset | `1` refreshes the packager golden snapshot in tests |

### `/api/reverse` security boundaries

```mermaid
flowchart TD
    Q["POST /api/reverse { path }"] --> H{"HOST on loopback?"}
    H -- no --> R0{"REVERSE_ROOTS empty?"}
    R0 -- yes --> X["403 reverse_disabled"]
    R0 -- no --> P
    H -- yes --> P["resolve + realpath"]
    P --> A{"inside an allowed root?<br/>(empty list = any)"}
    A -- no --> X4["400 path_not_allowed"]
    A -- yes --> C{"concurrency slot free?"}
    C -- no --> Q1["queue up to REVERSE_QUEUE_TIMEOUT_MS"] --> C
    C -- yes --> J["run job (REVERSE_TIMEOUT_MS)"] --> OK["200 ArchState"]
```

Path resolution uses `path.resolve` + `fs.realpath`: `..` segments are normalized and
symlinks are resolved before comparison, so a symlink inside an allowed root that points
outside is rejected. The resolved path of a rejected target is never returned to the
client. Leaving `REVERSE_ROOTS` empty keeps local use backward compatible (any readable
path), but that combination **closes** once `HOST` leaves loopback: an unauthenticated
endpoint must not read the file system without bounds.

## Deterministic package

ZIP entries are written with a fixed timestamp (`1980-01-01T00:00:00Z`), fixed ordering and
mode `0o644`; `zip.sha256` is computed from the archive bytes and returned in the
`X-Package-SHA256` header. The duration metric in `metrics.json` is zeroed with
`REPRODUCIBLE=1` (or `--reproducible` on the CLI), so two runs produce the same hash:

```bash
pnpm architect --json state.json --out package.zip --reproducible
pnpm architect --reverse . --out package.zip --reproducible
```

## Security posture

```mermaid
flowchart LR
    subgraph Trusted
        L["Local operator<br/>CLI + API on 127.0.0.1"]
    end
    subgraph Bounded
        RR["/api/reverse<br/>roots · queue · timeout"]
        SB["sandbox<br/>temp cwd · safe env · argv only"]
        RL["write endpoints<br/>per-IP budget · 256 KB body"]
    end
    subgraph Untrusted
        T["Repository contents<br/>LLM output · search results"]
    end
    L --> RL --> RR
    L --> SB
    T --> RR
    T --> SB
```

- **Dependencies:** `zod@4.6.7` (patched for GHSA-mrhx-c7xc-m3w5 / CVE-2023-54404) and
  `vitest@5.1.2` (patched for GHSA-82fw-gwwq-j7x9) are pinned; both are the first patched
  lines, so `pnpm audit` no longer reports them.
- **Sandbox execution:** `packages/sandbox` runs commands through `spawn(file, args, {
  shell: false })` only. Arguments are validated as strings, so metacharacters in a command
  name are treated literally instead of being handed to a shell (covered by a test).
- **MCP entry:** `pnpm mcp` starts the stdio server directly with `tsx`; no build step is
  needed, and the handshake is covered by a test.
- **No secrets on disk:** BYOK keys live in the request body only; the generated package
  contains no key material, and sandbox children never inherit API keys.
- **Static analysis:** Semgrep OSS (`.github/workflows/semgrep.yml`) runs `p/default`,
  `p/typescript` and `p/owasp-top-ten` with `--error` on pull requests, on pushes to
  `main` and weekly. It uses the pinned `semgrep/semgrep:1.188.0` image in tokenless OSS
  mode: no Semgrep account, no upload, no secret. `.semgrepignore` skips build output,
  fixtures and documentation examples. CodeQL stays as the weekly deep scan.

## Tests

```bash
pnpm test        # nx run-many -t test — 358 tests, 45 files, 8 packages
pnpm typecheck   # nx run-many -t typecheck — 9 projects
pnpm build       # typecheck + test
```

| Package | Tests |
|---|---|
| core | 47 |
| generators | 10 |
| validators | 12 |
| packager | 53 |
| app | 177 |
| reverse | 26 |
| sandbox | 12 |
| mcp | 21 |

Coverage: core/state/diff/task-packet, 8-language i18n, generators, validators, packager,
stream ZIP memory profile, a 54-node stress run + fuzz + concurrent downloads, the HTTP API,
reverse engineering (REA envelope + fake CLI), chat intents, sandbox drivers, web search,
MCP tools and the projects CLI. Contract tests (`packages/app/tests/contract.test.ts`)
validate every endpoint against `packages/app/src/contract.ts` and bind the ZIP headers.
Security tests cover the MCP path allowlists, output confinement and timeouts; fuzz and
concurrency tests cover the chat engine, validators and parallel previews. Store tests
cover the file/memory modes and two worker processes writing one database. Every README
Mermaid block is parsed through the real renderer under jsdom by
`packages/app/tests/readme-diagrams.test.ts`.

### Module boundaries

Packages are imported only through their public entry point
(`@architect-studio/core`, `…/generators`, `…/packager`, `…/validators`, `…/reverse`,
`…/sandbox`, `…/sandbox/types`): `tsconfig.base.json` maps each name to
`packages/<pkg>/src/index.ts` and
`vitest.config.ts` mirrors the mapping for tests. `implicitDependencies` is gone from every
`project.json`. `packages/app/tests/module-boundaries.test.ts` enforces three rules without
an eslint dependency: no deep import (`@architect-studio/core/src/diff` fails), no relative
cross-package import (`../../core/src/…` fails), and no application importing a
`type:tooling` package.

### Eval harness

`pnpm eval` replays committed model recordings without an API key, so CI measures quality
deterministically:

```bash
pnpm eval            # replay examples/evals/recordings/*.json (default)
pnpm eval --record < cases.json   # BYOK: cases on stdin, recordings printed to stdout
pnpm eval --dir examples/evals
```

Each case in `examples/evals/*.json` declares `id`, `idea` and expectations (`minNodes`,
`minEntities`, `minDecisions`). The report lists pass/fail per case plus valid-state rate,
fallback rate (a recording identical to the deterministic engine's output) and average
tokens per state. A missing recording is a hard error, never a skipped case. `--record` takes
case objects as a JSON array on stdin and prints one `{"id","state"}` recording per line to
stdout; the operator writes those into `recordings/`, so the command itself reads no case file
and saves no model answer. The same run is available as the `app:eval` Nx target.

Golden corpus: `examples/corpus/*.json` holds eleven architecture states (single node, 54
nodes, with and without entities, every edge protocol, a legacy state with no `version`
field that migration upgrades, tr/ja/zh titles). `packages/packager/tests/corpus.test.ts`
packages each one reproducibly and compares the file list, every file's SHA-256 and the
numeric metrics against `packages/packager/tests/__snapshots__/corpus.json`. Refresh
intentionally with `UPDATE_CORPUS=1 pnpm nx run packager:test` and commit the snapshot next
to the change that caused it.

## Docker

```bash
docker build -t architect-studio .
docker run --rm -p 3000:3000 -v "$PWD:/workspace" architect-studio
```

```mermaid
flowchart LR
    Host["Host :3000"] --> C["container<br/>HOST=0.0.0.0"]
    C -->|REVERSE_ROOTS=/workspace| V["mounted workspace only"]
    C -. blocked .-> FS["container file system"]
```

**The image defaults are safe:** `HOST=0.0.0.0` (so the published port is reachable) and
`REVERSE_ROOTS=/workspace`. `/api/reverse` can read only the mounted workspace, so pass
`path: "/workspace/<repo>"` in the request. To widen it, extend `REVERSE_ROOTS`; emptying it
with `-e REVERSE_ROOTS=` makes the server reject reverse with `403 reverse_disabled` because
`HOST` is outside loopback.

`.env.example` keeps the `HOST` line **commented out**, so `docker run --env-file
.env.example` does not force the container onto loopback. Pass a different address/port
explicitly: `-e HOST=0.0.0.0 -e PORT=8080`. A healthcheck is defined against `/api/health`.
Sandbox containers need the Docker/Podman socket passed into the container; `temp-dir` and
`bwrap` do not.

## CI

`.github/workflows/ci.yml`: `typecheck`, `test` and a Docker image build on `.nvmrc`
(Node 24.22.1), installed with `pnpm install --frozen-lockfile`.

## Versioning policy

The version has **one source of truth**: `package.json` → `version`. Everything else is a
projection of it, and the README is updated *from* the code — never the other way around:

| Location | Value | Rule |
|---|---|---|
| `package.json` → `version` | `2.5.0` | Source of truth |
| `packages/app/src/server.ts` → `APP_VERSION` | `2.5.0` | Served by `/`, `/api/health`, `/api/version` |
| `packages/mcp/src/index.ts` → `MCP_SERVER_VERSION` | `2.5.0` | Reported in the MCP handshake |
| This README title, badge and [Tests](#tests) table | follows the code | No independent number |
| `packages/*/package.json` | `0.1.0` (`nx-plugin` `0.0.0`) | Private workspace packages; never published, never the release number |

Internal packages stay at `0.1.0` on purpose: they are consumed by relative path, are
`private: true` and are not published, so bumping them would only create a second version
axis to keep in sync. Test counts, Node versions and dependency versions in this README
come from the same policy: they are copied from a real run
(`pnpm typecheck && pnpm test`) and from `package.json`/`.nvmrc`. When they disagree with
the code, the README is wrong — fix the README in the same change.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `rea.engine: "static"` although `rea` is installed | Node outside `^22.23.4 \|\| ^24.22.1 \|\| >=26.12.1` | `pnpm exec node -v`; run through `pnpm` so `devEngines.runtime` applies, or `nvm use` |
| `GET /api/projects` returns `mode: "memory"` | No `ARCHITECT_DB` (library/tests default) | Start with `pnpm start` or set `ARCHITECT_DB` |
| Store flips to memory unexpectedly | The database path is not writable | Check the directory permissions; an unopenable path deliberately falls back |
| `403 reverse_disabled` | Server bound off loopback with an empty `REVERSE_ROOTS` | Set `REVERSE_ROOTS`, or bind `127.0.0.1` |
| `429 reverse_busy` | All `REVERSE_CONCURRENCY` slots busy and the queue timed out | Raise the concurrency or the queue budget |
| `504 reverse_timeout` | A large tree exceeded `REVERSE_TIMEOUT_MS` | Lower `maxFiles`/`maxDepth`, or raise the budget |
| ZIP hash differs between runs | The duration metric is included | Add `--reproducible` / `REPRODUCIBLE=1` |
| `pnpm mcp` exits immediately | stdio client closed the stream, or a stale build was invoked | Run `pnpm mcp` directly; the server needs no build |
| `npm run <script>` fails with `EBADDEVENGINES` | npm validates `devEngines.runtime`, whose `onFail: "download"` is pnpm-only | Use `npm run --force <script>`, or switch to pnpm for the pinned runtime |
| `npm install` created `package-lock.json` | npm always writes its own lockfile | Do not commit it; CI and releases use `pnpm-lock.yaml` |
| Sandbox driver "not installed" | `bwrap`/`podman`/`docker`/`firejail` missing | Use `--sandbox temp-dir`, or enable `fallback` |
| `ExperimentalWarning: SQLite is an experimental feature` | `node:sqlite` prints it at runtime | Expected; it is the reason no native dependency is needed |

## Deliberate limits

- **Local mode is single-user by design.** Without `OAUTH_ISSUER_URL` every request
  resolves to one local user on the `pro` plan (`packages/app/src/auth.ts`), so there is no
  sign-in and project history is not separated per person. Setting the OAuth variables —
  which the production guard requires — turns on OAuth 2.1 and `arch_live_*` API keys, and
  with `DATABASE_URL` each user's projects, usage and plan live in their own Postgres rows.
- **One application process per database.** Local persistence is a SQLite file (WAL, safe
  for several writer processes); hosted persistence is Postgres with Drizzle migrations,
  applied by `pnpm db:migrate` or at boot with `ARCHITECT_MIGRATE=1`. There is no
  clustering or leader election: run one server instance per database behind a proxy.
- **Hosted downloads need object storage.** With `S3_BUCKET` a package is uploaded under a
  content-addressed key and returned as a presigned URL; without it the ZIP is written to a
  local path and no download link is produced.
- **Billing is Polar and opt-in.** `POLAR_WEBHOOK_SECRET` registers the webhook route and
  `POLAR_ACCESS_TOKEN` turns on metering; without them quotas still apply from local
  `usage_events`, but no subscription state is received and nothing is reported outward.
- **No bundled UI:** the repository ships the MCP server, HTTP API and CLI only;
  `GET /` returns the API welcome JSON with its route list.
- Task text is templated per node kind; the LLM only produces the state.
- Acceptance criteria are generated, not executed against the target codebase.
- The sandbox isolates command execution; `podman`/`docker` images must already be pulled.
- Web search falls back to keyless DuckDuckGo in `auto` mode; result quality depends on the
  provider.
- The `rea` CLI requires Node `^22.23.4 || ^24.22.1 || >=26.12.1`; on older Node the bridge
  falls back to the built-in analyzer (`rea.engine: "static"`).
- The installed CLI is a single esbuild bundle of the same pipeline; it is built by
  `pnpm build:cli` and checked by `pnpm check:npx`, which runs the real `archstudio` bin from
  `packages/cli`.

## Package contents

- `ARCHITECTURE.md` (components + domain model + diagram), `WHITEPAPER.md`, `AGENTS.md`, `.cursorrules`
- `adr/ADR-*.md`
- `TASKS.md` and `tasks/T-*.md` (self-contained task packets)
- `.opencode/agents/{implementer,validator,reviewer}.md`
- `openapi.yaml`, `asyncapi.yaml`, `prisma/schema.prisma`, `diagram.mmd`
- `metrics.json`, `MANIFEST.md`

## Memory profile

The ZIP is produced by piping `JSZip.generateNodeStream` output into a Node `PassThrough`;
the size is measured by a `Writable` that counts without keeping the archive in memory.
`build-package` computes the token metric file by file (it never joins all artifacts into
one string). `packages/packager/tests/memory.test.ts` profiles a 24 MB, incompressible
package in a separate process with `--expose-gc`: live heap stays below half the payload and
no single chunk exceeds 4 MB.

## Metrics

Token counts use a real BPE tokenizer (`gpt-tokenizer`).

| Metric | Target |
|---|---|
| `packet_prompt_tokens_p95` | ≤ 1500 |
| `packet_prompt_tokens_max` | ≤ 2500 |
| `context_slice_ratio` | ≤ 0.10 |
| `duplicate_context_ratio` | ≤ 0.05 |
| `files_per_task` | ≤ 5 |
| `dependency_depth` | ≤ 4 |
| `parallel_groups` | ≥ min(3, node count − 1) |
| `subagent_steps` | ≤ 8 |
| `contract_coverage` | 100% |
| `acceptance_coverage` | 100% |
| `validator_pass_rate` | 100% |
| `deterministic_checks` | ≥ 10 |
| `self_heal_rounds` | ≤ 2 |
| `unresolved_refs` | 0 |
| `deterministic_coverage` | ≥ 90% |
| `index_tokens` | ≤ 800 |
| `package_size_kb` | ≤ 500 |
| `state_to_package_ms` | < 10000 |

## Documentation and design

<<<<<<< HEAD
| Resource | What it covers |
|---|---|
| [`docs/`](docs/README.md) | the full documentation map |
| [`docs/architecture.md`](docs/architecture.md) | components, request lifecycle, multi-tenant data path |
| [`docs/reference/state-versioning.md`](docs/reference/state-versioning.md) | `ArchState` version contract and migration |
| [`docs/reference/mcp.md`](docs/reference/mcp.md) | MCP tools, transports and `payment_required` |
| [`docs/plan/project-summary.md`](docs/plan/project-summary.md) | developer handover notes |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | setup, checks and adding packages |
| [`docs/superpowers/specs/2026-11-22-agent-package-design.md`](docs/superpowers/specs/2026-11-22-agent-package-design.md) | original design spec |
| [`docs/superpowers/plans/2026-11-22-usable-mvp.md`](docs/superpowers/plans/2026-11-22-usable-mvp.md) | original MVP plan |

## License

Apache License 2.0 — see [`LICENSE`](LICENSE). Copyright 2026 Architect Studio
contributors. The license grants a patent license (section 3) and requires modified files to
carry prominent change notices (section 4b).
=======
```bash
pnpm test        # nx run-many -t test — 151 test, 17 dosya, 8 paket
pnpm typecheck   # nx run-many -t typecheck — 9 proje
pnpm build       # typecheck + test
```

Kapsam: core/state/diff/task-packet, 8 dilli i18n, generator'lar, doğrulayıcılar, packager,
stream ZIP bellek profili, 54 düğümlü stres + fuzz + eşzamanlı indirme, HTTP API, tersine
mühendislik (REA zarfı + sahte CLI), sohbet niyetleri, sandbox sürücüleri, web arama ve MCP
araçları. `nx-plugin` generator'ı `nx g ... --dry-run` ve gerçek üretim + `tsc`/Vitest ile
elle doğrulanır.

## Docker

```bash
docker build -t architect-studio .
docker run --rm -p 3000:3000 --env-file .env.example architect-studio
```

`/api/health` üzerinden healthcheck tanımlıdır. Sandbox konteynerleri için Docker/Podman
soketinin konteynere verilmesi gerekir; `temp-dir` ve `bwrap` bu gereksinimi duymaz.

## CI

`.github/workflows/ci.yml`: pnpm + Node 22 ile `typecheck`, `test` ve Docker image build.

## Bilinçli sınırlar

- Kimlik doğrulama, kullanıcı/oturum ve kalıcılık yoktur; sunucu tek süreç ve in-memory'dir.
- **Arayüz kodü yoktur:** `web/*` silindi, yerine `FRONTEND_SPEC.md` sözleşmesi geçti;
  `GET /` bu depoda `500` döner, tüm `/api/*` uçları çalışır.
- Görev metinleri node türüne göre şablonlanır; LLM yalnızca state üretir.
- Kabul kriterleri üretilir, hedef kod tabanında çalıştırılmaz.
- Sandbox, komut çalıştırma izolasyonu sağlar; `podman`/`docker` imajının önceden
  çekilmiş olması gerekir.
- Tarayıcı E2E (Playwright) yoktur; indirme akışı HTTP seviyesinde test edilir.
- Web araması `auto` modunda anahtarsız DuckDuckGo'ya düşer; sonuç kalitesi sağlayıcıya bağlıdır.
- `rea` CLI'ı Node `^22.23.4 || ^24.22.1 || >=26.12.1` ister; daha eski Node'da köprü
  yerleşik analizöre düşer (`rea.engine: "static"`).

## Tasarım ve plan

- `FRONTEND_SPEC.md` — Studio arayüzü sözleşmesi (ekranlar, tasarım sistemi, API, hata durumları)
- `docs/superpowers/specs/2026-11-22-agent-package-design.md`
- `docs/superpowers/plans/2026-11-22-usable-mvp.md`
- `docs/mcp.md` — MCP araçları ve istemci yapılandırmaları
- `PROJECT-SUMMARY.md` — geliştirici devir notu
>>>>>>> backup/pre-edges-merge
