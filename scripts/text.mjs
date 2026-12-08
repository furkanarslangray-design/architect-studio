/**
 * The docs scripts run before TypeScript exists, so they keep their own copy of
 * the two helpers they need. Same single-pass algorithms as
 * `packages/core/src/text.ts`; keep the two files in step.
 */

export function escapeHtml(text) {
  let out = "";
  for (const char of text) {
    if (char === "&") out += "&amp;";
    else if (char === "<") out += "&lt;";
    else if (char === ">") out += "&gt;";
    else if (char === '"') out += "&quot;";
    else if (char === "'") out += "&#39;";
    else out += char;
  }
  return out;
}

/** Removes every `<...>` run in one pass; nested tags cannot survive. */
export function stripTags(text) {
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

/** Same heading anchor rule as `headingSlug` in packages/core/src/text.ts. */
export function headingSlug(text) {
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
