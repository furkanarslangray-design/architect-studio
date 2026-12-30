#!/usr/bin/env node
/**
 * Keeps `server.json` in step with the single version source, `package.json`.
 *
 *   node scripts/mcp-manifest.mjs --write   # update server.json name/version from package.json
 *   node scripts/mcp-manifest.mjs --check   # exit 1 when server.json is stale or invalid
 *
 * The registry name comes from `mcpName` in the root and CLI package.json;
 * the version comes from the root package.json. No token and no network.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = process.cwd();
const SERVER_JSON = "server.json";
const readJson = (file) => JSON.parse(readFileSync(resolve(ROOT, file), "utf8"));

function fail(message) {
  console.error(`mcp-manifest: ${message}`);
  process.exit(1);
}

const args = process.argv.slice(2);
const write = args.includes("--write");
const check = args.includes("--check");
if (!write && !check) fail("usage: node scripts/mcp-manifest.mjs --write | --check");

const rootPkg = readJson("package.json");
const cliPkg = readJson("packages/cli/package.json");
const serverPath = resolve(ROOT, SERVER_JSON);
const currentText = readFileSync(serverPath, "utf8");
const current = JSON.parse(currentText);

const name = rootPkg.mcpName?.trim();
if (!name) fail("package.json has no mcpName");
if (!/^io\.github\.[^/]+\/[^/]+$/.test(name)) {
  fail(`package.json mcpName must look like io.github.<owner>/<server>, got ${name}`);
}
if (cliPkg.mcpName !== name) {
  fail(`packages/cli/package.json mcpName (${cliPkg.mcpName ?? "missing"}) != package.json mcpName (${name})`);
}
const version = rootPkg.version?.trim();
if (!version) fail("package.json has no version");
if (cliPkg.version !== version) {
  fail(`packages/cli/package.json version (${cliPkg.version}) != package.json version (${version})`);
}

const next = { ...current, name, version };
if (typeof next.description !== "string" || next.description.length === 0) {
  fail("server.json description is required");
}
if (next.description.length > 100) {
  fail(`server.json description is ${next.description.length} characters; the registry limit is 100`);
}
if (!Array.isArray(next.remotes) || next.remotes.length === 0) {
  fail("server.json needs at least one remotes entry (or packages/websiteUrl)");
}
for (const remote of next.remotes) {
  if (!remote || typeof remote.url !== "string" || !remote.url.startsWith("https://")) {
    fail("every server.json remote needs an https:// url");
  }
}
const formatted = `${JSON.stringify(next, null, 2)}\n`;

if (write) {
  if (formatted !== currentText) writeFileSync(serverPath, formatted);
  console.log(`mcp-manifest: ${SERVER_JSON} synced to ${name} ${version}`);
} else if (formatted !== currentText) {
  fail(`${SERVER_JSON} does not match package.json ${version}; run \`pnpm mcp:manifest\``);
} else {
  console.log(`mcp-manifest: ${SERVER_JSON} matches package.json (${name} ${version})`);
}
