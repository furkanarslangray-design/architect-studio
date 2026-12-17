# Kapatılan eski dallar (2026-12-17)

Bu not, 2026-12-17'de incelenip kapatılan eski worktree ve dallardaki önemli bilgiyi
kaybetmemek için tutulur. Kodları `main`'e alınmadı: her kalemin güncel ve daha ileri
sürümü `main`'de zaten var.

| Eski dal / worktree | İçindekiler | Karar |
| --- | --- | --- |
| `archive` / `origin/archive` | `arsiv/cli-paketleme/` eski CLI paketleme kopyası ve `arsiv/ESKI-ISLER.md` eski worktree dizini | Eski kopya `packages/cli` + `scripts/build-cli.mjs` + `scripts/check-npx.mjs` ile değiştirildi; arşiv kapatıldı |
| `wip/toplu` / `origin/wip/toplu` | S2, P0.4, P0.7, P0.10, S3, S4, CLI ve logger yarım işlerinin eski birleştirmesi; `STATE.md`, `docs/wip-cakismalar.md` | Kod eski; S2/S3/S4/kredi/tuval/CLI/logger işleri `main`'de tamamlandı; çakışma kaydı tarihsel |
| `s2/tenant-isolation-backup` | `S2-STATE.md`: RLS planı, `architect_app` rolü, beş tablo | S2 `main`'de tamamlandı (`0006_tenant_isolation.sql`, `tenant-rls.test.ts`) |
| `wip/p010-canvas-ui` | `STATE.md`: henüz başlamamış canvas notu, `FRONTEND.md` sözleşmesi | Tuval `/canvas` tek sayfa olarak 2.6.0'da geldi; sunucu senkronu ayrı iş |
| `wip/p04-paid-path` | `STATE.md`: Polar test modu ve canlı ürün anahtarı bekleyen paid-path notu | Ödeme yolu hobi yayınında kapalı (`BILLING_ENABLED=false`); karar ürün kararıdır |
| `wip/p07-credits` | `STATE.md`: kredi defteri planı, rezervasyon/iade notu | Kredi defteri ve `/api/credits` 2.6.0'da eklendi; aylık kotaların yanında durur; hosted MCP eksik kısmı P0.7'de kaldı |
| `freebuff/frontend-temizleme-ve-frontend-spec-olu-turma` (yerel + uzak) | Eski frontend temizleme WIP'i ve `Plan.md` (2026-11-24, v2.1.0 üzerine 12 maddelik plan) | Eski plan ve WIP kod `main` tarafından geçersiz kılındı; `FRONTEND.md` ve mevcut plan belgeleri güncel |
| `origin/wip/logger-devam` | `DEVAM.md`: pino logger (requestId, redact, flush) için yarım iş notları | Logger çalışması `main`'de tamamlandı; not tarihsel |
| Dependabot dalları | GitHub Actions sürüm yükseltmeleri (deploy-pages 5, upload-pages-artifact 5, setup-buildx 4, codeql init) ve npm (`cross-spawn` 7.1.2, `dompurify` 3.5.1, minor/patch grubu) | Güncel sürümler `main` ve `pnpm-lock.yaml` içinde zaten var; açık fark bırakmadıkları için silindi |

Not: `pnpm-lock.yaml` ve büyük eski CLI paket yedekleri yeni sürüme taşınmadı; eski paket
sürümleri `main`'in güncel bağımlılıklarıyla uyumsuzdu. PR #28'e bu temizlikte dokunulmadı.
