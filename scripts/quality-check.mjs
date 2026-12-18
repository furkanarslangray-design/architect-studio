#!/usr/bin/env node
/**
 * Physical and logical quality checks beyond test + typecheck.
 *
 *   node scripts/quality-check.mjs --scope full
 *   node scripts/quality-check.mjs --scope changed --changed-file a --changed-file b
 *
 * No new dependencies: Node built-ins, the existing check-links script, and the
 * already-installed mermaid parser for real diagram validation. Writes
 * docs/reports/quality.md (Turkish). Hard errors exit 1; warnings exit 0.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  ".nx",
  "site",
  "dist",
  "out",
  "coverage",
  ".architect",
  "backups",
  ".cloud-attachments",
]);
const args = process.argv.slice(2);
let scopeArg = "full";
for (let i = 0; i < args.length; i += 1) {
  if (args[i].startsWith("--scope=")) scopeArg = args[i].split("=")[1] ?? "full";
  else if (args[i] === "--scope" && args[i + 1]) scopeArg = args[++i];
}
const changed = new Set();
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === "--changed-file" && args[i + 1]) changed.add(normalize(args[++i]));
}
if (process.env.CHANGED_FILES) {
  for (const file of process.env.CHANGED_FILES.split(/\r?\n/)) if (file.trim()) changed.add(normalize(file.trim()));
}
const scope = scopeArg === "changed" && changed.size > 0 ? "changed" : "full";

function normalize(path) {
  return path.replace(/\\/g, "/").replace(/^\.\//, "");
}
function walk(dir, filter, collected = []) {
  if (!existsSync(dir)) return collected;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, filter, collected);
    else if (entry.isFile() && filter(full)) collected.push(normalize(relative(ROOT, full)));
  }
  return collected.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}
const read = (file) => readFileSync(join(ROOT, file), "utf8");
const lineOf = (text, index) => text.slice(0, index).split("\n").length;
/** Markdown table cell: escapes backslashes and pipes in a single pass. */
function escapeTableCell(value) {
  let out = "";
  for (const char of String(value)) {
    if (char === "\\") out += "\\\\";
    else if (char === "|") out += "\\|";
    else if (char === "\n" || char === "\r") out += " ";
    else out += char;
  }
  return out;
}
/** Drops HTML tags in a single pass; the result never contains a `<`. */
function stripTags(value) {
  let out = "";
  let inTag = false;
  for (const char of String(value)) {
    if (char === "<") {
      inTag = true;
      continue;
    }
    if (char === ">") {
      inTag = false;
      continue;
    }
    if (!inTag) out += char;
  }
  return out;
}
// One source for the legal tree: active `legal/` wins, otherwise `archive/legal/`.
const LEGAL_DIR = existsSync("legal") ? "legal" : "archive/legal";
const LEGAL_ARCHIVED = LEGAL_DIR !== "legal" || !existsSync(LEGAL_DIR);
const LEGAL_STATUS = "Hukuk metinleri arşivde (`archive/legal`); şu an yayında değil, hukuk metinleri ürün oturunca yeniden yazılacak.";
const isWordChar = (char) => /[A-Za-z0-9_$]/.test(char);
function hasWord(text, word) {
  let index = 0;
  while (true) {
    index = text.indexOf(word, index);
    if (index === -1) return false;
    const before = index === 0 ? "" : text[index - 1];
    const after = text[index + word.length] ?? "";
    if (!isWordChar(before) && !isWordChar(after)) return true;
    index += word.length;
  }
}
function countWord(text, word) {
  let count = 0;
  let index = 0;
  while (true) {
    index = text.indexOf(word, index);
    if (index === -1) return count;
    const before = index === 0 ? "" : text[index - 1];
    const after = text[index + word.length] ?? "";
    if (!isWordChar(before) && !isWordChar(after)) count += 1;
    index += word.length;
  }
}
function hasBracedExport(text, word) {
  return [...text.matchAll(/export\s*\{([^}]*)\}/g)].some((match) => hasWord(match[1], word));
}
function hasFromBase(text, base) {
  return [...text.matchAll(/from\s+["']([^"']+)["']/g)].some((match) => {
    const part = match[1].split("/").pop();
    return part === base || part === `${base}.ts`;
  });
}

const findings = { hard: [], warn: [], info: [] };
function addHard(file, line, message, files = [file]) {
  findings.hard.push({ file: normalize(file), line: line || 1, message, files: files.map(normalize) });
}
function addWarn(file, line, message, files = [file]) {
  findings.warn.push({ file: normalize(file), line: line || 1, message, files: files.map(normalize) });
}
function addInfo(file, line, message, files = [file]) {
  findings.info.push({ file: normalize(file), line: line || 1, message, files: files.map(normalize) });
}
function addLegalHard(file, line, message, files = [file]) {
  if (LEGAL_ARCHIVED) addInfo(file, line, message, files);
  else addHard(file, line, message, files);
}
function addLegalWarn(file, line, message, files = [file]) {
  if (LEGAL_ARCHIVED) addInfo(file, line, message, files);
  else addWarn(file, line, message, files);
}
if (LEGAL_ARCHIVED) addInfo(`${LEGAL_DIR}/README.md`, 1, LEGAL_STATUS);
const markdown = walk(".", (f) => f.endsWith(".md") && !f.startsWith("docs/reports/"));
const tsFiles = walk("packages", (f) => f.endsWith(".ts"));
const srcFiles = tsFiles.filter((f) => /\/src\//.test(f));
const testFiles = tsFiles.filter((f) => /\/tests\//.test(f));
const allFiles = walk(".", () => true);

// ---------------------------------------------------------------------------
// 1. Broken internal links: reuse the existing script.
// ---------------------------------------------------------------------------
const links = spawnSync(process.execPath, ["scripts/check-links.mjs"], { cwd: ROOT, encoding: "utf8" });
if (links.status !== 0) {
  const out = `${links.stdout ?? ""}${links.stderr ?? ""}`.trim();
  const first = out.split("\n")[0] ?? "check:links failed";
  addHard("scripts/check-links.mjs", 1, `Kırık iç bağlantı: ${first}`);
  for (const line of out.split("\n").slice(1)) {
    const trimmed = line.trim();
    const colon = trimmed.indexOf(":");
    if (colon <= 0) continue;
    const file = trimmed.slice(0, colon);
    if (/\s/.test(file)) continue;
    let end = colon + 1;
    while (end < trimmed.length && trimmed[end] >= "0" && trimmed[end] <= "9") end += 1;
    if (end === colon + 1 || end >= trimmed.length || !/\s/.test(trimmed[end])) continue;
    addHard(file, Number(trimmed.slice(colon + 1, end)), `Kırık iç bağlantı: ${trimmed.slice(end).trim()}`);
  }
}

// ---------------------------------------------------------------------------
// 2. Mermaid blocks must actually parse.
// ---------------------------------------------------------------------------
let mermaid;
try {
  const { JSDOM } = await import("jsdom");
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
  for (const [name, value] of Object.entries({
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
    HTMLElement: dom.window.HTMLElement,
    SVGElement: dom.window.SVGElement,
    Element: dom.window.Element,
    Node: dom.window.Node,
    DOMParser: dom.window.DOMParser,
    MutationObserver: dom.window.MutationObserver,
  })) {
    Object.defineProperty(globalThis, name, { value, configurable: true });
  }
  const mod = await import("mermaid");
  mermaid = mod.default ?? mod;
} catch {
  addWarn("package.json", 1, "mermaid/jsdom kurulu değil; Mermaid blokları çizilemedi (pnpm install gerekli).");
}
if (mermaid) {
  const blocks = [];
  for (const file of markdown) {
    const text = read(file);
    let cursor = 0;
    const marker = "```mermaid";
    while (cursor < text.length) {
      const start = text.indexOf(marker, cursor);
      if (start === -1) break;
      let lineEnd = start + marker.length;
      let sawNewline = false;
      while (lineEnd < text.length && /\s/.test(text[lineEnd])) {
        if (text[lineEnd] === "\n") sawNewline = true;
        lineEnd += 1;
      }
      if (!sawNewline) {
        cursor = start + marker.length;
        continue;
      }
      const close = text.indexOf("```", lineEnd);
      if (close === -1) break;
      blocks.push({ file, line: lineOf(text, start), code: text.slice(lineEnd, close).trimEnd() });
      cursor = close + 3;
    }
  }
  for (const block of blocks) {
    try {
      await mermaid.parse(block.code);
    } catch (error) {
      addHard(block.file, block.line, `Mermaid bloğu çizilemiyor: ${String(error.message ?? error).split("\n")[0].slice(0, 160)}.`);
    }
  }
}

// ---------------------------------------------------------------------------
// 3. TR/EN file pairs and legal placeholders / effective date.
// ---------------------------------------------------------------------------
function counterpart(file) {
  const base = file.split("/").pop();
  if (base === "README.md") return file.replace(/README\.md$/, "README.en.md");
  if (base === "README.en.md") return file.replace(/README\.en\.md$/, "README.md");
  if (base === "README.tr.md") return file.replace(/README\.tr\.md$/, "README.md");
  if (file.endsWith(".tr.md")) return file.replace(/\.tr\.md$/, ".en.md");
  if (file.endsWith(".en.md")) return file.replace(/\.en\.md$/, ".tr.md");
  return null;
}
const legalReadme = normalize(join(LEGAL_DIR, "README.md"));
const legalArchiveReadme = normalize(join(LEGAL_DIR, "archive/README.md"));
for (const file of allFiles) {
  if (file === legalReadme || file === legalArchiveReadme) continue;
  if (!(file.endsWith(".tr.md") || file.endsWith(".en.md") || file.endsWith("README.en.md"))) continue;
  const pair = counterpart(file);
  if (pair && !existsSync(pair)) {
    if (LEGAL_ARCHIVED && file.startsWith(`${LEGAL_DIR}/`)) addInfo(file, 1, `TR/EN çifti eksik: ${pair} yok.`, [file, pair]);
    else addHard(file, 1, `TR/EN çifti eksik: ${pair} yok.`, [file, pair]);
  }
}
const legalFiles = walk(LEGAL_DIR, (f) => f.endsWith(".md"));
for (const file of legalFiles) {
  if (file === legalReadme) continue;
  const text = read(file);
  const mdl = text.split(/\r?\n/);
  if (!/(Yürürlük tarihi|Effective date)\s*:/.test(text)) {
    addLegalHard(file, 1, "Başlıkta yürürlük tarihi satırı eksik.");
  }
  const placeholders = mdl.map((line, i) => (line.includes("⟨DOLDUR") ? i + 1 : 0)).filter(Boolean);
  if (placeholders.length > 0) {
    addLegalWarn(file, placeholders[0], `Doldurulmamış ⟨DOLDUR⟩ alanı: ${placeholders.length} satır (${placeholders.slice(0, 6).join(", ")}${placeholders.length > 6 ? ", …" : ""}).`);
  }
  const hasStatusSection = mdl.some((line) => {
    let level = 0;
    while (level < line.length && line[level] === "#") level += 1;
    if (level < 1 || level > 2 || !/\s/.test(line[level] ?? "")) return false;
    const title = line.slice(level).trim();
    return title.includes("Kaynaklar ve durum") || title.includes("Sources and status");
  });
  if (!hasStatusSection) {
    addLegalWarn(file, 1, "“Kaynaklar ve durum” bölümü yok.");
  }
}

// ---------------------------------------------------------------------------
// 4. TODO/FIXME list, debug leftovers and disabled tests.
// ---------------------------------------------------------------------------
const scanFiles = [
  ...walk("packages", (f) => /\.(ts|tsx|js|mjs)$/.test(f)),
  ...walk("scripts", (f) => /\.(mjs|js|sh)$/.test(f)).filter((f) => !f.endsWith("quality-check.mjs") && !f.endsWith("consistency-check.mjs")),
  ...markdown,
];
for (const file of scanFiles) {
  const text = read(file);
  text.split(/\r?\n/).forEach((line, index) => {
    if (/\b(TODO|FIXME|HACK|XXX|TBD)\b/.test(line)) {
      addWarn(file, index + 1, `Yarım kalmış işareti: ${line.trim().slice(0, 120)}`);
    }
  });
}
for (const file of [...srcFiles, ...testFiles]) {
  const text = read(file);
  if (/\bdebugger\b/.test(text)) addHard(file, lineOf(text, text.search(/\bdebugger\b/)), "Kodda `debugger` kalmış.");
  if (/\.only\s*\(/.test(text)) addHard(file, lineOf(text, text.search(/\.only\s*\(/)), "Testte `.only` kalmış; diğer testler çalışmaz.");
  for (const match of text.matchAll(/\bconsole\.(log|debug)\s*\(/g)) {
    const lineText = text.slice(match.index ?? 0, text.indexOf("\n", match.index ?? 0));
    if (/\/src\//.test(file) && !/cli|eval-cli|projects-cli|logger|doctor|init/.test(file) && !/console\.log\(`/.test(lineText)) {
      addWarn(file, lineOf(text, match.index ?? 0), "Kaynak kodda `console.log/debug` kalmış.");
    }
  }
}

// ---------------------------------------------------------------------------
// 5. Unused files and exports; dead constants.
// ---------------------------------------------------------------------------
const ENTRYPOINT = /(?:^|\/)(?:index|main|cli|cli-entry|eval-cli|projects-cli|server|mcp-http)\.ts$/;
const codeCorpus = [...walk("packages", (f) => f.endsWith(".ts")), ...walk("scripts", (f) => f.endsWith(".mjs"))];
const corpusText = codeCorpus.map((file) => ({ file, text: read(file) }));
const corpusAll = corpusText.map((entry) => entry.text).join("\n");

for (const file of srcFiles) {
  if (ENTRYPOINT.test(file)) continue;
  const base = file.split("/").pop().replace(/\.ts$/, "");
  if (base.endsWith(".test")) continue;
  const endings = [`./${base}"`, `./${base}'`, `/${base}"`, `/${base}'`, `./${base}.ts"`, `./${base}.ts'`, `/${base}.ts"`, `/${base}.ts'`];
  const imported = corpusText.some((entry) => entry.file !== file && endings.some((ending) => entry.text.includes(ending)));
  if (!imported) addWarn(file, 1, "Hiçbir dosya bu modülü içe aktarmıyor (kullanılmayan dosya olabilir).");
}

const exportedDefs = [];
for (const file of srcFiles) {
  const text = read(file);
  for (const match of text.matchAll(/export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/g)) {
    exportedDefs.push({ file, name: match[1], line: lineOf(text, match.index ?? 0), kind: "function" });
  }
  for (const match of text.matchAll(/export\s+const\s+([A-Za-z_$][\w$]*)\s*=/g)) {
    exportedDefs.push({ file, name: match[1], line: lineOf(text, match.index ?? 0), kind: "const" });
  }
}
function occurrences(name) {
  return countWord(corpusAll, name);
}
for (const def of exportedDefs) {
  if (def.name.startsWith("_")) continue;
  const count = occurrences(def.name);
  if (count <= 1) addWarn(def.file, def.line, `Kullanılmayan export: \`${def.name}\`.`);
}

// Public exported functions with no test reference. "Public" = the function is
// exported by its package index (or a top-level app entry point).
const packageIndexes = walk("packages", (f) => f.endsWith("/src/index.ts"));
const indexTexts = packageIndexes.map((f) => ({ file: f, text: read(f) }));
const testsText = testFiles.map((file) => read(file)).join("\n");
function isPublic(file, name) {
  if (/packages\/app\/src\/(server|contract|pipeline|config)\.ts$/.test(file)) return true;
  if (file.endsWith("/src/index.ts")) {
    const pkg = file.split("/").slice(0, 2).join("/");
    return testFiles.concat(srcFiles).some((f) => f !== file && f.startsWith(`${pkg}/`) && hasWord(read(f), name));
  }
  const pkg = file.split("/").slice(0, 2).join("/");
  const index = indexTexts.find((entry) => entry.file === `${pkg}/src/index.ts`);
  if (!index) return false;
  const base = file.split("/").pop().replace(/\.ts$/, "");
  return hasBracedExport(index.text, name) || hasFromBase(index.text, base);
}
for (const def of exportedDefs) {
  if (def.kind !== "function") continue;
  if (!/\/src\//.test(def.file)) continue;
  if (!isPublic(def.file, def.name)) continue;
  if (!hasWord(testsText, def.name)) {
    addWarn(def.file, def.line, `Testte geçmeyen public fonksiyon: \`${def.name}\`.`);
  }
}

// Same exported constant name with different literal values.
const literalConsts = new Map();
for (const file of srcFiles) {
  const text = read(file);
  for (const match of text.matchAll(/export\s+const\s+([A-Z][A-Z0-9_]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|(-?\d+(?:\.\d+)?))\s*;/g)) {
    const value = match[2] ?? match[3] ?? match[4];
    if (!literalConsts.has(match[1])) literalConsts.set(match[1], []);
    literalConsts.get(match[1]).push({ file, line: lineOf(text, match.index ?? 0), value });
  }
}
for (const [name, defs] of literalConsts) {
  const values = new Set(defs.map((d) => d.value));
  if (values.size > 1 && !["PACKAGE_NAME", "PACKAGE_VERSION", "DEFAULT_LOCALE"].includes(name)) {
    addWarn(defs[0].file, defs[0].line, `\`${name}\` aynı adla farklı değerlerle tanımlı: ${defs.map((d) => `${d.value} (${d.file}:${d.line})`).join(", ")}.`, defs.map((d) => d.file));
  }
}

// ---------------------------------------------------------------------------
// 6. Swallowed exceptions and duplicate JSDoc blocks.
// ---------------------------------------------------------------------------
function catchBlocks(text) {
  const blocks = [];
  let cursor = 0;
  while (cursor < text.length) {
    const start = text.indexOf("catch", cursor);
    if (start === -1) break;
    let i = start + 5;
    while (i < text.length && /\s/.test(text[i])) i += 1;
    if (text[i] === "(") {
      const close = text.indexOf(")", i + 1);
      if (close === -1) break;
      i = close + 1;
      while (i < text.length && /\s/.test(text[i])) i += 1;
    }
    if (text[i] !== "{") {
      cursor = start + 5;
      continue;
    }
    const close = text.indexOf("}", i + 1);
    if (close === -1) break;
    const body = text.slice(i + 1, close);
    if (!body.includes("{")) blocks.push({ index: start, body });
    cursor = close + 1;
  }
  return blocks;
}

for (const file of srcFiles) {
  const text = read(file);
  for (const block of catchBlocks(text)) {
    const body = block.body
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/[^\n]*/g, "")
      .trim();
    if (body === "") {
      addWarn(file, lineOf(text, block.index), "Hata yutuluyor: boş `catch` bloğu.");
    }
  }
  const jsdocs = [...text.matchAll(/\/\*\*[\s\S]*?\*\/\s*(?=export\s)/g)];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length - 1; i += 1) {
    if (lines[i].trim() === "*/" && lines[i + 1].trim().startsWith("/**")) {
      addWarn(file, i + 2, "Aynı tanımın önünde art arda iki JSDoc bloğu var; ilki başka bir fonksiyonu anlatıyor olabilir.");
    }
  }
  void jsdocs;
}

// ---------------------------------------------------------------------------
// 7. Copy-paste leftovers: identical long line blocks across source files.
// ---------------------------------------------------------------------------
const blockSeen = new Map();
const copyPairs = new Set();
for (const file of srcFiles) {
  const lines = read(file).split(/\r?\n/);
  const windowSize = 10;
  for (let i = 0; i + windowSize <= lines.length; i += 1) {
    const chunk = lines.slice(i, i + windowSize).map((l) => l.trim());
    if (chunk.filter((l) => l.length > 12).length < 6) continue;
    const key = chunk.join("\n");
    if (blockSeen.has(key)) {
      const first = blockSeen.get(key);
      if (first.file !== file) {
        const pairKey = `${file}|${first.file}`;
        if (!copyPairs.has(pairKey)) {
          copyPairs.add(pairKey);
          addWarn(file, i + 1, `Kopyala-yapıştır olabilecek 10 satırlık blok: ilk görüldüğü yer ${first.file}:${first.line}.`, [file, first.file]);
        }
      }
    } else {
      blockSeen.set(key, { file, line: i + 1 });
    }
  }
}

// ---------------------------------------------------------------------------
// 8. Accessibility: icon-only buttons without a name, unlabeled inputs.
// ---------------------------------------------------------------------------
const htmlSources = [
  "packages/app/src/canvas-page.ts",
  "packages/app/src/ui-shell.ts",
  "packages/app/src/auth-page.ts",
  "packages/app/src/workspaces-page.ts",
  "packages/app/src/plan-page.ts",
  "packages/app/src/settings-page.ts",
  ...walk("scripts", (f) => f.endsWith("build-docs.mjs")),
  ...walk(".", (f) => f.endsWith(".html") && !f.startsWith("design/")),
];
for (const file of new Set(htmlSources)) {
  if (!existsSync(file)) continue;
  const text = read(file);
  for (const match of text.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
    const attrs = match[1];
    const inner = stripTags(match[2]).replace(/&[a-z#0-9]+;/gi, "").trim();
    const hasName = /aria-label=|aria-labelledby=|\btitle=/.test(attrs) || /[A-Za-zÇĞİÖŞÜçğıöşü0-9]/.test(inner);
    if (!hasName) addHard(file, lineOf(text, match.index ?? 0), "İkon butonunun erişilebilir adı yok (`aria-label` ya da metin).");
  }
  for (const match of text.matchAll(/<input\b([^>]*)>/g)) {
    const attrs = match[1];
    const hasLabel = /aria-label=|aria-labelledby=|\bid=/.test(attrs);
    if (!hasLabel) addWarn(file, lineOf(text, match.index ?? 0), "Form alanının `id`/`aria-label` bağı yok; etiketsiz olabilir.");
  }
  for (const match of text.matchAll(/<img\b([^>]*)>/g)) {
    if (!/alt=/.test(match[1])) addHard(file, lineOf(text, match.index ?? 0), "`<img>` etiketi `alt` taşımıyor.");
  }
}

// ---------------------------------------------------------------------------
// Report and exit
// ---------------------------------------------------------------------------
function keep(entry) {
  if (scope === "full") return true;
  return entry.files.some((file) => changed.has(file));
}
const dedup = (list) => {
  const seen = new Set();
  return list.filter((item) => {
    const key = `${item.file}:${item.line}:${item.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
const hard = dedup(findings.hard.filter(keep)).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
const warn = dedup(findings.warn.filter(keep)).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
const info = dedup(findings.info.filter(keep)).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);

mkdirSync(join(ROOT, "docs/reports"), { recursive: true });
const reportFile = "docs/reports/quality.md";
const report = [
  "# Kod ve belge kalite raporu",
  "",
  `- Kapsam: **${scope === "full" ? "tam depo" : "değişen dosyalar"}**.`,
  `- Üretim tarihi: ${new Date().toISOString().slice(0, 10)}.`,
  `- Kesin hata: **${hard.length}** · Uyarı: **${warn.length}** · Bilgi: **${info.length}**.`,
  "",
  "Kontroller: kırık iç bağlantılar (`check:links`), Mermaid çizimi (`mermaid.parse`), TR/EN çiftleri, ⟨DOLDUR⟩ ve yürürlük tarihi, TODO/FIXME, kullanılmayan dosya/export, testsiz public fonksiyon, çakışan sabitler, yutulan istisna, kopyala-yapıştır bloğu, erişilebilirlik.",
  "",
  "## Kesin hatalar",
  "",
];
if (hard.length === 0) report.push("Yok.");
else {
  report.push("| Dosya | Satır | Bulgu |");
  report.push("|---|---|---|");
  for (const item of hard) report.push(`| \`${item.file}\` | ${item.line} | ${escapeTableCell(item.message)} |`);
}
report.push("", "## Uyarılar", "");
if (warn.length === 0) report.push("Yok.");
else {
  report.push("| Dosya | Satır | Bulgu |");
  report.push("|---|---|---|");
  for (const item of warn) report.push(`| \`${item.file}\` | ${item.line} | ${escapeTableCell(item.message)} |`);
}
report.push("", "## Bilgi", "");
if (info.length === 0) report.push("Yok.");
else {
  report.push("| Dosya | Satır | Not |");
  report.push("|---|---|---|");
  for (const item of info) report.push(`| \`${item.file}\` | ${item.line} | ${escapeTableCell(item.message)} |`);
}
report.push("");
writeFileSync(join(ROOT, reportFile), report.join("\n"));

console.log(`quality: ${scope} — ${hard.length} hard, ${warn.length} warn, ${info.length} info → ${reportFile}`);
for (const item of hard) console.log(`  HARD ${item.file}:${item.line} ${item.message}`);
for (const item of warn) console.log(`  WARN ${item.file}:${item.line} ${item.message}`);
for (const item of info) console.log(`  INFO ${item.file}:${item.line} ${item.message}`);

if (process.env.GITHUB_STEP_SUMMARY) {
  const summary = [
    `## Quality (${scope})`,
    `- Hard errors: **${hard.length}**`,
    `- Warnings: **${warn.length}**`,
    `- Info: **${info.length}**`,
    "",
    ...hard.slice(0, 20).map((item) => `- **${item.file}:${item.line}** — ${item.message}`),
  ];
  writeFileSync(process.env.GITHUB_STEP_SUMMARY, summary.join("\n") + "\n", { flag: "a" });
}
process.exit(hard.length > 0 ? 1 : 0);
