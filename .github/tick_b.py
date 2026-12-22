import pathlib

p = pathlib.Path("AGENTS.md")
lines = p.read_text(encoding="utf-8").splitlines()
start = next(i for i, l in enumerate(lines) if l.startswith("2. **B: AI chat"))
end = next(i for i, l in enumerate(lines[start:], start) if l.startswith("3. **"))
wanted = None
for i in range(start, end):
    if lines[i] == "   - [ ] testler + typecheck yeşil, main'e commit + push":
        wanted = i
        break
assert wanted is not None
lines[wanted] = (
    "   - [x] testler + typecheck yeşil, main'e commit + push — 2026-12-22: `c025a54` "
    "(squash, PR #39). Typecheck exit 0; `pnpm exec vitest run` 725 geçti / 9 atlandı (734), "
    "`pnpm test` exit 0. `scan-limits` süre testi yine paralel koşuda düşmedi bu kez; tek başına da yeşil. "
    "Sonar yeni kod kopyalama eşiğini (≤ %3) geçti; main'de check'ler yeşil."
)
p.write_text("\n".join(lines) + "\n", encoding="utf-8")
print("B line ticked")
