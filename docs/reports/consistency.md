# Tutarsızlık raporu

- Kapsam: **tam depo** (214 kaynak + tüm belgeler).
- Üretim tarihi: 2026-12-15.
- Kesin çelişki: **14** · Uyarı: **19**.

Kaynak gerçek: `package.json`, `packages/billing/src/*`, `packages/app/src/config.ts`, `packages/app/src/server.ts`, `.env.example`, `render.yaml`. Belge ve hukuk metinleri bunlarla karşılaştırıldı.

## Kesin çelişkiler

| Dosya | Satır | Bulgu |
|---|---|---|
| `.env.example` | 9 | .env.example SANDBOX değişkenini listeliyor; kod bu değişkeni okumuyor. |
| `docs/reference/README.md` | 132 | Belgede ARCHITECT_MIGRATE değişkeni geçiyor; kod bu değişkeni okumuyor. |
| `docs/reference/README.md` | 137 | Belgede MCP_STATEFUL değişkeni geçiyor; kod bu değişkeni okumuyor. |
| `legal/dpa.tr.md` | 66 | Metin veri indirme/taşınabilirlik vaat ediyor; kodda dışa aktarma ucu ya da işlevi yok. |
| `legal/privacy-notice.en.md` | 1 | TR/EN bölüm yapısı uyuşmuyor: TR 15 başlık (1,2,3,4,5,6,7,8,9,10,11,12,13,14,15), EN 16 (1,2,3,4,5,6,7,8,9,10,11,12,13,14,15); EN fazladan: About text conventions in this file. |
| `legal/privacy-notice.en.md` | 113 | Metin saklama süreleri tablosu veriyor; kodda bu süreleri uygulayan temizleme/saklama kodu yok. |
| `legal/privacy-notice.en.md` | 118 | Metin hesap silmeyi vaat ediyor; kodda hesap silme ucu ya da işlevi yok. |
| `legal/privacy-notice.en.md` | 150 | Metin hesap silmeyi vaat ediyor; kodda hesap silme ucu ya da işlevi yok. |
| `legal/privacy-notice.en.md` | 174 | Metin veri indirme/taşınabilirlik vaat ediyor; kodda dışa aktarma ucu ya da işlevi yok. |
| `legal/privacy-notice.tr.md` | 109 | Metin saklama süreleri tablosu veriyor; kodda bu süreleri uygulayan temizleme/saklama kodu yok. |
| `legal/privacy-notice.tr.md` | 116 | Metin hesap silmeyi vaat ediyor; kodda hesap silme ucu ya da işlevi yok. |
| `legal/privacy-notice.tr.md` | 180 | Metin veri indirme/taşınabilirlik vaat ediyor; kodda dışa aktarma ucu ya da işlevi yok. |
| `legal/terms-of-service.en.md` | 172 | Metin hesap silmeyi vaat ediyor; kodda hesap silme ucu ya da işlevi yok. |
| `legal/terms-of-service.tr.md` | 169 | Metin hesap silmeyi vaat ediyor; kodda hesap silme ucu ya da işlevi yok. |

## Uyarılar

| Dosya | Satır | Bulgu |
|---|---|---|
| `legal/archive/README.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `legal/archive/README.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `legal/dpa.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `legal/dpa.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `legal/explicit-consent.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `legal/explicit-consent.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `legal/pre-contract-information.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 8 satır (3, 18, 19, 20, 21, 22, …). |
| `legal/pre-contract-information.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 8 satır (3, 18, 19, 20, 21, 22, …). |
| `legal/privacy-notice.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 11 satır (3, 27, 28, 29, 32, 33, …). |
| `legal/privacy-notice.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 11 satır (3, 23, 24, 25, 28, 29, …). |
| `legal/sub-processors.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 7 satır (3, 13, 15, 16, 17, 18, …). |
| `legal/sub-processors.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 7 satır (3, 13, 15, 16, 17, 18, …). |
| `legal/terms-of-service.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 6 satır (3, 18, 19, 20, 21, 34). |
| `legal/terms-of-service.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 6 satır (3, 18, 19, 20, 21, 34). |
| `legal/third-party-licenses.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `legal/third-party-licenses.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `legal/withdrawal-form.en.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `legal/withdrawal-form.tr.md` | 3 | Doldurulmamış ⟨DOLDUR⟩ alanı: 1 satır (3). |
| `packages/app/src/logger.ts` | 16 | Kod LOG_LEVEL değişkenini okuyor; .env.example ve ortam tablosunda yok (isteğe bağlı). |
