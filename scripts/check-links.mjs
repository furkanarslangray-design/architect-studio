#!/usr/bin/env node
/**
 * Verifies every relative Markdown link and in-page anchor in the repository.
 *
 * - External URLs (http, https, mailto, tel) are ignored: this runs offline.
 * - A link to a directory is accepted when the directory exists.
 * - `file.md#anchor` checks the file and that the target heading slug exists.
 * - Links inside fenced code blocks are ignored, so examples are free.
 *
 * Exits 1 and lists every broken link; exits 0 otherwise. No dependencies.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const root = process.cwd();
const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".nx",
  ".architect",
  ".opencode",
  ".superpowers",
  "out",
  "backups",
  "coverage",
  "dist",
]);

const LINK = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const HEADING = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const FENCE = /^\s*(```|~~~)/;

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      files.push(...walk(join(dir, entry.name)));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".md")) {
      files.push(join(dir, entry.name));
    }
  }
  return files;
}

function stripCodeBlocks(text) {
  const lines = text.split("\n");
  const out = [];
  let fenced = false;
  for (const line of lines) {
    if (FENCE.test(line)) {
      fenced = !fenced;
      out.push("");
      continue;
    }
    out.push(fenced ? "" : line);
  }
  return out;
}

/** GitHub-style heading slug, close enough for this repository's headings. */
function slug(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/<[^>]*>/g, "")
    .replace(/`/g, "")
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s+/g, "-");
}

function headingSlugs(file) {
  const slugs = new Set();
  for (const line of stripCodeBlocks(readFileSync(file, "utf8"))) {
    const match = HEADING.exec(line);
    if (match) slugs.add(slug(match[2]));
  }
  return slugs;
}

function isExternal(target) {
  return /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("//");
}

const problems = [];
const markdown = walk(root).sort();

for (const file of markdown) {
  const lines = stripCodeBlocks(readFileSync(file, "utf8"));
  lines.forEach((line, index) => {
    for (const match of line.matchAll(LINK)) {
      const raw = match[1];
      if (!raw || isExternal(raw)) continue;

      const [pathPart, anchor] = raw.split("#");
      let target = pathPart ? decodeURIComponent(pathPart.replace(/\\/g, "/")) : "";
      let targetFile = target ? resolve(dirname(file), target) : file;

      if (target) {
        let stats;
        try {
          stats = statSync(targetFile);
        } catch {
          problems.push(`${relative(root, file)}:${index + 1}  missing target  ${raw}`);
          continue;
        }
        if (stats.isDirectory()) continue;
      }

      if (!anchor) continue;
      if (!targetFile.toLowerCase().endsWith(".md")) continue;
      const slugs = headingSlugs(targetFile);
      if (!slugs.has(decodeURIComponent(anchor).toLowerCase())) {
        problems.push(
          `${relative(root, file)}:${index + 1}  missing anchor #${anchor} in ${relative(root, targetFile)}`,
        );
      }
    }
  });
}

if (problems.length > 0) {
  console.error(`check-links: ${problems.length} broken link(s)\n`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

console.log(`check-links: ${markdown.length} Markdown files, no broken internal links.`);
