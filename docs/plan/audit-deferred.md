# Denetim ertelemeleri (2026-12-27)

`docs/audit/2026-12-27-denetim.md` turunda kapatılmayan, ayrı tura bırakılan üç iş.
Davranış değişikliği yok; hepsi yeniden düzenleme veya ayrı bir güvenlik sıkılaştırmasıdır.

## 1. Geliştirme dosyalarını bölme

- `packages/app/src/canvas-page.ts` tek parça HTML/JS sayfası; script ve CSS aynı dosyada.
- `packages/app/src/server.ts` tüm uçları tek `createServer` içinde barındırıyor.
- Risk: dosyalar büyüdükçe okunabilirlik ve inceleme maliyeti artıyor; davranış değişmiyor.
- Ayrı turda modül sınırları (sayfa betiği parçaları, uç grupları) çıkarılmalı; çıktı HTML'in
  bayt bayt aynı kaldığı mevcut JSDOM testleriyle doğrulanmalı.

## 2. `canvas-tools` kopya mantığının tek kaynağa indirilmesi

- `packages/app/src/canvas-tools.ts` saf yardımcıları test eder; `canvas-page.ts` aynı
  fonksiyonları elle kopyalar (`// Pure helpers mirror ...`). `toString()` ile gömme, esbuild'in
  `__name` sarmalayıcısı yüzünden daha önce çalışmamıştı.
- Risk: iki kopya er geç ayrışır (ör. SVG kaçışı veya tarih biçimi düzeltmesi yalnız birinde kalır).
- Ayrı turda kopya tek kaynağa indirilmeli; sayfa testleri ve dışa aktarma testleri yeşil kalmalı.

## 3. CSP `style-src` sıkılaştırması

- Sayfalar inline `<style>` ve style nitelikleri kullanıyor; başlıkta `style-src` gevşek.
- Risk: HTML enjeksiyonu bulunursa stil tabanlı veri sızıntısı mümkün olabilir.
- Ayrı turda satır içi stiller nonce'lu `<style>` bloklarına veya dış dosyaya taşınmalı, sonra
  `style-src` daraltılmalı; tüm ekranlar ve `/api/docs` görsel olarak kontrol edilmeli.
