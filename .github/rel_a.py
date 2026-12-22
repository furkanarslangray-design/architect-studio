import pathlib

def patch(path, pairs, expect):
    file = pathlib.Path(path)
    text = file.read_text(encoding="utf-8")
    for old, new in pairs:
        if new not in text:
            count = text.count(old)
            assert count == expect, f"{path}: {count} matches for {old[:40]!r}"
            text = text.replace(old, new, 1)
    file.write_text(text, encoding="utf-8")
    print(f"patched {path}")

MORLUTO_EN = """### What Morluto solves

Morluto is the question this repository answers: a team has an architecture in
its head, in a document or in a running repository, and a coding agent needs
files it can build from. A long prompt gives prose. It does not give one schema,
one API contract, one task list and one diagram that agree with each other.

Morluto turns the description into a working TypeScript codebase contract:

1. **The description goes in.** A sentence, an `ArchState` JSON, an existing
   repository or a chat edit becomes one canonical `ArchState`: services, edges,
   entities, fields and decisions.
2. **The boundary is fixed.** Validators check the state, self-heal the small
   slips and refuse the rest, so a weak description cannot silently produce a
   half-consistent plan.
3. **The package comes out.** The packager writes the architecture document,
   ADRs, OpenAPI/AsyncAPI/Prisma contracts, a Mermaid diagram, self-contained
   task packets with token budgets and a deterministic ZIP. The agent builds the
   TypeScript project from that package instead of guessing.
4. **The result can be checked later.** `doctor` reads the repository back and
   reports drift against the saved state.

The same pipeline is reachable in three shapes:

- **MCP server** (`packages/mcp`, `pnpm mcp`): `architect_generate`,
  `architect_preview`, `architect_validate` and `architect_reverse_engineer`
  over stdio and Streamable HTTP, so Claude Code, Claude Desktop, Cursor, VS Code
  and OpenCode call the same pipeline the CLI does.
- **HTTP API** (`packages/app`): the same four operations plus projects,
  revisions, canvas sync, sandbox runs and billing, with a zod-checked contract
  (`packages/app/src/contract.ts`) and a plan quota per account.
- **CLI** (`packages/cli`, `npx archstudio`): `generate`, `doctor`, `reverse`,
  `projects`, `init` and `mcp`, so a terminal or a CI job needs no server.

In short: Morluto removes the step where a person re-writes the same decisions
for every tool, and gives the agent one verifiable package instead.

"""

MORLUTO_TR = """### Morluto neyi çözer

Morluto, bu deponun cevap verdiği sorundur: bir ekibin mimarisi kafasında, bir belgede ya da
çalışan bir depoda durur; kod ajanı ise üzerine inşa edebileceği dosyalar ister. Uzun bir
komut metin üretir; birbirini tutan tek bir şema, tek bir API sözleşmesi, tek bir görev
listesi ve tek bir diyagram üretmez.

Morluto, tarifi çalışan bir TypeScript kod tabanı sözleşmesine çevirir:

1. **Tarif girer.** Bir cümle, bir `ArchState` JSON'u, var olan bir depo ya da sohbet
   üzerinden bir düzenleme tek bir kanonik `ArchState` olur: servisler, kenarlar,
   entity'ler, alanlar ve kararlar.
2. **Sınır sabitlenir.** Doğrulayıcılar state'i denetler, küçük kaymaları self-heal ile
   düzeltir, gerisini reddeder; zayıf bir tarif sessizce yarım tutarlı bir plan üretemez.
3. **Paket çıkar.** Packager mimari belgesini, ADR'leri, OpenAPI/AsyncAPI/Prisma
   sözleşmelerini, Mermaid diyagramını, token bütçeli görev paketlerini ve deterministik
   ZIP'i üretir. Kod ajanı TypeScript projesini bu paketten kurar, tahmin etmez.
4. **Sonuç sonra denetlenebilir.** `doctor` depoyu geri okur ve kaydedilmiş state'e göre
   kaymayı raporlar.

Aynı boru hattına üç biçimde erişilir:

- **MCP sunucusu** (`packages/mcp`, `pnpm mcp`): `architect_generate`, `architect_preview`,
  `architect_validate` ve `architect_reverse_engineer`; stdio ve Streamable HTTP üzerinden
  Claude Code, Claude Desktop, Cursor, VS Code ve OpenCode CLI ile aynı boru hattını çağırır.
- **HTTP API** (`packages/app`): aynı dört işlem ile projeler, revizyonlar, tuval eşitlemesi,
  sandbox koşuları ve faturalandırma; sözleşme `packages/app/src/contract.ts` içinde zod ile
  denetlenir ve her hesabın plan kotası vardır.
- **CLI** (`packages/cli`, `npx archstudio`): `generate`, `doctor`, `reverse`, `projects`,
  `init` ve `mcp`; böylece bir terminal ya da CI işi sunucu gerektirmez.

Kısacası Morluto, aynı kararların her araç için yeniden yazılması adımını kaldırır ve ajana
tek, denetlenebilir bir paket verir.

"""

HEAD_EN = """- **The HTTP edge is hardened in code, not by a WAF.** Render's free plan offers no
  WAF, so `packages/app` carries the protection: every response sends
  `Content-Security-Policy` (a nonce per page, `default-src 'none'` for JSON),
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`,
  `X-Frame-Options: DENY` and `Permissions-Policy`; only production sends HSTS. A body
  over 256 KiB answers `413 payload_too_large`, `requestTimeout` is 30 s and
  `headersTimeout` 15 s, and the expensive routes use a tighter per-minute budget. The
  rate-limit counter lives in Postgres (`rate_limit_hits`, migration
  `0010_rate_limit.sql`) and grows atomically, so two instances share one window. See
  `docs/adr/0006-security-hardening.md`.
"""

HEAD_TR = """- **HTTP kenarı WAF ile değil, kodla sertleştirilir.** Render'ın ücretsiz planında WAF yok;
  bu yüzden korumayı `packages/app` taşır: her yanıtta `Content-Security-Policy` (sayfada
  istek başına nonce, JSON'da `default-src 'none'`), `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` ve `Permissions-Policy` bulunur;
  HSTS yalnız üretimde gönderilir. 256 KiB'ı aşan gövde `413 payload_too_large` döner,
  `requestTimeout` 30 sn, `headersTimeout` 15 sn'dir ve pahalı uçlarda dakikalık bütçe daha
  sıkıdır. Rate limit sayacı Postgres'te (`rate_limit_hits`, migration
  `0010_rate_limit.sql`) durur ve atomik artırılır; iki instance aynı pencereyi paylaşır.
  Ayrıntı: `docs/adr/0006-security-hardening.md`.
"""

S4_EN_OLD = "file, depth 12, no symlink following and a 30 s timeout. Killed jobs count against quota."
S4_EN_NEW = (
    "file, depth 12, no symlink following and a 30 s timeout. `packages/app/src/limits.ts`\n"
    "applies the same numbers to a canvas save: more than 5,000 entries answers\n"
    "`413 too_many_files`, a body over the budget answers `payload_too_large`, and a name with\n"
    "`../`, an absolute path or a drive letter answers `400 invalid_name`. Killed jobs count\n"
    "against quota."
)

S4_TR_OLD = "symlink yok ve 30 sn zaman aşımı kullanır. Öldürülen işler\n  kotadan düşer."
S4_TR_NEW = (
    "symlink yok ve 30 sn zaman aşımı kullanır. `packages/app/src/limits.ts` aynı sayıları\n"
    "  tuval kaydına uygular: 5.000 girişi aşan kayıt `413 too_many_files`, bütçeyi aşan gövde\n"
    "  `payload_too_large`, `../`, mutlak yol ya da sürücü harfi taşıyan ad `400 invalid_name`\n"
    "  döner. Öldürülen işler kotadan düşer."
)

readme_old_counts = """pnpm test        # nx run-many -t test — 721 tests in 110 files (712 passed, 9 skipped)"""
readme_new_counts = """pnpm test        # nx run-many -t test — 730 tests in 112 files (721 passed, 9 skipped)"""

readme_old_table = """A full `pnpm exec vitest run` on 2026-12-18 reported 110 test files (107 passed, 3 skipped) and
721 tests (712 passed, 9 skipped). The suites that drive Postgres and an S3-compatible store
skip locally without `TEST_DATABASE_URL` / `TEST_S3_*`; CI runs them.

| Package | Test files |
|---|---|
| app | 58 |
| core | 13 |
| billing | 8 |
| db | 8 |
| packager | 5 |
| reverse | 6 |
| mcp | 5 |
| validators | 2 |
| cloud | 1 |
| generators | 1 |
| sandbox | 2 |
| test-utils | 1 |"""

readme_new_table = """A full `pnpm exec vitest run` on 2026-12-22 (v2.8.1) reported 112 test files (109 passed,
3 skipped) and 730 tests (721 passed, 9 skipped). The suites that drive Postgres and an
S3-compatible store skip locally without `TEST_DATABASE_URL` / `TEST_S3_*`; CI runs them, so
the passing count there is higher. Per-package counts move with every change: read them from
the run, not from this page."""

tr_old_counts = "pnpm test        # nx run-many -t test — 110 dosyada 721 test (712 geçti, 9 atlandı)"
tr_new_counts = "pnpm test        # nx run-many -t test — 112 dosyada 730 test (721 geçti, 9 atlandı)"

tr_old_table = """2026-12-18 tarihli tam `pnpm exec vitest run` koşusu 110 test dosyası (107 geçti, 3 atlandı) ve
721 test (712 geçti, 9 atlandı) bildirdi. Postgres ve S3 uyumlu depoyu süren paketler,
`TEST_DATABASE_URL` / `TEST_S3_*` yokken yerelde atlanır; CI bunları koşar.

| Paket | Test dosyası |
|---|---|
| app | 58 |
| core | 13 |
| billing | 8 |
| db | 8 |
| packager | 5 |
| reverse | 6 |
| mcp | 5 |
| validators | 2 |
| cloud | 1 |
| generators | 1 |
| sandbox | 2 |
| test-utils | 1 |"""

tr_new_table = """2026-12-22 tarihli tam `pnpm exec vitest run` koşusu (v2.8.1) 112 test dosyası (109 geçti,
3 atlandı) ve 730 test (721 geçti, 9 atlandı) bildirdi. Postgres ve S3 uyumlu depoyu süren
paketler `TEST_DATABASE_URL` / `TEST_S3_*` yokken yerelde atlanır; CI bunları koşar, bu yüzden
orada geçen sayı daha yüksektir. Paket başına sayılar her değişiklikte kayar: bu sayfadan
değil, koşu çıktısından okunur."""

patch(
    "README.md",
    [
        ("### Quick start", MORLUTO_EN + "### Quick start"),
        ("- **Prompt injection and sandboxing have explicit bounds.**", HEAD_EN + "- **Prompt injection and sandboxing have explicit bounds.**"),
        (S4_EN_OLD, S4_EN_NEW),
        (readme_old_counts, readme_new_counts),
        (readme_old_table, readme_new_table),
    ],
    1,
)

patch(
    "README.tr.md",
    [
        ("### Hızlı başlangıç", MORLUTO_TR + "### Hızlı başlangıç"),
        ("- **Prompt injection ve sandbox sınırları açıkça sınırlıdır.**", HEAD_TR + "- **Prompt injection ve sandbox sınırları açıkça sınırlıdır.**"),
        (S4_TR_OLD, S4_TR_NEW),
        (tr_old_counts, tr_new_counts),
        (tr_old_table, tr_new_table),
    ],
    1,
)
print("a applied")
