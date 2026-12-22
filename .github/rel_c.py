import pathlib


def bump(path, pairs):
    file = pathlib.Path(path)
    text = file.read_text(encoding="utf-8")
    for old, new in pairs:
        assert new in text or old in text, f"{path}: missing {old!r}"
        text = text.replace(old, new)
    file.write_text(text, encoding="utf-8")
    print(f"bumped {path}")


bump("packages/app/src/server.ts", [('APP_VERSION = "2.8.0"', 'APP_VERSION = "2.8.1"')])
bump("packages/mcp/src/index.ts", [('MCP_SERVER_VERSION = "2.8.0"', 'MCP_SERVER_VERSION = "2.8.1"')])
bump(
    "docs/operations/README.md",
    [
        ('{"ok":true,"version":"2.8.0"}', '{"ok":true,"version":"2.8.1"}'),
        ("  2.8.0; a rollback", "  2.8.1; a rollback"),
    ],
)
bump(
    "FRONTEND.md",
    [("**Durum (2.8.0).**", "**Durum (2.8.1).**"), ("**Bugün çalışan yollar** (2.8.0):", "**Bugün çalışan yollar** (2.8.1):")],
)
bump(
    "README.md",
    [
        ("serverInfo (2.8.0), capabilities", "serverInfo (2.8.1), capabilities"),
        ("| `package.json` → `version` | `2.8.0` |", "| `package.json` → `version` | `2.8.1` |"),
        ("→ `APP_VERSION` | `2.8.0` |", "→ `APP_VERSION` | `2.8.1` |"),
        ("→ `MCP_SERVER_VERSION` | `2.8.0` |", "→ `MCP_SERVER_VERSION` | `2.8.1` |"),
    ],
)
bump(
    "README.tr.md",
    [
        ("serverInfo (2.8.0), capabilities", "serverInfo (2.8.1), capabilities"),
        ("| `package.json` → `version` | `2.8.0` |", "| `package.json` → `version` | `2.8.1` |"),
        ("→ `APP_VERSION` | `2.8.0` |", "→ `APP_VERSION` | `2.8.1` |"),
        ("→ `MCP_SERVER_VERSION` | `2.8.0` |", "→ `MCP_SERVER_VERSION` | `2.8.1` |"),
    ],
)
print("c applied")
