# Architect Studio — Ticari Sürüm: Görev Listesi ve Hazır Promptlar

**Buffy · 6 Aralık 2026** · Kaynak: `docs/planning/multi-tenant-mission.md` (Task 1–8) + kod taraması (`8ec3ad8`) + ticari sürüm boşlukları
**Kullanım:** Her görev = tek Code sohbeti = tek oturum. Promptu olduğu gibi yapıştır. Sıra bağımlılık sırasıdır.
**Her promptun sonu aynı:** typecheck + tüm testler yeşilse `main`'e commit + push; kırmızıysa önce hatayı çöz, sonra commit. Ağ yok, düşük CPU.

## Durum (6 Aralık 2026)

| Konu | Durum |
|---|---|
| `main` | `8ec3ad8` + bu kontrol listesi; CI yeşil, 358 test, açık issue yok |
| Task 1–5 | ✅ tamam |
| Task 6 | ⚠️ kısmi (`billing/src/{gate,meter,entitlements}.ts` var, yüzeye bağlı değil) |
| Task 7 | ❌ `packages/reverse/src/clone.ts` yok |
| Task 8 | ❌ `ARCHITECT_REMOTE_MODE` kodda geçmiyor |
| Prod sertliği | ❌ env eksikse sessizce belleğe düşüyor |
| Ticari boşluklar | ❌ site/fiyat sayfası, hukuk, e-posta, hata izleme, istemci rehberi, analitik, yük testi, sürüm |

**Toplam 26 görev / 9 hafta.** Riskli üçü: A2 (veri kaybı), C1 (güvenlik), D3 (gelir).

---

## AŞAMA A — Çekirdeği ticari sertliğe çıkar (hafta 1)

**A1 · Task 6: entitlement gate + usage meter**
Ne: gate/meter'ı HTTP + MCP yüzeyine bağla, kullanım göstergesi ekle. Neden: limit çalışmıyorsa gelir mekanizması ölü.
```
Task 6'yı bitir: entitlement gate + usage meter, hem HTTP hem MCP yüzeyinde.

1. packages/billing/src/gate.ts: authorizeTool(ctx, tool) → {ok:true} | {ok:false,
   reason:"quota_exhausted"|"plan_required"|"unauthenticated", checkoutUrl?}. multi-tenant-mission.md §9 limitleri.
2. HTTP: 402 + {code:"payment_required", reason, checkoutUrl, upgrade}.
   MCP: {isError:true, content:[...], structuredContent:{code, reason, checkoutUrl}} → docs/reference/mcp.md'ye sözleşme.
3. Auth önce: kimlik yoksa 401, asla 402.
4. Meter yalnız başarılı çağrıdan ve yanıt gönderildikten sonra; kuyruk 25 adet/10 sn;
   idempotencyKey=userId:requestId; POLAR_ACCESS_TOKEN yoksa no-op.
5. Studio arayüzünde plan etiketi + "bu ay X/Y"; limit dolunca aksiyon kapalı ve neden görünür. Yeni sayfa yok.
6. Test: 20/21 sınırı, sandbox plan_required, pro cap, meter flush (boyut+zaman), vendor throw, 401→402 olmaması.
Kısıt: ağ yok, fake fetch. Sonunda: pnpm nx affected -t typecheck test yeşilse commit + push (main).
```

**A2 · Prod yapılandırma koruması**
Ne: `NODE_ENV=production` iken zorunlu env eksikse süreç başlamasın. Neden: eksik env = restart'ta oturum/plan/link kaybı.
```
NODE_ENV=production altında sessiz geri düşmeyi yasakla.

1. packages/app/src/config.ts (yeni): assertProductionConfig(env) eksiklerin listesini döndürür;
   createServer() başında prod'da hata atar, tek mesajda tüm eksikleri yazar.
   Zorunlu: DATABASE_URL, OAUTH_ISSUER_URL, GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET,
   S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, POLAR_ACCESS_TOKEN.
2. auth-store.ts:158 ve billing.ts:35 memory fallback'leri prod'da erişilemez olsun;
   ARCHITECT_ALLOW_EPHEMERAL_STATE=1 açıkça verilirse izin (dev/demo).
3. S3 yokken üretilen memory:// presigned URL prod'da hata olmalı (kimse servis etmiyor).
4. Test: prod+eksik → hata ve değişken adları; prod+tam → geçer; NODE_ENV=test → davranış aynı.
5. docs/operations/deployment.md: zorunlu değişkenler tablosu.
Kısıt: ağ yok. Doğrulama yeşilse commit + push (main).
```

**A3 · contract.ts ↔ server.ts kayma testi**
Ne: 16 ucun her biri router'da gerçekten var mı, router'da contract dışı uç var mı. Neden: iki kaynak elle senkron.
```
packages/app/tests/contract-drift.test.ts ekle.

1. contract.ts'teki her uç için 127.0.0.1:0'da sunucuya doğru method ile istek at; dönen durum
   404/405 OLMAMALI (401/400/422 kabul).
2. Ters yön: server.ts'te literal pathname olarak geçen her yol contract ENDPOINTS'te olmalı.
3. Bilinçli istisnalar tek EXEMPT listesinde, nedeni yorumda.
4. Test ağsız; dış istek yok.
Kısıt: yeni bağımlılık yok. Yeşilse commit + push (main).
```

---

## AŞAMA B — Task 7: uzak repo klonlama (hafta 2)

**B1 · repoUrl klonlama**
Ne: `repoUrl` girdisi, remote modda `path` yasak. Neden: host diski okumak çok kiracılı sunucuda güvenlik açığı.
```
multi-tenant-mission.md Task 7'yi uygula: packages/reverse/src/clone.ts + app/mcp bağlantısı.

1. Saf doğrulama (önce test): owner/repo, https://github.com/owner/repo(.git) kabul.
   Reddet: http/git/file, user:pass, varsayılan dışı port, query/fragment, "..", "-" ile başlayan segment,
   github.com dışı host (GIT_CLONE_ALLOWED_HOSTS boşsa). URL'yi parse edip yeniden kur; ham string spawn'a gitmez.
2. spawn("git", ["-c","credential.helper=","-c","http.followRedirects=false","clone","--depth","1",
   "--single-branch","--no-tags","--no-hardlinks",url,dir], {shell:false, env:SAFE_ENV});
   SAFE_ENV: PATH, izole HOME, LANG, GIT_TERMINAL_PROMPT=0. Özel repo: GIT_ASKPASS script (0700), finally'de sil.
3. withTimeout 60s; sonra 200 MB / 20.000 dosya sınırı → yapısal hata.
4. mkdtemp + try/finally rm (rm öncesi prefix kontrolü). Mevcut reverse kuyruğu (eşzamanlılık 2).
5. remote modda path → path_not_allowed; ikisi birden/ikisi de yok → 400 invalid_target.
6. Testler ağsız (clone enjekte): 10+ URL tablosu, argv'de --depth 1 ve token yok, timeout/hata temizliği.
Gerçek klon testi: describe.skipIf(!process.env.TEST_GIT). Yeşilse commit + push (main).
```

---

## AŞAMA C — Task 8: remote modda container zorunluluğu (hafta 3)

**C1 · container izolasyonu**
Ne: `ARCHITECT_REMOTE_MODE=1` iken yalnız docker/podman. Neden: `temp-dir` güvenilmeyen kodu host'ta çalıştırır.
```
multi-tenant-mission.md Task 8'i uygula: remote modda container zorunluluğu.

1. ARCHITECT_REMOTE_MODE=1 → yalnız docker veya podman; temp-dir/bwrap/firejail/systemd-run elenir.
   Yoksa SandboxUnavailableError (code:"remote_isolation_required"), mesaj eksik runtime'ı adıyla söyler.
2. Bayraklar: --network none --memory 512m --memory-swap 512m --cpus 1 --read-only
   --tmpfs /tmp:size=64m,noexec,nosuid --pids-limit 256 --cap-drop ALL
   --security-opt no-new-privileges --user 65534:65534 --workdir /workspace
   Host env yok; tek mount geçici dizin (read-only).
3. Yerel mod değişmez (auto → temp-dir). Sürücü sırası dokümante + testli.
4. .env.example (ilk satır [TEMPLATE]) + README.md/README.tr.md güncelle; 2.4 additif.
5. Test: remote'da temp-dir reddi, argv bayrakları, hata kodu, yerel regresyon.
Docker yoksa argv testi yeterli. Yeşilse commit + push (main).
```

---

## AŞAMA D — Kanıt işleri (hafta 4–5)

**D1 · Gerçek GitHub OAuth**
Kanıt: tarayıcıdan login → `users` satırı → `/token` access token.
```
GitHub OAuth'u gerçek kimlik bilgileriyle çalıştır (GITHUB_CLIENT_ID/SECRET ortamdan, dosyaya yazma).

1. /authorize, /oauth/callback, /token, /register uçlarını uçtan uca doğrula; PKCE S256 zorunlu.
2. Hata durumları: geçersiz state, süresi geçmiş code, plain challenge, yeniden kullanılan code → net hata kodu.
3. Callback'te users tablosuna upsert (github_id); GitHub token'ı kalıcılaştırma (read:user user:email yeter).
4. docs/oauth.md: uygulama ayarı + dönüş URL'i + örnek curl akışı.
5. Testler offline fake provider ile; gerçek akışı ben bir kez tarayıcıdan deneyeceğim.
Kısıt: token sohbete/commit'e yazılmaz. Yeşilse commit + push (main).
```

**D2 · Gerçek S3/R2 + presigned indirme**
Kanıt: `architect_generate` → ZIP yüklendi → URL indi → sha256 eşleşti.
```
S3/R2 yolunu gerçek bucket ile doğrula (kimlik bilgileri ortamdan).

1. PutObject akışı ZIP'i stream ediyor mu, ContentLength doğru mu, object_key = {userId}/{sha256}.zip mi.
2. presignGet TTL ve Content-Disposition doğru mu; indirilen dosyanın sha256'sı manifest ile eşleşiyor mu.
3. Hata yolları: bucket yok, yetki yok, timeout → yapısal hata, yarım dosya bırakmıyor.
4. Tekrar üretimde head() ile dedupe çalışıyor mu (aynı sha256 → yeni upload yok).
5. README'ye R2 kurulum adımı + forcePathStyle notu.
Kısıt: testlerde ağ yok (fake client); gerçek doğrulama tek seferlik scripts/verify-s3.ts ile.
Yeşilse commit + push (main).
```

**D3 · Gerçek Polar webhook + checkout**
Kanıt: test kartı → abonelik → `users.plan = pro` → limit artışı.
```
Polar entegrasyonunu sandbox'ta uçtan uca doğrula.

1. Webhook imza doğrulaması (validateEvent), billing_events idempotency: aynı event_id iki kez işlenmez.
2. subscription.active/updated/canceled → users.plan ve plan_period_end doğru güncellenir.
3. events.ingest metering: externalCustomerId=userId, name eşlemesi, idempotencyKey.
4. 402 checkoutUrl gerçek Polar checkout'a gidiyor mu; iptal sonrası plan free'ye dönüyor mu.
5. Hata yolları: imza geçersiz (401), bilinmeyen ürün (log + 200, sonsuz retry yok), gecikmiş webhook (24 saat tolerans).
6. docs/billing.md: ürün/price id eşlemesi + webhook kurulumu.
Kısıt: token/secret sohbete yazılmaz; testler fake. Yeşilse commit + push (main).
```

**D4 · Postgres entegrasyon testleri CI'da**
```
.github/workflows/verify.yml'e ikinci job ekle: db-integration.

1. services.postgres (postgres:18-alpine, healthcheck), env TEST_DATABASE_URL, adım:
   pnpm nx run db:test --skip-nx-cache. Mevcut verify job'ı ve ağsızlığını bozma.
2. Migration önce: pnpm db:migrate tek adım.
3. tenant.test.ts gerçekten koşuyor mu: TEST_DATABASE_URL yoksa skip, varsa iki kiracı izolasyonu,
   project/revision/package round-trip, forUser başka kiracıyı göremiyor.
4. README'ye yerel çalıştırma (tek satır docker run).
Kısıt: yeni npm bağımlılığı yok. CI yeşil olana kadar düzelt, sonra commit + push (main).
```

---

## AŞAMA E — Ticari katman (hafta 6–8)

**E1 · Planlar ve fiyat (KARAR)**
Ne: `billing/src/plans.ts` tek kaynak; limit + fiyat + deneme + aşım davranışı.
```
Plan limitlerini tek kaynakta topla.

1. packages/billing/src/plans.ts: PLAN_LIMITS (generate, reverse, sandbox), PRICES, TRIAL_DAYS,
   OVERAGE policy. Hiçbir sayı başka dosyada tekrar etmesin; gate oradan okur.
2. /api/usage ve 402 yanıtı bu sabitlerden üretilsin.
3. Test: plan → limit tablosu; docs/pricing.md'deki sayılar plans.ts ile aynı (docs'u test okur).
4. docs/pricing.md: tablo + aşım davranışı + iptal koşulları.
Kısıt: ağ yok. Yeşilse commit + push (main).
```

**E2 · Checkout, yükseltme, iptal, dunning**
```
Yükseltme/iptal akışını tamamla.

1. 402 → checkoutUrl (plan ön seçili). Dönüşte webhook ile plan aktifleşir.
2. İptal: subscription.canceled → dönem sonunda free; plan_period_end görünür.
3. Ödeme başarısız (past_due): 3 deneme, 7 gün grace, sonra free; e-posta tetiği (G3'e bağlanır).
4. Test: yükseltme, iptal, grace bitişi, webhook gecikmesi (24 saat) senaryoları fake event ile.
Kısıt: canlı Polar yok. Yeşilse commit + push (main).
```

**E3 · API anahtarı yönetim uçları**
```
POST/GET/DELETE /api/keys + MCP eşdeğeri ekle.

1. Oluştur: arch_live_... token yalnız yanıtta bir kez görünür; DB'de sha256 + prefix.
2. Listele: ad, prefix, created_at, last_used_at, revoked_at — token asla dönmez.
3. İptal: revoked_at set; sonraki istek 401. Çapraz kiracı erişimi 404.
4. Kullanıcı başına en fazla 20 aktif anahtar.
5. Test: oluştur/listele/iptal, çapraz kiracı, iptal sonrası 401.
Yeşilse commit + push (main).
```

**E4 · Denetim izi**
```
audit_events tablosu + yazımı ekle.

1. Şema: id, user_id, action, target, ip, key_id, meta jsonb, created_at; index (user_id, created_at desc).
2. Olaylar: anahtar oluştur/iptal, plan değişimi, generate/reverse/sandbox, admin işlemleri.
3. Asenkron ve hataya dayanıklı: audit yazımı ana isteği düşürmez.
4. Saklama 180 gün + temizleme scripti.
5. Test: olay yazılıyor, çapraz kiracı göremiyor, yazım hatası isteği düşürmüyor.
Yeşilse commit + push (main).
```

**E5 · Kota görünürlüğü ve metrik**
```
Rate limit header'ları ve metrik ucu ekle.

1. /api/* ve /mcp yanıtlarına X-RateLimit-Limit/Remaining/Reset (dakika ve ay ayrı).
2. GET /api/metrics (auth'lu): dönem kullanımı, plan, kalan kota.
3. 429 yanıtı: Retry-After + code rate_limited.
4. Test: header'lar, 429, /api/metrics kiracıya özel.
Yeşilse commit + push (main).
```

**E6 · CI sertleşmesi**
```
CI'ya güvenlik adımları ekle.

1. Secret scanning: .env, .env.*, *.pem, ghp_, arch_live_, sk- desenleri diff'te varsa job kırmızı
   (.env.example istisna).
2. Dependabot: npm + github-actions, haftalık.
3. Haftalık pnpm audit --prod; kritik açıkta issue açar, PR'ı bloklamaz.
4. Bilerek eklenen sahte token'ı yakaladığını doğrula, sonra kaldır.
Yeşilse commit + push (main).
```

**E7 · Deployment dokümanı**
```
docs/operations/deployment.md yaz (kod değişikliği yok).

1. Postgres, R2, Polar, GitHub OAuth app kurulumu adım adım; kopyala-yapıştır env bloğu.
2. ARCHITECT_REMOTE_MODE sözleşmesi: auth zorunlu, container zorunlu, path yasak.
3. Migration sırası (ARCHITECT_MIGRATE=1), sağlık kontrolü, geri alma adımları.
4. Yerel → remote geçiş kontrol listesi; eksik env'de assertProductionConfig mesajı örneği.
Yeşilse commit + push (main).
```

**E8 · Saklama ve yedekleme**
```
Veri saklama ve yedekleme politikasını uygula.

1. R2 lifecycle (paketler 30 gün) + README'deki promise metnini güncelle.
2. scripts/backup.sh (pg_dump, 14 gün sakla) + geri yükleme tatbikatı.
3. usage_events/audit_events saklama süresi + temizleme scripti (testli).
4. docs/operations.md: yedek/geri yükleme adımları ve ölçülen süre.
Yeşilse commit + push (main).
```

---

## AŞAMA G — Ticari sürümde olup planda eksik olanlar (hafta 7–9) 🆕

**G1 · Site + fiyat sayfası** 🆕
Ne: herkese açık tanıtım + fiyat + doküman girişi. Neden: ürün var, kimse bulamıyor.
```
docs/site içinde statik site (HTML+CSS, framework yok) hazırla.

1. Ana sayfa: ne yapar, 3 kullanım senaryosu, MCP hızlı başlangıç komutu.
2. /pricing: E1'deki plan tablosundan üretilen fiyat sayfası.
3. /docs: README + quickstart + deployment bağlantıları.
4. Semantik HTML, kontrast, alt metin; build adımı yok (dosyalar doğrudan servis edilir).
5. Test: fiyat sayfasındaki sayılar plans.ts ile aynı; iç bağlantılar kırık değil.
Yeşilse commit + push (main).
```

**G2 · Hukuk: ToS, gizlilik, veri indirme/silme** 🆕
Ne: kullanım koşulları, gizlilik politikası, hesap verisi indirme ve silme. Neden: ödeme alan üründe zorunlu.
```
Hukuki metinler + veri hakları uçları.

1. docs/legal/{terms,privacy}.md taslak: Polar'ın merchant-of-record olduğu, saklama süreleri,
   işlenen veriler; "hukukçu incelemesi gerekli" notu bırak.
2. GET /api/account/export → projeler, anahtarlar (maskeli), kullanım JSON/ZIP.
3. DELETE /api/account → soft delete + 30 gün sonra kalıcı silme job'ı; abonelik iptali Polar'a iletilir.
4. Alt işleyici listesi (Postgres, R2, Polar, e-posta) privacy.md'de.
5. Test: export kiracıya özel; silme sonrası 401; 30 gün job'ı fake clock ile.
Yeşilse commit + push (main).
```

**G3 · İşlemsel e-posta** 🆕
Ne: hoş geldin, kota %80, ödeme başarısız, iptal onayı. Neden: ödeme sorununu kullanıcı ancak e-postayla öğrenir.
```
İşlemsel e-posta altyapısı ekle.

1. packages/notify: sağlayıcıdan bağımsız arayüz send(template, to, vars) + SMTP/sağlayıcı adaptörü;
   env yoksa no-op (testlerde fake).
2. Şablonlar: welcome, quota_80, payment_failed, subscription_canceled, api_key_created (düz metin + basit HTML).
3. Tetikler: kayıt, kota %80, E2 past_due, iptal.
4. Aynı olay için tekrar gönderim yok (idempotency anahtarı, 24 saat).
5. Test: tetik eşlemesi, tekrar gönderim engeli, sağlayıcı hatası isteği düşürmüyor.
Yeşilse commit + push (main).
```

**G4 · Hata izleme + durum sayfası** 🆕
Ne: 5xx ve yavaş istek izleme, `/api/status`. Neden: kullanıcıya "çalışıyor mu" cevabı.
```
Hata izleme ve durum ucu ekle.

1. packages/app/src/errors.ts: yakalanmamış hata ve 5xx için raportör arayüzü (SENTRY_DSN varsa gönder,
   yoksa log). İstek başına requestId, yanıtta X-Request-Id.
2. Loglarda token/anahtar/e-posta maskelenir (testli).
3. GET /api/status: sürüm, uptime, db bağlantısı, storage erişimi (30 sn cache).
4. docs/site/status.html: statik durum sayfası, /api/status'a bağlanır.
5. Test: 5xx raportöre gidiyor, maskeleniyor, /api/status cache'li ve hızlı.
Yeşilse commit + push (main).
```

**G5 · MCP istemci rehberi + uyumluluk matrisi** 🆕
Ne: Claude Code/Desktop, Cursor, VS Code kurulum rehberi + smoke test. Neden: tek giriş MCP; kurulamayan istemci = kayıp müşteri.
```
MCP istemci rehberi ve uyumluluk testi.

1. docs/clients/{claude-code,claude-desktop,cursor,vscode}.md: tek komutla ekleme, OAuth akışı,
   API anahtarı alternatifi, sık hatalar (401, 402, SSE).
2. packages/app/tests/mcp-clients.test.ts: her istemcinin initialize parametreleriyle (protocolVersion,
   capabilities farkları) sunucunun yanıt verdiğini doğrula; 4 aracın şeması değişmedi mi.
3. tools/list için sözleşme anlık görüntüsü (snapshot) testi — isim/şema değişirse kırmızı.
4. docs/reference/mcp.md'ye araç ekleme/çıkarma politikası.
Kısıt: ağ yok (in-process). Yeşilse commit + push (main).
```

**G6 · Ürün analitiği (gizlilik öncelikli)** 🆕
Ne: hangi araç kullanılıyor, nerede bırakılıyor. Neden: akışı göremiyorsan fiyat/limit yanlış kalır.
```
Hafif ürün analitiği ekle (kiracı bazlı, kişisel veri yok).

1. packages/app/src/analytics.ts: track(event, userIdHash, props); env yoksa no-op.
2. Olaylar: signup, first_generate, generate_success, reverse_success, upgrade_click, checkout_started, quota_blocked.
3. userIdHash = sha256(userId + ANALYTICS_SALT); ham e-posta/IP yok.
4. GET /api/metrics/summary (admin token): günlük aktif, dönüşüm.
5. Test: no-op modda sessiz, hash kararlı, props'ta hassas alan yok.
Yeşilse commit + push (main).
```

**G7 · Tehdit modeli + kötüye kullanım sınırları** 🆕
Ne: yazılı tehdit modeli, kayıt/anahtar/klon hız sınırları, kaynak tavanları. Neden: açık kayıt + kod çalıştırma = hedef.
```
docs/security/threat-model.md + koruma kodları.

1. Tablo: varlık, saldırgan, yol, mevcut kontrol, eksik kontrol (sandbox, klon, kota, yetki).
2. Sınırlar: IP başına kayıt 5/saat, anahtar 20/gün, repo klon 10/saat (kiracı),
   eşzamanlı sandbox 1 (free) / 4 (pro).
3. Kaynak tavanları tek dosyada: gövde 256 KB, klon 200 MB, sandbox 512 MB / 1 cpu.
4. Test: aşımda 429/402 ve net kod; sabitler tek yerde.
Yeşilse commit + push (main).
```

**G8 · Yük testi + zarif kapanış + sıfır kesintili migration** 🆕
Ne: k6 scripti, SIGTERM davranışı, migration kuralı. Neden: yayın gecesini iki şey batırır — kapanış ve migration kilidi.
```
scripts/load/ (k6) + kapanış/migration güvenliği.

1. script.js: health, /api/usage, /mcp initialize, generate (fake LLM); 50 VU 1 dk;
   eşikler p95 < 400 ms, hata < %1. Gecelik CI job'ı (yayını bloklamaz).
2. SIGTERM: yeni bağlantı kabul etme, devam edenleri 10 sn bekle, sonra kapat; /api/health draining döner.
3. Migration kuralı: önce ekle, sonra kullan, sonra sil — docs/operations.md'de örnekle.
4. Test: kapanışta in-flight istek tamamlanıyor (integration).
Yeşilse commit + push (main).
```

**G9 · 2.4.0 sürümü + CHANGELOG + tag** 🆕
Ne: sürüm, CHANGELOG, tag, yayın kontrol listesi. Neden: ticari sürümün tarihli bir başlangıcı olmalı.
```
2.4.0 sürümünü hazırla.

1. CHANGELOG.md: yeni yetenekler + env değişkenleri + kırılmayan değişiklik notu.
2. package.json 2.4.0; README/README.tr sürüm satırı.
3. docs/release-checklist.md: A2 env, D1–D4 kanıt, ağsız test, db-integration, yedek tatbikatı,
   fiyat/plans.ts eşitliği — işaretlenebilir maddeler.
4. Annotated tag v2.4.0; commit + tag push.
Yeşilse commit + push (main) ve tag'i push et.
```

---

## Özet takvim

| Hafta | Görevler |
|---|---|
| 1 | A1, A2, A3 |
| 2 | B1 |
| 3 | C1 |
| 4–5 | D1, D2, D3, D4 |
| 6 | E1, E2, E3 |
| 7 | E4, E5, E6, G1 |
| 8 | E7, E8, G2, G3, G4 |
| 9 | G5, G6, G7, G8, G9 |

**Kural:** her görev sonunda `pnpm nx affected -t typecheck test` yeşil değilse commit yok — önce hata çözülür. Ağ yok, CPU düşük, sır yok.
