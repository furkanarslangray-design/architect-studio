# Alt İşleyici Listesi — Architect Studio

**Sürüm 1.0 · Yürürlük tarihi: ⟨DOLDUR: yürürlük tarihi⟩**

Bu liste, Architect Studio'nun kişisel veri işleyen tedarikçilerini, bulundukları bölgeyi,
aldıkları veriyi ve değişiklik usulünü gösterir. Veri sorumlusu, bu listedeki tedarikçilere
genel yetki verir ([veri işleme sözleşmesi](dpa.tr.md) §3.4).

## 1. Liste

| Tedarikçi | Hizmet | Aldığı veri | Bölge | Dayanak |
|---|---|---|---|---|
| Neon | PostgreSQL veritabanı | hesap, oturum, kullanım ve kota kayıtları, üretilen içerik, faturalandırma kayıtları | ⟨DOLDUR: Neon bölgesi⟩ | standart sözleşme hükümleri + DPA |
| Render | uygulama barındırma | istek, IP adresi, sunucu kaydı | Frankfurt, Almanya (`render.yaml`) | standart sözleşme hükümleri + DPA |
| Cloudflare R2 | ZIP paketlerinin dosya depolaması | üretilen paketler, içerik adresli anahtar | ⟨DOLDUR: R2 bölgesi⟩ | standart sözleşme hükümleri + DPA |
| Polar | ödeme ve abonelik | e-posta, abonelik kimliği, fatura verisi; kart bilgisi Polar'da kalır | ⟨DOLDUR: Polar bölgesi⟩ | standart sözleşme hükümleri + DPA |
| GitHub | GitHub hesabıyla giriş (OAuth) | hesabın paylaştığı GitHub kimliği, e-posta, ad, görsel | ⟨DOLDUR: GitHub bölgesi⟩ | standart sözleşme hükümleri + DPA |
| Tavily | web araması, yalnız `webSearch: true` isteklerinde | arama sorgusu, arayanın IP adresi | ⟨DOLDUR: Tavily bölgesi⟩ | yalnız arama açıkken; sağlayıcının DPA'sı |
| Brave Search | web araması, yalnız `webSearch: true` ve sağlayıcı Brave seçildiğinde | arama sorgusu, arayanın IP adresi | ⟨DOLDUR: Brave bölgesi⟩ | yalnız arama açıkken; sağlayıcının DPA'sı |

Notlar:

- Tavily ve Brave satırları yalnız web araması açıldığında devreye girer. Arama kapalıyken
  Hizmetten sorgu çıkmaz ve bu iki tedarikçiye veri gitmez.
- GitHub yalnız GitHub ile giriş yapan kullanıcı için devreye girer.
- Kart bilgisi hiçbir satırda yoktur: ödeme sayfası Polar'ın kendi alanıdır.

## 2. Bölge ve aktarım

Listedeki tedarikçilerin her biri veriyi Türkiye dışında saklar veya işler. Aktarım,
[KVKK m.9](https://www.kvkk.gov.tr) kapsamında yeterlilik kararı, uygun güvenceler ve
gerekiyorsa [açık rıza](explicit-consent.tr.md) ile yapılır. GDPR tarafında 2021/914 sayılı
Uygulama Kararının Standart Sözleşme Hükümleri (modül 2) ve aktarım etki değerlendirmesi
uygulanır. Güvencelerin kopyası furkanarslangray@gmail.com adresinden istenebilir.

## 3. Değişiklik usulü

3.1 Listeye bir tedarikçi eklenir, çıkarılır veya bölgesi değişirse bu dosyada yeni sürüm ve
yeni yürürlük tarihi yayımlanır.

3.2 Değişiklik, yürürlüğe girmeden en az **30 gün** önce duyurulur: e-posta ile ve bu sayfada.
Duyuru, tedarikçinin adını, hizmetini, bölgesini ve değişikliğin tarihini yazar.

3.3 Veri sorumlusu bu 30 gün içinde furkanarslangray@gmail.com adresine yazıp **itiraz
edebilir**. İtiraz haklı bir gerekçeye dayanıyorsa o tedarikçi o veri sorumlusu için
kullanılmaz. İtiraz kabul edilmezse veri sorumlusu sözleşmeyi feshedebilir ve kalan dönemin
ücreti iade edilir.

3.4 Acil bir güvenlik olayında 30 günlük süre beklenmez; değişiklik aynı gün duyurulur ve
gerekçesi yazılır.

3.5 Eski sürümler [arşivde](archive/README.md) saklanır.

## 4. Kaynaklar ve durum

| Bilgi | Değer |
|---|---|
| Kaynak | [Common Paper DPA](https://commonpaper.com/standards/data-processing-agreement) md.28/2 alt işleyici şartları ve GDPR md.28(2); metin mevzuata göre yazıldı |
| Kaynağın lisansı | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Son kontrol | 2026-12-14 |
| Durum | **taslak — hukukçu onayı bekliyor**. Hukuki danışmanlık değildir. |
| İlgili metinler | [veri işleme sözleşmesi](dpa.tr.md), [aydınlatma metni](privacy-notice.tr.md), [açık rıza metni](explicit-consent.tr.md) |

*Son güncelleme: 2026-12-14.*
