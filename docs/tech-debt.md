# Teknik borç

## Elle yazılmış JSON Schema doğrulaması

- Dosya: `packages/validators/src/index.ts`
- Boyut: 517 satır.
- Ne yapıyor: JSON Schema'nın küçük bir alt kümesini kendisi yürütüyor. Tip kontrolü (`type`, `enum`), `$ref` çözümü (`#/...`), dizi ve nesne gezme, `metrics` gibi alanların elle kontrolü aynı dosyada.
- Neden elle: doğrulayıcı bilerek sıfır bağımlılıkla yazıldı. Üretilen paketlerin şemasını kontrol etmek için çalışma anında yalnız yerel koda ihtiyaç var; harici bir şema kütüphanesi kurulmuyor.
- Kapsam sınırı: bu alt küme dışındaki anahtar kelimeler (`oneOf`, `allOf`, `patternProperties`, `dependentSchemas`) desteklenmiyor. Şema bu kelimeleri kullanırsa doğrulama sessizce gevşer.

Bu dosya bu görevde değiştirilmedi; yalnız kayıt altına alındı.
