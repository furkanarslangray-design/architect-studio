#!/usr/bin/env node
/**
 * Design ledger CLI: numbered design entries, page bindings and a skeleton apply.
 *
 *   node scripts/design.mjs list
 *   node scripts/design.mjs bind <page> <D..> [<D..> ...]
 *   node scripts/design.mjs check
 *   node scripts/design.mjs apply <page>
 *
 * `--dir=<design dir>` overrides `design/` (tests use a temp copy). No dependencies.
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const PAGES = ["/giris", "/workspace", "/canvas", "/hesap/plan", "/hesap/ayarlar", "/api/docs"];

/** Source file that a page must carry `data-design="Dxx"` in once a number is implemented. */
export const PAGE_FILES = {
  "/giris": "packages/app/src/auth-page.ts",
  "/workspace": "packages/app/src/workspaces-page.ts",
  "/canvas": "packages/app/src/canvas-page.ts",
  "/hesap/plan": "packages/app/src/plan-page.ts",
  "/hesap/ayarlar": "packages/app/src/settings-page.ts",
  "/api/docs": "packages/app/src/api-docs.ts",
};

export const KINDS = ["token", "bilesen", "sayfa-ozelligi"];
const ID_PATTERN = /^D\d{2,}$/;

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function registryPath(dir) {
  return join(resolve(dir), "registry.json");
}

function pagesPath(dir) {
  return join(resolve(dir), "pages.json");
}

export function loadRegistry(dir = "design") {
  const data = readJson(registryPath(dir));
  return Array.isArray(data.entries) ? data.entries : [];
}

export function loadPages(dir = "design") {
  return readJson(pagesPath(dir));
}

/** Lists the registry, sorted by id. */
export function listDesign(dir = "design") {
  return [...loadRegistry(dir)].sort((a, b) => a.id.localeCompare(b.id));
}

/** Binds one or more existing design ids to an existing page and writes pages.json. */
export function bindPage(dir, page, ids) {
  const pages = loadPages(dir);
  if (!Object.prototype.hasOwnProperty.call(pages, page) || !PAGES.includes(page)) {
    throw new Error(`Unknown page: ${page} (known: ${PAGES.join(", ")})`);
  }
  const known = new Set(loadRegistry(dir).map((entry) => entry.id));
  const unknown = ids.filter((id) => !known.has(id));
  if (unknown.length > 0) throw new Error(`Unknown design id: ${unknown.join(", ")}`);
  const current = Array.isArray(pages[page]) ? pages[page] : [];
  const added = [];
  for (const id of ids) {
    if (!current.includes(id)) {
      current.push(id);
      added.push(id);
    }
  }
  pages[page] = current;
  writeFileSync(pagesPath(dir), `${JSON.stringify(pages, null, 2)}\n`);
  return { page, ids: current, added };
}

/**
 * Checks every binding: the id exists, `implemented` is true, and the page
 * source really carries `data-design="Dxx"`. No bindings means a clean check.
 */
export function checkDesign(dir = "design", root = process.cwd()) {
  const registry = new Map(loadRegistry(dir).map((entry) => [entry.id, entry]));
  const pages = loadPages(dir);
  const problems = [];
  let bound = 0;
  for (const page of PAGES) {
    if (!Object.prototype.hasOwnProperty.call(pages, page)) {
      problems.push(`${page}: missing from pages.json`);
      continue;
    }
    const pageFile = join(root, PAGE_FILES[page]);
    const source = existsSync(pageFile) ? readFileSync(pageFile, "utf8") : "";
    // A page can carry `data-design="D01"` per element or a space-separated list
    // on its root: `data-design="D01 D02 D07"`.
    const applied = new Set();
    for (const match of source.matchAll(/data-design="([^"]+)"/g)) {
      for (const token of match[1].split(/\s+/)) if (token) applied.add(token);
    }
    for (const id of pages[page] ?? []) {
      bound += 1;
      const entry = registry.get(id);
      if (!entry) {
        problems.push(`${page}: ${id} is not in the registry`);
        continue;
      }
      if (entry.implemented !== true) problems.push(`${page}: ${id} is not implemented yet`);
      if (!applied.has(id)) {
        problems.push(`${page}: ${id} is not applied in ${PAGE_FILES[page]}`);
      }
    }
  }
  return { ok: problems.length === 0, problems, bound };
}

/** Skeleton apply: lists the page's bound numbers in order; changes no code yet. */
export function applyPage(dir, page) {
  const pages = loadPages(dir);
  if (!Object.prototype.hasOwnProperty.call(pages, page) || !PAGES.includes(page)) {
    throw new Error(`Unknown page: ${page} (known: ${PAGES.join(", ")})`);
  }
  const registry = new Map(loadRegistry(dir).map((entry) => [entry.id, entry]));
  const steps = [];
  for (const id of pages[page] ?? []) {
    const entry = registry.get(id);
    if (!entry) throw new Error(`Unknown design id: ${id}`);
    steps.push({ id, title: entry.title, kind: entry.kind, test: entry.test, skeleton: true });
  }
  return steps;
}

export function validateRegistry(entries) {
  const problems = [];
  const seen = new Set();
  for (const entry of entries) {
    if (!ID_PATTERN.test(String(entry.id ?? ""))) problems.push(`${entry.id}: id must match D + at least two digits`);
    if (seen.has(entry.id)) problems.push(`${entry.id}: duplicate id`);
    seen.add(entry.id);
    if (!entry.title || typeof entry.title !== "string") problems.push(`${entry.id}: title is required`);
    if (!KINDS.includes(entry.kind)) problems.push(`${entry.id}: kind must be one of ${KINDS.join(", ")}`);
    if (!entry.settings || typeof entry.settings !== "object" || Array.isArray(entry.settings) || Object.keys(entry.settings).length === 0) {
      problems.push(`${entry.id}: settings must be a non-empty object`);
    }
    if (typeof entry.test !== "string" || entry.test.trim() === "") problems.push(`${entry.id}: test is required`);
    if (typeof entry.implemented !== "boolean") problems.push(`${entry.id}: implemented must be a boolean`);
  }
  return problems;
}

function usage() {
  return [
    "Usage: node scripts/design.mjs list [--dir=<design dir>]",
    "       node scripts/design.mjs bind <page> <D..> [<D..> ...] [--dir=<design dir>]",
    "       node scripts/design.mjs check [--dir=<design dir>]",
    "       node scripts/design.mjs apply <page> [--dir=<design dir>]",
    `Pages: ${PAGES.join(", ")}`,
  ].join("\n");
}

function main(argv) {
  let dir = "design";
  const rest = [];
  for (const arg of argv) {
    if (arg.startsWith("--dir=")) dir = arg.slice("--dir=".length);
    else if (arg === "--help" || arg === "-h") {
      console.log(usage());
      return 0;
    } else rest.push(arg);
  }
  const [command, ...args] = rest;
  if (!command) {
    console.error(usage());
    return 2;
  }
  try {
    if (command === "list") {
      for (const entry of listDesign(dir)) {
        console.log(`${entry.id}\t${entry.kind}\t${entry.implemented ? "done" : "open"}\t${entry.title}`);
      }
      return 0;
    }
    if (command === "bind") {
      const [page, ...ids] = args;
      if (!page || ids.length === 0) {
        console.error(usage());
        return 2;
      }
      const result = bindPage(dir, page, ids);
      console.log(`${result.page}: ${result.ids.join(", ")}${result.added.length ? ` (added ${result.added.join(", ")})` : " (no change)"}`);
      return 0;
    }
    if (command === "check") {
      const result = checkDesign(dir);
      if (result.ok) {
        console.log(`design check: ok (${result.bound} bound, 0 problems)`);
        return 0;
      }
      for (const problem of result.problems) console.log(`  - ${problem}`);
      console.log(`design check: ${result.problems.length} problem(s) across ${result.bound} bound number(s)`);
      return 1;
    }
    if (command === "apply") {
      const [page] = args;
      if (!page) {
        console.error(usage());
        return 2;
      }
      const steps = applyPage(dir, page);
      if (steps.length === 0) console.log(`${page}: no design numbers bound yet`);
      for (const step of steps) {
        console.log(`[skeleton] ${step.id} ${step.title} — henüz uygulanmadı (test: ${step.test})`);
      }
      return 0;
    }
    console.error(`Unknown command: ${command}\n${usage()}`);
    return 2;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
