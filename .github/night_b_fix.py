import pathlib
import runpy

p = pathlib.Path(".github/night_b.py")
lines = p.read_text(encoding="utf-8").splitlines()
start = next(i for i, l in enumerate(lines) if l.startswith("markup_anchor = "))
end = next(i for i, l in enumerate(lines) if l.startswith("assert head_test.count(markup_anchor)"))
block = '''Q = chr(34)
S = chr(39)


def _expect(piece):
    return "    expect(CANVAS_PAGE).toContain(" + S + piece + S + ");"


markup_anchor = _expect(Q + "/api/sandbox" + Q)
markup_new = "\\n".join(
    [
        markup_anchor,
        "    // The chat panel proposes edits and only writes through the approval button.",
        _expect("id=" + Q + "chat-form" + Q),
        _expect("id=" + Q + "chat-apply" + Q),
        _expect("id=" + Q + "chat-discard" + Q),
        _expect(Q + "/api/chat" + Q),
    ]
)
'''.splitlines()
lines[start:end] = block
p.write_text("\n".join(lines) + "\n", encoding="utf-8")
print("night_b.py unescaped")
runpy.run_path(".github/night_b.py", run_name="__main__")
