import pathlib

p = pathlib.Path("AGENTS.md")
lines = p.read_text(encoding="utf-8").splitlines()
start = next(i for i, l in enumerate(lines) if l.startswith("3. **C:"))
end = next(i for i, l in enumerate(lines[start:], start) if l.startswith("4. **"))

replacement = {
    '   - [ ] task dosyalarına rol, çıktı formatı, "neyi yapma" kuralı ve küçük örnek eklendi': (
        '   - [x] task dosyalarına rol, çıktı formatı, "neyi yapma" kuralı ve küçük örnek eklendi — 2026-12-23: '
        '`renderTaskMarkdown` artık `## Rol`, `## Çıktı biçimi`, `## Yapma`, `## Örnek` bölümlerini 8 dilde üretiyor '
        '(`docs.packet.role` … `docs.packet.example`, 11 yeni anahtar). Örnek, istenen ilk dosya için 3-4 satır ve fence '
        'uzantıdan geliyor (`sql` şema örneği TS görünmüyor). Test: `task-packet.test.ts` rol/çıktı/yapma/örnek '
        'bölümlerini ve örneğin 10 satırdan kısa olduğunu doğruluyor.'
    ),
    '   - [ ] token sınırı korunuyor: p95 ≤ 1500, max 2500 (`packages/core/src/task-packet.ts` `renderTaskMarkdown`)': (
        '   - [x] token sınırı korunuyor: p95 ≤ 1500, max 2500 (`packages/core/src/task-packet.ts` `renderTaskMarkdown`) — '
        '2026-12-23: ölçüm gerçek BPE sayacıyla (`estimateTokens` = `countTokens`, `gpt-tokenizer/cl100k_base`). '
        'Test 8 dilde p95 ≤ 1500 ve max ≤ 2500 doğruluyor, ayrıca `estimateTokens(prompt) === countTokens(prompt)` '
        'karşılaştırması sayacın tahmin değil tokenizer olduğunu kanıtlıyor. Ölçülen max: 593 (ja fixture), 615 '
        '(corpus `entities`). Corpus ve clone golden snapshot ları bu metne göre yenilendi.'
    ),
    '   - [ ] testler + typecheck yeşil, main e commit + push'.replace('main e', "main'e"): (
        "   - [x] testler + typecheck yeşil, main'e commit + push — 2026-12-23: `5cb1496` (squash, PR #41). "
        'Typecheck exit 0; `pnpm exec vitest run` 728 geçti / 9 atlandı (737); CI `verify` yeşil. '
        'Not: yerelde `pnpm test` (nx) `core:test` içindeki `scan-limits` 5 sn zaman aşımıyla düştü (yavaş VM, '
        'paralel koşu); aynı test tek başına 998 ms de ve CI da yeşil.'
    ),
}

changed = 0
for i in range(start, end):
    if lines[i] in replacement:
        lines[i] = replacement[lines[i]]
        changed += 1
assert changed == 3, changed
p.write_text("\n".join(lines) + "\n", encoding="utf-8")
print("C lines ticked", changed)
