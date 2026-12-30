#!/usr/bin/env node
/**
 * Cross-reads the code as the source of truth against the documents and the
 * legal texts: plans, quotas, environment variables, HTTP routes, versions,
 * TR/EN legal pairs and the legal promises.
 *
 *   node scripts/consistency-check.mjs --scope full
 *   node scripts/consistency-check.mjs --scope changed --changed-file a --changed-file b
 *
 * No dependencies, no network. A hard contradiction exits 1; a suspicion is a
 * warning and exits 0. Writes docs/reports/consistency.md (Turkish).
 */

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
const lines = (file) => read(file).split(/\r?\n/);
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
function addDocHard(file, line, message, files = [file]) {
  if (file.startsWith(`${LEGAL_DIR}/`)) addLegalHard(file, line, message, files);
  else addHard(file, line, message, files);
}
if (LEGAL_ARCHIVED) addInfo(`${LEGAL_DIR}/README.md`, 1, LEGAL_STATUS);

// ---------------------------------------------------------------------------
// Facts from code
// ---------------------------------------------------------------------------

const rootPkg = JSON.parse(read("package.json"));
const VERSION = rootPkg.version;

const typesText = existsSync("packages/db/src/types.ts") ? read("packages/db/src/types.ts") : "";
const plansMatch = /export\s+const\s+PLANS\s*=\s*\[([^\]]+)\]/s.exec(typesText);
const PLANS = plansMatch
  ? [...plansMatch[1].matchAll(/["']([a-z0-9_-]+)["']/gi)].map((m) => m[1].toLowerCase())
  : [];

const entitlementsText = existsSync("packages/billing/src/entitlements.ts")
  ? read("packages/billing/src/entitlements.ts")
  : "";
const QUOTA_FIELDS = ["generate", "chat", "reverse", "sandbox"];
const DEFAULT_QUOTAS = {};
for (const rawLine of entitlementsText.split("\n")) {
  const line = rawLine.trim();
  const colon = line.indexOf(":");
  if (colon <= 0) continue;
  const plan = line.slice(0, colon).trim();
  if (!/^\w+$/.test(plan)) continue;
  const rest = line.slice(colon + 1).trimStart();
  if (!rest.startsWith("{") || !rest.endsWith("}")) continue;
  const row = {};
  let valid = true;
  for (const field of QUOTA_FIELDS) {
    const label = `${field}:`;
    const at = rest.indexOf(label);
    if (at === -1) {
      valid = false;
      break;
    }
    let start = at + label.length;
    while (start < rest.length && /\s/.test(rest[start])) start += 1;
    let end = start;
    while (end < rest.length && /[\d_]/.test(rest[end])) end += 1;
    if (end === start) {
      valid = false;
      break;
    }
    row[field] = Number(rest.slice(start, end).replaceAll("_", ""));
  }
  if (valid) DEFAULT_QUOTAS[plan] = row;
}

// Product ids decide which paid plans can be sold. Polar has a variable per plan.
const envExampleFile = existsSync(".env.example") ? ".env.example" : "";
const envExampleLines = envExampleFile ? lines(envExampleFile) : [];
const envExample = new Map(); // name -> line
function envNameInLine(text) {
  let line = text.trimStart();
  if (line.startsWith("#")) line = line.slice(1).trimStart();
  const eq = line.indexOf("=");
  if (eq < 2) return undefined;
  const name = line.slice(0, eq);
  if (name[0] < "A" || name[0] > "Z") return undefined;
  for (const char of name.slice(1)) {
    if (!((char >= "A" && char <= "Z") || (char >= "0" && char <= "9") || char === "_")) return undefined;
  }
  return name;
}
envExampleLines.forEach((text, index) => {
  const name = envNameInLine(text);
  if (name) envExample.set(name, index + 1);
});
const productPlans = [];
for (const plan of PLANS) {
  const expected = `POLAR_PRODUCT_${plan.toUpperCase()}`;
  if (plan !== "free" && envExample.has(expected)) productPlans.push(plan);
  else if (plan !== "free") {
    // The mapping may live in productMapFromEnv instead of .env.example.
    const envName = `env.POLAR_PRODUCT_${plan.toUpperCase()}`;
    if (entitlementsText.includes(envName) || read("packages/billing/src/plans.ts").includes(envName)) {
      if (envExample.has(expected)) productPlans.push(plan);
    }
  }
}
const salePlans = ["free", ...productPlans];
const salePlanNames = new Set(salePlans.map((p) => p[0].toUpperCase() + p.slice(1)));

// Required production env comes from config.ts.
const configText = existsSync("packages/app/src/config.ts") ? read("packages/app/src/config.ts") : "";
function constArray(text, name) {
  const marker = `export const ${name}`;
  const start = text.indexOf(marker);
  if (start === -1) return [];
  const open = text.indexOf("[", text.indexOf("=", start));
  const close = text.indexOf("] as const", open);
  if (open === -1 || close === -1) return [];
  const body = text.slice(open + 1, close);
  return [...body.matchAll(/["']([A-Z][A-Z0-9_]+)["']/g)].map((m) => m[1]);
}
const REQUIRED_ENV = [...constArray(configText, "PRODUCTION_REQUIRED_ENV"), ...constArray(configText, "BILLING_REQUIRED_ENV")];

// Every env read in source, scripts and tests.
const CODE_ENV = new Map(); // name -> [{file,line}]
function scanEnv(file) {
  const text = read(file);
  for (const match of text.matchAll(/\b(?:process\.env|env)\.([A-Z][A-Z0-9_]+)/g)) {
    if (!CODE_ENV.has(match[1])) CODE_ENV.set(match[1], []);
    CODE_ENV.get(match[1]).push({ file, line: lineOf(text, match.index ?? 0) });
  }
  for (const match of text.matchAll(/process\.env\[([A-Z][A-Z0-9_]+)\]/g)) {
    if (!CODE_ENV.has(match[1])) CODE_ENV.set(match[1], []);
    CODE_ENV.get(match[1]).push({ file, line: lineOf(text, match.index ?? 0) });
  }
}
const sourceFiles = [
  ...walk("packages", (f) => /\/src\/.*\.ts$/.test(f) || /\/scripts\/.*\.ts$/.test(f)),
  ...walk("scripts", (f) => f.endsWith(".mjs")).filter((f) => !f.endsWith("consistency-check.mjs") && !f.endsWith("quality-check.mjs")),
  ...walk("packages", (f) => /\/tests\/.*\.ts$/.test(f)),
];
const DYNAMIC_PREFIXES = new Set(["ARCHITECT_QUOTA_"]);
for (const file of sourceFiles) {
  for (const match of read(file).matchAll(/process\.env\[`([A-Z][A-Z0-9_]*)\$\{/g)) {
    DYNAMIC_PREFIXES.add(match[1]);
  }
}
for (const file of sourceFiles) scanEnv(file);
const DYNAMIC_ENV = /^ARCHITECT_QUOTA_/;
const envIsRead = (name) =>
  CODE_ENV.has(name) ||
  REQUIRED_ENV.includes(name) ||
  DYNAMIC_ENV.test(name) ||
  [...DYNAMIC_PREFIXES].some((prefix) => name.startsWith(prefix));

// Routes and method mentions from server.ts.
const serverFile = existsSync("packages/app/src/server.ts") ? "packages/app/src/server.ts" : "";
const serverText = serverFile ? read(serverFile) : "";
const ROUTES = [];
if (serverFile) {
  const routeRegex = /["'](\/(?:api|\.well-known|oauth|register|authorize|token|revoke|mcp|canvas|workspace)[A-Za-z0-9_./-]*)["']/g;
  for (const match of serverText.matchAll(routeRegex)) {
    ROUTES.push({ path: match[1], line: lineOf(serverText, match.index ?? 0) });
  }
  ROUTES.push({ path: "/", line: 1 });
}
function stripTemplateSegments(path) {
  let out = "";
  let i = 0;
  while (i < path.length) {
    if (path[i] === "{") {
      const close = path.indexOf("}", i + 1);
      if (close > i + 1) {
        i = close + 1;
        continue;
      }
    }
    out += path[i];
    i += 1;
  }
  return out;
}

const routeExists = (path) =>
  ROUTES.some((route) => {
    const base = route.path.endsWith("/") ? route.path.slice(0, -1) : route.path;
    let target = stripTemplateSegments(path);
    if (target.endsWith("/")) target = target.slice(0, -1);
    return (
      route.path === path ||
      route.path === `${path}/` ||
      base === target ||
      base.startsWith(`${target}/`) ||
      target.startsWith(`${base}/`) ||
      (base.length > 1 && target === base)
    );
  });

// ---------------------------------------------------------------------------
// Version checks
// ---------------------------------------------------------------------------

function checkVersionDoc(file, pattern, expected, label) {
  if (!existsSync(file)) return;
  const text = read(file);
  for (const match of text.matchAll(pattern)) {
    const value = match[1];
    if (value !== expected) {
      addHard(file, lineOf(text, match.index ?? 0), `${label}: belge ${value} diyor, kod ${expected} diyor.`, [file, "package.json"]);
    }
  }
}
if (ROUTES.length === 0) {
  addWarn("packages/app/src/server.ts", 1, "HTTP uçları okunamadı; route denetimi atlandı.");
}

if (existsSync("CHANGELOG.md")) {
  const changelog = read("CHANGELOG.md");
  const first = /^## \[(\d+\.\d+\.\d+)\]/m.exec(changelog);
  if (first && first[1] !== VERSION) {
    addHard("CHANGELOG.md", lineOf(changelog, first.index), `CHANGELOG en üst sürümü ${first[1]}, package.json ${VERSION}.`, ["CHANGELOG.md", "package.json"]);
  }
}
checkVersionDoc("README.md", /`package\.json`\s*→\s*`version`\s*\|\s*`([^`]+)`/g, VERSION, "README sürüm satırı");
checkVersionDoc("README.tr.md", /`package\.json`\s*→\s*`version`\s*\|\s*`([^`]+)`/g, VERSION, "README.tr sürüm satırı");
checkVersionDoc("README.md", /`server\.ts`\s*→\s*`APP_VERSION`\s*\|\s*`([^`]+)`/g, VERSION, "README APP_VERSION satırı");
checkVersionDoc("README.tr.md", /`server\.ts`\s*→\s*`APP_VERSION`\s*\|\s*`([^`]+)`/g, VERSION, "README.tr APP_VERSION satırı");
checkVersionDoc("README.md", /`index\.ts`\s*→\s*`MCP_SERVER_VERSION`\s*\|\s*`([^`]+)`/g, VERSION, "README MCP sürüm satırı");
checkVersionDoc("README.tr.md", /`index\.ts`\s*→\s*`MCP_SERVER_VERSION`\s*\|\s*`([^`]+)`/g, VERSION, "README.tr MCP sürüm satırı");
checkVersionDoc("FRONTEND.md", /\*\*Durum \(([\d.]+)\)\*\*/g, VERSION, "FRONTEND durum sürümü");
checkVersionDoc("FRONTEND.md", /çalışan yollar\*\* \(([\d.]+)\)/g, VERSION, "FRONTEND yol sürümü");
checkVersionDoc("docs/operations/README.md", /"version":"([\d.]+)"/g, VERSION, "operations örnek sürümü");
checkVersionDoc("README.md", /serverInfo \(([\d.]+)\)/g, VERSION, "README MCP örnek sürümü");
checkVersionDoc("README.tr.md", /serverInfo \(([\d.]+)\)/g, VERSION, "README.tr MCP örnek sürümü");

const serverVersion = /export const APP_VERSION = "([^"]+)"/.exec(serverText)?.[1];
if (serverVersion && serverVersion !== VERSION) {
  addHard("packages/app/src/server.ts", lineOf(serverText, serverText.indexOf("APP_VERSION")), `APP_VERSION ${serverVersion} ≠ package.json ${VERSION}.`, ["packages/app/src/server.ts", "package.json"]);
}
const mcpText = existsSync("packages/mcp/src/index.ts") ? read("packages/mcp/src/index.ts") : "";
const mcpVersion = /export const MCP_SERVER_VERSION = "([^"]+)"/.exec(mcpText)?.[1];
if (mcpVersion && mcpVersion !== VERSION) {
  addHard("packages/mcp/src/index.ts", lineOf(mcpText, mcpText.indexOf("MCP_SERVER_VERSION")), `MCP_SERVER_VERSION ${mcpVersion} ≠ package.json ${VERSION}.`, ["packages/mcp/src/index.ts", "package.json"]);
}
const rootPackage = JSON.parse(read("package.json"));
if (existsSync("packages/cli/package.json")) {
  const cli = JSON.parse(read("packages/cli/package.json"));
  if (cli.version !== VERSION) {
    addHard("packages/cli/package.json", 2, `CLI paket sürümü ${cli.version} ≠ kök paket sürümü ${VERSION}.`, ["packages/cli/package.json", "package.json"]);
  }
  if (rootPackage.mcpName && cli.mcpName !== rootPackage.mcpName) {
    addHard("packages/cli/package.json", 2, `CLI mcpName ${cli.mcpName ?? "(yok)"} ≠ kök mcpName ${rootPackage.mcpName}.`, ["packages/cli/package.json", "package.json"]);
  }
}
if (existsSync("server.json")) {
  const serverText = read("server.json");
  const serverJson = JSON.parse(serverText);
  if (serverJson.version !== VERSION) {
    addHard("server.json", lineOf(serverText, serverText.indexOf('"version"')), `server.json sürümü ${serverJson.version} ≠ package.json ${VERSION}; \`pnpm mcp:manifest\` çalıştır.`, ["server.json", "package.json"]);
  }
  if (rootPackage.mcpName && serverJson.name !== rootPackage.mcpName) {
    addHard("server.json", lineOf(serverText, serverText.indexOf('"name"')), `server.json adı ${serverJson.name} ≠ package.json mcpName ${rootPackage.mcpName}; \`pnpm mcp:manifest\` çalıştır.`, ["server.json", "package.json"]);
  }
}

// ---------------------------------------------------------------------------
// Plans, quotas, prices
// ---------------------------------------------------------------------------

for (const file of walk(LEGAL_DIR, (f) => f.endsWith(".md"))) {
  const text = read(file);
  const phrase =
    /(?:satıştadır|satışta olan planlar?|plans? (?:are )?on sale(?: today)?|plans on sale)\s*:\s*([^.;\n]+)/gi;
  for (const match of text.matchAll(phrase)) {
    const mentioned = new Set([...match[1].matchAll(/\b(Free|Pro|Team|Startup|Business)\b/g)].map((m) => m[1]));
    if (mentioned.size < 2) continue;
    for (const plan of salePlanNames) {
      if (!mentioned.has(plan)) {
        addLegalHard(file, lineOf(text, match.index ?? 0), `Satıştaki plan listesinde ${plan} yok; kod/ürün eşlemesi ${[...salePlanNames].join(", ")} satıyor.`, [file, "packages/billing/src/plans.ts"]);
      }
    }
    for (const plan of mentioned) {
      if (!salePlanNames.has(plan)) {
        addLegalHard(file, lineOf(text, match.index ?? 0), `Metin ${plan} planını satışta gösteriyor; kodda bu plan için ürün eşlemesi yok (${[...salePlanNames].join(", ")}).`, [file, "packages/billing/src/plans.ts"]);
      }
    }
  }
}

// Quota tables in Markdown: any table with Generate/Chat/Reverse/Sandbox columns.
for (const file of walk(".", (f) => f.endsWith(".md"))) {
  if (!file.startsWith("docs/") && !file.startsWith(`${LEGAL_DIR}/`) && !/^(README|README\.tr|FRONTEND)\.md$/.test(file)) continue;
  const mdl = lines(file);
  for (let i = 0; i < mdl.length; i += 1) {
    const head = mdl[i];
    if (!/\|/.test(head)) continue;
    const lower = head.toLowerCase();
    if (!(lower.includes("generate") && lower.includes("chat") && lower.includes("reverse") && lower.includes("sandbox"))) continue;
    const cells = (row) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    const headers = cells(head).map((h) => h.toLowerCase().replace(/`/g, ""));
    const col = {
      generate: headers.findIndex((h) => h.includes("generate")),
      chat: headers.findIndex((h) => h.includes("chat")),
      reverse: headers.findIndex((h) => h.includes("reverse")),
      sandbox: headers.findIndex((h) => h.includes("sandbox")),
    };
    let row = i + 2;
    while (row < mdl.length && /\|/.test(mdl[row]) && mdl[row].trim() !== "") {
      const values = cells(mdl[row]);
      const plan = values[0]?.replace(/`/g, "").trim().toLowerCase();
      if (PLANS.includes(plan)) {
        for (const action of ["generate", "chat", "reverse", "sandbox"]) {
          const raw = values[col[action]]?.replace(/,/g, "").trim();
          const number = Number(raw);
          if (!Number.isFinite(number)) continue;
          const codeValue = DEFAULT_QUOTAS[plan]?.[action];
          if (codeValue !== undefined && number !== codeValue) {
            addDocHard(file, row + 1, `${plan}.${action} kotası belgede ${number}, kodda ${codeValue}.`, [file, "packages/billing/src/entitlements.ts"]);
          }
        }
      }
      row += 1;
    }
  }
}

// Legal claim: no credit balance. If code later adds one, catch it.
for (const file of walk(LEGAL_DIR, (f) => /\.(tr|en)\.md$/.test(f))) {
  const text = read(file);
  if (/no credit balance|Kredi bakiyesi yoktur/i.test(text)) {
    const billingFiles = walk("packages/billing/src", () => true);
    for (const billingFile of billingFiles) {
      const content = read(billingFile);
      if (/\bcreditBalance\b|\bcredits\b\s*[:=]/i.test(content)) {
        addLegalHard(file, lineOf(text, text.search(/no credit balance|Kredi bakiyesi yoktur/i)), "Metin kredi bakiyesi olmadığını söylüyor; kodda kredi defteri var.", [file, billingFile]);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Environment variables
// ---------------------------------------------------------------------------

const DOCUMENTED_ENV = new Map(); // name -> [{file,line}]
function recordDocEnv(name, file, line) {
  if (!/^[A-Z][A-Z0-9_]{2,}$/.test(name)) return;
  if (DYNAMIC_ENV.test(name) || name.includes("<")) return;
  if (!DOCUMENTED_ENV.has(name)) DOCUMENTED_ENV.set(name, []);
  DOCUMENTED_ENV.get(name).push({ file, line });
}

// Current docs are discovered from the repository instead of a fixed list, so a
// new page that names an env variable, endpoint or stale file is checked too.
const currentDocFiles = () =>
  walk(".", (f) => {
    if (!f.endsWith(".md")) return false;
    if (["AGENTS.md", "FRONTEND_SPEC.md", "CHANGELOG.md", "STATE.md", "packages/cli/README.md"].includes(f)) return false;
    return !/^(docs\/(reports|superpowers|plan)|archive|design)\/?/.test(f);
  });
const envDocFiles = currentDocFiles();
for (const file of new Set(envDocFiles)) {
  if (!existsSync(file)) continue;
  const mdl = lines(file);
  let inTable = false;
  for (let i = 0; i < mdl.length; i += 1) {
    const line = mdl[i];
    if (/\|/.test(line) && /(variable|değişken)/i.test(line)) {
      inTable = true;
      continue;
    }
    if (!inTable) continue;
    if (!/\|/.test(line) || line.trim() === "") {
      inTable = false;
      continue;
    }
    const trimmedLine = line.trim();
    if (trimmedLine.length > 0 && [...trimmedLine].every((char) => "-:| \t".includes(char))) continue;
    const first = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|")[0] ?? "";
    for (const match of first.matchAll(/`([A-Z][A-Z0-9_<>-]+|ARCHITECT_QUOTA_[^`]*)`/g)) {
      recordDocEnv(stripTags(match[1]), file, i + 1);
      if (match[1].startsWith("ARCHITECT_QUOTA_")) recordDocEnv("ARCHITECT_QUOTA_", file, i + 1);
    }
  }
}

// Required env must be in .env.example and in a doc table.
for (const name of REQUIRED_ENV) {
  if (!envExample.has(name)) {
    addHard(".env.example", 1, `Kodda zorunlu ${name} değişkeni .env.example içinde yok.`, [".env.example", "packages/app/src/config.ts"]);
  }
  if (!DOCUMENTED_ENV.has(name)) {
    addHard("packages/app/src/config.ts", lineOf(configText, configText.indexOf(`"${name}"`)), `Kodda zorunlu ${name} değişkeni belgelerde (ortam tablosunda) yok.`, ["packages/app/src/config.ts", "docs/reference/README.md"]);
  }
}

// A variable in a doc table must be read by the code.
for (const [name, refs] of DOCUMENTED_ENV) {
  if (!envIsRead(name) && !envExample.has(name)) {
    for (const ref of refs) {
      addHard(ref.file, ref.line, `Belgede ${name} değişkeni geçiyor; kod bu değişkeni okumuyor.`, [ref.file, "packages/app/src/config.ts"]);
    }
  } else if (!envIsRead(name) && envExample.has(name)) {
    addWarn(refs[0].file, refs[0].line, `Belgede ${name} geçiyor; kod okumuyor (.env.example içinde var).`, [refs[0].file, ".env.example"]);
  }
}

// .env.example names must be read somewhere; otherwise the example misleads.
for (const [name, line] of envExample) {
  if (!CODE_ENV.has(name) && !REQUIRED_ENV.includes(name) && !DYNAMIC_ENV.test(name)) {
    addHard(".env.example", line, `.env.example ${name} değişkenini listeliyor; kod bu değişkeni okumuyor.`, [".env.example", "packages/app/src/server.ts"]);
  }
}

// Optional env read in runtime source but absent from .env.example is a warning.
const documentedEnvNames = new Set([...DOCUMENTED_ENV.keys(), ...envExample.keys()]);
for (const [name, refs] of CODE_ENV) {
  if (refs.every((ref) => /\/tests\//.test(ref.file))) continue;
  if (/^(CI|KEEP_NPX_SCRATCH|UPDATE_CORPUS|UPDATE_CLONE_GOLDEN|TEST_|NODE_ENV|PATH|LANG|HOME|NO_COLOR|NODE_OPTIONS|GITHUB_STEP_SUMMARY|CHANGED_FILES|MIGRATIONS_DIR)$/.test(name)) continue;
  if (!documentedEnvNames.has(name)) {
    addWarn(refs[0].file, refs[0].line, `Kod ${name} değişkenini okuyor; .env.example ve ortam tablosunda yok (isteğe bağlı).`, [refs[0].file, ".env.example"]);
  }
}

// ---------------------------------------------------------------------------
// Routes vs documented endpoints
// ---------------------------------------------------------------------------

const endpointDocFiles = currentDocFiles();
for (const file of endpointDocFiles) {
  if (!existsSync(file)) continue;
  const text = read(file);
  for (const match of text.matchAll(/\b(GET|POST|PUT|PATCH|DELETE)\s+(\/[A-Za-z0-9_./{}:-]+)/g)) {
    const method = match[1];
    let path = match[2];
    while (path.length > 0 && ".,;:)]".includes(path[path.length - 1])) path = path.slice(0, -1);
    if (!path.startsWith("/api") && !path.startsWith("/oauth") && !path.startsWith("/token") && !path.startsWith("/authorize") && !path.startsWith("/revoke") && !path.startsWith("/register") && path !== "/mcp" && path !== "/") continue;
    if (path.includes("...")) continue;
    if (!routeExists(path)) {
      // method-specific overview: route list is path based; report the missing path once.
      addHard(file, lineOf(text, match.index ?? 0), `${method} ${path} belgede var; server.ts içinde bu yol bulunamadı.`, [file, "packages/app/src/server.ts"]);
    }
  }
}

// ---------------------------------------------------------------------------
// Legal promises that need an endpoint or code
// ---------------------------------------------------------------------------

const CODE_SEARCH = sourceFiles.map((file) => ({ file, text: read(file) }));
const codeHas = (regex, filter = () => true) => CODE_SEARCH.some((entry) => filter(entry.file) && regex.test(entry.text));

for (const file of walk(LEGAL_DIR, (f) => /\.(tr|en)\.md$/.test(f))) {
  const text = read(file);
  const fileLines = text.split(/\r?\n/);
  fileLines.forEach((line, index) => {
    if (/hesabınızı silebilirsiniz|delete your account|hesabı sil|delete the account|hesabını sil/i.test(line)) {
      const hasDelete = codeHas(/\b(deleteAccount|deleteUser|removeAccount)\b|\/api\/account|DELETE[^\n]*account/i, (f) => /\/src\//.test(f));
      if (!hasDelete) {
        addLegalHard(file, index + 1, "Metin hesap silmeyi vaat ediyor; kodda hesap silme ucu ya da işlevi yok.", [file, "packages/app/src/server.ts"]);
      }
    }
    if (/veri taşınabilirliği|portability|veriyi indirebilir|download the data|export (?:your |the )?data/i.test(line)) {
      const hasExport = codeHas(/\b(exportAccount|exportUserData|exportData)\b|\/api\/(?:account\/)?export/i, (f) => /\/src\//.test(f));
      if (!hasExport) {
        addLegalHard(file, index + 1, "Metin veri indirme/taşınabilirlik vaat ediyor; kodda dışa aktarma ucu ya da işlevi yok.", [file, "packages/app/src/server.ts"]);
      }
    }
  });
  if (/privacy-notice\.(tr|en)\.md$/.test(file) && /Saklama süreleri|How long we keep it/i.test(text)) {
    const hasRetention = codeHas(/retention|purgeExpired|deleteExpired|anonymi[sz]e/i, (f) => /\/src\//.test(f));
    if (!hasRetention) {
      addLegalHard(file, lineOf(text, text.search(/Saklama süreleri|How long we keep it/i)), "Metin saklama süreleri tablosu veriyor; kodda bu süreleri uygulayan temizleme/saklama kodu yok.", [file, "packages/app/src/server.ts"]);
    }
  }
  if (/reklam çerezi|analytics or advertising cookie|üçüncü taraf analiz/i.test(text)) {
    const hasTracking = codeHas(/\b(gtag|posthog|plausible|matomo|hotjar|segment\.io|google-analytics)\b/i, (f) => /\/src\/|\/scripts\//.test(f));
    if (hasTracking) {
      addLegalHard(file, lineOf(text, text.search(/reklam çerezi|analytics or advertising cookie|üçüncü taraf analiz/i)), "Metin üçüncü taraf analiz/izleme çerezi kullanılmadığını söylüyor; kodda izleme kodu var.", [file, "packages/app/src/canvas-page.ts"]);
    }
  }
}

// ---------------------------------------------------------------------------
// Legal file set and TR/EN parity
// ---------------------------------------------------------------------------

const legalReadme = normalize(join(LEGAL_DIR, "README.md"));
if (existsSync(legalReadme)) {
  const text = read(legalReadme);
  const listed = new Set();
  for (const match of text.matchAll(/\]\(([^)\s]+\.md)\)/g)) {
    const target = match[1];
    if (/^[a-z]+:/i.test(target)) continue;
    listed.add(normalize(join(LEGAL_DIR, target)));
  }
  const actual = new Set(walk(LEGAL_DIR, (f) => f.endsWith(".md")).filter((f) => f !== legalReadme));
  for (const file of listed) {
    if (!existsSync(file)) {
      const rel = relative(LEGAL_DIR, file).replace(/\\/g, "/");
      addLegalHard(legalReadme, lineOf(text, text.indexOf(`](${rel})`)), `${LEGAL_DIR}/README.md ${file} dosyasını listeliyor; dosya yok.`, [legalReadme, file]);
    }
  }
  for (const file of actual) {
    if (!listed.has(file)) {
      const rel = relative(LEGAL_DIR, file).replace(/\\/g, "/");
      addLegalHard(legalReadme, 1, `${rel} depoda var; ${LEGAL_DIR}/README.md listesinde yok.`, [legalReadme, file]);
    }
  }
} else {
  addLegalHard(legalReadme, 1, `${LEGAL_DIR}/README.md yok.`);
}

const legalMarkdown = walk(LEGAL_DIR, (f) => f.endsWith(".md"));
const legalSet = new Set(legalMarkdown);
function counterpart(file) {
  const base = file.split("/").pop();
  if (base === "README.md") return file.replace(/README\.md$/, "README.en.md");
  if (base === "README.en.md") return file.replace(/README\.en\.md$/, "README.md");
  if (file.endsWith(".tr.md")) return file.replace(/\.tr\.md$/, ".en.md");
  if (file.endsWith(".en.md")) return file.replace(/\.en\.md$/, ".tr.md");
  return null;
}
for (const file of legalMarkdown) {
  if (file === legalReadme) continue;
  const pair = counterpart(file);
  if (pair && !legalSet.has(pair)) addLegalHard(file, 1, `TR/EN çifti eksik: ${pair} yok.`, [file, pair]);
}

function sections(text) {
  const result = [];
  let offset = 0;
  for (const line of text.split("\n")) {
    const at = offset;
    offset += line.length + 1;
    if (!line.startsWith("##") || !/\s/.test(line[2] ?? "")) continue;
    const title = line.slice(2).trim();
    if (!title) continue;
    result.push({
      title,
      number: /^(\d+)\./.exec(title)?.[1] ?? null,
      line: lineOf(text, at),
    });
  }
  return result;
}
for (const file of legalMarkdown) {
  if (file === legalReadme) continue;
  const pair = counterpart(file);
  if (!pair || !legalSet.has(pair)) continue;
  if (file.endsWith(".en.md")) continue;
  const trText = read(file);
  const enText = read(pair);
  const trAll = sections(trText);
  const enAll = sections(enText);
  const trSections = trAll.filter((s) => s.number);
  const enSections = enAll.filter((s) => s.number);
  const trNums = trSections.map((s) => s.number).join(",");
  const enNums = enSections.map((s) => s.number).join(",");
  if (trAll.length !== enAll.length || trSections.length !== enSections.length || trNums !== enNums) {
    const extraEn = enAll.filter((s) => !s.number).map((s) => s.title).join(", ");
    const extraTr = trAll.filter((s) => !s.number).map((s) => s.title).join(", ");
    addLegalHard(pair, 1, `TR/EN bölüm yapısı uyuşmuyor: TR ${trAll.length} başlık (${trNums}), EN ${enAll.length} (${enNums})${extraEn ? `; EN fazladan: ${extraEn}` : ""}${extraTr ? `; TR fazladan: ${extraTr}` : ""}.`, [file, pair]);
  }
  const linksOf = (t) =>
    new Set(
      [...t.matchAll(/\]\(([^)\s#]+\.md)(?:#[^)]*)?\)/g)]
        .map((m) => m[1].replace(/\.(tr|en)\.md$/, ".md").replace(/README\.en\.md$/, "README.md"))
        .filter((l) => !/^[a-z]+:/i.test(l)),
    );
  const trLinks = linksOf(trText);
  const enLinks = linksOf(enText);
  const onlyTr = [...trLinks].filter((l) => !enLinks.has(l));
  const onlyEn = [...enLinks].filter((l) => !trLinks.has(l));
  if (onlyTr.length || onlyEn.length) {
    addLegalHard(pair, 1, `TR/EN bağlantıları uyuşmuyor: yalnız TR ${onlyTr.join(", ") || "—"}; yalnız EN ${onlyEn.join(", ") || "—"}.`, [file, pair]);
  }
}

// Placeholders are expected in drafts: warn, and fail only when the effective date line is absent.
for (const file of legalMarkdown) {
  if (file === legalReadme) continue;
  const text = read(file);
  const fileLines = text.split(/\r?\n/);
  if (!/(Yürürlük tarihi|Effective date)\s*:/.test(text)) {
    addLegalHard(file, 1, "Başlıkta yürürlük tarihi satırı yok (Sürüm/Version + Yürürlük tarihi/Effective date).", [file]);
  }
  const placeholderLines = [];
  fileLines.forEach((line, index) => {
    if (line.includes("⟨DOLDUR")) placeholderLines.push(index + 1);
  });
  if (placeholderLines.length > 0) {
    addLegalWarn(file, placeholderLines[0], `Doldurulmamış ⟨DOLDUR⟩ alanı: ${placeholderLines.length} satır (${placeholderLines.slice(0, 6).join(", ")}${placeholderLines.length > 6 ? ", …" : ""}).`, [file]);
  }
}

// Stale references to files that no longer exist in current docs.
for (const file of currentDocFiles()) {
  if (!existsSync(file)) continue;
  const text = read(file);
  for (const match of text.matchAll(/`([A-Za-z0-9_./-]+\.(?:md|json|ts|mjs|yaml|yml))`/g)) {
    const target = match[1];
    if (target.includes("*") || target.includes("<") || target.includes("...")) continue;
    if (target.startsWith("packages/") || target.startsWith("docs/") || target.startsWith(`${LEGAL_DIR}/`) || target.startsWith("archive/legal/") || target.startsWith("scripts/")) {
      if (!existsSync(target)) {
        addWarn(file, lineOf(text, match.index ?? 0), `Belge ${target} dosyasına başvuruyor; dosya yok.`, [file, target]);
      }
    } else if (target === "FRONTEND_SPEC.md" && !existsSync(target)) {
      addWarn(file, lineOf(text, match.index ?? 0), `Belge ${target} dosyasına başvuruyor; dosya yok (sözleşme FRONTEND.md oldu).`, [file, target]);
    }
  }
}

// ---------------------------------------------------------------------------
// Filter for changed-only runs
// ---------------------------------------------------------------------------

function keep(entry) {
  if (scope === "full") return true;
  return entry.files.some((file) => changed.has(file));
}
const hard = findings.hard.filter(keep);
const warn = findings.warn.filter(keep);
const info = findings.info.filter(keep);
const dedup = (list) => {
  const seen = new Set();
  return list.filter((item) => {
    const key = `${item.file}:${item.line}:${item.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
const hardSorted = dedup(hard).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
const warnSorted = dedup(warn).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
const infoSorted = dedup(info).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

const reportDir = "docs/reports";
mkdirSync(join(ROOT, reportDir), { recursive: true });
const reportFile = join(reportDir, "consistency.md");
const report = [];
report.push("# Tutarsızlık raporu");
report.push("");
report.push(`- Kapsam: **${scope === "full" ? "tam depo" : "değişen dosyalar"}** (${scope === "full" ? sourceFiles.length + " kaynak + tüm belgeler" : `${changed.size} dosya`}).`);
report.push(`- Üretim tarihi: ${new Date().toISOString().slice(0, 10)}.`);
report.push(`- Kesin çelişki: **${hardSorted.length}** · Uyarı: **${warnSorted.length}** · Bilgi: **${infoSorted.length}**.`);
report.push("");
report.push("Kaynak gerçek: `package.json`, `packages/billing/src/*`, `packages/app/src/config.ts`, `packages/app/src/server.ts`, `.env.example`, `render.yaml`. Belge ve hukuk metinleri bunlarla karşılaştırıldı.");
report.push("");
report.push("## Kesin çelişkiler");
report.push("");
if (hardSorted.length === 0) report.push("Yok.");
else {
  report.push("| Dosya | Satır | Bulgu |");
  report.push("|---|---|---|");
  for (const item of hardSorted) report.push(`| \`${item.file}\` | ${item.line} | ${escapeTableCell(item.message)} |`);
}
report.push("");
report.push("## Uyarılar");
report.push("");
if (warnSorted.length === 0) report.push("Yok.");
else {
  report.push("| Dosya | Satır | Bulgu |");
  report.push("|---|---|---|");
  for (const item of warnSorted) report.push(`| \`${item.file}\` | ${item.line} | ${escapeTableCell(item.message)} |`);
}
report.push("");
report.push("## Bilgi");
report.push("");
if (infoSorted.length === 0) report.push("Yok.");
else {
  report.push("| Dosya | Satır | Not |");
  report.push("|---|---|---|");
  for (const item of infoSorted) report.push(`| \`${item.file}\` | ${item.line} | ${escapeTableCell(item.message)} |`);
}
report.push("");
writeFileSync(join(ROOT, reportFile), report.join("\n"));

console.log(`consistency: ${scope} — ${hardSorted.length} hard, ${warnSorted.length} warn, ${infoSorted.length} info → ${reportFile}`);
for (const item of hardSorted) console.log(`  HARD ${item.file}:${item.line} ${item.message}`);
for (const item of warnSorted) console.log(`  WARN ${item.file}:${item.line} ${item.message}`);
for (const item of infoSorted) console.log(`  INFO ${item.file}:${item.line} ${item.message}`);

if (process.env.GITHUB_STEP_SUMMARY) {
  const summary = [
    `## Consistency (${scope})`,
    `- Hard contradictions: **${hardSorted.length}**`,
    `- Warnings: **${warnSorted.length}**`,
    `- Info: **${infoSorted.length}**`,
    "",
    ...hardSorted.slice(0, 20).map((item) => `- **${item.file}:${item.line}** — ${item.message}`),
  ];
  writeFileSync(process.env.GITHUB_STEP_SUMMARY, summary.join("\n") + "\n", { flag: "a" });
}
process.exit(hardSorted.length > 0 ? 1 : 0);
