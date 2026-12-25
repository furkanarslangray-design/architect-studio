# Tasarım defteri

`design/` altındaki üç dosya arayüz devrimini numaralı kayıtlarla yönetir:

| Dosya | Ne tutar |
|---|---|
| `tokens.json` | Tek kaynak: koyu zümrüt zemin, mint vurgu, soluk metin tonları, yüzey/kenarlık/cam katmanları, vurgu hover/aktif, odak halkası, 8px boşluk ölçeği, yarıçap, gölge ölçeği, hareket süreleri, açık tema (`themes.light`) ve eski → yeni renk eşlemesi (`mapping.colors`). `scripts/modernize.mjs` eşlemeyi buradan okur. |
| `registry.json` | Numaralı defter: her kayıt `id` (D01, D02, …), `title`, `kind` (`token`, `bilesen`, `sayfa-ozelligi`), `settings`, `test` ve `implemented` alanlarını taşır. |
| `pages.json` | Sayfa → bağlı numaralar (`/giris`, `/workspace`, `/canvas`, `/hesap/plan`, `/hesap/ayarlar`). |

## Token → CSS

CSS değişkenleri `tokens.json`'dan üretilir; elle düzenlenmez:

```bash
node scripts/render-tokens.mjs --write   # packages/app/src/tokens.ts dosyasını yeniler
node scripts/render-tokens.mjs --check   # dosya güncel mi diye bakar
```

Eski değişken adları (`--bg`, `--panel`, `--accent`, …) yeni `--color-*` token'larına takma ad olarak bağlıdır; eski sayfalar çalışmaya devam eder.

## Komutlar

```bash
node scripts/design.mjs list                     # defteri listeler
node scripts/design.mjs bind /canvas D21 D24     # sayfaya numara bağlar
node scripts/design.mjs check                    # bağları ve uygulanmışlığı denetler
node scripts/design.mjs apply /canvas            # sayfanın numaralarını tek tek uygular (şimdilik iskelet)
```

`check` her bağlı numara için üç soruya bakar: numara defterde var mı, `implemented`
`true` mu, sayfanın kaynak dosyası numarayı gerçekten taşıyor mu (`data-design="Dxx"`
ya da kökte boşlukla ayrılmış liste: `data-design="D01 D02 D07"`).
Bağ yoksa `check` uyumlu sayılır ve 0 ile çıkar; eksik varsa 1 ile çıkar.

`apply` şimdilik bir iskelettir: bağlı numaraları sırayla yazar ve her biri için test
notunu gösterir. Kod değiştirmez; gerçek uygulama numara numara yapılır.

## Numara ekleme kuralı

1. Sıradaki boş kimliği kullan (`D31`, `D32`, …); kimlik benzersiz ve `D` + en az iki hane olmalı.
2. `kind` şu üçünden biri olmalı: `token`, `bilesen`, `sayfa-ozelligi`.
3. `settings` uygulanacak değerleri (token adı, ölçü, kısayol, rota) taşıyan nesne olmalı.
4. `test` alanı boş olamaz: numaranın nasıl doğrulanacağını tek cümleyle yaz.
5. `implemented` yeni kayıtta `false` olur; yalnız kod ve ilgili test yeşil olunca `true` yapılır.
6. Sayfaya bağlamak için `node scripts/design.mjs bind <sayfa> Dxx` kullan; var olmayan kimlik bağlanmaz.

Sayfa kaynak dosyaları `scripts/design.mjs` içindeki `PAGE_FILES` tablosundadır
(`/giris` → `packages/app/src/auth-page.ts`, `/canvas` → `packages/app/src/canvas-page.ts`, …).
