# Tutarsızlık raporu

- Kapsam: **tam depo** (219 kaynak + tüm belgeler).
- Üretim tarihi: 2026-12-15.
- Kesin çelişki: **0** · Uyarı: **1** · Bilgi: **34**.

Kaynak gerçek: `package.json`, `packages/billing/src/*`, `packages/app/src/config.ts`, `packages/app/src/server.ts`, `.env.example`, `render.yaml`. Belge ve hukuk metinleri bunlarla karşılaştırıldı.

## Kesin çelişkiler

Yok.

## Uyarılar

| Dosya | Satır | Bulgu |
|---|---|---|
| `packages/app/src/logger.ts` | 16 | Kod LOG_LEVEL değişkenini okuyor; .env.example ve ortam tablosunda yok (isteğe bağlı). |

## Bilgi

| Dosya | Satır | Not |
|---|---|---|
| `archive/legal/archive/README.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/archive/README.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/dpa.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/dpa.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/dpa.tr.md` | 66 | Metin veri indirme/taşınabilirlik vaat ediyor; kodda dışa aktarma ucu ya da işlevi yok. |
| `archive/legal/explicit-consent.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/explicit-consent.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/pre-contract-information.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 8 satır (3, 18, 19, 20, 21, 22, …). |
| `archive/legal/pre-contract-information.en.md` | 38 | Metin kredi bakiyesi olmadığını söylüyor; kodda kredi defteri var. |
| `archive/legal/pre-contract-information.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 8 satır (3, 18, 19, 20, 21, 22, …). |
| `archive/legal/pre-contract-information.tr.md` | 38 | Metin kredi bakiyesi olmadığını söylüyor; kodda kredi defteri var. |
| `archive/legal/privacy-notice.en.md` | 1 | TR/EN bölüm yapısı uyuşmuyor: TR 15 başlık (1,2,3,4,5,6,7,8,9,10,11,12,13,14,15), EN 16 (1,2,3,4,5,6,7,8,9,10,11,12,13,14,15); EN fazladan: About text conventions in this file. |
| `archive/legal/privacy-notice.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 11 satır (3, 27, 28, 29, 32, 33, …). |
| `archive/legal/privacy-notice.en.md` | 113 | Metin saklama süreleri tablosu veriyor; kodda bu süreleri uygulayan temizleme/saklama kodu yok. |
| `archive/legal/privacy-notice.en.md` | 118 | Metin hesap silmeyi vaat ediyor; kodda hesap silme ucu ya da işlevi yok. |
| `archive/legal/privacy-notice.en.md` | 150 | Metin hesap silmeyi vaat ediyor; kodda hesap silme ucu ya da işlevi yok. |
| `archive/legal/privacy-notice.en.md` | 174 | Metin veri indirme/taşınabilirlik vaat ediyor; kodda dışa aktarma ucu ya da işlevi yok. |
| `archive/legal/privacy-notice.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 11 satır (3, 23, 24, 25, 28, 29, …). |
| `archive/legal/privacy-notice.tr.md` | 109 | Metin saklama süreleri tablosu veriyor; kodda bu süreleri uygulayan temizleme/saklama kodu yok. |
| `archive/legal/privacy-notice.tr.md` | 116 | Metin hesap silmeyi vaat ediyor; kodda hesap silme ucu ya da işlevi yok. |
| `archive/legal/privacy-notice.tr.md` | 180 | Metin veri indirme/taşınabilirlik vaat ediyor; kodda dışa aktarma ucu ya da işlevi yok. |
| `archive/legal/README.md` | 1 | Hukuk metinleri arşivde (`archive/legal`); şu an yayında değil, hukuk metinleri ürün oturunca yeniden yazılacak. |
| `archive/legal/sub-processors.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 7 satır (3, 13, 15, 16, 17, 18, …). |
| `archive/legal/sub-processors.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 7 satır (3, 13, 15, 16, 17, 18, …). |
| `archive/legal/terms-of-service.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 6 satır (3, 18, 19, 20, 21, 34). |
| `archive/legal/terms-of-service.en.md` | 36 | Metin kredi bakiyesi olmadığını söylüyor; kodda kredi defteri var. |
| `archive/legal/terms-of-service.en.md` | 172 | Metin hesap silmeyi vaat ediyor; kodda hesap silme ucu ya da işlevi yok. |
| `archive/legal/terms-of-service.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 6 satır (3, 18, 19, 20, 21, 34). |
| `archive/legal/terms-of-service.tr.md` | 35 | Metin kredi bakiyesi olmadığını söylüyor; kodda kredi defteri var. |
| `archive/legal/terms-of-service.tr.md` | 169 | Metin hesap silmeyi vaat ediyor; kodda hesap silme ucu ya da işlevi yok. |
| `archive/legal/third-party-licenses.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/third-party-licenses.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/withdrawal-form.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `archive/legal/withdrawal-form.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
