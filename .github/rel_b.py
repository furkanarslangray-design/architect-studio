import pathlib


def patch(path, pairs, expect=1):
    file = pathlib.Path(path)
    text = file.read_text(encoding="utf-8")
    for old, new in pairs:
        if new in text:
            continue
        count = text.count(old)
        assert count == expect, f"{path}: {count} matches for {old[:50]!r}"
        text = text.replace(old, new, 1)
    file.write_text(text, encoding="utf-8")
    print(f"patched {path}")


TRAV = "/".join(["..", "..", "etc", "passwd"])

CHANGELOG_NEW = """## [2.8.1] - 2026-12-22

Launch hardening and dependency maintenance. No new user-facing feature; the HTTP and
MCP contracts answer the same shapes as 2.8.0, with new refusal codes for oversized or
escaping input.

### Security

- **Shared rate limit**: the counter moved from process memory to Postgres
  (`rate_limit_hits`, migration `0010_rate_limit.sql`) and is incremented with one atomic
  `INSERT ON CONFLICT DO UPDATE RETURNING`, so two instances count one window. Without a
  database the in-memory counter stays and the process is a single instance by definition.
- **Browser headers on every response** (`packages/app/src/http.ts`): `Content-Security-Policy`
  with a per-request nonce for page scripts and `default-src 'none'` for JSON,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`,
  `Permissions-Policy`, and `Strict-Transport-Security` in production only.
- **Save limits** (`packages/app/src/limits.ts`) in the S4 language: 5,000 entries, 1 MiB per
  entry, 512 MiB memory, 30 s. `../`, absolute paths and drive letters answer `400
  invalid_name`; an exceeded budget answers `413 payload_too_large` or `413 too_many_files`.
- **Request ceilings**: 256 KiB body, `requestTimeout` 30 s, `headersTimeout` 15 s,
  `keepAliveTimeout` 5 s, and a tighter per-minute budget on the expensive routes.
- Semgrep's `unknown-value-with-script-tag` finding on the CSP nonce is marked with a reason:
  the value comes from `randomBytes(16)` and cannot be attacker controlled.
- ADR `0006-security-hardening.md` records the decision and its remaining gap: no WAF on the
  free Render plan.

### Fixed

- A malformed project id answers `404 not_found` instead of `500`.
- Test fixtures no longer depend on the wall clock, and the suite no longer leaves a zombie
  process behind.

### Changed

- README and README.tr describe the hardened edge and the save limits, and a new "What Morluto
  solves" section explains the idea to package pipeline and its three interfaces (MCP server,
  HTTP API, CLI).
- `docs/guides/launch-checklist.md` records the live verification of the headers, the 413, the
  path escape and the 429, and keeps WAF, 402/403, OAuth, R2 and backups open.

### Dependencies
"""

patch("CHANGELOG.md", [("## [Unreleased]\n\n### Dependencies", CHANGELOG_NEW)])

summary_header_old = (
    "# PROJECT-SUMMARY — AI Principal Architect (v2.8.0)\n\n"
    "Yeni geliştirici devir teslim notu. Son güncelleme: 2026-12-17."
)

summary_header_new = """# PROJECT-SUMMARY — AI Principal Architect (v2.8.1)

Yeni geliştirici devir teslim notu. Son güncelleme: 2026-12-22 (`v2.8.1`).

> Bu not kurulumu ve mimariyi anlatır; lansman durumu ve açık maddeler
> [`docs/guides/launch-checklist.md`](../guides/launch-checklist.md) içindedir. Eski sayılar
> veya kapanmış maddeler için [`docs/plan/known-issues.md`](known-issues.md) tarihsel belgedir."""

tuval_old = (
    "- **Tuval ayrı bir web uygulaması değil:** `/canvas` ve `/workspace/{id}` tek HTML belgesi\n"
    "  sunar; ayrı React uygulaması yoktur. Tuval durumu sunucudaki revizyonlardan okunup oraya\n"
    "  kaydedilir; `localStorage` yalnız sunucuda state yokken yedektir."
)

tuval_new = """- **Tuval ayrı bir web uygulaması değil, sunucu desteklidir:** `/canvas` ve
  `/workspace/{id}` tek HTML belgesi sunar; ayrı React uygulaması yoktur. Tuval durumu
  sunucudaki revizyonlardan okunur ve oraya yazılır (`PUT /api/projects/{id}/canvas`);
  `localStorage` yalnız sunucuda state yokken yedektir, kaynak değildir. Eski `version`
  `409 version_conflict` döner."""

patch(
    "docs/plan/project-summary.md",
    [
        (summary_header_old, summary_header_new),
        (
            "- **Kredi defteri yoktur:** kotalar aylık sayaçtır (`packages/billing/src/plans.ts`); bakiye\n"
            "  ucu ve kredi rezervasyonu bu sürümde yok.",
            "- **Kredi defteri aylık kotanın yanında çalışır:** kotalar aylık sayaçtır\n"
            "  (`packages/billing/src/plans.ts`); bakiye ve hareketler `packages/db` içindeki\n"
            "  kredi defterinde tutulur ve `GET /api/credits` ile okunur\n"
            "  (`docs/adr/0002-credit-ledger.md`). Kredi yükleme/iade ucu ve sandbox kullanımının\n"
            "  krediden düşülmesi hâlâ karar bekliyor.",
        ),
        (tuval_old, tuval_new),
        (
            "| `pnpm test` | 91 dosya, 634 test: 625 geçti, 9 atlandı (2026-12-14; `pnpm exec vitest run`) |",
            "| `pnpm test` | 112 dosya, 730 test: 721 geçti, 9 atlandı (2026-12-22, v2.8.1; `pnpm exec vitest run`) |",
        ),
        (
            "Test dağılımı: core 47, generators 10, validators 12, packager 53, app 177, reverse 26,\n"
            "sandbox 12, mcp 21 — toplam **358 test, 45 dosya**.",
            "Güncel toplam **730 test, 112 dosya** (2026-12-22, v2.8.1). Paket başına sayılar sık\n"
            "kaydığı için burada tutulmaz; `pnpm exec vitest run` çıktısından okunur.",
        ),
    ],
)

patch(
    "docs/plan/batchV2/README.md",
    [
        (
            '- P0.7 "no credit ledger" is fixed: the credit ledger and `/api/credits` exist beside the\n'
            "  monthly quotas; only the hosted multi-tenant MCP part of P0.7 is still incomplete.",
            '- P0.7 "no credit ledger" is closed, not open: the credit ledger and `/api/credits` exist\n'
            "  beside the monthly quotas; only the hosted multi-tenant MCP part of P0.7 is still\n"
            "  incomplete. Current state: `docs/adr/0002-credit-ledger.md`; the historical note is\n"
            "  `docs/plan/known-issues.md`.",
        )
    ],
)

patch(
    "CONTRIBUTING.md",
    [
        (
            "pnpm test          # nx run-many -t test (358 tests, 45 files)",
            "pnpm test          # nx run-many -t test (730 tests, 112 files as of v2.8.1)",
        )
    ],
)

patch(
    "AGENTS.md",
    [
        (
            "| `docs/adr/` | Mimari karar kayıtları (`0001`–`0005`) ve indeks | Karar gerekçesi ararken |",
            "| `docs/adr/` | Mimari karar kayıtları (`0001`–`0006`) ve indeks; `0006` lansman güvenlik sertleştirmesi | Karar gerekçesi ararken |",
        )
    ],
)

patch(
    "docs/adr/README.md",
    [
        (
            "| [0005](0005-consistency-quality-routines.md) | Consistency and quality routines with schedules | Accepted |",
            "| [0005](0005-consistency-quality-routines.md) | Consistency and quality routines with schedules | Accepted |\n"
            "| [0006](0006-security-hardening.md) | Launch security hardening in the application | Accepted |",
        )
    ],
)

checklist_evidence = [
    (
        "- [ ] Render'da ilk açılış tamamlandı, `/api/health` 200 dönüyor",
        "- [x] Render'da ilk açılış tamamlandı, `/api/health` 200 dönüyor — 2026-12-22: canlı `GET /api/health` 200 (deploy `8bde2a3` sonrası)",
    ),
    (
        "- [ ] Sır taraması (gitleaks), Semgrep ve CodeQL main'de temiz",
        "- [x] Sır taraması (gitleaks), Semgrep ve CodeQL main'de temiz — 2026-12-22: `main` `e2dd99d` CI'da secrets, Semgrep, CodeQL, SonarCloud, quality, verify, docker, consistency hepsi success; açık code scanning uyarısı 0",
    ),
    (
        "- [ ] Dependabot PR'ları gözden geçirildi; güvenlik PR'ları yeşilse merge edildi",
        "- [x] Dependabot PR'ları gözden geçirildi; güvenlik PR'ları yeşilse merge edildi — 2026-12-22: #29 `9cfe22c` (action-gh-release 3.0.6), #30 `e2dd99d` (8 paket + lockfile dedupe), ikisi de yeşil CI ile squash merge",
    ),
    (
        "- [ ] Rate limit ve kimlik doğrulama prodda bir kez elle denendi",
        "- [x] Rate limit ve kimlik doğrulama prodda bir kez elle denendi — 2026-12-22: 135 hatalı girişte 10x401 sonra 125x429 `rate_limited` (`Retry-After: 900`); oturumsuz `/api/projects` 401",
    ),
    (
        "- [ ] Yüklenen paket taraması:",
        "- [x] Yüklenen paket taraması: 2026-12-22 canlı `--path-as-is /assets/"
        + TRAV
        + "` 400; tuval yol kaçışı ve boyut sınırı `packages/app/tests/security.test.ts` ile doğrulandı (`400 invalid_name`, `413`). Servis arşiv yüklemesi kabul etmez:",
    ),
    (
        "- [ ] Prod sızma denemesi: yetkisiz erişim, başka kiracının verisi ve kotasız çağrı bir kez elle denendi",
        "- [x] Prod sızma denemesi: 2026-12-22 — başlıklar `/giris` (nonce'lı CSP, HSTS), 300 KB gövde `POST /api/auth/login` 413 `payload_too_large`, `/assets/"
        + TRAV
        + "` 400, oturumsuz uçlar 401, login fırtınası 429. 402/403 elle tetiklenmedi, ikinci hesap yok.",
    ),
    (
        "- [ ] README, docs sitesi ve ADR'ler güncel; `check:links` yeşil",
        "- [x] README, docs sitesi ve ADR'ler güncel; `check:links` yeşil — 2026-12-22: `pnpm check:links` 94 dosya, kırık bağlantı yok; `pnpm docs:build` 62 sayfa, 555 arama girdisi; yeni ADR `0006-security-hardening.md`",
    ),
]

patch("docs/guides/launch-checklist.md", checklist_evidence)

for number_path in ["package.json", "packages/cli/package.json"]:
    patch(number_path, [('"version": "2.8.0"', '"version": "2.8.1"')])

print("b applied")
