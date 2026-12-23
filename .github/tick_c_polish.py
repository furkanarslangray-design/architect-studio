import pathlib

p = pathlib.Path("AGENTS.md")
text = p.read_text(encoding="utf-8")
fixes = [
    ("golden snapshot ları", "golden snapshot'ları"),
    ("998 ms de ve CI da yeşil", "998 ms'de ve CI'da yeşil"),
]
for old, new in fixes:
    if old in text:
        text = text.replace(old, new)
        print("fixed", old)
p.write_text(text, encoding="utf-8")
