# Figma ekran eklentisi

Bu klasör, Architect Studio arayüzünün Figma çizimidir. `manifest.json` ve `code.js` Figma'nın
yerel geliştirme eklentisi biçimindedir; kod çalıştırıldığında `FRONTEND.md`'deki 8 ekranı
1440 × 1024 çerçeve olarak, tek sayfada yan yana, aralarında 80 px boşlukla çizer.

## Kurulum

1. Figma Desktop'ı aç.
2. Menüden **Plugins → Development → Import plugin from manifest…** seç.
3. Bu klasördeki `manifest.json` dosyasını seç.
4. Eklenti listede **Architect Studio Canvas** adıyla görünür.

## Çalıştırma

**Plugins → Development → Architect Studio Canvas**. Açık sayfaya 8 çerçeve eklenir, hepsi seçilir
ve görünüm ilk çerçeveye yakınlaştırılır. Eklenti çevrimdışı çalışır: ağ erişimi istemez
(`networkAccess.allowedDomains: ["none"]`). Inter yazı tipi yüklü olmalıdır (Regular, Medium, Semi
Bold, Bold).

## Çizilen çerçeveler

| # | Çerçeve adı | İçerik |
| --- | --- | --- |
| 1 | `01 Giriş / kayıt` | Ortada giriş kartı: e-posta ve parola, "Giriş yap", "Hesabın yok mu? Kayıt ol"; sağ üstte dil seçici |
| 2 | `02 Workspace listesi` | Üst bar, arama alanı, 8 proje kartı (ad, son değişiklik, revizyon sayısı, "Aç"), "Yeni workspace" ve boş durum varyantı |
| 3 | `03 Mimari tuvali` | Üç panel, 5 düğüm, ortogonal bağlantılar, inspector, durum çubuğu |
| 4 | `04 Üretim / çalıştırma` | Solda 5 adım, ortada log (bir `stderr` satırı kırmızı), üstte ilerleme çubuğu ve "Durdur" |
| 5 | `05 Plan ve kota` | Kullanım çubuğu (420 / 1.000), Pro plan kartı, kredi satırı, "Planı yükselt", faturalama kapalı bandı |
| 6 | `06 Ayarlar` | Sol sekme listesi (Hesap, Anahtarlar, Dil, Bildirim), hesap formu, maskeli anahtar listesi, çıkış |
| 7 | `07 Hata durumu` | Tuval ekranının kopyası, üstte kırmızı hata bandı |
| 8 | `08 Boş tuval` | Düğümsüz tuval, "Paletten düğüm ekle" yönlendirmesi, kapalı Kaydet |

Çerçeveler 1520 px aralıkla dizilir: `n * (1440 + 80)`.

## Tek ekranı yeniden çizmek

Tüm ekranlar `code.js` sonundaki `SCREENS` listesinden gelir; her satır bir ad ve bir çizim
fonksiyonu taşır. Tek bir ekranı görmek için `main()` içindeki döngüyü filtrele:

```js
SCREENS.filter(function (screen) { return screen.name.indexOf("04") === 0; }).forEach(function (screen, index) {
  // ...
});
```

Bir ekranın içeriğini değiştirmek için yalnız kendi fonksiyonuna dokun (`screenSignIn`,
`screenWorkspaces`, `canvasScreen`, `screenRun`, `screenPlan`, `screenSettings`). Yeni bir ekran
eklemek için fonksiyonu yaz ve `SCREENS` listesine bir satır ekle.

## Ortak yardımcılar

Hepsi dosyanın üstünde tek yerde durur, ekranlar bunları kullanır:

| Yardımcı | İş |
| --- | --- |
| `box` / `frame` | Dolgulu dikdörtgen ve çerçeve; yarıçap ve kenarlık |
| `text` / `label` / `centerText` | Inter metin, bölüm etiketi, ortalanmış metin |
| `button` | `primary`, `secondary`, `disabled` düğme |
| `badge` | Küçük durum etiketi |
| `banner` | `warning` ve `danger` bandı |
| `panel` | Koyu yüzey, kenarlık, başlık |
| `progress` | İlerleme çubuğu |
| `nodeCard` / `connector` | 200 × 96 düğüm kartı ve ortogonal bağlantı |
| `topbar` / `statusbar` | 56 px üst bar ve 44 px durum çubuğu |
| `grid` | 40 px tuval ızgarası |

Renkler ve ölçüler dosyanın başındaki `C` nesnesinden ve `SCREEN_W` / `SCREEN_H` / `GAP`
sabitlerinden gelir; `FRONTEND.md` §5 ile aynıdır.

## Notlar

- Çizim statiktir: düğümler ve bağlantılar Figma katmanlarıdır, uygulamaya bağlanmaz. Amaç yerleşim
  ve renk kararını gözle kontrol etmektir.
- Yazılar Türkçedir; karakterler gerçek Türkçe harflerle yazılır, ASCII'ye çevrilmez.
