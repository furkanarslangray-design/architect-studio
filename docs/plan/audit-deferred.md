# Denetim ertelemeleri (2026-12-27 → 2026-12-30)

`docs/audit/2026-12-27-denetim.md` turunda kapatılmayan işler; 2026-12-29 ve 2026-12-30
turlarında güncellendi. Kapananlar açık listesinden çıkarılır, kalanlar gerekçesiyle kalır.

## Açık işler

1. **`server.ts` uç gruplarını bölme — açık.**
   - `canvas-page.ts` (CSS `canvas-styles.ts`, betik `canvas-script.ts`),
     reverse yanıt/SSE yardımcıları `reverse-jobs-http.ts` ve `rea` yardımcıları ayrı
     dosyalara çıkarıldı. `server.ts` içindeki kalan uç grupları (giriş/oturum,
     projeler/tuval, üretim, plan/kota, ayarlar) hâlâ `createServer` kapanışı içinde.
   - Uçlar aynı closure'daki store/servisleri paylaşıyor; tam bölme bağımlılık enjeksiyonu
     refaktörüyle ayrı bir tur ister. Davranış değiştirmeden 2 denemede bitirilemedi.

2. **AWS SDK / Smithy tip uyumsuzluğu — açık (2026-12-29).**
   - `packages/cloud/src/index.ts:186` satırında `S3Client`, `@smithy`'nin `Client` tipine
     atanamıyor; bu yüzden `dependabot/npm_and_yarn/npm-minor-and-patch-3a5505f4a3` PR'ı
     (#51) Node 22, Node 24 ve verify adımlarında typecheck'te düşüyor.
   - `@aws-sdk/client-s3`, `s3-request-presigner` ve `@smithy/*` paketlerinin aynı sürüm
     hizasına getirilmesi gerekiyor. Düzeltme ayrı bir iş; o zamana kadar PR merge
     edilmemeli. `mermaid` 13 (#52) ayrı karar bekliyor.

Yeni ertelenen işler bu dosyaya tarih başlığıyla eklenir.

## Kapananlar (özet)

- `canvas-script.ts` yardımcıları artık `canvas-tools.ts` fonksiyonlarının `toString()`
  kopyası; elle kopya kaldırıldı.
- CSP `style-src` yalnız `'self'` + istek başına nonce; sayfalardaki 46 satır içi stil
  `layout-utilities.ts` sınıflarına çevrildi.
- `rea.ts`; türler (`rea-types.ts`), bulgu üreteci (`rea-findings.ts`) ve çıktı
  normalizasyonu (`rea-output.ts`) olarak bölündü; dışa aktarım aynı.
- Kalıcı reverse kuyruğu sunucuya bağlandı: Postgres modunda `POST /api/reverse/jobs`
  `reverse_jobs` kuyruğuna yazar ve `packages/app/src/job-worker.ts` worker'ı işi alır;
  bellek modu süreç içi koşucuda kalır (`packages/app/tests/reverse-jobs-queue.test.ts`).
- Playwright/axe erişilebilirlik taraması (`pnpm a11y`) eklendi ve bilinen ihlaller
  kapatıldı; tarayıcı olmayan CI ortamında test atlanır.
