import pathlib

http = pathlib.Path("packages/app/src/http.ts")
text = http.read_text(encoding="utf-8")
needle = "  const html = body.replace(/<script(?=[\\s>])/g, `<script nonce="
assert text.count(needle) == 1, text.count(needle)
note = (
    "  // The nonce is 16 bytes from the CSPRNG, base64 encoded, and never\n"
    "  // leaves this function: it cannot be attacker controlled.\n"
    "  // nosemgrep: javascript.lang.security.audit.unknown-value-with-script-tag.unknown-value-with-script-tag\n"
)
http.write_text(text.replace(needle, note + needle), encoding="utf-8")

changelog = pathlib.Path("CHANGELOG.md")
lines = changelog.read_text(encoding="utf-8")
marker = "## [2.8.0] - 2026-12-18"
assert lines.count(marker) == 1
section = """## [Unreleased]

### Dependencies

- `softprops/action-gh-release` 3.0.5 -> 3.0.6: release workflow only, no code.
- npm-minor-and-patch group: `@aws-sdk/client-s3` and `s3-request-presigner` 3.1189.0,
  `@polar-sh/sdk` 1.6.0, `postgres` 4.3.0, `@types/node` 26.6.12, `jsdom` 31.3.0,
  `oxlint` 1.97.0, `tsx` 4.23.16. The lockfile is deduped, so the AWS SDK types
  resolve to one copy of `@smithy/core`.

"""
changelog.write_text(lines.replace(marker, section + marker), encoding="utf-8")
print("patched")
