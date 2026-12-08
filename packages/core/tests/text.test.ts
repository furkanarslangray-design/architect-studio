import { describe, expect, it } from "vitest";

import {
  escapeDiagramLabel,
  escapeHtml,
  headingSlug,
  redactSecrets,
  stripTags,
  trimDashes,
  trimTrailingSlashes,
} from "../src/text";

describe("text helpers", () => {
  it("escapes the five HTML characters", () => {
    expect(escapeHtml(`<a href="x">&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;");
  });

  it("strips nested tags in one pass", () => {
    // The stray `>` is harmless; what matters is that no `<` survives.
    expect(stripTags("<scr<script>ipt>alert(1)</script>")).toBe("ipt>alert(1)");
    expect(stripTags("plain <b>bold</b> text")).toBe("plain bold text");
    expect(stripTags("<unterminated")).toBe("");
    expect(stripTags("")).toBe("");
  });

  it("builds the same heading anchors the docs use", () => {
    expect(headingSlug("Privacy: the trial device check")).toBe("privacy-the-trial-device-check");
    expect(headingSlug("`code` and <b>tags</b>")).toBe("code-and-tags");
    expect(headingSlug("  spaced   out  ")).toBe("spaced-out");
    expect(headingSlug("snake_case-and-dash")).toBe("snake_case-and-dash");
    expect(headingSlug("Türkçe Başlık")).toBe("türkçe-başlık");
  });

  it("redacts key-shaped text without touching ordinary words", () => {
    expect(redactSecrets("key sk-abcdefgh12345678 here")).toBe("key [REDACTED] here");
    expect(redactSecrets("sk-short")).toBe("sk-short");
    expect(redactSecrets("task manager notes")).toBe("task manager notes");
  });

  it("escapes a diagram label's backslash before its quote", () => {
    expect(escapeDiagramLabel('a\\"b"c')).toBe('a\\\\\\"b\\"c');
    expect(escapeDiagramLabel("two\nlines")).toBe("two lines");
  });

  it("trims edges with counters instead of regexes", () => {
    expect(trimTrailingSlashes("https://x.test///")).toBe("https://x.test");
    expect(trimTrailingSlashes("///")).toBe("");
    expect(trimDashes("--a-b--")).toBe("a-b");
    expect(trimDashes("---")).toBe("");
  });
});
