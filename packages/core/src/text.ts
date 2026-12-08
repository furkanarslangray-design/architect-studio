/**
 * Text helpers shared by the packages.
 *
 * Every sanitiser here is a single character pass. A chain of `replace()` calls
 * can be defeated by nested input (`<scr<script>ipt>`) or backtrack on long
 * repetitions (`"------"`), so the string is walked once and the result is
 * final. The docs scripts keep a small JavaScript copy of the same walk
 * (`scripts/text.mjs`) because they run before any TypeScript is compiled.
 */

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Escapes the five HTML-significant characters in one pass. */
export function escapeHtml(text: string): string {
  let out = "";
  for (const char of text) out += HTML_ESCAPES[char] ?? char;
  return out;
}

/**
 * Drops every `<...>` run. Nested openers cannot survive: the first `<` starts
 * tag mode and everything up to the next `>` is removed, so no `<` is left in
 * the output and a second pass would change nothing.
 */
export function stripTags(text: string): string {
  let out = "";
  let inTag = false;
  for (const char of text) {
    if (inTag) {
      if (char === ">") inTag = false;
      continue;
    }
    if (char === "<") inTag = true;
    else out += char;
  }
  return out;
}

/** Strips leading and trailing dashes with two counters, not `^-+|-+$`. */
export function trimDashes(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && value[start] === "-") start += 1;
  while (end > start && value[end - 1] === "-") end -= 1;
  return value.slice(start, end);
}

/** Removes trailing slashes without a `/+$` expression (linear, no backtracking). */
export function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") end -= 1;
  return value.slice(0, end);
}

/**
 * GitHub-flavoured heading anchor: tags and backticks removed, lower-cased,
 * whitespace runs become one dash, everything but letters, digits, `_` and `-`
 * is dropped. Matches the anchors `scripts/text.mjs` produces for the docs.
 */
export function headingSlug(text: string): string {
  const plain = stripTags(text).replace(/`/g, "").trim().toLowerCase();
  let out = "";
  let spaced = false;
  for (const char of plain) {
    if (/\s/u.test(char)) {
      if (!spaced) out += "-";
      spaced = true;
      continue;
    }
    spaced = false;
    if (/[\p{L}\p{N}_-]/u.test(char)) out += char;
  }
  return out;
}

/**
 * Masks recognised credential shapes in free text. Single pass: on `sk-`, the
 * following run of key characters is measured and only replaced when it is long
 * enough to be a key. Used when a package is built from files that may carry
 * a user's own key.
 */
export function redactSecrets(text: string): string {
  const marker = "sk-";
  let out = "";
  let index = 0;
  while (index < text.length) {
    if (!text.startsWith(marker, index)) {
      out += text[index];
      index += 1;
      continue;
    }
    let end = index + marker.length;
    while (end < text.length && /[A-Za-z0-9_-]/.test(text[end])) end += 1;
    if (end - (index + marker.length) >= 8) {
      out += "[REDACTED]";
      index = end;
      continue;
    }
    out += text[index];
    index += 1;
  }
  return out;
}

/** A Mermaid label: backslash first, then quote and line breaks. */
export function escapeDiagramLabel(text: string): string {
  let out = "";
  for (const char of text) {
    if (char === "\\") out += "\\\\";
    else if (char === '"') out += '\\"';
    else if (char === "\n" || char === "\r") out += " ";
    else out += char;
  }
  return out;
}
