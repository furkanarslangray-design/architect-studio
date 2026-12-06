import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { JSDOM } from "jsdom";
import { beforeAll, describe, expect, it } from "vitest";

// Mermaid touches the DOM (and DOMPurify) while parsing, so give it a real one.
const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
Object.defineProperty(globalThis, "window", { value: dom.window, configurable: true });
Object.defineProperty(globalThis, "document", { value: dom.window.document, configurable: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
for (const name of ["HTMLElement", "SVGElement", "Element", "Node", "DOMParser", "MutationObserver"] as const) {
  Object.defineProperty(globalThis, name, {
    value: (dom.window as unknown as Record<string, unknown>)[name],
    configurable: true,
  });
}

let mermaid: { parse: (text: string) => Promise<unknown> };

beforeAll(async () => {
  mermaid = (await import("mermaid")).default;
});

const ROOT = process.cwd();
const IGNORED = new Set([".git", ".nx", ".architect", "node_modules", "site", "out", "coverage", "backups"]);
const MINIMUM_BLOCKS = 10;

/** Every Markdown file that ships with the repository, relative to the root. */
function markdownFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || IGNORED.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) markdownFiles(full, found);
    else if (entry.isFile() && entry.name.endsWith(".md")) found.push(relative(ROOT, full).split(sep).join("/"));
  }
  return found.sort();
}

const files = markdownFiles(ROOT);

function mermaidBlocks(file: string): string[] {
  return [...readFileSync(file, "utf8").matchAll(/```mermaid\r?\n([\s\S]*?)```/g)].map((match) => match[1]);
}

const diagrams = files
  .map((file) => ({ file, blocks: mermaidBlocks(file) }))
  .filter((entry) => entry.blocks.length > 0);

describe("repository diagrams", () => {
  it("collects every Markdown file, not just the root READMEs", () => {
    expect(files).toEqual(expect.arrayContaining(["README.md", "README.tr.md", "docs/architecture.md"]));
    expect(diagrams.length).toBeGreaterThan(2);
  });

  it(`has at least ${MINIMUM_BLOCKS} Mermaid blocks across the repository`, () => {
    const total = diagrams.reduce((sum, entry) => sum + entry.blocks.length, 0);
    expect(total).toBeGreaterThanOrEqual(MINIMUM_BLOCKS);
  });

  for (const { file, blocks } of diagrams) {
    it(`parses every Mermaid block in ${file}`, async () => {
      expect(blocks.length).toBeGreaterThan(0);
      for (const [index, block] of blocks.entries()) {
        await expect(mermaid.parse(block), `${file} block ${index + 1}`).resolves.toBeTruthy();
      }
    });
  }
});
