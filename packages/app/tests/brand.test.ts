import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, describe, expect, it } from "vitest";

import { renderApiDocsPage } from "../src/api-docs";
import { renderAuthPage } from "../src/auth-page";
import { BRAND } from "../src/brand";
import { renderCanvasPage } from "../src/canvas-page";
import { renderTemplate } from "../src/mail";
import { renderWorkspacesPage } from "../src/workspaces-page";

const tempDirs: string[] = [];
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "architect-brand-"));
  tempDirs.push(dir);
  return dir;
}

afterAll(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

function runBrand(script: string, args: string[] = []) {
  return spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
}

describe("white-label brand binding", () => {
  it("generates brand.ts and generated assets from brand.json", () => {
    const result = runBrand("scripts/brand.mjs", ["--check"]);
    expect(result.status, result.stderr).toBe(0);
  });

  it("uses the brand page title on every app page and the brand docs title in the API page", () => {
    for (const html of [renderAuthPage("tr"), renderAuthPage("en"), renderWorkspacesPage("tr"), renderWorkspacesPage("en")]) {
      expect(html).toContain(`— ${BRAND.pageTitle}</title>`);
    }
    const canvas = renderCanvasPage("en");
    expect(canvas).toContain(`<title>${BRAND.pageTitle} — architecture canvas</title>`);
    const api = renderApiDocsPage("2.10.0");
    expect(api).toContain(`<title>${BRAND.name} API docs 2.10.0</title>`);
    expect(api).toContain(`<h1>${BRAND.name} HTTP API</h1>`);
  });

  it("uses the brand sender name in mail subjects and signatures", () => {
    const welcome = renderTemplate("welcome", "en", { name: "Ada", url: "https://example.test" });
    expect(welcome.subject).toBe(`Welcome to ${BRAND.mailFromName}, Ada`);
    expect(welcome.text).toContain(`— ${BRAND.mailFromName}`);
    const tr = renderTemplate("welcome", "tr", { name: "Ada", url: "https://example.test" });
    expect(tr.text).toContain(`— ${BRAND.mailFromName}`);
  });

  it("scans runtime pages, mail templates and the docs builder for legacy names", () => {
    const clean = runBrand("scripts/brand-leak.mjs");
    expect(clean.status, clean.stderr).toBe(0);

    const dir = tempDir();
    writeFileSync(join(dir, "page.ts"), 'export const title = "Morluto";\n');
    const leak = runBrand("scripts/brand-leak.mjs", [dir]);
    expect(leak.status).toBe(1);
    expect(leak.stderr).toContain("Morluto");
  });
});
