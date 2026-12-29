# Denetim ertelemeleri (2026-12-27 → 2026-12-29)

`docs/audit/2026-12-27-denetim.md` turunda kapatılmayan üç iş; 2026-12-29 turunda
güncellendi. Kapatılanlar listeden çıkarılır, kalanlar gerekçesiyle kalır.

## Durum

1. **Geliştirme dosyalarını bölme — kısmen kapandı.**
   - `canvas-page.ts`, `canvas-styles.ts` (CSS) ve `canvas-script.ts` (tarayıcı betiği)
     olarak bölündü; `canvas-page.ts` artık yalnız sayfa iskeletini kuruyor.
   - `server.ts` içinden reverse yanıt/SSE yardımcıları `reverse-jobs-http.ts` dosyasına
     çıkarıldı; kalan uç grupları (giriş/oturum, projeler/tuval, üretim, plan/kota, ayarlar)
     hâlâ `createServer` kapanışı içinde. Uçlar aynı closure'daki store/servisleri
     paylaştığı için tam bölme, bağımlılık enjeksiyonu refaktörüyle ayrı bir tur ister;
     davranış değiştirmeden 2 denemede bitirilemedi.
   - `packages/reverse/src/rea.ts` (1024 satır) bölünmedi; statik analiz ve normalizasyon
     yardımcıları birbirine `finding`/`readSnippet` üzerinden bağlı. Ayrı tur için duruyor.
2. **`canvas-tools` kopya mantığının tek kaynağa indirilmesi — açık.**
   - `canvas-script.ts` hâlâ `canvas-tools.ts` yardımcılarının tarayıcı kopyasını taşıyor.
   - Risk: iki kopya ayrışabilir. Tek kaynak için tarayıcı uyumlu bir `.js` modülü veya
     build adımı gerekir; bu turda yeni bağımlılık/build adımı eklenmedi.
3. **CSP `style-src` sıkılaştırması — açık.**
   - Sayfalar inline `<style>` ve `style="..."` nitelikleri kullanıyor; başlık
     `style-src 'self' 'unsafe-inline'` olarak kalıyor.
   - Risk: HTML enjeksiyonu bulunursa stil tabanlı veri sızıntısı mümkün olabilir.
   - Satır içi stiller nonce'lu bloğa/dış dosyaya taşınınca daraltılmalı; ekranlar ve
     `/api/docs` görsel olarak kontrol edilmeli.

4. **Kalıcı reverse kuyruğunun sunucuya bağlanması — açık (2026-12-29).**
   - `0011_jobs.sql`, Drizzle `reverseJobs` şeması ve `packages/db/src/job-queue.ts` hazır
     (claim/lease/heartbeat/retry+backoff/idempotency, sır temizleyen payload) ve birim
     testleri var. SSE artık `?after=` ve `Last-Event-ID` ile devam ediyor.
   - `POST /api/reverse/jobs` hâlâ süreç içi koşucuyu kullanıyor; ayrı bir worker döngüsü
     (claim → kuyruk yüküyle `repoToStateCached` → olay/heartbeat → complete/fail) ve
     Postgres'e bağlanma kablolaması ayrı tura kaldı. Bu yüzden süreç yeniden başlarsa
     uçuştaki işler kaybolur; kuyruk tablosu boş kalır.

Yeni ertelenen işler bu dosyaya tarih başlığıyla eklenir.

## Güncelleme (29 Aralık 2026, Aşama 3)

- `canvas-script.ts` yardımcıları artık `canvas-tools.ts` fonksiyonlarının `toString()` kopyası; elle kopya kaldırıldı.
- CSP `style-src` yalnız `'self'` + istek başına nonce; sayfalardaki 46 satır içi stil `layout-utilities.ts` sınıflarına çevrildi.
- `rea.ts` türler, bulgular ve çıktı normalizasyonu olarak üç dosyaya ayrıldı; dışa aktarım aynı.
- `server.ts` uç gruplara bölünmesi hâlâ açık; kapsamı ve riski büyük olduğu için ayrı işe bırakıldı.

## Borç (29 Aralık 2026): AWS SDK / Smithy tip uyumsuzluğu

`packages/cloud/src/index.ts:186` satırında `S3Client`, `@smithy`'nin `Client` tipine atanamıyor; bu yüzden `dependabot/npm_and_yarn/npm-minor-and-patch-3a5505f4a3` PR'ındaki Node 22, Node 24 ve verify adımları typecheck'te düşüyor. Sorun tek bir küçük paket uyumsuzluğu değil; `@aws-sdk/client-s3`, `s3-request-presigner` ve `@smithy/*` paketlerinin aynı sürüm hizasına getirilmesi gerekiyor. Düzeltme ayrı bir iş olarak planlanmalı; o zamana kadar bu PR merge edilmemeli.
