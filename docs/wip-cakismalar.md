# Yarım iş toplama: çakışma kaydı

Bu dal (`wip/toplu`) `origin/main` (`bb4c221`) üzerine kuruldu. Aşağıdaki yerel dallar sırayla birleştirildi. Ortak kural: bir dosya o dalın kendi commit'lerinde değişmişse dalın sürümü alındı; değişmemişse `origin/main` sürümü korundu.

## Birleşen dallar

| Dal | Sonuç |
|---|---|
| `backup/pre-edges-merge` | Birleşti, 14 çakışma çözüldü |
| `s2/tenant-isolation-backup` | Çakışmasız birleşti |
| `wip/p04-paid-path` | Çakışmasız birleşti |
| `wip/p07-credits` | Birleşti, 1 çakışma |
| `wip/p010-canvas-ui` | Birleşti, 1 çakışma |
| `wip/s3-prompt-injection` | Birleşti, 1 çakışma |
| `wip/s4-sandbox-limits` | Birleşti, 1 çakışma |

Toplam: 7 dal, 18 çakışma, atlanan dal yok.

## Çakışma listesi

### `backup/pre-edges-merge`

| Dosya | Seçilen taraf | Neden |
|---|---|---|
| `.gitignore` | `origin/main` | Dal sürümü daha eski, 7 satır eksik |
| `PROJECT-SUMMARY.md` | `origin/main` (dosya silinmiş) | Dal sürümü 286 satır. `main` bu dosyayı sonradan kaldırmış, kaldırma korundu |
| `README.md` | `origin/main` | Dal sürümü 962 satır eksik |
| `package.json` | `origin/main` | Dal sürümü 2.1.0. `main` 2.5.0 ve bağımlılıklar daha yeni |
| `packages/app/project.json` | `origin/main` + dalın `implicitDependencies` bloğu | Dal sürümü yalnızca bu bloğu ekliyor ama `main`'in `eval` hedefini düşürüyordu. Blok elle eklendi |
| `packages/app/src/chat.ts` | `origin/main` | Dal sürümünde 108 satır eksik |
| `packages/app/tests/server.test.ts` | `origin/main` | Dal sürümünde 135 satır eksik |
| `packages/generators/project.json` | Dal sürümü | Dal yalnızca `implicitDependencies` ekliyor, başka fark yok |
| `packages/mcp/project.json` | Dal sürümü | Dal yalnızca `implicitDependencies` ekliyor |
| `packages/packager/project.json` | Dal sürümü | Dal yalnızca `implicitDependencies` ekliyor |
| `packages/reverse/project.json` | Dal sürümü | Dal yalnızca `implicitDependencies` ekliyor |
| `pnpm-lock.yaml` | `origin/main` | Dal sürümü 128 commit eski, elle birleştirilemez |
| `pnpm-workspace.yaml` | `origin/main` | Dal sürümünde `overrides` ve `allowBuilds` kayıtları eksik |
| `tsconfig.base.json` | `origin/main` | Dal sürümünde 12 satır yol eşlemesi eksik |

Dalın yalnızca kendisinde olan dosyalar (ör. `FRONTEND_SPEC.md`, `web/`) çakışmasız eklendi.

### `wip/p07-credits`, `wip/p010-canvas-ui`, `wip/s3-prompt-injection`, `wip/s4-sandbox-limits`

| Dosya | Seçilen taraf | Neden |
|---|---|---|
| `STATE.md` | Dal sürümü | Dosya her dalın kendi ilerleme notu. Dördü de `STATE.md` içinde kendi durumunu yazmış |

Not: `STATE.md` dört dalda da çakıştı. Son birleşen dalın (`wip/s4-sandbox-limits`) sürümü kaldı. Diğer üç dalın `STATE.md` notu bu dalda görünmez; kendi dallarında duruyor.

## Commit'lenmemiş iş

`~/.freebuff/worktrees/f2e575e6/architect-studio` worktree'sinden şu dosyalar aynı yollarla kopyalandı:

- `.gitignore`
- `package.json`
- `pnpm-lock.yaml`
- `packages/app/src/cli.ts`
- `packages/app/src/cli-entry.ts`
- `packages/cli/`
- `scripts/build-cli.mjs`
- `scripts/check-npx.mjs`

Kaynak worktree'de hiçbir dosya silinmedi veya değiştirilmedi.

## Durum

Bu dal yarım işlerin toplandığı yerdir. `node_modules` kurulmadı, test/lint/typecheck çalıştırılmadı. Dalın yeşil olması beklenmiyor.
