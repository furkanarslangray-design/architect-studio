# Architect Studio — Ticari Sürüm Yol Haritası (`all.md`)

**Yazan:** Buffy · 6 Aralık 2026
**Kaynak:** `my.md` (Task 1–8) + kod taraması (main `8ec3ad8`) + CI durumu
**Nasıl kullanılır:** Her bölüm tek bir Code sohbeti = tek oturum. Bölümlerdeki `PROMPT` bloklarını olduğu gibi sohbete yapıştır. Bir bölüm bitmeden sonrakine geçme; sıra bağımlılık sırasıdır.

---

## 0. Bugünkü gerçek (6 Aralık 2026)

| Konu | Durum |
|---|---|
| `main` | `8ec3ad8`, CI yeşil (`verify` + `docker`), 358 test geçiyor, açık issue yok |
| my.md Task 1–5 | ✅ tamam (Postgres store, OAuth + API key, Streamable HTTP MCP, R2/S3, Polar webhook) |
| my.md Task 6 | ⚠️ kısmi: `packages/billing/src/{entitlements,meter,gate}.ts` var, ürün yüzeyinde gate yok, UI'da kullanım göstergesi yok |
| my.md Task 7 | ❌ başlamamış: `packages/reverse/src/clone.ts` yok, `repoUrl` girdisi yok |
| my.md Task 8 | ❌ başlamamış: kodda `ARCHITECT_REMOTE_MODE` hiç geçmiyor, remote modda container zorunluluğu yok |
| Gerçek kanıt | ❌ GitHub OAuth (`/authorize` → 503), gerçek S3/R2 yükleme, gerçek Polar webhook, REA CLI |
| Prod sertliği | ❌ `DATABASE_URL`/`S3_BUCKET` yoksa auth+billing+object store sessizce belleğe düşüyor; tek koruma `server.ts:857` |

Ticari sürüm için gereken toplam: **6 aşama, 16 iş kalemi**. Aşağıdaki sıra ile yaklaşık 8–12 hafta.

---

## Her görevde geçerli kurallar

1. **Nx tek orkestratör.** Paket oluşturmak gerekirse yalnız `pnpm nx g @architect-studio/workspace-plugin:package <ad> --description="..."`.
2. **Doğrulama:** değişen proje için `pnpm nx run <proje>:typecheck` + `pnpm nx run <proje>:test`; tur sonunda bir kez `pnpm nx affected -t typecheck test`.
3. **Düşük CPU / ağsız:** `pip`/`docker build`/tarayıcı E2E yok. Testlerde ağ yok; gerçek servis gerekiyorsa `describe.skipIf(!process.env.X)`.
4. **Sırlar:** Hiçbir token dosyaya, commit'e veya sohbete yazılmaz.
5. **Commit:** görev başına tek commit, conventional-commit başlığı, gövdede eklenen değişmezi yaz. Push et.
6. **Bitmiş sayılma:** typecheck 0 hata, testler yeşil, yeni davranışı kanıtlayan en az 1 test (değişiklik geri alınınca kırmızıya düşen), `module-boundaries.test.ts` yeşil, `git status` sadece istenen dosyalar.
7. **Geri alınamaz işlem yok:** main'e force-push, dal silme, `.env`/`*.db` commit etme.

---

## AŞAMA A — Çekirdeği ticari sertliğe çıkar (1 hafta)

### A1. Task 6'yı bitir: entitlement gate + usage meter, ürün yüzeyinde

**Ne:** `billing` paketindeki gate/meter'ı hem HTTP hem MCP yüzeyine bağla, kullanıcıya görünür kullanım göstergesi ekle.
**Neden:** Ödeme altyapısı var ama kimse limitlere takılmıyor → bugün para kazanma mekanizması ölü.
**Kabul:** free planda 20 `architect.generate` geçer, 21.si `402 payment_required` + `checkoutUrl`; MCP'de `isError: true` + `structuredContent.code = "payment_required"`; `architect_sandbox` free planda `plan_required`; meter yalnız başarılı çağrıdan sonra ve yanıt gönderildikten sonra; vendor hatası tool çağrısını düşürmez; 401 asla 402'ye dönüşmez.

```
PROMPT:
Task 6'yı bitir: entitlement gate + usage meter'ı hem HTTP hem MCP yüzeyinde çalıştır.

Mevcut durum: packages/billing/src/gate.ts, meter.ts, entitlements.ts ve app/tests/quota.test.ts var
ama ürün yüzeyine bağlı değil. my.md §9'daki plan limitleri esas alınacak.

1. gate.ts'i tek karar fonksiyonu olarak tamamla: authorizeTool(ctx, tool) →
   {ok:true} | {ok:false, reason:"quota_exhausted"|"plan_required"|"unauthenticated", checkoutUrl?}
2. HTTP: 402 Payment Required + {code:"payment_required", reason, checkoutUrl, upgrade}.
   MCP: tool result {isError:true, content:[...], structuredContent:{code:"payment_required", reason, checkoutUrl}}.
   Bu şekli docs/mcp.md'ye sözleşme olarak yaz.
3. Auth önce gelir: kimlik yoksa 401, 402 değil.
4. Meter: yalnız başarılı çağrıdan sonra, yanıt gönderildikten sonra; bellekte kuyruk (25 adet veya
   10 sn), idempotencyKey = userId:requestId. POLAR_ACCESS_TOKEN yoksa no-op.
5. Kullanım göstergesi: mevcut Studio arayüzünde plan etiketi + "bu ay X/Y" satırı, mevcut tasarım
   diline uy; yeni sayfa açma. Limit dolunca aksiyon devre dışı ve nedeni görünür olsun.
6. Testler: 20/21 sınırı, sandbox plan_required, pro cap aşımı, meter flush (boyut + zaman),
   vendor throw, 401→402 olmaması.

Kısıt: ağ yok, canlı Polar/S3 yok; fake fetch + memory store.
Bitince: ne yaptığını, hangi testlerin geçtiğini, neyin denenmediğini yaz. Commit + push.
```

### A2. Prod yapılandırma koruması (`assertProductionConfig`)

**Ne:** `NODE_ENV=production` iken `DATABASE_URL`, `OAUTH_ISSUER_URL`/`GITHUB_CLIENT_*`, `S3_BUCKET`, `POLAR_*` eksikse süreci başlatma.
**Neden:** Bugün eksik env sessizce belleğe düşüyor → restart'ta oturumlar, plan bilgisi ve indirme linkleri buharlaşır. Ticari sürümde bu bir kesinti değil, veri kaybı olayıdır.
**Kabul:** memory store'a prod'da düşüldüğünde açık hata; dev/test davranışı aynı; tek test bunu kanıtlıyor.

```
PROMPT:
NODE_ENV=production altında sessiz geri düşmeyi yasakla.

1. packages/app/src/config.ts (yeni): assertProductionConfig(env) → sorun listesi döndürür ve
   createServer() başında NODE_ENV==="production" ise hata atar (tek mesajda tüm eksikleri listele).
   Zorunlu: DATABASE_URL (memory auth/billing store yasak), OAUTH_ISSUER_URL + GITHUB_CLIENT_ID +
   GITHUB_CLIENT_SECRET (yoksa /authorize 503 kalıyor), S3_BUCKET + S3_ACCESS_KEY_ID +
   S3_SECRET_ACCESS_KEY (memory object store "memory://" presigned URL üretiyor, hiçbir şey servis
   etmiyor), POLAR_ACCESS_TOKEN (metering sessiz ölü).
2. auth-store.ts:158 ve billing.ts:35'teki memory fallback'ler prod'da erişilemez olsun;
   ARCHITECT_ALLOW_EPHEMERAL_STATE=1 sadece açıkça istenirse izin versin (dev/demo için).
3. Test: prod + eksik env → hata ve mesajda eksik değişkenlerin adları; prod + tam env → geçer;
   NODE_ENV=test → bugünkü davranış aynen.
4. docs/deployment.md'ye "zorunlu değişkenler" tablosu.

Kısıt: ağ yok. Commit + push.
```

### A3. `contract.ts` ↔ `server.ts` kayma testi

**Ne:** `contract.ts`'teki 16 ucun her biri router'da gerçekten karşılanıyor mu, ve router'da contract dışı uç var mı.
**Neden:** İki kaynak elle senkron; ilk kaymada istemciler 404 alır ve kimse fark etmez.
**Kabul:** Bir ucu contract'tan silen ya da router'da isim değiştiren yama testi kırar.

```
PROMPT:
contract.ts ile server.ts router'ı arasında kayma olmadığını kanıtlayan test ekle
(packages/app/tests/contract-drift.test.ts).

1. contract.ts'teki her uç için: server'a bağlan (127.0.0.1:0), doğru method ile istek at,
   dönen durum 404/405 OLMAMALI (401/400/422 kabul; uç orada demek).
2. Ters yön: server.ts'te literal olarak görünen her pathname contract ENDPOINTS listesinde olmalı.
   Listede olmayan bir literal yol varsa test kırmızı.
3. Bilinçli istisnalar için tek bir EXEMPT listesi tut (OAuth alt yolları, '/' ,'/api/health' vb.) ve
   nedeni yorumda yaz.
4. Test ağsız çalışsın: gerçek sunucu 127.0.0.1 üstünde, dış istek yok.

Kısıt: yeni bağımlılık yok. Commit + push.
```

---

## AŞAMA B — Task 7: uzak repo klonlama (güvenli) (1 hafta)

**Ne:** `architect_reverse_engineer` ve `POST /api/reverse` `repoUrl` kabul etsin; remote modda `path` tamamen yasak.
**Neden:** Bugün remote kullanıcı yalnız sunucunun diskindeki yolu tarayabiliyor — çok kiracılı bir sunucuda bu bir güvenlik açığı, aynı zamanda ürünün en çok istenen özelliğini engelleyen şey.
**Kabul:** my.md §10 Task 7'deki 10+ URL doğrulama testi, argv kontrolü, token argv'de yok, timeout'ta ve hatada geçici dizin silinmiş, boyut/dosya sayısı sınırı yapısal hata döndürüyor.

```
PROMPT:
my.md Task 7'yi uygula: uzak GitHub deposu klonlama (packages/reverse/src/clone.ts + app/mcp bağlantısı).

1. Saf doğrulama fonksiyonu (I/O yok, önce testleri yazılır): owner/repo, https://github.com/owner/repo,
   https://github.com/owner/repo.git kabul; .git uzantısı opsiyonel. Reddet: http/git/file şemaları,
   user:pass içeren URL, varsayılan dışı port, query/fragment, "..", "-" ile başlayan segment,
   github.com dışı host (GIT_CLONE_ALLOWED_HOSTS boşsa). URL'yi parse edip yeniden kur; kullanıcının
   ham string'ini spawn'a asla verme.
2. Klonlama: spawn("git", ["-c","credential.helper=","-c","http.followRedirects=false","clone",
   "--depth","1","--single-branch","--no-tags","--no-hardlinks",url,dir], {shell:false, env:SAFE_ENV}).
   SAFE_ENV: PATH, izole HOME, LANG, GIT_TERMINAL_PROMPT=0.
   Özel repo: token URL'ye yazılmaz; 0700 geçici dizinde GIT_ASKPASS script'i, finally'de silinir.
3. withTimeout (GIT_CLONE_TIMEOUT_MS=60000), sonra boyut (200 MB) ve dosya sayısı (20.000) kontrolü;
   aşımda yapısal hata, çökme değil.
4. mkdtemp + try/finally rm; rm'den önce prefix doğrulaması.
5. Mevcut reverse kuyruğundan geçir (eşzamanlılık 2). remote modda path → path_not_allowed.
   path ve repoUrl birlikte ya da ikisi de yoksa → 400 invalid_target.
6. Testler ağsız: clone enjekte edilir; 10+ URL tablosu, argv'de --depth 1 ve token yok, timeout/hata
   temizliği, aşırı boyut.

Kısıt: yeni bağımlılık yok. Gerçek klon testi yalnız describe.skipIf(!process.env.TEST_GIT) ile.
Commit + push.
```

---

## AŞAMA C — Task 8: remote modda container zorunluluğu (3–5 gün)

**Ne:** `ARCHITECT_REMOTE_MODE=1` iken sandbox yalnız `docker`/`podman` sürücüsüyle çalışsın; yoksa `remote_isolation_required`.
**Neden:** `temp-dir` sürücüsü güvenilmeyen kodu doğrudan host'ta çalıştırır. Çok kiracılı sunucuda bu, tek bir kötü niyetli paketle tüm müşterilerin verisini riske atar.
**Kabul:** remote modda `temp-dir` seçilemez, container argv'de tüm kısıtlama bayrakları var, yerel modda `auto → temp-dir` aynen çalışıyor.

```
PROMPT:
my.md Task 8'i uygula: remote modda container zorunluluğu.

1. ARCHITECT_REMOTE_MODE=1 iken sandbox sürücü seçimi yalnız docker veya podman olabilir;
   temp-dir/bwrap/firejail/systemd-run elenir. Hiçbiri yoksa SandboxUnavailableError
   (code:"remote_isolation_required", mesaj eksik çalışma zamanını adıyla söyler). Sessiz geri düşme yok.
2. Container bayrakları: --network none --memory 512m --memory-swap 512m --cpus 1 --read-only
   --tmpfs /tmp:size=64m,noexec,nosuid --pids-limit 256 --cap-drop ALL
   --security-opt no-new-privileges --user 65534:65534 --workdir /workspace
   Host env aktarımı yok; tek mount üretilen paketin geçici dizini (read-only).
3. Yerel mod davranışı değişmez (auto → temp-dir). Sürücü sırası dokümante edilir ve test edilir.
4. .env.example (ilk satır [TEMPLATE] kalacak) + README.md/README.tr.md güncelle; remote modun
   container gerektirdiğini yaz. Sürüm politikası metnine dokunma; 2.4 additif değişiklik.
5. Test: remote modda temp-dir reddi, argv'de tüm bayraklar, hata kodu, yerel mod regresyonu.

Kısıt: docker gerçekten çalıştırılmayacaksa argv testi yeterli; CI'da docker varsa entegrasyon skipIf.
Commit + push.
```

---

## AŞAMA D — Kod var, kanıt yok: dört yolu gerçekten doğrula (1–2 hafta)

Bunlar kod işi değil **kanıt** işi. Her biri kısa, ama ticari sürümün önkoşulu.

| # | İş | Bitiş kanıtı |
|---|---|---|
| D1 | Gerçek GitHub OAuth uygulaması (`GITHUB_CLIENT_ID/SECRET`), `/authorize` 503'ten çıkacak | Tarayıcıdan gerçek login → `users` tablosunda satır → `/token` ile access token |
| D2 | Gerçek R2/S3 bucket + presigned indirme | `architect_generate` → ZIP yüklendi → URL tarayıcıda indi → sha256 eşleşti |
| D3 | Polar sandbox'ta ürün + webhook + checkout | Test kartıyla abonelik → `subscription.active` webhook → `users.plan = pro` → limit artışı görüldü |
| D4 | Gerçek Postgres'te entegrasyon testleri | `TEST_DATABASE_URL` ile `packages/db/tests/tenant.test.ts` yeşil; CI'da `services: postgres` |

`D4` için prompt:

```
PROMPT:
Postgres entegrasyon testlerini CI'da çalıştır.

1. .github/workflows/verify.yml'e ikinci bir job ekle: services.postgres (postgres:18-alpine,
   healthcheck ile), env TEST_DATABASE_URL, adım: pnpm nx run db:test --skip-nx-cache.
   Mevcut verify job'ı değiştirme; ağsız kalmalı.
2. packages/db/tests/tenant.test.ts gerçekten koşuyor mu doğrula: TEST_DATABASE_URL yoksa skip,
   varsa iki kiracı izolasyonu, project/revision/package round-trip, forUser başka kiracıyı göremiyor.
3. Migration'lar test öncesi uygulanacak (pnpm db:migrate), job içinde tek adım.
4. Job adı: db-integration. README'ye yerel çalıştırma komutu (docker run tek satır) ekle.

Kısıt: yeni npm bağımlılığı yok. Commit + push; CI yeşil olana kadar düzelt.
```

---

## AŞAMA E — Ticari katman (2–3 hafta)

### E1. Plan limitleri ve fiyat (KARAR — senin)

`my.md` §9 ve §15'teki sayılar öneri. Ticari sürümden önce sabitlenecek: free/pro/team limitleri, aylık fiyat, deneme süresi, aşım davranışı (sert durdur mu, ek ücret mi). Kodda tek yerde (`billing/src/plans.ts`) toplanacak.

### E2. Checkout ve yükseltme akışı
`402` yanıtındaki `checkoutUrl` gerçek Polar checkout'a gitsin; abonelik iptalinde plan `free`'ye dönsün; webhook gecikirse 24 saat tolerans. **Kabul:** test kartıyla uçtan uca yükseltme + iptal.

### E3. API anahtarı yönetim uçları
`POST/GET/DELETE /api/keys` (oluştur, listele, iptal et) + MCP eşdeğeri. Kullanıcı DB konsoluna hiç girmesin. Token yalnız oluşturma yanıtında bir kez görünür.

### E4. Denetim izi
`audit_events` tablosu (kim, ne, ne zaman, hangi IP/anahtar). Fatura itirazı ve olay müdahalesi için. `usage_events` varken ucuz.

### E5. Gözlemlenebilirlik
`X-RateLimit-Limit/Remaining/Reset` başlıkları + `/api/metrics` (kiracı bazlı sayaçlar). Vendor APM olmadan kota görünür olsun.

### E6. CI sertleşmesi
Secret scanning zorunlu adım (`.env`, token desenleri), Dependabot, haftalık `pnpm audit --prod`. `.env.example` dışında sır dosyası commit edilirse job kırmızı.

### E7. Remote deployment dokümanı
Postgres, R2, Polar, GitHub OAuth app kurulumu ve `ARCHITECT_REMOTE_MODE` sözleşmesi uçtan uca; kopyala-yapıştır env bloğu; geri alma adımları.

### E8. Veri saklama ve yedekleme
R2 lifecycle (paketler ör. 30 gün), Postgres günlük yedek + geri yükleme tatbikatı, `usage_events` saklama süresi. my.md §15'teki 5 açık soru burada kapanır.

---

## AŞAMA F — Yayın (1 hafta)

1. **2.4.0 sürümü:** CHANGELOG, final commit, tag.
2. **Deploy:** tek bölge, tek instance ile başla; healthcheck `/api/health`, uptime izleme, hata bütçesi (5xx > %1 ise geri al).
3. **Yayın öncesi kontrol listesi:**
   - `assertProductionConfig` prod'da tam env ile geçiyor
   - OAuth login, generate → indirme, checkout → plan yükseltme üçü de gerçek ortamda bir kez çalıştı
   - `pnpm test` ağsız yeşil, CI'da db-integration yeşil
   - Yedekleme tatbikatı yapıldı, geri yükleme süresi ölçüldü
   - Fiyat ve limitler sitede ve `plans.ts`'te aynı
4. **İlk hafta:** günlük hata/gecikme kontrolü, ilk 10 kullanıcının kota davranışı, Polar webhook gecikmesi.

---

## Özet takvim

| Hafta | İş |
|---|---|
| 1 | A1, A2, A3 (Task 6 biter + prod koruması + kayma testi) |
| 2 | B (Task 7 klonlama) |
| 3 | C (Task 8 container zorunluluğu) |
| 4–5 | D1–D4 gerçek kanıtlar |
| 6–8 | E1–E8 ticari katman |
| 9 | F yayın + ilk hafta izleme |

**Ticari sürüme kalan:** ~%55–60 olgunluk, yukarıdaki 16 kalem kapanınca %100.
En yüksek riskli üç kalem: **A2** (veri kaybı), **C** (güvenlik), **D3** (gelir).
