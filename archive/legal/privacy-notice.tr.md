# Kişisel Verilerin Korunması Hakkında Aydınlatma Metni — Architect Studio

**Sürüm 1.0 · Yürürlük tarihi: ⟨DOLDUR: yürürlük tarihi⟩**

Bu aydınlatma metni, Architect Studio bulut hizmetini ve `archstudio` komut satırı aracını
("Hizmet") kullandığınızda kişisel verilerinizin nasıl işlendiğini anlatır. Metin, 6698
sayılı Kişisel Verilerin Korunması Kanunu'nun ("KVKK") 10. maddesi ile Aydınlatma
Yükümlülüğünün Yerine Getirilmesinde Uyulacak Usul ve Esaslar Hakkında Tebliğ'e (10.03.2018
tarihli ve 30356 sayılı Resmî Gazete) göre hazırlanmıştır. Avrupa Birliği Genel Veri Koruma
Tüzüğü'nün ("GDPR") karşılık gelen maddeleri parantez içinde gösterilir.

Bu metin bir bilgilendirmedir, açık rıza metni değildir. Verilerinizin işlendiği her
durumda aydınlatma yapılır; bir işleme faaliyeti açık rızaya dayanıyorsa rıza ayrıca
alınır.

## 1. Veri sorumlusunun kimliği

(KVKK m.10/a — GDPR md.13(1)(a))

| Bilgi | Değer |
|---|---|
| Veri sorumlusu | Furkan Arslangray, şahıs şirketi |
| Ticaret unvanı | ⟨DOLDUR: ticaret unvanı⟩ |
| Kayıtlı adres | ⟨DOLDUR: kayıtlı adres⟩ |
| Vergi dairesi ve numarası | ⟨DOLDUR: vergi dairesi / vergi numarası⟩ |
| E-posta | furkanarslangray@gmail.com |
| Veri koruma görevlisi | Atanmamıştır; yukarıdaki e-posta adresine yazın |
| AB temsilcisi (GDPR md.27) | ⟨DOLDUR: AB temsilcisi ya da atanmadığı bilgisi⟩ |
| VERBİS kaydı | ⟨DOLDUR: VERBİS sicil numarası ya da muafiyet dayanağı — teyit edilecek⟩ |

## 2. İşlenen kişisel veriler

| Veri kategorisi | İçerik | Kaynak |
|---|---|---|
| Hesap verisi | e-posta adresi, parola özeti, hesap kimliği, plan | siz, kayıt sırasında |
| Oturum verisi | oturum çerezi veya belirteci, IP adresi, tarayıcı bilgisi, son giriş zamanı | tarayıcınız |
| Kullanım verisi | istekler, üretilen paketler, bayt ve jeton sayıları, kota tüketimi | Hizmet |
| İçerik | gönderdiğiniz fikir, `ArchState` JSON, depo yolları ve alınan çıktı | siz |
| Hata verisi | hata kayıtları, başarısız istek kimlikleri, süre bilgisi | Hizmet |
| Ödeme verisi | abonelik kimliği, plan, fatura durumu — **kart bilgisi değil** | Polar, ödeme sağlayıcısı |
| Destek verisi | desteğe yazdığınız mesajlar | siz |

Özel nitelikli kişisel veri (sağlık, din, siyasi görüş vb.) istemiyoruz ve göndermemeniz
gerekir. Böyle bir veriyi fikrin veya deponun içine koyarsanız bunu siz seçmiş olursunuz;
sonucu 5. bölümde yazılıdır.

## 3. İşleme amaçları ve hukuki sebepleri

(KVKK m.10/b ve m.10/ç — GDPR md.13(1)(c) ve md.6)

| Amaç | KVKK dayanağı (m.5 / m.6) | GDPR dayanağı (md.6) |
|---|---|---|
| Hesabın açılması ve oturum açma | sözleşmenin kurulması veya ifası, m.5/2-c | sözleşme, md.6(1)(b) |
| Hizmetin sunulması: paket üretimi, kota uygulaması, projenin saklanması | sözleşme, m.5/2-c | sözleşme, md.6(1)(b) |
| Ücretlendirme ve muhasebe kaydı | sözleşme ve hukuki yükümlülük, m.5/2-c ve m.5/2-ç | sözleşme ve hukuki yükümlülük, md.6(1)(b) ve (c) |
| Hizmetin güvenliği: hız sınırı, kötüye kullanım tespiti, hata kayıtları | meşru menfaat, m.5/2-f | meşru menfaat, md.6(1)(f) |
| Destek taleplerinin yanıtlanması | meşru menfaat ve sözleşme, m.5/2-f ve m.5/2-c | meşru menfaat ve sözleşme, md.6(1)(f) ve (b) |
| Hizmet bildirimi: koşul değişikliği, güvenlik olayı | hukuki yükümlülük ve meşru menfaat | hukuki yükümlülük ve meşru menfaat, md.6(1)(c) ve (f) |
| Anonimleştirilmiş sayılardan ürün geliştirme | meşru menfaat, m.5/2-f | meşru menfaat, md.6(1)(f) |

İçeriğinizle model eğitmiyoruz ve kişisel veri satmıyoruz. Hizmetin kendi modeli yoktur ve
sağlayıcı anahtarı taşımaz. Model yalnız kendi anahtarınızı ve temel adresinizi
gönderdiğinizde (BYOK) çalışır: çağrı sunucumuzdan seçtiğiniz sağlayıcıya, oradaki kendi
hesabınız altında gider; anahtarınız yalnız o çağrı için kullanılır ve saklanmaz. O
sağlayıcı sizin seçtiğiniz veri işleyendir, bizim alt işleyicimiz değildir; onun kendi
gizlilik koşulları geçerlidir. Pazarlama iletisi yalnız siz istediyseniz gönderilir ve
istediğiniz an durdurulabilir.

## 4. Kişisel verilerin aktarıldığı kişiler ve aktarma amacı

(KVKK m.10/c — GDPR md.13(1)(e))

| Tedarikçi | Rol | Aldığı veri | Bulunduğu yer |
|---|---|---|---|
| Neon | veritabanı | hesap, kullanım, içerik ve ödeme kayıtları | ⟨DOLDUR: bölge⟩ |
| Render | barındırma | istekler, kayıtlar | Frankfurt, Almanya |
| Cloudflare R2 | dosya depolama | üretilen ZIP paketleri | ⟨DOLDUR: bölge⟩ |
| Polar | ödeme ve abonelik | e-posta, abonelik kimliği, fatura verisi | ⟨DOLDUR: bölge⟩ |
| GitHub | GitHub hesabıyla giriş (OAuth) | hesabın paylaştığı GitHub kimliği, e-posta, ad ve görsel | ⟨DOLDUR: bölge⟩ |
| Tavily, Brave | web araması, yalnız arayan açtığında | arama sorgusu ve arayanın IP adresi | ⟨DOLDUR: bölge⟩ |

Son satır yalnız `webSearch: true` gönderen istek için geçerlidir; web araması kapalıyken
Hizmetten sorgu çıkmaz. Listenin tamamı, değişiklik usulü ve itiraz hakkıyla birlikte
[alt işleyiciler belgesinde](sub-processors.tr.md) yazar.

Bu tedarikçilerin her biri KVKK anlamında **veri işleyen**, GDPR md.28 anlamında
**processor**'dır. Her biri yalnız talimatımızla veri işlemekle sınırlı bir veri işleme
sözleşmesine tabidir. GDPR tarafında veri işleyen için
[Common Paper Veri İşleme Sözleşmesi](https://commonpaper.com/standards/data-processing-agreement)
standart hükümleri esas alınır; tedarikçi kendi sözleşmesini şart koşuyorsa o da imzalanır.

**Yurt dışına aktarım.** Yukarıdaki tedarikçiler veriyi Türkiye dışında saklar. KVKK m.9
uyarınca yurt dışına aktarım için Kurul'un yeterlilik kararı, karar yoksa uygun güvenceler
ve kanunun aradığı hâllerde ilgili kişinin açık rızası gerekir. GDPR tarafında aktarım,
2021/914 sayılı Uygulama Kararının Standart Sözleşme Hükümlerine (modül 2: veri
sorumlusundan veri işleyene) ve bir aktarım etki değerlendirmesine dayanır. Verinize
uygulanan güvencelerin kopyasını furkanarslangray@gmail.com adresinden isteyebilirsiniz.

Verinizi reklamcıya, veri simsarına veya analiz ağına aktarmıyoruz. Hizmet üçüncü taraf
analiz veya reklam çerezi kullanmaz.

## 5. İçeriğinizdeki başka kişilere ait veriler

Bir depo veya fikir gönderdiğinizde başka kişilerin kişisel verilerini de gönderebilirsiniz.
O veriler için veri sorumlusu siz olursunuz; biz talimatınızla veri işleyen olarak
işleriz. Göndermek için hukuki bir dayanağınız olmalıdır. Özel nitelikli veri ve çocuklara
ait veri göndermeyin.

## 6. Saklama süreleri

(KVKK m.10/ç ve m.7 — GDPR md.13(2)(a))

| Veri | Saklama süresi |
|---|---|
| Hesap ve oturum verisi | hesap açık olduğu sürece, sonra 30 gün |
| İçerik ve üretilen paketler | siz silene veya hesabı silene kadar, sonra 30 gün |
| Kullanım ve kota kayıtları | 24 ay |
| Hata ve istek kayıtları | 30 gün |
| Fatura ve muhasebe kayıtları | Türk ticaret ve vergi hukukunun gerektirdiği 10 yıl |
| Destek mesajları | son mesajdan sonra 3 yıl |
| Yedekler | 30 gün, sonra üzerine yazılır |

Süre bitince veri silinir veya anonim hâle getirilir.

## 7. Kişisel veri toplamanın yöntemi ve hukuki sebebi

(KVKK m.10/ç)

Verileriniz, Hizmeti kullanırken otomatik yollarla (sunucu kayıtları, oturum çerezi,
kota sayacı) ve sizin göndermenizle (kayıt formu, fikir, depo, destek e-postası) elektronik
ortamda toplanır. Hukuki sebepler 3. bölümdeki tabloda her amaç için ayrı yazılıdır:
sözleşmenin ifası, hukuki yükümlülük ve meşru menfaat. Bir işleme yalnız açık rızaya
dayanıyorsa rıza, aydınlatmadan ayrı olarak alınır.

## 8. Çerezler

Hizmet yalnız **zorunlu** çerezleri ve tarayıcı kayıtlarını kullanır: oturumu açık tutan
çerez ve düzenlediğiniz tuvali tutan yerel kayıt. Reklam çerezi, siteler arası izleme
çerezi ve üçüncü taraf analiz çerezi kullanılmaz. Yalnız zorunlu çerez kullanıldığı için
çerez onay penceresi gösterilmez. Tarayıcınızdan silebilirsiniz; bu durumda oturumunuz
kapanır.

## 9. Çocuklar

Hizmet **18 yaş ve üzeri** kişiler içindir. Çocuklara ait veriyi bilerek toplamıyoruz. Bir
çocuğun hesabı olduğunu düşünüyorsanız furkanarslangray@gmail.com adresine yazın; hesabı ve
verilerini sileriz.

## 10. Veri güvenliği ve ihlal bildirimi

(KVKK m.12 — GDPR md.32, md.33, md.34)

Erişim yalnız ihtiyacı olan kişiyle sınırlıdır, iletişim TLS ile şifrelenir, parolalar özet
olarak saklanır, kart bilgisi bize hiç ulaşmaz. Hiçbir sistem kusursuz değildir; ihlal
olmayacağını taahhüt etmiyoruz.

Haklarınızı riske atacak bir ihlal olursa gecikmeksizin size bildiririz ve yetkili makama
bildirim yaparız: Kişisel Verileri Koruma Kurulu'na öğrenme tarihinden itibaren **72 saat**
içinde (KVKK m.12 ve Kurul'un 24.01.2019 tarihli, 2019/10 sayılı kararı), GDPR tarafında
denetim makamına yine **72 saat** içinde (md.33).

## 11. İlgili kişinin hakları

(KVKK m.11 — GDPR md.15–22)

KVKK m.11 uyarınca:

a. kişisel verilerinizin işlenip işlenmediğini öğrenme;
b. işlenmişse buna ilişkin bilgi talep etme;
c. işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme;
ç. yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme;
d. eksik veya yanlış işlenmişse düzeltilmesini isteme;
e. KVKK m.7 çerçevesinde silinmesini veya yok edilmesini isteme;
f. (d) ve (e) uyarınca yapılan işlemlerin aktarıldığı üçüncü kişilere bildirilmesini isteme;
g. münhasıran otomatik sistemlerle analiz edilmesi nedeniyle aleyhinize bir sonuç doğmasına
   itiraz etme;
ğ. kanuna aykırı işleme nedeniyle zarara uğramanız hâlinde zararın giderilmesini talep etme.

GDPR kapsamında ayrıca: veriye erişim (md.15), düzeltme (md.16), silme (md.17), işlemenin
kısıtlanması (md.18), veri taşınabilirliği (md.20), işlemeye itiraz (md.21) ve yalnız
otomatik işlemeye dayanan karara tabi olmama (md.22) haklarınız vardır. Verdiğiniz rızayı
her zaman geri alabilirsiniz (md.7/3); geri alma önceki işlemeyi etkilemez. Denetim
makamına şikâyet hakkınız vardır (md.77).

## 12. Başvuru yolu

12.1 Talebinizi **furkanarslangray@gmail.com** adresine gönderin. Türkçe veya İngilizce
yazabilirsiniz; hangi hakkı kullandığınızı ve hangi veriye ilişkin olduğunu belirtin.

12.2 Talebi en geç **30 gün** içinde ve ücretsiz yanıtlarız. GDPR tarafında süre bir aydır;
karmaşık bir talep için iki ay daha uzatılabilir ve bu size bildirilir.

12.3 Talebin size ait olduğunu gösteren bilgi isteyebiliriz. Bu bilgiyi başka amaçla
kullanmayız.

12.4 Yanıttan memnun kalmazsanız **Kişisel Verileri Koruma Kurulu'na**
[kvkk.gov.tr](https://www.kvkk.gov.tr) adresindeki kanallardan şikâyet edebilirsiniz.
GDPR kapsamında, yaşadığınız, çalıştığınız veya ihlalin olduğunu düşündüğünüz ülkenin
denetim makamına başvurabilirsiniz.

12.5 Veri sorumlusuna başvuru, KVKK m.13 ve Veri Sorumlusuna Başvuru Usul ve Esasları
Hakkında Tebliğ'e göre yapılır; başvuruda ad, soyad, iletişim bilgisi ve talep yer alır.

## 13. Değişiklikler

Bu metni değiştirirsek bu dosyada yeni sürüm numarası ve yeni yürürlük tarihi yayımlarız;
son güncelleme tarihi dosyanın sonunda yazar. Esaslı bir değişiklik, yürürlüğe girmeden önce
e-posta veya Hizmet içi bildirimle duyurulur.

## 14. İletişim

Furkan Arslangray — furkanarslangray@gmail.com

---

## 15. Kaynaklar ve durum

| Bilgi | Değer |
|---|---|
| Kaynak | [Automattic legalmattic, `Privacy-Policy.md`](https://github.com/Automattic/legalmattic) — bölüm iskeleti ve sade dil |
| İkinci kaynak | KVKK tarafı için [Aydınlatma Yükümlülüğünün Yerine Getirilmesi Rehberi](https://www.kvkk.gov.tr/SharedFolderServer/CMSFiles/a569a068-c079-4189-b134-f57bc727af7d.pdf) ve [10.03.2018 tarihli, 30356 sayılı Tebliğ](https://www.kvkk.gov.tr/Icerik/4132/aydinlatma-yukumlulugunun-yerine-getirilmesinde-uyulacak-usul-ve-esaslar-hakkinda-teblig); GDPR tarafı için [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) md.13 ve md.15-22 |
| Kaynağın lisansı | legalmattic için [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); uyarlama aynı lisansla paylaşılır, atfı ve lisans bağlantısını koruyun |
| Son kontrol | 2026-12-14 |
| Durum | **taslak — hukukçu onayı bekliyor**. Hukuki danışmanlık değildir. |
| Yan belgeler | [kullanım koşulları](terms-of-service.tr.md), [açık rıza metni](explicit-consent.tr.md), [veri işleme sözleşmesi](dpa.tr.md), [alt işleyiciler](sub-processors.tr.md) |

*Son güncelleme: 2026-12-14.*
