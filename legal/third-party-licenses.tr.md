# Üçüncü Taraf Lisansları — Architect Studio

**Sürüm 1.0 · Yürürlük tarihi: ⟨DOLDUR: yürürlük tarihi⟩**

Bu sayfa iki şeyi yazar: deponun kendi lisansı ve çalışma zamanı bağımlılıklarının lisansları.
Lisanslar, depodaki `package.json` ve her paketin kurulu `package.json` dosyasındaki `license`
alanından okundu; uydurulmadı. Son kontrol: 2026-12-14.

## 1. Deponun lisansı

Architect Studio kaynak kodu **Apache License 2.0** ile yayımlanır (`LICENSE`). Bu lisans
yazılımı kullanmayı, değiştirmeyi ve dağıtmayı izin verir; koşullar: lisans ve telif bildirimini
korumak, değiştirilen dosyaları belirtmek, `NOTICE` dosyası varsa onu iletmek. Lisans, patent
hakkı için açık bir izin verir ve marka hakkı vermez.

## 2. Çalışma zamanı bağımlılıkları

Sürümler kurulu ağaçtan okundu (`package.json` aralığı değil).

| Paket | Sürüm | Lisans |
|---|---|---|
| `@aws-sdk/client-s3` | 3.1185.0 | Apache-2.0 |
| `@aws-sdk/s3-request-presigner` | 3.1185.0 | Apache-2.0 |
| `@modelcontextprotocol/sdk` | 1.32.2 | MIT |
| `@polar-sh/sdk` | 1.5.0 | MIT |
| `drizzle-orm` | 0.45.4 | Apache-2.0 |
| `gpt-tokenizer` | 4.1.2 | MIT |
| `jszip` | 3.10.2 | MIT veya GPL-3.0-or-later (ikisinden biri seçilebilir) |
| `mermaid` | 12.4.1 | MIT |
| `postgres` | 4.2.0 | Unlicense |
| `yaml` | 2.9.1 | ISC |
| `zod` | 4.6.7 | MIT |

Dağıtımda `jszip` için **MIT** seçilir; GPL-3.0-or-later seçilirse dağıtımın tamamı o lisansın
koşullarına girer.

## 3. Geliştirme bağımlılıkları

Bunlar üretilen pakete veya yayımlanan imaja girmez.

| Paket | Sürüm | Lisans |
|---|---|---|
| `@types/jsdom` | 30.0.0 | MIT |
| `@types/node` | 26.6.11 | MIT |
| `@vitest/coverage-v8` | 5.1.2 | MIT |
| `drizzle-kit` | 0.31.11 | MIT |
| `embedded-postgres` | 19.0.0-beta.20 | MIT |
| `esbuild` | 0.28.2 | MIT |
| `jsdom` | 31.0.1 | MIT |
| `nx` | 24.1.1 | MIT |
| `oxlint` | 1.96.0 | MIT |
| `tsx` | 4.23.15 | MIT |
| `typescript` | 5.9.3 | Apache-2.0 |
| `vitest` | 5.1.2 | MIT |

## 4. Dolaylı bağımlılıklar

Doğrudan bağımlılıkların altında çok sayıda dolaylı paket vardır; her biri kendi lisansını ve
kendi lisans dosyasını `node_modules/<paket>/` altında taşır. Bu sayfa onları tek tek listelemez
ve listelemediği bir lisansı iddia etmez.

Bir sürüm yayımlanmadan önce yapılacaklar:

1. Dolaylı bağımlılıkların lisanslarını kilit dosyasından çıkar ve `NOTICE` dosyasına yaz.
2. Apache-2.0 ve MIT bildirimlerini koru; `Unlicense` ve `ISC` metinlerini de ekle.
3. Kopyalanan bir kaynağın (Common Paper, Automattic legalmattic) atfını koru; bkz.
   [README.md](README.md) ve her metnin "Kaynaklar ve durum" bölümü.
4. GPL-3.0-or-later seçilirse hukukçuya danış: dağıtımın lisansı değişir.

## 5. Hukuki metinlerin lisansı

| Metin | Lisans | Not |
|---|---|---|
| Kullanım koşulları (TR + EN) | uyarlama; kaynak [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | atıf ve lisans bağlantısı korunur |
| Aydınlatma metni (TR + EN) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | uyarlama aynı lisansla paylaşılır (share-alike) |
| Veri işleme sözleşmesi | uyarlama; kaynak [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | atıf korunur |
| Ön bilgilendirme, cayma formu, açık rıza, alt işleyici listesi | mevzuata göre yazıldı | uyarlama yok |

## 6. Kaynaklar ve durum

| Bilgi | Değer |
|---|---|
| Kaynak | Depo `LICENSE` (Apache-2.0), kök `package.json`, kurulu paket manifestoları; [Common Paper](https://commonpaper.com/standards/terms-of-service) ve [Automattic legalmattic](https://github.com/Automattic/legalmattic) atıfları |
| Son kontrol | 2026-12-14 |
| Durum | **taslak — hukukçu onayı bekliyor**. Hukuki danışmanlık değildir. |
| İlgili metinler | [README.md](README.md), [kullanım koşulları](terms-of-service.tr.md) |

*Son güncelleme: 2026-12-14.*
