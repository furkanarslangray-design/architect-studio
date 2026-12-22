import pathlib

file = pathlib.Path("AGENTS.md")
text = file.read_text(encoding="utf-8")

mobile_old = "   - [ ] 390px mobil görünüm (tuval, workspace, plan, ayarlar, giriş)"
mobile_new = (
    "   - [x] 390px mobil görünüm (tuval, workspace, plan, ayarlar, giriş) — 2026-12-22 canlı 390x844: "
    "`/hesap/plan` yatay kaydırıyordu (412px), kota satırları 600px altında tekrar diziliyor ve sayfa "
    "artık 375=375; `/workspace`, `/hesap/ayarlar`, `/giris` temiz; tuval paleti 731px içerikle "
    "kendi yatay şeridinde kayıyor, sayfa taşmıyor. Düzeltme `b227bac`."
)

fix_old = "   - [ ] bulunan kırmızılar düzeltildi; testler + typecheck yeşil, main'e commit + push"
fix_new = (
    "   - [x] bulunan kırmızılar düzeltildi; testler + typecheck yeşil, main'e commit + push — 2026-12-22: "
    "`b227bac` (squash, PR #37). İki kırmızı: canlı `/mcp` her istekte 500 (`module is not defined`, "
    "ESM bundle'da CJS giriş kontrolü) ve 390px plan sayfası. Typecheck exit 0; `pnpm exec vitest run` "
    "721 geçti / 9 atlandı (730). Not: `scan-limits` 5.001 dosya süre testi bu yavaş VM'de paralel "
    "koşuda düşüyor, tek başına ve CI'da geçiyor. Yerel release build'de `/mcp` initialize ve "
    "architect_generate 200; canlıda `/mcp` 200. main'de tüm check'ler yeşil."
)

for old, new in ((mobile_old, mobile_new), (fix_old, fix_new)):
    if new in text:
        continue
    assert text.count(old) == 1, f"{old[:40]!r} -> {text.count(old)}"
    text = text.replace(old, new, 1)

file.write_text(text, encoding="utf-8")
print("ticks applied")
