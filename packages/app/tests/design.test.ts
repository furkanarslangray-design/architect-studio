import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {
  KINDS,
  PAGES,
  PAGE_FILES,
  applyPage,
  bindPage,
  checkDesign,
  listDesign,
  loadPages,
  loadRegistry,
  validateRegistry,
} from "../../../scripts/design.mjs";

const repo = process.cwd();
const script = resolve(repo, "scripts/design.mjs");

function tempDesign(): string {
  const dir = mkdtempSync(join(tmpdir(), "architect-design-"));
  const registry = JSON.parse(readFileSync(resolve(repo, "design/registry.json"), "utf8"));
  registry.entries = registry.entries.map((entry: { implemented: boolean }) => ({ ...entry, implemented: false }));
  writeFileSync(join(dir, "registry.json"), `${JSON.stringify(registry, null, 2)}\n`);
  const pages = Object.fromEntries(PAGES.map((page) => [page, []]));
  writeFileSync(join(dir, "pages.json"), `${JSON.stringify(pages, null, 2)}\n`);
  return dir;
}

describe("design registry", () => {
  it("has at least 25 unique, well-formed entries", () => {
    const entries = loadRegistry(resolve(repo, "design"));
    expect(entries.length).toBeGreaterThanOrEqual(25);
    expect(validateRegistry(entries)).toEqual([]);
    const ids = entries.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const entry of entries) {
      expect(entry.id, "id format").toMatch(/^D\d{2,}$/);
      expect(KINDS, entry.id).toContain(entry.kind);
      expect(entry.title.trim().length, `${entry.id} title`).toBeGreaterThan(0);
      expect(typeof entry.test, `${entry.id} test`).toBe("string");
      expect(entry.test.trim().length, `${entry.id} test`).toBeGreaterThan(0);
      expect(Object.keys(entry.settings).length, `${entry.id} settings`).toBeGreaterThan(0);
      expect(typeof entry.implemented, `${entry.id} implemented`).toBe("boolean");
    }
  });

  it("covers the agreed design topics", () => {
    const titles = loadRegistry(resolve(repo, "design"))
      .map((entry) => entry.title.toLocaleLowerCase("tr-TR"))
      .join("\n");
    for (const keyword of [
      "zümrüt",
      "mint",
      "hap",
      "cam",
      "komut paleti",
      "şablon",
      "kullanım halkası",
      "tema",
      "ilk giriş",
      "mini harita",
      "kütüphanesi",
      "detay sayfası",
      "tuvale ekleme",
      "iskelet",
      "390px",
      "erişilebilirlik",
      "düğüm etiket",
      "veri akışı",
      "sayfa geçişleri",
      "yüzen",
      "sekmeleri",
    ]) {
      expect(titles, `keyword: ${keyword}`).toContain(keyword);
    }
  });

  it("binds pages only to ids that exist in the registry", () => {
    const ids = new Set(loadRegistry(resolve(repo, "design")).map((entry) => entry.id));
    const pages = loadPages(resolve(repo, "design"));
    expect(Object.keys(pages).sort()).toEqual([...PAGES].sort());
    for (const [page, bound] of Object.entries(pages)) {
      expect(Array.isArray(bound), page).toBe(true);
      for (const id of bound) expect(ids.has(id), `${page}: ${id}`).toBe(true);
      expect(new Set(bound).size, `${page} duplicates`).toBe(bound.length);
    }
  });

  it("shows the same entries through listDesign and the CLI", () => {
    const listed = listDesign(resolve(repo, "design"));
    const ids = listed.map((entry) => entry.id);
    expect(ids).toEqual(ids.slice().sort());
    const out = execFileSync(process.execPath, [script, "list"], { cwd: repo, encoding: "utf8" });
    expect(out).toContain("D01");
    expect(out.split("\n").filter(Boolean).length).toBe(listed.length);
  });
});

describe("design bind, check and apply", () => {
  it("binds numbers, ignores repeats, and rejects unknown page or id", () => {
    const dir = tempDesign();
    const first = bindPage(dir, "/canvas", ["D21", "D24"]);
    expect(first.ids).toEqual(["D21", "D24"]);
    expect(first.added).toEqual(["D21", "D24"]);
    const again = bindPage(dir, "/canvas", ["D24", "D29"]);
    expect(again.ids).toEqual(["D21", "D24", "D29"]);
    expect(again.added).toEqual(["D29"]);
    expect(() => bindPage(dir, "/canvas", ["D99"])).toThrow(/Unknown design id/);
    expect(() => bindPage(dir, "/nope", ["D01"])).toThrow(/Unknown page/);
    expect(loadPages(dir)["/canvas"]).toEqual(["D21", "D24", "D29"]);
  });

  it("check passes with no bindings and flags every missing step once bound", () => {
    expect(checkDesign(resolve(repo, "design"), repo)).toMatchObject({ ok: true, problems: [], bound: 105 });

    const dir = tempDesign();
    bindPage(dir, "/canvas", ["D21"]);
    const root = mkdtempSync(join(tmpdir(), "architect-design-root-"));
    mkdirSync(join(root, "packages/app/src"), { recursive: true });
    writeFileSync(join(root, PAGE_FILES["/canvas"]), "export const page = ``;\n");

    const result = checkDesign(dir, root);
    expect(result.ok).toBe(false);
    expect(result.bound).toBe(1);
    expect(result.problems).toEqual(
      expect.arrayContaining([
        "/canvas: D21 is not implemented yet",
        "/canvas: D21 is not applied in packages/app/src/canvas-page.ts",
      ]),
    );

    // Mark it implemented and put it in the page source: the check turns green.
    const registryPath = join(dir, "registry.json");
    const registry = JSON.parse(readFileSync(registryPath, "utf8"));
    registry.entries = registry.entries.map((entry: { id: string }) =>
      entry.id === "D21" ? { ...entry, implemented: true } : entry,
    );
    writeFileSync(registryPath, `${JSON.stringify(registry, null, 2)}\n`);
    writeFileSync(join(root, PAGE_FILES["/canvas"]), 'export const page = `<div data-design="D21"></div>`;\n');
    expect(checkDesign(dir, root)).toEqual({ ok: true, problems: [], bound: 1 });
  });

  it("apply is a skeleton that lists bound numbers and changes no files", () => {
    const dir = tempDesign();
    bindPage(dir, "/canvas", ["D21", "D24"]);
    const before = readFileSync(join(dir, "registry.json"), "utf8");
    const steps = applyPage(dir, "/canvas");
    expect(steps).toHaveLength(2);
    expect(steps[0]).toMatchObject({ id: "D21", skeleton: true });
    expect(steps.every((step) => step.test.length > 0)).toBe(true);
    expect(readFileSync(join(dir, "registry.json"), "utf8")).toBe(before);
    expect(() => applyPage(dir, "/nope")).toThrow(/Unknown page/);
  });

  it("CLI check exits 1 for a binding that is not implemented and apply prints skeleton steps", () => {
    const dir = tempDesign();
    bindPage(dir, "/giris", ["D01"]);
    let exitCode = 0;
    try {
      execFileSync(process.execPath, [script, "check", `--dir=${dir}`], { cwd: repo, encoding: "utf8" });
    } catch (error) {
      const failure = error as { status?: number; stdout?: string };
      exitCode = failure.status ?? -1;
      expect(failure.stdout).toContain("D01 is not implemented yet");
    }
    expect(exitCode).toBe(1);

    const applied = execFileSync(process.execPath, [script, "apply", "/giris", `--dir=${dir}`], {
      cwd: repo,
      encoding: "utf8",
    });
    expect(applied).toContain("[skeleton] D01");
    expect(applied).toContain("henüz uygulanmadı");

    const passed = execFileSync(process.execPath, [script, "check"], { cwd: repo, encoding: "utf8" });
    expect(passed).toContain("design check: ok");
  });
});
