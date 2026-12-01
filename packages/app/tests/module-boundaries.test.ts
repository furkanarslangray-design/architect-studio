import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const packagesDir = join(root, "packages");

function walk(directory: string, out: string[] = []): string[] {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(directory, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith(".ts")) out.push(full);
  }
  return out;
}

const sources = walk(packagesDir).map((path) => ({ path, text: readFileSync(path, "utf8") }));

/** Subpaths a package deliberately publishes through its `exports` map. */
const declaredSubpaths = new Map<string, Set<string>>();
for (const entry of readdirSync(packagesDir, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  try {
    const manifest = JSON.parse(readFileSync(join(packagesDir, entry.name, "package.json"), "utf8")) as {
      name?: string;
      exports?: Record<string, string>;
    };
    if (manifest.name) declaredSubpaths.set(manifest.name, new Set(Object.keys(manifest.exports ?? {})));
  } catch {
    /* a package without a manifest has no public surface */
  }
}

function isPublicWorkspaceImport(specifier: string): boolean {
  const scoped = /^(@[^/]+\/[^/]+)(\/.*)?$/.exec(specifier);
  if (!scoped) return true;
  const [, name, rest] = scoped;
  if (!declaredSubpaths.has(name)) return true; // not a workspace package
  if (!rest) return true;
  return declaredSubpaths.get(name)!.has(`.${rest}`);
}

describe("module boundaries", () => {
  it("imports workspace packages through a published entry point", () => {
    const deepImports = sources.flatMap(({ path, text }) =>
      [...text.matchAll(/@architect-studio\/[a-z-]+\/[^";]+/g)]
        .filter((match) => !isPublicWorkspaceImport(match[0]))
        .map((match) => `${relative(root, path)}: ${match[0]}`),
    );
    expect(deepImports).toEqual([]);
  });

  it("keeps relative imports inside the owning package", () => {
    const crossPackage = sources.flatMap(({ path, text }) =>
      [...text.matchAll(/from "\.\.\/\.\.\/(?:core|db|generators|packager|validators|reverse|sandbox)\/src/g)].map(
        (match) => `${relative(root, path)}: ${match[0]}`,
      ),
    );
    expect(crossPackage).toEqual([]);
  });

  it("never lets an application reach into type:tooling packages", () => {
    const toolingImports = sources
      .filter(({ path }) => /packages\/(app|mcp)\//.test(path) && !path.endsWith("module-boundaries.test.ts"))
      .flatMap(({ path, text }) =>
        text.includes("@architect-studio/workspace-plugin") ? [relative(root, path)] : [],
      );
    expect(toolingImports).toEqual([]);
  });
});
