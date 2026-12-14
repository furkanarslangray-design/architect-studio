# Ön Bilgilendirme Formu — Architect Studio

**Sürüm 1.0 · Yürürlük tarihi: ⟨DOLDUR: yürürlük tarihi⟩**

Bu form, 27.11.2014 tarihli ve 29188 sayılı Resmî Gazete'de yayımlanan Mesafeli Sözleşmeler
Yönetmeliği'nin 5. maddesi uyarınca, mesafeli sözleşme kurulmadan **önce** tüketiciye
verilir. Sözleşme kurulduğunda bu form da kabul edilmiş olur; kabul, ödeme sayfasındaki
onay kutusuyla alınır.

Hizmeti ticari veya mesleki amaçla kullananlar tüketici sayılmaz; onlar için
[kullanım koşulları](terms-of-service.tr.md) geçerlidir.

## 1. Satıcı bilgileri

| Bilgi | Değer |
|---|---|
| Satıcı | Furkan Arslangray, şahıs şirketi |
| Ticaret unvanı | ⟨DOLDUR: ticaret unvanı⟩ |
| Kayıtlı adres | ⟨DOLDUR: kayıtlı adres⟩ |
| Vergi dairesi ve numarası | ⟨DOLDUR: vergi dairesi / vergi numarası⟩ |
| MERSİS numarası | ⟨DOLDUR: MERSİS numarası⟩ |
| Telefon | ⟨DOLDUR: destek telefonu — yoksa bu satırı silin, e-posta yeterlidir⟩ |
| E-posta | furkanarslangray@gmail.com |
| Web adresi | ⟨DOLDUR: hizmet adresi⟩ |

## 2. Hizmetin temel nitelikleri

2.1 Architect Studio bir bulut hizmetidir: bir fikri, bir `ArchState` JSON belgesini veya
mevcut bir depoyu alır ve üretilmiş bir paket verir — mimari belgesi, ADR'ler, OpenAPI,
AsyncAPI ve Prisma sözleşmeleri, Mermaid diyagramı, görev paketleri ve ZIP. Aynı işlem
hattı `archstudio` komut satırı aracıyla da çalışır.

2.2 Çıktı, şablonlar, üreticiler ve doğrulayıcılardan oluşan deterministik bir işlem
hattıyla üretilir. Hizmet kendi dil modelini çalıştırmaz; model yalnız kullanıcı kendi
sağlayıcı anahtarını gönderdiğinde (BYOK) kullanılır.

2.3 **Bugün satışta olan planlar: Free, Pro ve Team.** Startup ve Business ürün modelinde
vardır ama henüz satışta değildir. Kredi bakiyesi yoktur; her plan eylem başına aylık kota
tanımlar (üretim, sohbet, tersine mühendislik, sandbox). Kotanın dolması hizmeti durdurmaz;
sonraki dönemde yenilenir.

2.4 İşletim ortamı, ağ bağlantısı ve tarayıcı kullanıcıya aittir. Hizmetin gerektirdiği
asgari ortam ve sürümler `README.md` dosyasında yazar.

## 3. Toplam bedel

3.1 Ödenecek toplam bedel, vergiler dâhil, ödeme sayfasında ve faturada gösterilir:
⟨DOLDUR: fiyatlandırma sayfası adresi⟩.

3.2 Abonelik dönem başına peşin ödenir ve iptal edilmezse aynı dönem için yenilenir. Fiyat
değişirse bir sonraki dönemden geçerli olur ve önceden bildirilir.

3.3 Ödeme Polar üzerinden alınır. Kart bilgisi satıcıya ulaşmaz ve saklanmaz.

3.4 Kargo, teslimat veya ek masraf yoktur; hizmet elektronik olarak sunulur.

## 4. İfa

4.1 Hizmet, ödeme onaylandığı anda elektronik olarak ifa edilir; hesap aynı gün açılır ve
kota kullanıma hazır olur. Fiziksel teslimat yoktur.

4.2 İfa süresi boyunca hizmet kesintisiz olacağı taahhüt edilmez; hizmet seviyesi
taahhüdü (SLA) yoktur.

## 5. Cayma hakkı

5.1 Tüketici, sözleşme kurulduktan sonra **14 gün** içinde gerekçe göstermeden cayma
hakkına sahiptir.

5.2 Ancak hizmet, 6502 sayılı Kanun'un 15. maddesinin birinci fıkrasının (ğ) bendi ve
Mesafeli Sözleşmeler Yönetmeliği'nin 15. maddesi uyarınca **elektronik ortamda anında ifa
edilen** bir hizmettir. Tüketici, ifaya başlanmasını açıkça talep ederse ve cayma hakkını
kaybedeceğini kabul ederse, ifa edilmiş kısım için cayma hakkı kullanılamaz. Bu kabul,
ödeme sayfasındaki ayrı onay kutusuyla alınır ve kayıt altına alınır.

5.3 Cayma hakkı kullanılmak istenirse [cayma hakkı bildirimi](withdrawal-form.tr.md) formu
doldurulup furkanarslangray@gmail.com adresine gönderilir. Bildirim, süresi içinde
gönderildiği anda geçerlidir.

5.4 Cayma hakkının kullanıldığı hâllerde bedel, bildirimin ulaşmasından sonra **14 gün**
içinde, ödemede kullanılan yönteme, masrafsız olarak iade edilir.

5.5 Cayma hakkı, ifası tamamlanmış ve tüketicinin onayıyla başlamış dijital hizmette
kullanılamaz; bu hâl 5.2'de yazılıdır.

## 6. Şikâyet ve uyuşmazlık yolu

6.1 Şikâyet için önce furkanarslangray@gmail.com adresine yazın. Talepler en geç 30 gün
içinde yanıtlanır.

6.2 Çözüm bulunamazsa tüketici, 6502 sayılı Kanun uyarınca parasal sınırlar içinde
**Tüketici Hakem Heyeti'ne**, sınırı aşan uyuşmazlıklarda **Tüketici Mahkemesi'ne**
başvurabilir. Başvuru [e-Devlet](https://www.turkiye.gov.tr) üzerinden veya ikametgâhtaki
kaymakamlıkta yapılır.

6.3 Tüketici ayrıca Ticaret Bakanlığı'nın tüketici hattına ve
[kvkk.gov.tr](https://www.kvkk.gov.tr) üzerinden Kişisel Verileri Koruma Kurulu'na
başvurabilir.

## 7. Kişisel veriler

Kişisel verilerin işlenmesi [aydınlatma metninde](privacy-notice.tr.md) yazılıdır. Yurt
dışına aktarım ve pazarlama iletisi için ayrı [açık rıza metni](explicit-consent.tr.md)
vardır.

## 8. Kaynaklar ve durum

| Bilgi | Değer |
|---|---|
| Dayanak | Mesafeli Sözleşmeler Yönetmeliği (Resmî Gazete 27.11.2014, 29188) ve 6502 sayılı Tüketicinin Korunması Hakkında Kanun; metin bu mevzuata göre yazıldı, kaynak metin uyarlanmadı |
| Son kontrol | 2026-12-14 |
| Durum | **taslak — hukukçu onayı bekliyor**. Hukuki danışmanlık değildir. |
| İlgili metinler | [kullanım koşulları](terms-of-service.tr.md), [cayma hakkı bildirimi](withdrawal-form.tr.md), [aydınlatma metni](privacy-notice.tr.md) |

*Son güncelleme: 2026-12-14.*
