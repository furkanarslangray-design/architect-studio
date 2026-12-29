# Front-end sözleşmesi (front-end contract)

Bu dosya arayüzün tek kaynağıdır. Ekranlar, token'lar, metinler ve istekler buradan okunur. Tablolar
`packages/app/src/contract.ts`, `packages/app/src/server.ts`, `packages/billing/src/entitlements.ts`
ve `packages/billing/src/switch.ts` dosyalarındaki gerçek davranışla eşleşir. Kodda karşılığı
olmayan bir şey burada "uç yok" diye yazılır, uydurulmaz.

**Durum (2.10.0).** Arayüz ekranları geldi. `packages/web` yok: `/giris`, `/workspace`,
`/hesap/plan` ve `/hesap/ayarlar` ekranlarını `packages/app/src/ui-shell.ts` ile
`auth-page.ts`, `workspaces-page.ts`, `plan-page.ts`, `settings-page.ts` sunar (`appPage`);
`/canvas`, `/workspace/{id}` ve `/workspace/{id}/uret` yolları `canvas-page.ts` içindeki tuval
sayfasını sunar (`renderCanvasPage(locale)`). Sayfa React ya da paketleyici kullanmaz; her ekran
aynı karanlık tasarım token'larını, ortak başlığı ve yan menüyü kullanır, tuval durumu
sunucudaki revizyonlardan okunup oraya kaydedilir. Tuval ve ekran metinleri
`packages/core/src/i18n/ui.ts` kataloğundadır (8 dil: `tr`, `en`, `de`, `es`, `fr`, `pt`, `ja`,
`zh`); sayfalar kullanıcının kayıtlı diliyle sunulur (`users.locale`, migration
`0009_user_locale.sql`; yerel modda `arch_locale` çerezi). Palet (§6.4) ve inspector (§6.5)
tuvalin panelidir, ayrı bir yol değildir. Sürüm notu: [`CHANGELOG.md`](CHANGELOG.md).

## 1. Ürün tanımı

Architect Studio bir mimari tarifini (idea, `ArchState` ya da mevcut bir depo) alır ve çalışan bir
TypeScript kod tabanı üretir: mimari düğümleri, veri modeli, görev paketleri, testler ve doğrulama
raporu tek bir ZIP içinde çıkar. Arayüz bu hattın ön yüzüdür: kullanıcı tuvalde mimariyi kurar ya da
düzeltir, üretimi başlatır, çıkan paketi ve doğrulama sonucunu görür, kotasını ve planını izler.

## 2. Ekranlar

Sekiz ekran vardır. Düğüm paleti ve inspector, masaüstünde tuvalin panelidir; dar ekranda ayrı sayfa
(sheet) olarak açılır. Bu yüzden ayrı satırda listelenirler.

| # | Ekran | Yol | Amaç |
| --- | --- | --- | --- |
| 1 | Giriş / kayıt (sign-in) | `/giris` | Oturum açmak veya hesap açmak; yerel modda bu ekran hiç görünmez |
| 2 | Workspace listesi (workspace list) | `/workspace` | Kullanıcının projelerini listelemek, yeni proje açmak, son revizyonlara gitmek |
| 3 | Mimari tuvali (canvas) — ana ekran | `/workspace/:id` | Düğümleri ve bağlantıları görmek, düzenlemek, kaydetmek, önizleme ve üretim başlatmak |
| 4 | Düğüm paleti (node palette) | `/workspace/:id/palet` | Yeni düğüm türünü seçmek ve tuvale eklemek |
| 5 | Inspector paneli (inspector) | `/workspace/:id/dugum/:nodeId` | Seçili düğümün türünü, portunu ve bağlantılarını görmek, kaydetmek |
| 6 | Üretim / çalıştırma akışı (run flow) | `/workspace/:id/uret` | Önizleme, ZIP üretimi ve sandbox çalıştırmasını başlatmak; adımları ve logu göstermek |
| 7 | Plan ve kota (plan and usage) | `/hesap/plan` | Planı, kota haklarını, deneme süresini ve yükseltmeyi göstermek |
| 8 | Ayarlar (settings) | `/hesap/ayarlar` | API anahtarları, dil, tema, oturum ve hesap bilgisi |

Ekranlar arası akış: giriş → workspace listesi → tuval → üretim akışı → plan. Plan ekranındaki
`402` yanıtı kullanıcıyı yükseltmeye götürür; yükseltme kapalıysa "destek ile iletişim" gösterilir.

**Bugün çalışan yollar** (2.10.0):

| Yol | Ne sunar | Durum |
| --- | --- | --- |
| `/giris` | giriş / kayıt formu; e-posta + parola, oturum çerezi, hata ve yükleniyor durumu | var |
| `/workspace` | workspace listesi; kartlar, arama, oluştur, yeniden adlandır, onaylı sil, boş durum | var |
| `/canvas` | boş tuval, palet, inspector, durum çubuğu | var |
| `/workspace/{id}` | tuval; kayıt revizyon oluşturur | var |
| `/workspace/{id}/uret` | önizleme özeti, üretim adımları, log, ZIP indirme | var |
| `/hesap/plan` | plan, aylık kota çubuğu, kredi, sıfırlanma tarihi, günlük/haftalık kullanım | var |
| `/hesap/ayarlar` | profil, API anahtarları (bir kez görünen token), oturum listesi/sonlandırma | var |

Yeni ekranlar ortak 56 px başlık, 232 px yan menü, tasarım token'ları, düğme/alan/rozet/bant
bileşenleri, iskelet yükleme, boş durum, toast ve onay dialog'unu paylaşır. Dar ekranda yan menü
gizlenir, başlıktaki gezinme bağlantıları görünür ve içerik tek kolona iner. Tuval sayfasının üst
barında Workspace'ler, Plan ve Ayarlar bağlantıları vardır. Tasarım dili (renkler, boşluklar,
butonlar, 8 ekran mockup'ı) `design/figma-canvas-plugin/code.js` ile aynıdır; Figma MCP hesabında
hazır dosya bulunmadığı için mockup'lar bu kaynaktan ve bu belgeden okundu.

## 3. Ana ekran: mimari tuvali

Masaüstünde dört bölge ve bir durum çubuğu vardır. Referans çerçeve 1440 × 1024.

```
┌──────────────────────────────────────────────────────────────┐
│ Üst bar 56px: logo · workspace adı · Önizleme · Üret          │
├───────────┬──────────────────────────────────┬───────────────┤
│ Palet     │ Tuval                            │ Inspector     │
│ 240px     │ (ızgara 40px, düğüm kartları,    │ 300px         │
│           │  ortogonal bağlantı çizgileri)   │               │
│           │                                  │               │
├───────────┴──────────────────────────────────┴───────────────┤
│ Durum çubuğu 44px: düğüm/bağlantı sayısı · kayıt durumu       │
└──────────────────────────────────────────────────────────────┘
```

**Üst bar (top bar), 56 px.**

| Öğe | Davranış |
| --- | --- |
| Logo | Workspace listesine döner |
| Workspace adı | Projenin adı (`GET /api/projects/{id}` → `project.name`); yanında revizyon sayısı |
| Gezinme | Workspace'ler (`/workspace`), Plan (`/hesap/plan`), Ayarlar (`/hesap/ayarlar`) bağlantıları; dar ekranda gizlenir |
| `Önizleme` (Preview) | `POST /api/preview`; sonuç üretim akışı ekranında açılır |
| `Üret` (Generate) | `POST /api/generate`; ZIP indirilir, başlıklar özet olarak gösterilir |

**Sol düğüm paleti (node palette), 240 px.** Üstte düğüm türleri, altında katman listesi.

Durum şeması yalnız beş tür kabul eder (`packages/core/src/state.ts`): `service`, `database`,
`queue`, `external`, `ui`. Paletin fazladan şekilleri bu türlerin üstünde bir `props.role`
değeridir; böylece her çizim sunucunun şemasından geçer.

| Düğüm türü | `kind` | `props.role` | Renk |
| --- | --- | --- | --- |
| Servis (service) | `service` | — | vurgu `#6EA8FE` |
| Veritabanı (database) | `database` | — | yeşil `#4ADE80` |
| Kuyruk (queue) | `queue` | — | amber `#FBBF24` |
| Geçit (gateway) | `service` | `gateway` | mor `#A78BFA` |
| İşçi (worker) | `service` | `worker` | camgöbeği `#22D3EE` |
| Önbellek (cache) | `database` | `cache` | soluk metin `#8A97A8` |

Katman listesi tuvaldeki düğümleri `state.nodes` sırasıyla gösterir; bir satıra tıklamak o düğümü
seçer ve tuvali o düğüme kaydırır.

**Orta tuval (canvas).**

- Arka plan `#0B0F14`, ızgara çizgisi `#121821`, ızgara aralığı 40 px.
- Düğüm kartı 200 × 96 px, yarıçap 12, dolgu `#151B23`, kenarlık `#232B36`; seçili kartta kenarlık
  vurgu rengi olur.
- Kart içeriği: tür simgesi (28 × 28, yarıçap 8), `name`, `kind`, ilk iki `props` satırı.
- Bağlantı çizgisi ortogonaldır: yatay, dikey, yatay. Kalınlık 1 px, renk `#232B36`; seçili
  bağlantıda vurgu rengi. Ok ucu hedef düğümde biter.
- Kaydırma ve yakınlaştırma: tekerlek, `+`/`-`/`0` tuşları ve araç çubuğundaki − / + / 1:1
düğmeleri ile %40–%200 arası yakınlaştırma; boş alanda fare ya da tek parmakla sürükleme
pan yapar; düğümler fare ve dokunmayla sürüklenir (`touch-action: none`). Dar ekranda palet
üstte yatay kaydırılan şerit, inspector altta panel olur; 390 px genişlikte yatay taşma
yoktur.
- Birden çok düğüm seçimi ve hizalama yardımcı çizgileri bu turda kapsam dışıdır.

**Sağ inspector, 300 px.** Seçili düğüm için alanlar: Tür (`kind`), Port (`props.port`), Dil
(`props.language`), Sağlık (`props.health`), ardından "Bağlantılar" listesi (`state.edges` içinde
`from` ya da `to` bu düğüm olan satırlar). Altta `Kaydet` düğmesi vardır; seçim yoksa panel boş durum
gösterir.

**Alt durum çubuğu (status bar), 44 px.** Solda `state.nodes.length` düğüm ve `state.edges.length`
bağlantı sayısı; sağda kayıt durumu: `kaydedilmedi` / `kaydediliyor` / `kaydedildi` /
`kaydedilemedi`. Sunucu tarafında otomatik kayıt yoktur: kayıt yalnızca `Kaydet` ile, revizyon
oluşturarak yapılır.

**Açılış, 409 ve çıkış.** Sayfa açılınca `GET /api/projects/{id}/canvas` güncel `state` ve
`version` değerini çizer. `PUT` eski `version` ile `409 version_conflict` dönerse tuval
kazanan durumu ezmez; hata bandı çakışmayı söyler ve `Son sürümü yükle` düğmesi `GET` ile
son revizyonu yükleyip kayıt durumunu `kaydedildi` yapar. Kaydedilmemiş değişiklik varken
`beforeunload` uyarır ve sayfa içi bağlantılar onay dialog'u ister; `Önizleme`/`Üret`
düğmeleri üretim ekranına bu sayfanın içinden geçer.

## 4. Bileşenler

Her bileşenin durumları yazılıdır. Yeni bir bileşen önce bu listeye eklenir.

| Bileşen | Durumlar | Not |
| --- | --- | --- |
| Düğüm kartı (node card) | normal, hover, seçili, sürükleniyor, hatalı | 200 × 96, yarıçap 12 |
| Palet satırı (palette row) | normal, hover, seçili, sürükleniyor | 216 × 36, yarıçap 8, tür rengi noktası |
| Inspector alanı (field) | boş, dolu, hata, salt okunur | `<label for>` her zaman var |
| Birincil düğme (primary button) | normal, hover, basılı, yükleniyor, devre dışı | ekranda tek birincil düğme |
| İkincil düğme (secondary button) | normal, hover, basılı, devre dışı | kenarlıklı, dolgusuz |
| Durum etiketi (status badge) | ok, uyarı, hata, bilgi | simge + kelime; asla yalnız renk |
| Boş durum (empty state) | eylemli, eylemsiz | ilk ekran asla boş kalmaz |
| Hata bandı (error banner) | bilgi, uyarı, hata | `402`, `503`, `403` için; kapatılabilir |
| Yükleme iskeleti (skeleton) | metin, blok, tablo | hareket azaltmada sabit kalır |
| Adım listesi (step list) | bekliyor, çalışıyor, bitti, hata | üretim akışının ilerlemesi |
| Kod bloğu (code block) | normal, kopyalandı | log ve dosya içeriği; yatay kaydırır |
| Dialog | açık, meşgul, hata | odak tuzağı, `Esc`, odağı geri verir |
| Toast | başarı, hata, bilgi | `aria-live="polite"`, 6 sn |

## 5. Tasarım token'ları

Karanlık tema varsayılandır. Değerler CSS değişkenidir ve `:root` altında tanımlanır. Bileşenlerde
satır içi hex kullanılmaz.

| Token | Değer | Kullanım |
| --- | --- | --- |
| `--bg` | `#0B0F14` | sayfa ve tuval arka planı |
| `--panel` | `#11161D` | üst bar, palet, inspector, durum çubuğu |
| `--card` | `#151B23` | düğüm kartı, alan, liste satırı |
| `--card-hover` | `#1A222C` | kart ve satır hover, seçili satır |
| `--border` | `#232B36` | kenarlık, ayırıcı, bağlantı çizgisi |
| `--fg` | `#E6EDF5` | ana metin |
| `--muted` | `#8A97A8` | ikincil metin, etiket |
| `--accent` | `#6EA8FE` | birincil eylem, seçim, odak halkası |
| `--green` | `#4ADE80` | başarı, doğrulama geçti, veritabanı |
| `--amber` | `#FBBF24` | uyarı, kota sınırına yakın, kuyruk |
| `--purple` | `#A78BFA` | geçit (gateway) |
| `--cyan` | `#22D3EE` | işçi (worker) |

Ek kurallar:

- Yazı tipi: **Inter** (400, 500, 600, 700). Yedek: `system-ui, sans-serif`. Kod ve log için
  `ui-monospace, SFMono-Regular, Menlo, monospace`.
- Yarıçap: `8` (düğme, alan, palet satırı), `12` (düğüm kartı, dialog). Pil ve rozetlerde tam
  yuvarlak.
- Izgara aralığı: 40 px. Boşluk ölçeği: 4, 8, 12, 16, 24, 32, 48 px.
- Ölçek: 11 (etiket), 12 (yardımcı metin), 13 (gövde), 16 (düğüm adı), 20 (sayfa başlığı).
- Gölge yok; derinlik kenarlık ve panel rengiyle anlatılır. Yalnızca dialog `0 8px 24px
  rgb(0 0 0 / 0.45)` kullanır.
- Hareket: mikro 120 ms, panel 180 ms, sayfa 240 ms; eğri `cubic-bezier(0.2, 0, 0, 1)`.
  `prefers-reduced-motion: reduce` altında süreler `0.01ms` olur ve dönüşümler kaldırılır.

## 6. Ekranların bağlandığı HTTP uçları

Tüm gövdeler JSON'dur (`Content-Type: application/json`). Gövde sınırı 256 KB; üstü `413
payload_too_large`. Yazma istekleri IP başına dakikada 120 ile sınırlıdır; üstü `429 rate_limited`
ve `Retry-After` (saniye). Oturum çereziyle yapılan her yazma `X-CSRF-Token` başlığı taşır; eksikse
`403 csrf_failed`.

### 6.1 Giriş / kayıt — `/giris`

| Uç | Gövde | Yanıt |
| --- | --- | --- |
| `POST /api/auth/register` | `email`, `password` | `201` `{user: {id, email, plan, authenticated}, csrfToken, expiresAt}` + `Set-Cookie` |
| `POST /api/auth/login` | `email`, `password` | `200` aynı gövde + `Set-Cookie` |
| `POST /api/auth/logout` | — | `200 {ok: true}` + çerezi silen `Set-Cookie` |
| `GET /api/me` | — | `200 {user: {id, plan, email, authenticated}, csrfToken?, trial: {endsAt, active}, quotas: {generate, chat, reverse, sandbox}}` |

- Hatalar: `409 email_taken` (e-posta zaten kayıtlı), `400 invalid_email`, `400 invalid_password`
  (sunucunun istediği en kısa parola uzunluğu mesajda yazar), `401 invalid_credentials` (yanlış
  e-posta ve yanlış parola aynı yanıtı alır), `429 rate_limited` (`Retry-After: 900`).
- Yerel modda (`OAUTH_ISSUER_URL` tanımsız) giriş yoktur: her istek yerel kullanıcıdır ve planı
  `pro`'dur. Arayüz bu modda giriş formunu göstermez, doğrudan workspace listesine gider.
- `csrfToken` yalnızca çerez oturumunda döner; bearer anahtarıyla çalışan istemci onu kullanmaz.
- Çıkışta istemci belleğini temizler ve `/giris` sayfasına döner.

### 6.2 Workspace listesi — `/workspace`

Workspace, kullanıcının projesidir; `workspace` ve revizyon uçları aynı tenant deposunu kullanır.

| Uç | Gövde | Yanıt |
| --- | --- | --- |
| `GET /api/workspaces` | — | `200 {workspaces: [{id, name, createdAt, revisionCount}], count, empty, mode}`; boş hesapta `workspaces: []`, `count: 0`, `empty: true` |
| `POST /api/workspaces` | `name` (1–80 karakter) | `201 {workspace}` |
| `GET /api/workspaces/{id}` | — | `200 {workspace, revisions: [{id, projectId, message, source, createdAt}], packages}` |
| `PATCH /api/workspaces/{id}` | `name` (1–80 karakter) | `200 {workspace}` |
| `DELETE /api/workspaces/{id}` | — | `200 {deleted: true, workspaceId}`; revizyonlar ve paketler de silinir |
| `POST /api/projects/{id}/restore/{revisionId}` | — | `201 {revision, restoredFrom}` |

- Eski `/api/projects` uçları geriye uyumluluk için aynı veriyi sunar (`GET/POST /api/projects`,
  `GET /api/projects/{id}`); yeni arayüz `/api/workspaces` kullanır.
- `mode: "memory"` sunucuda veritabanı olmadığını söyler; ekran "geçmiş kalıcı değil" bandını
  gösterir, işlemler çalışmaya devam eder.
- Yetki kişi başınadır: başka hesabın workspace kimliği `403 forbidden`, hiç kimsenin olmayan
  kimlik `404 not_found`, oturumsuz istek `401 unauthorized` döner.
- `400 invalid_name` boş ya da 80 karakterden uzun ad; `404 not_found` bilinmeyen workspace veya
  revizyon.
- Kimlikler uuid'dir. Biçimi bozuk kimlik (`/api/projects/yok-boyle-proje`) de `404 not_found`
  döner, `500` değil; sunucu bu kimliği veritabanına hiç göndermez.
- Liste her açılışta sunucudan gelir; istemci sıralama dışında sayı üretmez.

### 6.3 Mimari tuvali — `/workspace/:id`

| Eylem | Uç | Gövde | Yanıt |
| --- | --- | --- | --- |
| Aç / yenile | `GET /api/projects/{id}/canvas` | — | `200 {project, version, revisionId, state, revisions, packages}`; `state` boşsa `null`, `version` son revizyon id'si ya da `null` |
| Mimariyi değiştir | `POST /api/chat` | `state`, `message`, `locale`, `demo?`, `apiKey?`, `baseUrl?`, `model?` | `200` `previewResponseSchema` + `chat: {reply, changes, source, intent, notes}` |
| Kaydet | `PUT /api/projects/{id}/canvas` | `state`, `version` (okunan son sürüm; ilk kayıtta `null`), `message?` (≤ 500 karakter), `source?` (≤ 40 karakter, varsayılan `canvas`) | `201 {revision, version, revisionId, stateWarnings?, droppedEdges?}` |
| Geri dön | `POST /api/projects/{id}/restore/{revisionId}` | — | `201 {revision, restoredFrom}` |

`PUT /api/projects/{id}/canvas` her kaydı ayrı bir revizyon olarak saklar; eski bir revizyona
`POST /api/projects/{id}/restore/{revisionId}` ile dönmek yeni bir revizyon üretir ve `GET` bundan
sonra dönen durumu verir. `version` istemcinin en son okuduğu revizyon kimliğidir.

- Biçimi bozuk proje ya da revizyon kimliği `404 not_found` döner; `500` dönmez ve veritabanına
  gitmez.
- **İki sekme çakışması:** iki sekme de aynı `version` ile açılır. İlk sekme kaydeder ve yeni
  `version` alır. İkinci sekme eski `version` ile kaydetmeye çalışırsa `409 version_conflict`
  gövdesi `{error, code, currentVersion, currentRevisionId, currentState}` döner; tuval
  kazanan durumu ezmez, kullanıcıya son sürümü yüklemesini söyler. Yeniden `GET` yapan sekme
  yeni `version` ile kaydedebilir.
- **Düğüm silme tutarlılığı:** `state` içindeki düğüm listesinde olmayan düğüme bağlı kenarlar
  ve `from === to` döngüleri sunucuda kayıt sırasında atılır; yanıt `droppedEdges` sayısını verir.
  `POST /api/projects/{id}/revisions` da aynı temizliği uygular.
- Mimari modeli `archStateSchema`'dır: `version`, `nodes[{id, kind, name, props}]`,
  `edges[{id, from, to, protocol}]`, `decisions[]`, `entities[]`. `kind` beş değerden biridir ve
  `protocol` `http`, `grpc`, `event` ya da `sql` olur. Tuval yalnızca `nodes` ve `edges` çizer;
  `entities` ve `decisions` inspector'ın alt sekmelerinde listelenir.
- `400 invalid_request` eksik/hatalı `version` gövdesi, `400 invalid_state` şema hatası,
  `401 unauthorized`, `403 forbidden` başka hesabın projesi, `404 not_found`, `400 empty_message`
  boş komut, `402 payment_required` kota, `409 version_conflict` eski sürüm.
- `stateWarnings` bir uyarı bandıdır, hata değildir: eski sürümden taşınan state uyarıyla açılır.

### 6.4 Düğüm paleti — `/workspace/:id/palet`

Paletin kendi HTTP ucu yoktur. Yeni düğüm iki yoldan eklenir:

1. Yerel: paletten sürükleme ya da satıra tıklama, istemcide taslak `state` üretir; tuval `Kaydet`
   diyene kadar hiçbir istek gitmez.
2. Komutla: kullanıcı metin yazarsa `POST /api/chat` çağrılır (gövde ve yanıt §6.3 ile aynıdır).

Ekranın tek ağ işi, açılışta `GET /api/projects/{id}/canvas` ile mevcut `state`'i doğrulamaktır.

### 6.5 Inspector — `/workspace/:id/dugum/:nodeId`

Sunucuda düğüm bazlı uç yoktur. Alanlar açılışta `GET /api/projects/{id}/canvas` yanıtındaki
`state`'ten doldurulur. Değişiklik yerelde tutulur; `Kaydet` `PUT /api/projects/{id}/canvas`
çağırır, `version` ve `source: "canvas"` gönderir. Bağlantı ekleme, çıkarma ve düğüm silme de aynı
revizyon isteğiyle kaydedilir; silinen düğüme bağlı kenarlar istemcide ve sunucuda temizlenir.

### 6.6 Üretim / çalıştırma akışı — `/workspace/:id/uret`

| Eylem | Uç | Gövde | Yanıt |
| --- | --- | --- | --- |
| Önizleme | `POST /api/preview` | `idea` **veya** `state`, `demo`, `apiKey`, `baseUrl`, `model`, `packageManager`, `testRunner`, `locale`, `sandbox`, `webSearch`, `searchProvider` | `200` `previewResponseSchema` (+ `sandbox` özeti) |
| ZIP üret | `POST /api/generate` | aynı gövde + `projectId?`, `revisionId?` | `200` `application/zip` |
| Çalıştır | `POST /api/sandbox` | aynı gövde + `sandbox`, `fallback` | `200` `sandboxResponseSchema` |

`previewResponseSchema` alanları: `locale`, `state`, `stateWarnings?`, `diagram`, `files`,
`summary: {nodes, edges, entities, decisions, tasks, waves, tokenizer}`, `tasks[]`
(`id, title, dependsOn, wave, files, tokens, entities`), `metrics[]` (`name, value, target, pass`),
`validation: {ok, passRate, unresolvedRefs, deterministicCoverage, checksRun, issues[]}`,
`artifacts[]`, `sandbox?` (`requested, resolved, fallback, drivers[]`), `research?`, `searchNote?`.

ZIP yanıtının başlıkları: `Content-Type: application/zip`,
`Content-Disposition: attachment; filename="agent-package.zip"`, `X-Metrics-Passed`, `X-Package-SHA256`,
`X-Task-Count`, `X-Validation` (`ok` \| `failed`), `X-Entities`, `X-State-Warnings`, `X-Tokenizer`,
`X-Locale`. Arayüz dosyayı bu adla indirir ve başlıkları özet satırında gösterir.

`sandboxResponseSchema` alanları: `driver`, `isolation`, `exitCode`, `stdout`, `stderr`,
`durationMs`, `timedOut`, `command`, `workspace`, `resolved`, `requested`, `fallback`, `files`,
`validation`.

- **İlerleme:** sandbox çağrısı tek istektir ve sunucu ara ilerleme yayınlamaz. Bu yüzden adım
  listesi istemci tarafında çalışır: `hazırlanıyor → önizleme → paket → çalıştırma → bitti`. Sunucu
  yanıtı gelmeden "bitti" gösterilmez; adım ancak gerçek yanıtla ilerler.
- **Log:** `command`, `stdout`, `stderr` ve `exitCode` kod bloğunda gösterilir. `timedOut: true`
  ayrı bir uyarı satırı basar. `driver !== requested` ise ya da `fallback: true` ise "yedek sürücü"
  etiketi çıkar.
- Hatalar: `400 invalid_sandbox`, `400 sandbox_unavailable`, `400 sandbox_failed`,
  `400 invalid_state`, `400 invalid_package_manager`, `400 invalid_test_runner`,
  `402 payment_required`, `413`, `429`.
- Doğrulama başarısızsa (`validation.ok: false`) üretim durmaz: ZIP yine indirilir, başlıkta
  `X-Validation: failed` gelir ve ekran bunu uyarı bandıyla söyler.

### 6.7 Plan ve kota — `/hesap/plan`

| Uç | Gövde | Yanıt |
| --- | --- | --- |
| `GET /api/me` | — | `user`, `trial`, `quotas` (bkz. §6.1) |
| `GET /api/quota` | — | `200 {plan, period: {start, end}, resetsAt, quota: {generate, chat, reverse, sandbox}, credits: {balance}, usage: {daily, weekly}}`; her kota `{limit, used, remaining}` |
| `POST /api/billing/checkout` | — | `200 {checkoutUrl}`; `503 billing_disabled`; `503 checkout_unavailable` |
| `POST /api/trial` | `email?`, `deviceId?` | `201 {plan: "pro", trial: {endsAt, active: true, days: 14}}` |
| `GET /api/version` | — | `200 {name, version, tokenizer, locales[]}` |

Plan başına aylık kota (`DEFAULT_QUOTAS`, `GET /api/me` aynı sayıları döner):

| Plan | generate | chat | reverse | sandbox |
| --- | --- | --- | --- | --- |
| `free` | 50 | 25 | 5 | 5 |
| `pro` | 2,000 | 1,000 | 200 | 200 |
| `team` | 15,000 | 8,000 | 1,500 | 1,500 |
| `startup` | 70,000 | 35,000 | 7,000 | 7,000 |
| `business` | 150,000 | 75,000 | 15,000 | 15,000 |

- Plan ekranı `GET /api/quota` kullanır: plan, aylık kota (`limit`, `used`, `remaining`), kredi
  bakiyesi (`credits.balance`), sıfırlanma tarihi (`resetsAt`, sonraki ayın ilk UTC anı) ve son 24
  saat / son 7 gün toplam kullanımı (`usage.daily`, `usage.weekly`) tek yanıtta gelir. Aylık kota
  ile kredi bakiyesi yan yana gösterilir; krediler yalnız aylık kota dolunca harcanır.
- Ekran dört kota satırını (`generate`, `chat`, `reverse`, `sandbox`) kullanılan/kalan sayısı ve
  çubukla gösterir. `generate` hakkı bitmişse ve kredi bakiyesi de sıfırsa "Üretime başla" düğmesi
  kapalıdır; nedeni görünür metin ve `aria-describedby` ile yazar. Kota bitmiş ama kredi varsa
  düğme açık kalır ve krediden harcanacağı yazılır. `POST /api/billing/checkout` `503` dönerse
  yükseltme düğmesi "Destek ile iletişim" olur ve ikinci istek göndermez.
- `used` alanı `/api/me` içinde yoktur; ekran `/api/me` yanıtındaki yalnız hakkı gösterir. Aylık
  kullanım ve kalan hak için `/api/quota` okunur. "Kalan" sayısı uydurulmaz.
- **402 `payment_required`** gövdesi: `error`, `code`, `reason` (`credits_exhausted` \|
  `quota_exhausted` \| `plan_required`), `plan`, `action`, `limit`, `used`, `resetsAt`, `upgrade`, ve yapılandırıldıysa
  `checkoutUrl` + `upgradeUrl`. `resetsAt` yerel tarih olarak yazılır; `sandbox: 0` ise sebep
  `plan_required` olur ve sıfırlanma tarihi gösterilmez.
- **503 `billing_disabled`** gövdesi `{message: "billing_disabled", code: "billing_disabled"}`.
  Ödeme yolu kapalıyken (`BILLING_ENABLED` `true` değil) yükseltme düğmesi "destek ile iletişim"
  olur ve istek göndermez.
- **503 `checkout_unavailable`**: ödeme açık ama `POLAR_CHECKOUT_URL` tanımsız. `checkoutUrl` alanı
  da gelmez; aynı "destek ile iletişim" davranışı geçerlidir.
- Deneme: `409 device_used`, `409 trial_unavailable`, `404 not_found`, `400 invalid_device`. Süresi
  biten deneme `/api/me` üzerinden plan `free` okunur; ikinci deneme önerilmez.

### 6.8 Ayarlar — `/hesap/ayarlar`

| Uç | Gövde | Yanıt |
| --- | --- | --- |
| `GET /api/settings/profile` | — | `200 {profile: {id, name, email, plan}}` |
| `PATCH /api/settings/profile` | `name?` (1–80 karakter veya `null`), `email?` | `200 {profile}`; `400 invalid_profile` / `invalid_email`, `404 not_found`, `409 email_taken` |
| `GET /api/keys` | — | `200 {keys: [{id, name, prefix, createdAt, lastUsedAt, revokedAt}]}` |
| `POST /api/keys` | `name?` (≤ 80 karakter) | `201 {token, key}`; `400 invalid_request` |
| `DELETE /api/keys/{id}` | — | `200 {revoked: true}`; `404 not_found` |
| `GET /api/settings/sessions` | — | `200 {sessions: [{id, createdAt, expiresAt, revokedAt, current}]}` |
| `DELETE /api/settings/sessions/{id}` | — | `200 {revoked: true, sessionId}`; `404 not_found`; geçerli oturumsa çerezi siler |
| `POST /api/settings/sessions/revoke-others` | — | `200 {revoked: count}`; geçerli oturum dışındaki etkin oturumları kapatır |
| `GET /api/i18n?locale=tr` | — | `200 {locale, defaultLocale, locales[], messages}`; `locale` yoksa kayıtlı kullanıcı dili, sonra `arch_locale` çerezi, sonra `Accept-Language` kullanılır |
| `GET /api/me` | — | hesap, plan, `csrfToken` |
| `POST /api/auth/logout` | — | oturumu kapatır |

- Profil yalnız oturum açmış hesabın kendi kaydıdır; e-posta küçük harfe çevrilir, başka hesabın
  adresini almak `409 email_taken` döner. Hesabı olmayan yerel kullanıcıda `GET` alanları `null`
  verir, `PATCH` `404 not_found` döner. Şifre ve oturum belirteci yanıta hiç girmez.
- `token` (`arch_live_…`) yalnızca oluşturma yanıtında bir kez görünür. Dialog içinde kopyalama
  düğmesi ve "bir daha gösterilmez" uyarısı vardır; sunucu yalnızca hash saklar.
- Liste satırı `prefix` + `…` gösterir, tam anahtarı asla; yanıtlarda `tokenHash` bulunmaz.
  `revokedAt` doluysa satır "iptal edildi" olur ve silme düğmesi gizlenir. Başka hesabın anahtarı
  için silme `404 not_found` döner.
- Oturum listesi `tokenHash` içermez; `current: true` isteği yapan çerez oturumunu gösterir.
  Başka hesabın oturumunu silmek `404 not_found` döner. `revoke-others` geçerli oturumu bırakır,
  diğer etkin oturumları kapatır ve kapatılan sayısını verir. Geçerli oturum silinirse çerez
  temizlenir ve ekran `/giris` sayfasına döner; diğer oturumlar ve anahtar iptalleri onay dialog'u
  ister. Düz API anahtarı yalnızca dialog'da görünür, kapatılınca DOM'dan silinir.
- Dil seçici `#language-select` 8 dili listeler. Seçim `PATCH /api/settings/profile {locale}` ile
  kaydedilir (`profile.locale`); yerel modda hesap satırı olmadığı için `arch_locale` çerezi
  yazılır ve `200 {profile: {..., locale}}` döner. Yanıt `Set-Cookie: arch_locale=...` taşır.
  Ekran `GET /api/i18n?locale=...` kataloğunu tazeler, `APP.applyI18n()` metinleri çevirir ve
  `<html lang>` değerini günceller; sonraki sayfa yüklemesi sunucudan seçilen dille gelir.
- `GET /api/settings/profile` kayıtlı dil varsa `profile.locale` alanını döner; yoksa alan yoktur.

## 7. Boş, yükleme ve hata durumları

| Ekran | Boş | Yükleme | Hata |
| --- | --- | --- | --- |
| Workspace listesi | "Henüz proje yok" + "Yeni proje" birincil düğmesi | 3 satır iskelet | `401` → girişe yönlendir; ağ hatası → yeniden dene |
| Tuval | "Mimari boş" + palet ipucu; temel düğümler hazır öneri olarak sunulur | Tuval iskeleti, palet ve inspector soluk | `404 not_found` → workspace listesine dön; `400 invalid_state` → hata bandı |
| Palet | — | 6 satır iskelet | Uç yok; ağ hatası palet içinde bant olarak |
| Inspector | "Düğüm seçilmedi" | Alanlar iskelet | Kayıt hatası `Kaydet` yanında satır içi hata |
| Üretim akışı | "Henüz çalıştırma yok" + "Önizle" | Adım listesi + iskelet log | `402` → kota bandı; `400` → kod ve mesaj; `timedOut` → uyarı |
| Plan / kota | — | Ölçer iskeleti | `/api/quota` veya `/api/me` hatasında uyarı bandı + `Yeniden dene` |
| Ayarlar | "Anahtar yok" + "Anahtar oluştur" | Liste iskeleti | `400`, `401`, `403`, `404`, `405`, `409`, `429` için satır içi mesaj; oturum listesi boşsa açıklayıcı boş durum |
| Giriş / kayıt | — | Düğme yükleniyor durumu | Alan altında hata; `429` için geri sayım |

Genel kurallar:

- Hata metni ne olduğunu ve ne yapılacağını söyler; `code` değeri teknik ayrıntı olarak `<details>`
  içinde durur.
- `402` ve `503` yanıtları bandı açar ve kullanıcıyı plan ekranına bağlar.
- `GET /api/quota` oturum ister: oturumsuz istek `401 unauthorized` döner.
- İstek sürerken düğme yükleniyor durumuna geçer ve tekrar gönderilmez.
- Başarılı yazmadan sonra toast 6 saniye kalır, `aria-live="polite"` ile duyurulur.

## 8. Klavye kısayolları

Kısayollar tuvalde ve üretim akışında geçerlidir. Metin alanına odaklanmışken tek harfli kısayollar
çalışmaz.

| Kısayol | Eylem |
| --- | --- |
| `Cmd/Ctrl + Enter` | Önizle (`POST /api/preview`) |
| `Cmd/Ctrl + Shift + Enter` | Üret (`POST /api/generate`) |
| `Cmd/Ctrl + S` | Kaydet (revizyon oluştur) |
| `N` | Düğüm paletini aç ve ara |
| `I` | Inspector'ı aç / kapat |
| `Delete` / `Backspace` | Seçili düğümü ya da bağlantıyı sil (onay ister) |
| `Esc` | Dialog veya paneli kapat, seçimi bırak |
| `+` / `-` / `0` | Yakınlaştır / uzaklaştır / %100 |
| `Ok tuşları` | Tuvalde seçili düğümü 8 px, `Shift` ile 1 px kaydır |
| `Tab` / `Shift + Tab` | Odak sırasıyla ilerle / geri git |
| `?` | Kısayol listesini aç |

## 9. Erişilebilirlik (WCAG 2.2 AA)

- **Kontrast.** `--fg` / `--bg` ≈ 16.4:1, `--muted` / `--bg` ≈ 6.5:1, `--muted` / `--panel` ≈ 6.3:1,
  `--accent` / `--bg` ≈ 8.0:1, `--green` / `--bg` ≈ 11:1. `--border` / `--bg` ≈ 1.4:1'dir ve yalnızca
  metin dışı ayırıcı olarak kullanılır. Vurgu üstündeki metin `#08111C`'dir.
- **Odak halkası.** Her etkileşimli öğede 2 px `--accent` halka, 2 px boşlukla; `:focus-visible`
  ile çizilir. Fare tıklamasında halka çıkmaz ama klavye odağı her zaman görünür.
- **Ekran okuyucu.** Bir sayfada tek `h1`. Düğüm kartı `role="button"`, `aria-label` olarak
  "Servis: auth-service, 3 bağlantı" gibi okunur. Tuval `role="application"` ve kısa bir kullanım
  açıklaması taşır; tüm işlemler klavyeyle yapılabilir. Bağlantılar `aria-describedby` ile
  "auth-service → postgres" biçiminde listelenir.
- **Durum.** Her etiket simge + kelime taşır; renk tek başına anlam taşımaz. Adım değişimleri ve
  kota uyarıları `aria-live` ile duyurulur.
- **Form.** Her alanda `<label for>`; hata `aria-describedby` ile alana bağlanır; `required` ve
  `aria-invalid` doğru kullanılır.
- **Metin ve yakınlaştırma.** %200 yakınlaştırmada kayıp yok, 320 px genişlikte yatay kaydırma yok;
  log ve kod blokları kendi çerçevesinde kayar.
- **Hareket.** `prefers-reduced-motion: reduce` altında animasyon kapalı; yanıp sönen içerik yok.
- **Dil.** `<html lang="tr">` (ya da `en`); dil değişimi bu değeri günceller.

## 10. Arayüz metinleri

Arayüz 8 dili destekler: `tr`, `en`, `de`, `es`, `fr`, `pt`, `ja`, `zh`. Varsayılan sayfa dili
`tr`'dir; kullanıcı ayarlarda seçtiği dil kalıcıdır. Metinler bileşen içinde değil,
`packages/core/src/i18n/` altındaki tek katalogda durur: belge anahtarları `locales/*.ts`,
arayüz anahtarları (`nav.*`, `common.*`, `canvas.*`, `palette.*`, `run.*`, `settings.*`,
`page.*`) `ui.ts` dosyasındadır. `GET /api/i18n` bu iki kataloğu birleştirip döner. Ekranlara
seçilen dilin mesajları `window.__MESSAGES__` ve `window.__LOCALE__` olarak gömülür; statik metinler
sunucuda `localizeHtml` ile, sonra istemcide `APP.applyI18n()` (`data-i18n`,
`data-i18n-label`, `data-i18n-placeholder`) ile değişir. Tuval metinleri ve `POST /api/preview`,
`/api/generate`, `/api/sandbox` gövdesindeki `locale` sayfanın dilinden gelir; sabit `"tr"` yoktur.

| Anahtar | Metin |
| --- | --- |
| `nav.workspaces` | Workspace'ler |
| `nav.plan` | Plan ve kota (plan and usage) |
| `nav.settings` | Ayarlar (settings) |
| `canvas.preview` | Önizleme (preview) |
| `canvas.generate` | Üret (generate) |
| `canvas.save` | Kaydet |
| `canvas.saved` | Kaydedildi |
| `canvas.unsaved` | Kaydedilmedi |
| `palette.title` | Düğümler (nodes) |
| `palette.layers` | Katmanlar (layers) |
| `inspector.title` | Seçili düğüm (selected node) |
| `inspector.connections` | Bağlantılar (connections) |
| `inspector.empty` | Düğüm seçilmedi |
| `run.preview` | Önizleme (preview) |
| `run.build` | ZIP üret (generate) |
| `run.execute` | Çalıştır (run) |
| `run.log` | Log |
| `run.logEmpty` | Henüz çıktı yok |
| `run.timeout` | Çalıştırma zaman aşımına uğradı |
| `run.fallback` | Yedek sürücü kullanıldı |
| `quota.title` | Kota ve plan (quota and plan) |
| `quota.used` | Bu ay kullanılan |
| `quota.resets` | {tarih} tarihinde sıfırlanır |
| `quota.exhausted` | Aylık hak doldu |
| `quota.planRequired` | Bu araç ücretli plan gerektirir |
| `quota.upgrade` | Planı yükselt |
| `quota.contactSupport` | Destek ile iletişim |
| `quota.billingDisabled` | Ödeme yolu bu sunucuda kapalı |
| `keys.title` | API anahtarları (API keys) |
| `keys.create` | Anahtar oluştur |
| `keys.revealOnce` | Bu anahtarı şimdi kopyala. Bir daha gösterilmez. |
| `keys.revoke` | İptal et |
| `keys.revoked` | İptal edildi |
| `empty.projects` | Henüz proje yok |
| `empty.canvas` | Mimari boş. Paletten bir düğüm ekle. |
| `common.retry` | Yeniden dene |
| `common.copy` | Kopyala |
| `common.copied` | Kopyalandı |

Yazım kuralları: cümle biçimi, ünlem yok, düğmedeki fiil toast'ta aynı kalır. Sayı ve tarih `Intl`
ile etkin dile göre yazılır. `{ad}` yer tutucuları çevrilmiş parçalarla birleştirilmez.

## 11. İlgili belgeler

Hukuk metinleri şu an arşivde, yayında değil; ürün oturunca yeniden yazılacak.

| Belge | Ne anlatır |
| --- | --- |
| [`archive/legal/README.md`](archive/legal/README.md) | kullanım koşulları ve aydınlatma metinleri, lisanslar, doldurulacak `⟨DOLDUR⟩` alanları |
| [`archive/legal/terms-of-service.tr.md`](archive/legal/terms-of-service.tr.md) | kullanım koşulları; çıktının doğrulanması ve sorumluluk sınırı |
| [`archive/legal/privacy-notice.tr.md`](archive/legal/privacy-notice.tr.md) | KVKK aydınlatma metni; hesap, oturum, kullanım ve ödeme verisi |
| [`CHANGELOG.md`](CHANGELOG.md) | sürüm sürüm ne çıktı; `## [2.6.0]` bu turun tuvalini anlatır |
| [`docs/plan/project-summary.md`](docs/plan/project-summary.md) | devir notu: ne tamamlandı, hangi sayılar ölçüldü |

Ekran metinleri hukuki metinle çelişmemelidir: arayüz "sorunsuz çalışır" gibi bir garanti
yazmaz, çıktının doğrulanması gerektiğini söyler.

## 12. Sınırlar

Bu belgede karşılığı olmayan ve kodda ucu bulunmayan şeyler:

- Gerçek zamanlı sandbox ilerlemesi yok; ilerleme istemci adımlarıyla gösterilir. Sunucu akışı
  yalnızca `POST /api/reverse/jobs` + `GET /api/reverse/jobs/{id}/events` (SSE) için vardır.
- Kota kullanım sayacı (`used`) her ekranda okunamaz; yalnız `402` gövdesinde gelir.
- Düğüm bazlı CRUD ucu yok; kayıt tüm `state` üzerinden revizyon olarak yapılır.
- Tema seçimi karanlık ve açıktır; tüm sayfalar (giriş, uygulama, `/canvas`, `/api/docs`) tek `THEME_BOOT_SCRIPT` ile açılır (önce `localStorage`, sonra `prefers-color-scheme`).
