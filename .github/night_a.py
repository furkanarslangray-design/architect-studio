import pathlib


def patch(path, pairs):
    file = pathlib.Path(path)
    text = file.read_text(encoding="utf-8")
    for old, new in pairs:
        if new in text:
            continue
        assert text.count(old) == 1, f"{path}: {text.count(old)} matches for {old[:40]!r}"
        text = text.replace(old, new, 1)
    file.write_text(text, encoding="utf-8")
    print(f"patched {path}")


patch(
    "packages/app/src/plan-page.ts",
    [
        (
            '      row.className = "quota-row";\n'
            '      row.setAttribute("data-action", action);\n'
            '      row.style.display = "grid";\n'
            '      row.style.gridTemplateColumns = "minmax(130px, 1.1fr) minmax(120px, 2fr) auto";\n'
            '      row.style.gap = "14px";\n'
            '      row.style.alignItems = "center";\n',
            '      row.className = "quota-row";\n'
            '      row.setAttribute("data-action", action);\n',
        )
    ],
)

patch(
    "packages/app/src/ui-shell.ts",
    [
        (
            "  .stat-value { font-size: 26px;",
            "  .quota-row { display: grid; grid-template-columns: minmax(130px, 1.1fr) minmax(120px, 2fr) auto; gap: 14px; align-items: center; }\n"
            "  .stat-value { font-size: 26px;",
        ),
        (
            "    .grid-stats { grid-template-columns: 1fr; }\n"
            "    .dialog-actions .btn { flex: 1 1 auto; }\n"
            "  }",
            "    .grid-stats { grid-template-columns: 1fr; }\n"
            "    .dialog-actions .btn { flex: 1 1 auto; }\n"
            "  }\n"
            "  @media (max-width: 600px) {\n"
            "    /* A quota row keeps its number, bar and badge on one line only when the\n"
            "       viewport has room for all three; on a phone the bar takes its own row. */\n"
            "    .quota-row { grid-template-columns: minmax(0, 1fr) auto; gap: 10px 12px; }\n"
            "    .quota-row .progress { grid-column: 1 / -1; order: 3; }\n"
            "  }",
        ),
    ],
)

patch(
    "packages/mcp/src/index.ts",
    [
        (
            "if (require.main === module) {",
            "// `pnpm mcp` runs this file as CommonJS through tsx, but the HTTP server bundles it\n"
            "// into an ESM build where `module` does not exist: reading it there threw\n"
            "// \"module is not defined\" and every `/mcp` request answered 500.\n"
            "if (typeof module !== \"undefined\" && require.main === module) {",
        )
    ],
)

EVIDENCE = (
    "   - [x] 402 (kredi/kota tükendi) ve 403 (yetki/kiracı reddi) canlıda tetiklenip doğru "
    "gövde/başlıkla döndüğü doğrulandı — 2026-12-22: yeni free hesapta 5/5 sandbox sonrası "
    "6. çağrı 402 payment_required / quota_exhausted (limit 5, used 5, resetsAt); ikinci "
    "hesapla başkasının projesi GET ve POST canvas 403 forbidden; ikisinde de "
    "content-security-policy default-src none, nosniff, no-store.\n"
)

patch(
    "AGENTS.md",
    [
        (
            "   - [ ] 402 (kredi/kota tükendi) ve 403 (yetki/kiracı reddi) canlıda tetiklenip doğru gövde/başlıkla döndüğü doğrulandı\n",
            EVIDENCE,
        )
    ],
)

print("night a fixes applied")
