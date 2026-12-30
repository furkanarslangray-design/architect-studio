#!/usr/bin/env node
/**
 * Builds a static documentation site from `docs/` with no dependencies.
 *
 *   node scripts/build-docs.mjs          # write ./site
 *   node scripts/build-docs.mjs --serve  # build, then serve on 127.0.0.1:4173
 *
 * What it does:
 * - renders Markdown (headings, lists, tables, code, quotes, inline formatting);
 * - rewrites relative `.md` links to `.html`, other in-repo links to GitHub;
 * - writes a sidebar per page, an instant-search index and a small client script;
 * - copies `node_modules/mermaid/dist/mermaid.min.js` when it is installed, so
 *   ` ```mermaid ` blocks render in the browser (otherwise they stay as code).
 *
 * Links that leave `docs/` are not duplicated: they point at the repository on
 * GitHub, which stays the single source for README/LICENSE/CONTRIBUTING.
 */

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, posix, relative, resolve, sep } from "node:path";

import { escapeHtml, headingSlug } from "./text.mjs";

const ROOT = process.cwd();
const DOCS = join(ROOT, "docs");
const OUT = join(ROOT, "site");
const REPO = "https://github.com/furkanarslangray-design/architect-studio";
// The docs title comes from the same brand source as the app pages and mail.
const brand = JSON.parse(readFileSync(join(ROOT, "brand", "brand.json"), "utf8"));
const SITE_NAME = brand.docsTitle || `${brand.name} Docs`;
// Package version comes from the root package.json, the single source of truth.
const PACKAGE_VERSION = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;

const SECTIONS = [
  { dir: "", label: "Overview" },
  { dir: "getting-started", label: "Getting started" },
  { dir: "guides", label: "Guides" },
  { dir: "reference", label: "Reference" },
  { dir: "operations", label: "Operations" },
  { dir: "security", label: "Security" },
  { dir: "clients", label: "Clients" },
  { dir: "plan", label: "Plan and progress" },
  { dir: "adr", label: "Decisions (ADR)" },
  { dir: "reports", label: "Reports" },
  { dir: "superpowers", label: "Historical design" },
];

const REPO_LINKS = [
  ["README.md", "Project README"],
  ["CHANGELOG.md", "Changelog"],
  ["CONTRIBUTING.md", "Contributing"],
  ["SECURITY.md", "Security policy"],
  ["SUPPORT.md", "Support"],
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const toPosix = (p) => p.split(sep).join("/");

function walk(dir, base = dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walk(full, base));
    else if (entry.isFile() && entry.name.endsWith(".md")) found.push(toPosix(relative(base, full)));
  }
  return found.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function outFor(rel) {
  if (rel === "README.md") return "index.html";
  if (rel.endsWith("/README.md")) return `${rel.slice(0, -"README.md".length)}index.html`;
  return rel.replace(/\.md$/, ".html");
}

function relUrl(fromOut, toOut) {
  return toPosix(relative(dirname(fromOut), toOut)) || "index.html";
}

function titleOf(markdown, fallback) {
  for (const line of markdown.split("\n")) {
    if (line.startsWith("#") && /\s/.test(line[1] ?? "")) {
      const title = line.slice(1).trim();
      if (title) return title;
    }
  }
  return fallback;
}

function stripMarkdownLinks(text) {
  let out = "";
  let cursor = 0;
  while (cursor < text.length) {
    const open = text.indexOf("[", cursor);
    if (open === -1) {
      out += text.slice(cursor);
      break;
    }
    const labelEnd = text.indexOf("]", open + 1);
    if (labelEnd === -1) {
      out += text.slice(cursor);
      break;
    }
    if (labelEnd === open + 1 || text[labelEnd + 1] !== "(") {
      out += text.slice(cursor, open + 1);
      cursor = open + 1;
      continue;
    }
    const close = text.indexOf(")", labelEnd + 2);
    if (close === -1) {
      out += text.slice(cursor);
      break;
    }
    out += text.slice(cursor, open) + text.slice(open + 1, labelEnd);
    cursor = close + 1;
  }
  return out;
}

function stripBlockPrefixes(text) {
  return text
    .split("\n")
    .map((line) => {
      let i = 0;
      while (i < line.length && /\s/.test(line[i])) i += 1;
      let markerEnd = i;
      if (line[i] === "#") {
        let hashes = 0;
        while (hashes < 6 && line[i + hashes] === "#") hashes += 1;
        if (hashes === 0 || !/\s/.test(line[i + hashes] ?? "")) return line;
        markerEnd = i + hashes;
      } else if (line[i] === "-" || line[i] === "*" || line[i] === "+" || line[i] === ">") {
        markerEnd = i + 1;
      } else {
        return line;
      }
      if (!/\s/.test(line[markerEnd] ?? "")) return line;
      while (markerEnd < line.length && /\s/.test(line[markerEnd])) markerEnd += 1;
      return line.slice(markerEnd);
    })
    .join("\n");
}

const plain = (text) =>
  stripBlockPrefixes(
    stripMarkdownLinks(text.replace(/!\[[^\]]*\]\([^)]*\)/g, "")),
  )
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[*_~|]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** A meta description: the first prose paragraph, never a code block. */
function describe(markdown) {
  const lines = markdown.split("\n");
  const paragraph = [];
  let fenced = false;
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    if (/^#{1,6}\s/.test(line) || /^\s*$/.test(line) || /^\s*[|>-]/.test(line)) {
      if (paragraph.length) break;
      continue;
    }
    paragraph.push(line);
  }
  const text = plain(paragraph.join(" "));
  return text.length > 150 ? `${text.slice(0, 150)}…` : text;
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

const sourceFiles = walk(DOCS);
const pages = new Map(); // docs-relative md path -> page
const dirIndex = new Map(); // docs-relative dir -> page that indexes it

for (const rel of sourceFiles) {
  const markdown = readFileSync(join(DOCS, rel), "utf8").replaceAll("{{version}}", PACKAGE_VERSION);
  const sectionDir = rel.includes("/") ? rel.split("/")[0] : "";
  const section = SECTIONS.find((entry) => entry.dir === sectionDir);
  const fallback = posix.basename(rel, ".md");
  pages.set(rel, {
    rel,
    out: outFor(rel),
    title: titleOf(markdown, fallback),
    section: section ? section.label : sectionDir,
    sectionDir,
    markdown,
    synthetic: false,
  });
}

// Directories without a README.md get a generated index so no folder is a dead end.
function ensureDirIndexes() {
  const dirs = new Set();
  for (const rel of sourceFiles) {
    let dir = posix.dirname(rel);
    while (dir !== "." && dir !== "") {
      dirs.add(dir);
      dir = posix.dirname(dir);
    }
  }
  for (const dir of [...dirs].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (dirIndex.has(dir)) continue;
    const hasReadme = pages.has(`${dir}/README.md`);
    if (hasReadme) {
      dirIndex.set(dir, pages.get(`${dir}/README.md`));
      continue;
    }
    const rel = `${dir}/README.md`;
    const children = [...pages.values()].filter(
      (page) => posix.dirname(page.rel) === dir && page.rel !== rel,
    );
    const subdirs = [...dirs].filter((candidate) => posix.dirname(candidate) === dir);
    const heading = dir.split("/").pop().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
    const lines = [`# ${heading}`, "", "Pages in this folder:", ""];
    for (const page of children.sort((a, b) => a.rel.localeCompare(b.rel))) {
      lines.push(`- [${page.title}](${posix.basename(page.rel)})`);
    }
    for (const sub of subdirs.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
      const label = sub.split("/").pop();
      lines.push(`- [${label}/](${label}/)`);
    }
    const markdown = `${lines.join("\n")}\n`;
    const page = {
      rel,
      out: outFor(rel),
      title: heading,
      section: SECTIONS.find((entry) => entry.dir === dir.split("/")[0])?.label ?? heading,
      sectionDir: dir.split("/")[0],
      markdown,
      synthetic: true,
    };
    pages.set(rel, page);
    dirIndex.set(dir, page);
  }
  // The docs root always has README.md; register it for directory links.
  dirIndex.set("", pages.get("README.md"));
}

ensureDirIndexes();

const nav = [];
for (const section of SECTIONS) {
  const sectionPages = [...pages.values()]
    .filter((page) => page.sectionDir === section.dir && (section.dir !== "" || !page.rel.includes("/")))
    .sort((a, b) => {
      const aIndex = posix.basename(a.out) === "index.html";
      const bIndex = posix.basename(b.out) === "index.html";
      if (aIndex !== bIndex) return aIndex ? -1 : 1;
      return a.out.localeCompare(b.out);
    });
  if (sectionPages.length) nav.push({ label: section.label, pages: sectionPages });
}
const knownSections = new Set(SECTIONS.map((entry) => entry.dir));
for (const page of pages.values()) {
  if (knownSections.has(page.sectionDir)) continue;
  nav.push({ label: page.section, pages: [page] });
}

// ---------------------------------------------------------------------------
// Markdown renderer
// ---------------------------------------------------------------------------

const mermaidSource = join(ROOT, "node_modules/mermaid/dist/mermaid.min.js");
const hasMermaid = existsSync(mermaidSource);
const PLACEHOLDER = "\uE000";

function replaceMarkdownLinks(value, page) {
  let out = "";
  let cursor = 0;
  while (cursor < value.length) {
    const open = value.indexOf("[", cursor);
    if (open === -1) {
      out += value.slice(cursor);
      break;
    }
    const labelEnd = value.indexOf("]", open + 1);
    if (labelEnd === -1 || labelEnd === open + 1 || value[labelEnd + 1] !== "(") {
      out += value.slice(cursor, open + 1);
      cursor = open + 1;
      continue;
    }
    const close = value.indexOf(")", labelEnd + 2);
    if (close === -1) {
      out += value.slice(cursor);
      break;
    }
    const inner = value.slice(labelEnd + 2, close);
    let split = 0;
    while (split < inner.length && !/\s/.test(inner[split])) split += 1;
    const href = inner.slice(0, split);
    let tailStart = split;
    while (tailStart < inner.length && /\s/.test(inner[tailStart])) tailStart += 1;
    const title = inner.slice(tailStart);
    const validTitle = title === "" || (title.startsWith("&quot;") && title.endsWith("&quot;"));
    if (!href || !validTitle) {
      out += value.slice(cursor, open + 1);
      cursor = open + 1;
      continue;
    }
    const label = value.slice(open + 1, labelEnd);
    const target = rewriteHref(href, page);
    if (!target) {
      out += value.slice(cursor, close + 1);
      cursor = close + 1;
      continue;
    }
    const external = /^[a-z][a-z0-9+.-]*:/i.test(target) && !target.startsWith("#");
    out += `${value.slice(cursor, open)}<a href="${target}"${external ? ' target="_blank" rel="noreferrer"' : ""}>${label}</a>`;
    cursor = close + 1;
  }
  return out;
}

function inline(text, page) {
  const codes = [];
  let value = text.replace(/`([^`]+)`/g, (_, code) => {
    codes.push(`<code>${escapeHtml(code)}</code>`);
    return `${PLACEHOLDER}${codes.length - 1}${PLACEHOLDER}`;
  });

  value = escapeHtml(value);

  value = value.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (match, alt, src) => {
    const target = rewriteHref(src, page);
    return target ? `<img src="${target}" alt="${alt}">` : match;
  });

  value = replaceMarkdownLinks(value, page);

  value = value.replace(/&lt;(https?:\/\/[^&\s]+)&gt;/g, '<a href="$1" target="_blank" rel="noreferrer">$1</a>');
  value = value.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  value = value.replace(/__([^_]+)__/g, "<strong>$1</strong>");
  value = value.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  value = value.replace(/~~([^~]+)~~/g, "<del>$1</del>");

  // The private-use wrapper is this file's own placeholder marker, not user input.
  const parts = value.split(PLACEHOLDER);
  if (parts.length === 1) return value;
  let restored = parts[0];
  for (let i = 1; i < parts.length; i += 2) {
    const raw = parts[i];
    const index = /^\d+$/.test(raw) ? Number(raw) : -1;
    if (index >= 0 && index < codes.length) {
      restored += codes[index];
    } else {
      restored += `${PLACEHOLDER}${raw}${PLACEHOLDER}`;
    }
    restored += parts[i + 1] ?? "";
  }
  return restored;
}

/** Rewrites a Markdown href for the static site. Returns null to keep it raw. */
function rewriteHref(href, page) {
  if (!href || /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("//")) return href;
  const [rawPath, hash = ""] = href.split("#");
  if (!rawPath) return `#${hash}`;

  const decoded = decodeURIComponent(rawPath);
  let target = resolve(DOCS, dirname(page.rel), decoded);

  if (existsSync(target) && statSync(target).isDirectory()) {
    const dirRel = toPosix(relative(DOCS, target));
    const index = dirIndex.get(dirRel);
    if (!index) return `${REPO}/tree/main/docs/${dirRel}`;
    return `${relUrl(page.out, index.out)}${hash ? `#${hash}` : ""}`;
  }

  if (!existsSync(target) && existsSync(`${target}.md`)) target = `${target}.md`;

  if (!existsSync(target)) {
    if (/\.(md|html)$/.test(target) || !extname(target)) {
      const repoRel = toPosix(relative(ROOT, target));
      if (!repoRel.startsWith("..")) return `${REPO}/blob/main/${repoRel}${hash ? `#${hash}` : ""}`;
    }
    return null;
  }

  const docsRel = toPosix(relative(DOCS, target));
  if (docsRel.startsWith("..")) {
    const repoRel = toPosix(relative(ROOT, target));
    return `${REPO}/blob/main/${repoRel}${hash ? `#${hash}` : ""}`;
  }

  // Images and other files under docs/assets are copied to site/assets.
  if (docsRel.startsWith("assets/")) return relUrl(page.out, docsRel);
  // Published copies: screenshots and the OpenAPI document live at the same path in site/.
  if (docsRel.startsWith("screenshots/") || docsRel === "reference/openapi.yaml") {
    return relUrl(page.out, docsRel);
  }

  const targetPage = pages.get(docsRel);
  if (!targetPage) return `${REPO}/blob/main/docs/${docsRel}${hash ? `#${hash}` : ""}`;
  return `${relUrl(page.out, targetPage.out)}${hash ? `#${hash}` : ""}`;
}

function leadingIndent(line) {
  let i = 0;
  while (i < line.length && /\s/.test(line[i])) i += 1;
  return i;
}

function parseListItem(line) {
  const indentLength = leadingIndent(line);
  let i = indentLength;
  let markerEnd = i;
  let ordered = false;
  if (line[i] === "-" || line[i] === "*" || line[i] === "+") {
    markerEnd = i + 1;
  } else {
    let j = i;
    while (j < line.length && line[j] >= "0" && line[j] <= "9") j += 1;
    if (j > i && (line[j] === "." || line[j] === ")")) {
      markerEnd = j + 1;
      ordered = true;
    } else {
      return null;
    }
  }
  if (!/\s/.test(line[markerEnd] ?? "")) return null;
  while (markerEnd < line.length && /\s/.test(line[markerEnd])) markerEnd += 1;
  return { indentLength, ordered, text: line.slice(markerEnd) };
}

function parseFence(line) {
  const start = leadingIndent(line);
  const marker = line.startsWith("```", start) ? "```" : line.startsWith("~~~", start) ? "~~~" : null;
  if (!marker) return null;
  let i = start + 3;
  let lang = "";
  while (i < line.length && /[\w-]/.test(line[i])) {
    lang += line[i];
    i += 1;
  }
  while (i < line.length && /\s/.test(line[i])) i += 1;
  if (i !== line.length) return null;
  return { marker, lang };
}

function parseHeading(line) {
  let level = 0;
  while (level < line.length && level < 7 && line[level] === "#") level += 1;
  if (level === 0 || level > 6 || !/\s/.test(line[level] ?? "")) return null;
  let start = level;
  while (start < line.length && /\s/.test(line[start])) start += 1;
  let end = line.length;
  while (end > start && /\s/.test(line[end - 1])) end -= 1;
  while (end - start > 1 && line[end - 1] === "#") end -= 1;
  while (end > start && /\s/.test(line[end - 1])) end -= 1;
  if (end <= start) return null;
  return { level, text: line.slice(start, end) };
}

function isTableSeparator(line) {
  if (line.length === 0) return false;
  for (const char of line) {
    if (!" \t:|\r-".includes(char)) return false;
  }
  return true;
}

function hasMermaidBlock(markdown) {
  return markdown.split("\n").some((line) => line.trimStart().startsWith("```mermaid"));
}

const isBlockStart = (lines, index) => {
  const line = lines[index];
  return (
    /^\s*$/.test(line) ||
    /^(```|~~~)/.test(line) ||
    /^#{1,6}\s/.test(line) ||
    /^\s*>/.test(line) ||
    /^(-{3,}|\*{3,}|_{3,})\s*$/.test(line) ||
    parseListItem(line) !== null ||
    (line.includes("|") && index + 1 < lines.length && isTableSeparator(lines[index + 1]))
  );
};

function renderBlocks(lines, page) {
  let html = "";
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (/^\s*$/.test(line)) {
      i++;
      continue;
    }

    const fence = parseFence(line);
    if (fence) {
      const marker = fence.marker;
      const lang = fence.lang;
      const body = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith(marker)) body.push(lines[i++]);
      i++;
      const code = escapeHtml(body.join("\n"));
      if (lang === "mermaid" && hasMermaid) {
        html += `<pre class="mermaid">${code}</pre>\n`;
      } else {
        html += `<pre class="code"><code${lang ? ` class="language-${lang}"` : ""}>${code}</code></pre>\n`;
      }
      continue;
    }

    const heading = parseHeading(line);
    if (heading) {
      const level = heading.level;
      const text = heading.text;
      const id = headingSlug(text);
      html += `<h${level} id="${id}"><a class="anchor" href="#${id}" aria-label="Link to this section">#</a>${inline(text, page)}</h${level}>\n`;
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      html += "<hr>\n";
      i++;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const body = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ""));
      html += `<blockquote>${renderBlocks(body, page)}</blockquote>\n`;
      continue;
    }

    if (line.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const cells = (row) =>
        row
          .trim()
          .replace(/^\||\|$/g, "")
          .split("|")
          .map((cell) => cell.trim());
      const head = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes("|") && !/^\s*$/.test(lines[i])) {
        rows.push(cells(lines[i]));
        i++;
      }
      html += "<table><thead><tr>";
      html += head.map((cell) => `<th>${inline(cell, page)}</th>`).join("");
      html += "</tr></thead><tbody>";
      for (const row of rows) {
        html += `<tr>${row.map((cell) => `<td>${inline(cell, page)}</td>`).join("")}</tr>`;
      }
      html += "</tbody></table>\n";
      continue;
    }

    if (parseListItem(line)) {
      const [list, next] = renderList(lines, i, page);
      html += `${list}\n`;
      i = next;
      continue;
    }

    const paragraph = [line.trim()];
    i++;
    while (i < lines.length && !isBlockStart(lines, i)) paragraph.push(lines[i++].trim());
    html += `<p>${inline(paragraph.join(" "), page)}</p>\n`;
  }

  return html;
}

function renderList(lines, start, page) {
  const first = parseListItem(lines[start]);
  const indent = first ? first.indentLength : leadingIndent(lines[start]);
  const ordered = first?.ordered ?? false;
  let html = ordered ? "<ol>" : "<ul>";
  let i = start;

  while (i < lines.length) {
    const item = parseListItem(lines[i]);
    if (!item) break;
    const itemIndent = item.indentLength;
    if (itemIndent < indent) break;
    if (itemIndent > indent) {
      const [sub, next] = renderList(lines, i, page);
      html += sub;
      i = next;
      continue;
    }
    if (item.ordered !== ordered) break;

    let text = item.text;
    i++;
    const continuation = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !parseListItem(lines[i]) &&
      leadingIndent(lines[i]) > itemIndent
    ) {
      continuation.push(lines[i++].trim());
    }
    if (continuation.length) text += ` ${continuation.join(" ")}`;

    let itemHtml = inline(text, page);
    if (i < lines.length) {
      const nested = parseListItem(lines[i]);
      if (nested && nested.indentLength > itemIndent) {
        const [sub, next] = renderList(lines, i, page);
        itemHtml += sub;
        i = next;
      }
    }
    html += `<li>${itemHtml}</li>`;
  }

  return [`${html}${ordered ? "</ol>" : "</ul>"}`, i];
}

function renderPage(page) {
  const body = renderBlocks(page.markdown.replace(/\r\n/g, "\n").split("\n"), page);
  const searchUrl = relUrl(page.out, "search-index.json");
  const pageMermaid = hasMermaid && hasMermaidBlock(page.markdown);

  const sidebar = nav
    .map((group) => {
      const links = group.pages
        .map((entry) => {
          const active = entry.out === page.out ? ' aria-current="page"' : "";
          return `<a href="${relUrl(page.out, entry.out)}" class="nav-link${active ? " active" : ""}"${active}>${escapeHtml(entry.title)}</a>`;
        })
        .join("\n");
      return `<div class="nav-group"><p class="nav-label">${escapeHtml(group.label)}</p>${links}</div>`;
    })
    .join("\n");

  const repoLinks = REPO_LINKS.map(
    ([path, label]) => `<a class="nav-link external" href="${REPO}/blob/main/${path}">${escapeHtml(label)}</a>`,
  ).join("\n");

  const editLink = page.synthetic
    ? ""
    : `<a class="edit" href="${REPO}/blob/main/docs/${page.rel}">Edit this page</a>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(page.title)} · ${SITE_NAME}</title>
<meta name="description" content="${escapeHtml(describe(page.markdown))}">
<link rel="stylesheet" href="${relUrl(page.out, "assets/docs.css")}">
<script>window.__DOCS_SEARCH__ = ${JSON.stringify(searchUrl)};</script>
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
<header class="topbar">
  <button class="menu" id="menu" aria-label="Open navigation" aria-expanded="false" aria-controls="sidebar">☰</button>
  <a class="brand" href="${relUrl(page.out, "index.html")}">${SITE_NAME}</a>
  <button class="search-button" id="search-open">
    <span>Search docs</span><kbd>⌘K</kbd>
  </button>
  <a class="repo" href="${REPO}">GitHub ↗</a>
</header>
<div class="shell">
  <aside class="sidebar" id="sidebar">
    ${sidebar}
    <div class="nav-group"><p class="nav-label">Repository</p>${repoLinks}</div>
  </aside>
  <main id="content">
    <article class="prose">
      ${body}
      <footer class="page-footer">${editLink}</footer>
    </article>
  </main>
</div>
<div class="search-dialog" id="search-dialog" hidden>
  <div class="search-panel" role="dialog" aria-modal="true" aria-label="Search documentation">
    <input id="search-input" type="search" placeholder="Search pages and sections…" autocomplete="off" spellcheck="false">
    <ul id="search-results" class="search-results"></ul>
    <p class="search-hint">↑ ↓ to move · Enter to open · Esc to close</p>
  </div>
</div>
<script src="${relUrl(page.out, "assets/search.js")}" defer></script>
${pageMermaid ? `<script src="${relUrl(page.out, "assets/mermaid.min.js")}"></script><script>mermaid.initialize({ startOnLoad: true, theme: "neutral" });</script>` : ""}
</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// Search index
// ---------------------------------------------------------------------------

function searchIndex() {
  const entries = [];
  for (const page of [...pages.values()].sort((a, b) => a.out.localeCompare(b.out))) {
    const lines = page.markdown.split("\n");
    let current = { title: page.title, heading: page.title, url: page.out, body: [] };
    const flush = () => {
      const text = plain(current.body.join(" ")).slice(0, 240);
      entries.push({
        title: current.title,
        heading: current.heading,
        url: current.url,
        text,
      });
    };
    for (const line of lines) {
      const heading = parseHeading(line);
      if (heading) {
        flush();
        current = {
          title: page.title,
          heading: heading.text.replace(/`/g, ""),
          url: `${page.out}#${headingSlug(heading.text)}`,
          body: [],
        };
      } else if (!/^\s*$/.test(line) && !/^(```|~~~)/.test(line)) {
        current.body.push(line);
      }
    }
    flush();
  }
  return entries;
}

// ---------------------------------------------------------------------------
// Assets
// ---------------------------------------------------------------------------

const CSS = `:root {
  color-scheme: light dark;
  --bg: #ffffff;
  --fg: #1c2024;
  --muted: #5d6770;
  --line: #e4e8ec;
  --panel: #f7f8fa;
  --accent: #2a6fdb;
  --code-bg: #f4f6f8;
  --radius: 10px;
  --sidebar: 280px;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #14171a;
    --fg: #e6e9ec;
    --muted: #9aa4ae;
    --line: #2a2f34;
    --panel: #1a1e22;
    --accent: #79aaff;
    --code-bg: #1d2226;
  }
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font: 16px/1.65 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
.skip { position: absolute; left: -999px; }
.skip:focus { left: 12px; top: 12px; background: var(--bg); padding: 8px 12px; z-index: 20; }
.topbar {
  position: sticky; top: 0; z-index: 10;
  display: flex; align-items: center; gap: 14px;
  height: 58px; padding: 0 20px;
  background: color-mix(in srgb, var(--bg) 92%, transparent);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid var(--line);
}
.brand { font-weight: 650; color: var(--fg); letter-spacing: -0.01em; }
.menu { display: none; background: none; border: 1px solid var(--line); border-radius: 8px; color: var(--fg); font-size: 18px; padding: 2px 10px; cursor: pointer; }
.search-button {
  margin-left: auto; display: flex; align-items: center; gap: 10px;
  min-width: 210px; padding: 7px 12px;
  background: var(--panel); color: var(--muted);
  border: 1px solid var(--line); border-radius: 8px;
  font: inherit; font-size: 14px; cursor: pointer;
}
.search-button kbd { margin-left: auto; font-family: ui-monospace, monospace; font-size: 11px; border: 1px solid var(--line); border-radius: 4px; padding: 1px 5px; }
.repo { font-size: 14px; color: var(--muted); }
.shell { display: grid; grid-template-columns: var(--sidebar) minmax(0, 1fr); }
.sidebar {
  position: sticky; top: 58px; align-self: start;
  height: calc(100vh - 58px); overflow-y: auto;
  padding: 24px 18px 48px; border-right: 1px solid var(--line);
}
.nav-group { margin-bottom: 22px; }
.nav-label { margin: 0 0 8px; font-size: 11px; font-weight: 650; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
.nav-link { display: block; padding: 5px 9px; margin: 1px 0; border-radius: 7px; color: var(--fg); font-size: 14px; }
.nav-link:hover { background: var(--panel); text-decoration: none; }
.nav-link.active { background: color-mix(in srgb, var(--accent) 14%, transparent); color: var(--accent); font-weight: 600; }
.nav-link.external { color: var(--muted); }
main { min-width: 0; }
.prose { max-width: 78ch; margin: 0 auto; padding: 40px 32px 96px; }
.prose h1, .prose h2, .prose h3, .prose h4 { line-height: 1.25; letter-spacing: -0.015em; scroll-margin-top: 76px; }
.prose h1 { font-size: 2.1rem; margin: 0 0 1.1rem; }
.prose h2 { font-size: 1.5rem; margin: 2.4rem 0 0.8rem; padding-top: 0.8rem; border-top: 1px solid var(--line); }
.prose h3 { font-size: 1.18rem; margin: 1.8rem 0 0.6rem; }
.prose h4 { font-size: 1rem; margin: 1.4rem 0 0.5rem; }
.anchor { float: left; margin-left: -1.1em; padding-right: 0.35em; color: var(--muted); opacity: 0; font-weight: 400; }
h1:hover .anchor, h2:hover .anchor, h3:hover .anchor, h4:hover .anchor { opacity: 1; }
.prose p, .prose li { color: var(--fg); }
.prose ul, .prose ol { padding-left: 1.4rem; }
.prose li { margin: 0.25rem 0; }
.prose code { background: var(--code-bg); padding: 0.12em 0.36em; border-radius: 5px; font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, monospace; font-size: 0.88em; }
pre.code, pre.mermaid {
  background: var(--code-bg); border: 1px solid var(--line); border-radius: var(--radius);
  padding: 14px 16px; overflow-x: auto; font-size: 13.5px; line-height: 1.55;
}
pre.code code { background: none; padding: 0; font-size: inherit; }
pre.mermaid { background: var(--panel); text-align: center; }
blockquote { margin: 1.2rem 0; padding: 0.2rem 1rem; border-left: 3px solid var(--accent); color: var(--muted); background: var(--panel); border-radius: 0 8px 8px 0; }
table { width: 100%; border-collapse: collapse; margin: 1.2rem 0; font-size: 14.5px; display: block; overflow-x: auto; }
th, td { text-align: left; padding: 8px 12px; border-bottom: 1px solid var(--line); vertical-align: top; }
th { background: var(--panel); font-weight: 650; white-space: nowrap; }
hr { border: 0; border-top: 1px solid var(--line); margin: 2rem 0; }
img { max-width: 100%; }
.page-footer { margin-top: 3rem; padding-top: 1.4rem; border-top: 1px solid var(--line); font-size: 14px; }
.search-dialog { position: fixed; inset: 0; z-index: 30; background: rgba(0,0,0,0.4); display: flex; align-items: flex-start; justify-content: center; padding-top: 12vh; }
.search-dialog[hidden] { display: none; }
.search-panel { width: min(680px, 92vw); background: var(--bg); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 20px 60px rgba(0,0,0,0.3); overflow: hidden; }
#search-input { width: 100%; padding: 16px 18px; font: inherit; font-size: 17px; color: var(--fg); background: var(--bg); border: 0; border-bottom: 1px solid var(--line); outline: none; }
.search-results { list-style: none; margin: 0; padding: 6px; max-height: 52vh; overflow-y: auto; }
.search-results a { display: block; padding: 9px 12px; border-radius: 8px; color: var(--fg); }
.search-results a:hover, .search-results a.selected { background: var(--panel); text-decoration: none; }
.search-results .where { display: block; font-size: 12px; color: var(--muted); }
.search-results .snippet { display: block; font-size: 13px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.search-empty { padding: 16px; color: var(--muted); }
.search-hint { margin: 0; padding: 10px 16px; border-top: 1px solid var(--line); font-size: 12px; color: var(--muted); background: var(--panel); }
@media (max-width: 900px) {
  .shell { grid-template-columns: 1fr; }
  .menu { display: block; }
  .sidebar { position: fixed; top: 58px; left: 0; z-index: 15; width: 86vw; max-width: 320px; background: var(--bg); transform: translateX(-102%); transition: transform 0.18s ease; }
  .sidebar.open { transform: none; box-shadow: 0 20px 50px rgba(0,0,0,0.2); }
  .search-button { min-width: 0; }
  .search-button span { display: none; }
  .prose { padding: 28px 18px 72px; }
}
@media print {
  .topbar, .sidebar, .search-dialog, .page-footer { display: none; }
  .shell { grid-template-columns: 1fr; }
}
`;

const SEARCH_JS = `(function () {
  var dialog = document.getElementById("search-dialog");
  var input = document.getElementById("search-input");
  var list = document.getElementById("search-results");
  var openButton = document.getElementById("search-open");
  var menuButton = document.getElementById("menu");
  var sidebar = document.getElementById("sidebar");
  var entries = null;
  var selected = 0;
  var results = [];

  if (menuButton && sidebar) {
    menuButton.addEventListener("click", function () {
      var open = sidebar.classList.toggle("open");
      menuButton.setAttribute("aria-expanded", String(open));
    });
  }

  function load() {
    if (entries) return Promise.resolve(entries);
    var url = window.__DOCS_SEARCH__ || "search-index.json";
    return fetch(url)
      .then(function (response) { return response.json(); })
      .then(function (data) { entries = data; return data; });
  }

  function open() {
    dialog.hidden = false;
    input.value = "";
    input.focus();
    render("");
    load();
  }

  function close() {
    dialog.hidden = true;
  }

  function score(entry, terms) {
    var haystack = (entry.title + " " + entry.heading + " " + entry.text).toLowerCase();
    var total = 0;
    for (var i = 0; i < terms.length; i += 1) {
      if (!haystack.includes(terms[i])) return 0;
      var inHeading = (entry.heading + " " + entry.title).toLowerCase().includes(terms[i]);
      total += inHeading ? 3 : 1;
    }
    return total;
  }

  function render(query) {
    var terms = query.toLowerCase().split(/\\s+/).filter(Boolean);
    if (!terms.length) {
      results = [];
      list.innerHTML = '<li class="search-empty">Type to search the docs.</li>';
      return;
    }
    if (!entries) {
      load().then(function () { render(query); });
      return;
    }
    results = entries
      .map(function (entry) { return { entry: entry, score: score(entry, terms) }; })
      .filter(function (item) { return item.score > 0; })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, 20)
      .map(function (item) { return item.entry; });

    if (!results.length) {
      list.innerHTML = '<li class="search-empty">No matches.</li>';
      return;
    }
    selected = 0;
    list.innerHTML = results
      .map(function (entry, index) {
        return '<li><a href="' + entry.url + '"' + (index === 0 ? ' class="selected"' : "") + ">"
          + entry.heading + '<span class="where">' + entry.title + "</span>"
          + (entry.text ? '<span class="snippet">' + entry.text + "</span>" : "")
          + "</a></li>";
      })
      .join("");
  }

  function move(delta) {
    if (!results.length) return;
    selected = (selected + delta + results.length) % results.length;
    var links = list.querySelectorAll("a");
    for (var i = 0; i < links.length; i += 1) links[i].classList.toggle("selected", i === selected);
    links[selected].scrollIntoView({ block: "nearest" });
  }

  if (openButton) openButton.addEventListener("click", open);
  document.addEventListener("keydown", function (event) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      open();
    } else if (event.key === "/" && document.activeElement !== input) {
      event.preventDefault();
      open();
    } else if (event.key === "Escape") {
      close();
    }
  });
  if (input) {
    input.addEventListener("input", function () { render(input.value); });
    input.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown") { event.preventDefault(); move(1); }
      else if (event.key === "ArrowUp") { event.preventDefault(); move(-1); }
      else if (event.key === "Enter" && results[selected]) { window.location.href = results[selected].url; }
    });
  }
  if (dialog) dialog.addEventListener("click", function (event) { if (event.target === dialog) close(); });
})();
`;

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------

function write(file, contents) {
  const full = join(OUT, file);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, contents);
}

function build() {
  // A clean tree, so a renamed or deleted asset cannot survive as a stale file.
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const assets = join(DOCS, "assets");
  if (existsSync(assets)) cpSync(assets, join(OUT, "assets"), { recursive: true });
  write("assets/docs.css", CSS);
  write("assets/search.js", SEARCH_JS);
  if (hasMermaid) cpSync(mermaidSource, join(OUT, "assets/mermaid.min.js"));
  // The OpenAPI document and UI screenshots are part of the published reference.
  const openapi = join(DOCS, "reference", "openapi.yaml");
  if (existsSync(openapi)) {
    mkdirSync(join(OUT, "reference"), { recursive: true });
    cpSync(openapi, join(OUT, "reference", "openapi.yaml"));
  }
  const screenshots = join(DOCS, "screenshots");
  if (existsSync(screenshots)) cpSync(screenshots, join(OUT, "screenshots"), { recursive: true });

  const index = searchIndex();
  for (const page of pages.values()) write(page.out, renderPage(page));
  write("search-index.json", JSON.stringify(index, null, 0));

  // A 404 page keeps GitHub Pages visitors inside the docs.
  const notFound = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Not found · ${SITE_NAME}</title><link rel="stylesheet" href="assets/docs.css"></head><body><main class="prose" style="padding-top:20vh"><h1>Page not found</h1><p>That page is not part of these docs. Start from the <a href="index.html">documentation index</a> or use <kbd>⌘K</kbd> to search.</p></main></body></html>`;
  write("404.html", notFound);
  write(".nojekyll", "");

  console.log(
    `docs: ${pages.size} pages, ${index.length} search entries, mermaid ${hasMermaid ? "enabled" : "as code"} → ${relative(ROOT, OUT)}/`,
  );
}

function serve(port = 4173) {
  const types = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
  };
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    let path = join(OUT, decodeURIComponent(url.pathname));
    if (!path.startsWith(OUT)) {
      response.writeHead(403).end("forbidden");
      return;
    }
    // Read without a preceding exists/stat check: opening the file is the only
    // reliable test, and it keeps the bytes that are served identical to the
    // bytes that were found. A directory reports EISDIR, a missing page ENOENT.
    let body;
    let filePath = path;
    for (const candidate of [path, join(path, "index.html")]) {
      try {
        body = readFileSync(candidate);
        filePath = candidate;
        break;
      } catch {
        // try the index page, then fall through to the 404 page
      }
    }
    if (!body) {
      filePath = join(OUT, "404.html");
      body = readFileSync(filePath);
    }
    const status = filePath === join(OUT, "404.html") ? 404 : 200;
    response.writeHead(status, { "content-type": types[extname(filePath)] ?? "application/octet-stream" });
    response.end(body);
  });
  server.listen(port, "127.0.0.1", () => {
    console.log(`docs: serving http://127.0.0.1:${port}/ (PID ${process.pid})`);
  });
}

build();
if (process.argv.includes("--serve")) {
  const index = process.argv.indexOf("--serve");
  serve(Number(process.argv[index + 1]) || 4173);
}
