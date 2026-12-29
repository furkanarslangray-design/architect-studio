# Beyaz etiket kurulum teklifi (1 sayfa taslak)

**Kapsam:** Müşteri adına tek sunucuda kendi markasıyla Architect Studio kurulumu.

| Kalem | İçerik | Ücret |
|---|---|---|
| Tek seferlik kurulum | Marka dosyası (`brand/brand.json`), logo/favicon/başlık, renkler, alan adı + TLS, Postgres/S3, migration, ilk admin ve duman testi | [Fiyat] |
| Aylık bakım (isteğe bağlı) | Güncelleme, yedek kontrolü, `/api/health` + nöbet botu (watchtower) takibi, ayda 1 saat destek | [Aylık ücret] |

**Dahil olmayanlar:** model API anahtarı ve kullanım bedeli, sunucu/alan adı/S3
faturaları, özel yazılım geliştirme, hukuki metin yazımı.

**Teslim:** `deploy/whitelabel/README.tr.md` adımları, marka sızıntı kontrolü
(`scripts/brand-leak.mjs`) ve kurulum sonrası sağlık raporu.
**Lisans:** Apache-2.0; `LICENSE` ve `NOTICE` korunur.
**Süre:** kurulum [X] iş günü; bakım aylık [Y] iş günü içinde.
**Ödeme:** kurulumun %50'si başlangıçta, %50 teslimde; bakım aylık başında.
