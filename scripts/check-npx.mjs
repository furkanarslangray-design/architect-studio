#!/usr/bin/env node
/**
 * Smoke check for the one-line install.
 *
 * It builds the same bundle that `npm publish` ships, then runs the real bin the
 * way a user does. No registry call, no extra install:
 *
 *   pnpm check:npx
 *
 * The `drizzle-orm` assertion is the regression guard for the second reported
 * failure: the bundle keeps npm packages external, so a dependency missing from
 * `packages/cli/package.json` fails to resolve on the user's machine.
 */

import { spawnSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { buildCli } from "./build-cli.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const problems = [];
const fail = (message) => problems.push(message);

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

const rootPkg = readJson(resolve(root, "package.json"));
const cliDir = resolve(root, "packages", "cli");
let cliPkg;
try {
  cliPkg = readJson(resolve(cliDir, "package.json"));
} catch {
  console.error("check-npx: packages/cli/package.json is missing.");
  process.exit(1);
}

// --- manifest ---------------------------------------------------------------
if (cliPkg.name !== "archstudio") fail(`package name is ${cliPkg.name}, expected archstudio`);
if (cliPkg.bin?.archstudio !== "./bin/archstudio.mjs") {
  fail("bin.archstudio must point at ./bin/archstudio.mjs");
}
for (const entry of ["bin", "dist"]) {
  if (!Array.isArray(cliPkg.files) || !cliPkg.files.includes(entry)) {
    fail(`files must include "${entry}", or the tarball ships without it`);
  }
}
if (cliPkg.engines?.node !== rootPkg.engines?.node) {
  fail(`engines.node (${cliPkg.engines?.node}) must equal the root value (${rootPkg.engines?.node})`);
}
for (const [name, version] of Object.entries(rootPkg.dependencies ?? {})) {
  if (!cliPkg.dependencies?.[name]) fail(`dependency ${name} is bundled as external but not declared`);
  else if (cliPkg.dependencies[name] !== version) {
    fail(`dependency ${name} is ${cliPkg.dependencies[name]}, root pins ${version}`);
  }
}

const binPath = resolve(cliDir, "bin", "archstudio.mjs");
try {
  const first = readFileSync(binPath, "utf8").split("\n", 1)[0];
  if (first !== "#!/usr/bin/env node") fail("bin/archstudio.mjs must start with the node shebang");
  if ((statSync(binPath).mode & 0o111) === 0) fail("bin/archstudio.mjs is not executable");
} catch {
  fail("bin/archstudio.mjs is missing");
}

if (problems.length === 0) {
  // --- build the published bundle -------------------------------------------
  const outfile = await buildCli();
  if (!statSync(outfile).size) fail("dist/cli.mjs is empty");

  const run = (args) => spawnSync(process.execPath, [binPath, ...args], { cwd: root, encoding: "utf8" });

  const version = run(["--version"]);
  if (version.status !== 0) {
    fail(`archstudio --version exited ${version.status}: ${(version.stderr || "").trim().split("\n").pop()}`);
  } else if (version.stdout.trim() !== rootPkg.version) {
    fail(`archstudio --version printed ${JSON.stringify(version.stdout.trim())}, expected ${rootPkg.version}`);
  }

  const help = run(["--help"]);
  if (help.status !== 0) {
    fail(`archstudio --help exited ${help.status}: ${(help.stderr || "").trim().split("\n").pop()}`);
  } else if (!help.stdout.includes("AI Principal Architect") || !help.stdout.includes("Usage:")) {
    fail("archstudio --help did not print the usage text");
  }

  const initHelp = run(["init", "--help"]);
  if (initHelp.status !== 0 || !initHelp.stdout.includes("architect init")) {
    fail(`archstudio init --help exited ${initHelp.status} without the subcommand help`);
  }

  // --- the tarball ships the bin and the bundle -----------------------------
  const pack = spawnSync("npm", ["pack", "--dry-run", "--json"], { cwd: cliDir, encoding: "utf8" });
  if (pack.status !== 0) {
    fail(`npm pack --dry-run exited ${pack.status}: ${(pack.stderr || "").trim().split("\n").pop()}`);
  } else {
    let shipped = [];
    try {
      // `prepack` writes its own lines to stdout before the JSON array.
      const start = pack.stdout.indexOf("[");
      const end = pack.stdout.lastIndexOf("]");
      if (start < 0 || end < start) throw new Error("no JSON");
      shipped = JSON.parse(pack.stdout.slice(start, end + 1))[0].files.map((file) => file.path);
    } catch {
      fail("npm pack --dry-run did not return a file list");
    }
    for (const required of ["bin/archstudio.mjs", "dist/cli.mjs", "package.json"]) {
      if (!shipped.includes(required)) fail(`the packed tarball does not contain ${required}`);
    }
  }
}

if (problems.length > 0) {
  console.error(`check-npx: ${problems.length} problem(s)\n`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

console.log("check-npx: archstudio builds, runs and packs (bin, dist, dependencies).");
