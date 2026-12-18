#!/usr/bin/env node
/**
 * Asserts that every place which pins the toolchain agrees with `.nvmrc` and
 * `package.json` (`packageManager`, `engines`, `devEngines.runtime`).
 *
 *   node scripts/check-toolchain.mjs
 *
 * Sources checked: .nvmrc, package.json, Dockerfile, .github/workflows/*.yml.
 * No dependencies; exits 1 with one line per disagreement.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const problems = [];
const notes = [];

const read = (file) => readFileSync(file, "utf8");
const pkg = JSON.parse(read("package.json"));

const nvmrc = read(".nvmrc").trim();
const runtime = pkg.devEngines?.runtime?.version;
const engines = pkg.engines?.node;
const packageManager = pkg.packageManager;

if (!/^\d+\.\d+\.\d+$/.test(nvmrc)) problems.push(`.nvmrc is not a pinned version: "${nvmrc}"`);
if (!packageManager) problems.push("package.json has no `packageManager` field");
else if (!/^pnpm@\d+\.\d+\.\d+$/.test(packageManager)) problems.push(`packageManager is not pinned: "${packageManager}"`);
if (!engines) problems.push("package.json has no `engines.node` range");
if (!runtime) problems.push("package.json has no `devEngines.runtime.version`");

/** Supports the two range forms this repository uses: `^x.y.z` and `>=x.y.z`. */
function satisfies(version, range) {
  return range
    .split("||")
    .map((part) => part.trim())
    .some((part) => {
      const [vMajor, vMinor, vPatch] = version.split(".").map(Number);
      if (part.startsWith("^")) {
        const [rMajor, rMinor, rPatch] = part.slice(1).split(".").map(Number);
        return vMajor === rMajor && (vMinor > rMinor || (vMinor === rMinor && vPatch >= rPatch));
      }
      if (part.startsWith(">=")) {
        const [rMajor, rMinor, rPatch] = part.slice(2).split(".").map(Number);
        if (vMajor !== rMajor) return vMajor > rMajor;
        if (vMinor !== rMinor) return vMinor > rMinor;
        return vPatch >= rPatch;
      }
      return part === version;
    });
}

if (runtime && runtime !== nvmrc) problems.push(`devEngines.runtime is ${runtime}, .nvmrc is ${nvmrc}`);
if (engines && !satisfies(nvmrc, engines)) problems.push(`.nvmrc ${nvmrc} is outside engines.node "${engines}"`);

const dockerfile = read("Dockerfile");
const base = /^FROM\s+node:(\S+)/m.exec(dockerfile);
if (!base) problems.push("Dockerfile has no `FROM node:<version>` line");
else if (!base[1].startsWith(nvmrc)) problems.push(`Dockerfile base image is node:${base[1]}, .nvmrc is ${nvmrc}`);
if (/corepack\s+prepare\s+pnpm@/.test(dockerfile)) {
  problems.push("Dockerfile pins pnpm itself; `corepack enable` should read packageManager instead");
}

function findActionSetupVersion(yaml) {
  const lines = yaml.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    if (!lines[i].includes("pnpm/action-setup@")) continue;
    let j = i + 1;
    if (j >= lines.length || lines[j].trim() !== "with:") continue;
    for (j += 1; j < lines.length; j += 1) {
      const line = lines[j];
      const trimmed = line.trim();
      if (trimmed === "") break;
      if (trimmed.startsWith("version:")) {
        let value = trimmed.slice("version:".length).trim();
        if (value.startsWith('"') || value.startsWith("'")) value = value.slice(1);
        let end = 0;
        while (end < value.length && /[\w.]/.test(value[end])) end += 1;
        return end > 0 ? value.slice(0, end) : undefined;
      }
      if (!/^\s+\w+:/.test(line)) break;
    }
  }
  return undefined;
}

const pnpmVersion = packageManager?.split("@")[1];
const workflowDir = join(".github", "workflows");
for (const file of readdirSync(workflowDir).filter((name) => /\.ya?ml$/.test(name))) {
  const path = join(workflowDir, file);
  const yaml = read(path);

  if (/actions\/setup-node@/.test(yaml) && !/node-version-file:\s*\.nvmrc/.test(yaml)) {
    problems.push(`${path}: setup-node does not read .nvmrc`);
  }

  if (yaml.includes("pnpm/action-setup@")) {
    const pinned = findActionSetupVersion(yaml);
    if (pinned && pnpmVersion && pinned !== pnpmVersion) {
      problems.push(`${path}: pnpm/action-setup pins ${pinned}, packageManager is ${pnpmVersion}`);
    }
    if (!pinned && !packageManager) {
      problems.push(`${path}: pnpm/action-setup has no version and package.json has no packageManager`);
    }
  }

  if (/\bnode-version:\s*["']?[\w.]+/.test(yaml)) {
    problems.push(`${path}: hard-codes node-version instead of node-version-file: .nvmrc`);
  }
}

notes.push(`node ${nvmrc} (engines ${engines})`);
notes.push(`pnpm ${pnpmVersion ?? "?"} (packageManager)`);
notes.push(`Dockerfile node:${base?.[1] ?? "?"}`);

if (problems.length > 0) {
  console.error(`toolchain: ${problems.length} inconsistency(ies)\n`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

console.log(`toolchain: consistent — ${notes.join(", ")}`);
