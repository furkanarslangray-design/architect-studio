#!/usr/bin/env node
/** Fail when legacy brand names remain in generated/runtime surfaces (LICENSE/NOTICE excluded). */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const brand = JSON.parse(readFileSync("brand/brand.json", "utf8"));
const legacy = ["Morluto", "Architect Studio"].filter((name) => name.toLowerCase() !== brand.name.toLowerCase());
const roots = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
// Runtime surfaces: generated assets, every app page/template, the docs builder and the built site.
const targets = roots.length > 0
  ? roots
  : ["brand/generated", "packages/app/src", "scripts/build-docs.mjs", "site"];
const skip = /(LICENSE|NOTICE|CHANGELOG|archive\/legal|\.map$)/;
const skippedSegments = /(^|\/)(tests?|__snapshots__)(\/|$)/;
let hits = 0;
function walk(path) {
  if (skippedSegments.test(path)) return;
  if (!existsSync(path)) return;
  const info = statSync(path);
  if (info.isDirectory()) {
    for (const entry of readdirSync(path)) walk(join(path, entry));
    return;
  }
  if (skip.test(path) || !/\.(html|css|js|mjs|json|svg|txt|xml|md|ts)$/.test(path)) return;
  const text = readFileSync(path, "utf8");
  for (const name of legacy) {
    if (text.includes(name)) {
      console.error(`brand-leak: "${name}" found in ${path}`);
      hits += 1;
    }
  }
}
for (const target of targets) walk(target);
if (hits > 0) {
  console.error(`brand-leak: ${hits} legacy reference(s) remain`);
  process.exit(1);
}
console.log(`brand-leak: no legacy names (${legacy.join(", ") || "none"}) in ${targets.join(", ")}`);
