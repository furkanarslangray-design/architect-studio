import pathlib

p = pathlib.Path("AGENTS.md")
text = p.read_text(encoding="utf-8")
lines = text.splitlines()
out = []
changed = 0
for line in lines:
    if line.startswith("   - [x]") and "2026-12-23:" in line:
        line = line.replace("2026-12-23:", "2026-12-22:")
        changed += 1
    out.append(line)
assert changed == 3, changed
p.write_text("\n".join(out) + "\n", encoding="utf-8")
print("dates fixed", changed)
