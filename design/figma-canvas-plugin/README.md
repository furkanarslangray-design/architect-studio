# Figma canvas eklentisi

Bu klasör, mimari tuvali ekranının Figma çizimidir. `manifest.json` ve `code.js` Figma'nın yerel
geliştirme eklentisi biçimindedir; kod çalıştırıldığında 1440 × 1024 ölçüsünde bir çerçeve çizer.
Çizim, `FRONTEND.md` §3 ve §5'teki yerleşimi ve renkleri kullanır.

## Kurulum

1. Figma Desktop'ı aç.
2. Menüden **Plugins → Development → Import plugin from manifest…** seç.
3. Bu klasördeki `manifest.json` dosyasını seç.
4. Eklenti listede **Architect Studio Canvas** adıyla görünür: **Plugins → Development → Architect
   Studio Canvas**.

## Çalıştırma

Eklentiyi çalıştır. Açık sayfaya `Canvas - 1440x1024` adlı bir çerçeve eklenir ve görünüme
yakınlaştırılır. Çerçeve; üst bar, düğüm paleti, tuval (40 px ızgara, beş düğüm, ortogonal
bağlantılar), inspector ve durum çubuğunu içerir.

## Notlar

- Eklenti ağ erişimi istemez (`networkAccess.allowedDomains: ["none"]`).
- Inter yazı tipi yüklü değilse Figma uyarı verir; Inter'i bir kez açmak yeterlidir.
- Çizim statiktir: düğümler ve bağlantılar Figma katmanlarıdır, uygulamaya bağlanmaz. Amaç yerleşim
  ve renk kararını gözle kontrol etmektir.
