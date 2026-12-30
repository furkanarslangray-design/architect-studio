# Beyaz etiket kurulumu (Türkçe)

Tek müşteri, tek sunucu için tek seferlik kurulum. Docker, alan adı ve
S3 uyumlu bir kova gerekir. Depo kökündeki `LICENSE` ve `NOTICE` korunmalıdır.

1. **Marka.** `brand/brand.json` dosyasını düzenleyin (ad, sayfa başlığı, logo harfi,
   renkler, alan adı, destek e-postası, e-posta gönderici adı ve doküman başlığı).
   `node scripts/brand.mjs` ve `node scripts/brand-leak.mjs` çalıştırın; sayfalarda, e-posta
   şablonlarında, doküman derleyicisinde ve derlenmiş sitede eski ad kalmadığını doğrular.
   Bu commit'ten imajınızı üretin ve doküman sitesini yeniden yayınlayın;
   `legal.license` `Apache-2.0` kalmalıdır.
2. **Ayar.** `deploy/whitelabel/.env.example` dosyasını `.env` olarak kopyalayın;
   güçlü `POSTGRES_PASSWORD`/`SESSION_SECRET`, OAuth/GitHub anahtarları, S3,
   `LLM_ALLOWED_HOSTS`, `PUBLIC_ORIGIN` ve `MAIL_FROM` (gönderici adresi; yalın adres,
   görünen ad olarak markanın `mailFromName` değerini alır; ya da `Ad <adres>` yazın).
3. **Başlat.** `docker compose -f deploy/whitelabel/docker-compose.yml --env-file deploy/whitelabel/.env up -d`.
   Uygulama `predeploy.mjs` ile migration'ları uygular, `127.0.0.1:3000` üzerinde
   dinler. Önüne TLS ters proxy koyun; `TRUST_PROXY=1` ve `TRUST_PROXY_HOPS=1`
   kalsın.
4. **Alan adı.** DNS'i sunucuya çevirin, TLS alın, `/api/health` ve `/canvas`
   yanıtlarını kontrol edin.
5. **Yedek.** Gece `pg_dump` + kova sürümleme/`aws s3 sync`; üç ayda bir geri
   yükleme provası (`docs/operations/deployment.md`).
6. **Güncelleme.** Yeni imaj etiketini çekin, `docker compose up -d`; migration'lar
   eklemeli. Önce DB yedeği alın; geri dönüş önceki etiketle yapılır. Marka
   değişiminden sonra `node scripts/brand.mjs --check` çalıştırın.

Sağlık ve olay adımları: [`../../docs/operations/runbook.md`](../../docs/operations/runbook.md).
Hizmet: tek seferlik kurulum + isteğe bağlı aylık bakım
([teklif taslağı](../../docs/business/whitelabel-teklif.md)).
