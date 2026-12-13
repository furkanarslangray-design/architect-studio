/**
 * Local proof that `npx architect-studio` works, without publishing anything.
 *
 * Builds the bundle, packs the real tarball with `npm pack`, then installs that
 * tarball into an empty temp directory through `npm exec` and runs `--version`.
 * No registry publication and no network beyond npm's own dependency cache;
 * CI does not run this.
 */

import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packageDir = resolve(root, "packages/cli");

function run(command, args, options = {}) {
  return execFileSync(command, args, { encoding: "utf8", ...options });
}

function fail(message) {
  console.error(`check:npx: ${message}`);
  process.exit(1);
}

const packageJson = JSON.parse(await readFile(join(packageDir, "package.json"), "utf8"));
const version = packageJson.version;

console.log("check:npx: building the CLI bundle");
run(process.execPath, [resolve(root, "scripts/build-cli.mjs")], { stdio: "inherit" });

const scratch = await mkdtemp(join(tmpdir(), "architect-npx-"));
try {
  const packed = JSON.parse(
    run("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", scratch], { cwd: packageDir }),
  )[0];
  if (!packed?.filename) fail("npm pack produced no tarball");
  const tarball = join(scratch, packed.filename);
  const files = (packed.files ?? []).map((file) => file.path).sort();
  const sizeKib = (packed.size / 1024).toFixed(1);
  console.log(`check:npx: ${packed.filename} ${sizeKib} KiB (${packed.entryCount} files)`);
  console.log(`check:npx: files ${files.join(", ")}`);

  const required = ["LICENSE", "README.md", "dist/cli.js", "package.json"];
  const missing = required.filter((file) => !files.includes(file));
  if (missing.length > 0) fail(`tarball is missing ${missing.join(", ")}`);
  const stray = files.filter((file) => file.includes("/src/") || file.endsWith(".ts") || file.endsWith(".map"));
  if (stray.length > 0) fail(`tarball ships source files: ${stray.join(", ")}`);

  const execArgs = [
    "exec",
    "--yes",
    "--prefer-offline",
    "--no-audit",
    "--no-fund",
    `--package=${tarball}`,
    "--",
    "architect-studio",
    "--version",
  ];
  let printed;
  try {
    printed = run("npm", execArgs, { cwd: scratch });
  } catch (error) {
    // A cold npm cache needs the registry; retry once plainly to say which it is.
    console.log("check:npx: npm exec failed with the offline preference, retrying online");
    try {
      printed = run("npm", execArgs.filter((arg) => arg !== "--prefer-offline"), { cwd: scratch });
    } catch (retryError) {
      fail(
        `npm exec failed: ${retryError instanceof Error ? retryError.message : String(retryError)}\n${
          retryError?.stderr ?? ""
        }`,
      );
    }
  }

  const reported = String(printed).trim();
  if (reported !== version) fail(`--version printed "${reported}", expected "${version}"`);
  console.log(`check:npx: npx architect-studio --version → ${reported}`);
  console.log("check:npx: ok");
} finally {
  const leftovers = await readdir(scratch).catch(() => []);
  if (leftovers.length > 0) console.log(`check:npx: leaving ${leftovers.length} file(s) in ${scratch}`);
  if (process.env.KEEP_NPX_SCRATCH === "1") console.log(`check:npx: kept ${scratch}`);
  else await rm(scratch, { recursive: true, force: true });
}
