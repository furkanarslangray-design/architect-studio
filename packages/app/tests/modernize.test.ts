import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { renderTokensModule, loadTokens as loadSourceTokens } from "../../../scripts/render-tokens.mjs";
import { TOKENS_CSS } from "../src/tokens";
import {
  DEFAULT_TARGETS,
  RULES,
  checkFiles,
  loadTokens,
  modernizeText,
  writeFiles,
} from "../../../scripts/modernize.mjs";

const repo = process.cwd();
const script = resolve(repo, "scripts/modernize.mjs");
const tokens = loadTokens(resolve(repo, "design/tokens.json"));

function tempFixture(name: string, content: string): string {
  const dir = mkdtempSync(join(tmpdir(), "architect-modernize-"));
  const file = join(dir, name);
  writeFileSync(file, content);
  return file;
}

const FIXTURE = `/* legacy palette + off-grid spacing */
.card {
  background: #0B0F14;
  color: #6EA8FE;
  padding: 10px 16px;
  margin: 6px;
  gap: 0;
  border-radius: 5px;
}
.spinner { animation: pulse 1s ease-in-out infinite; }
@keyframes pulse { from { opacity: 0.4; } to { opacity: 1; } }

<button class="btn" id="zoom-in" title="Zoom in">+</button>
<button class="btn" id="go">Go</button>
<input id="email" type="email">
<a href="/x">x</a>
`;

describe("token layer", () => {
  it("has surfaces, borders, glass, accent states, text, focus, transitions and shadow scale", () => {
    const source = loadSourceTokens(resolve(repo, "design/tokens.json"));
    expect(Object.keys(source.surfaces ?? {})).toEqual(expect.arrayContaining(["base", "panel", "raised"]));
    expect(source.borders?.subtle).toBeTruthy();
    expect(source.glass?.background).toBeTruthy();
    expect(source.accentStates?.hover).toBeTruthy();
    expect(source.text?.primary).toBeTruthy();
    expect(source.text?.secondary).toBeTruthy();
    expect(source.text?.tertiary).toBeTruthy();
    expect(source.focus?.ring).toBeTruthy();
    expect(source.transitions?.fast).toBeTruthy();
    expect(source.shadowScale?.lg).toBeTruthy();
    expect(source.themes?.light?.bg).toBeTruthy();
    expect(source.mapping?.colors?.["#0B0F14"]).toBe("var(--bg)");
  });

  it("generates packages/app/src/tokens.ts from design/tokens.json", () => {
    const expected = renderTokensModule(loadSourceTokens(resolve(repo, "design/tokens.json")));
    expect(readFileSync(resolve(repo, "packages/app/src/tokens.ts"), "utf8")).toBe(expected);
    expect(TOKENS_CSS).toContain("--color-bg: #06120F;");
    expect(TOKENS_CSS).toContain("--bg: var(--color-bg);");
    expect(TOKENS_CSS).toContain("--space-8: 64px;");
    expect(TOKENS_CSS).toContain("--focus-ring: #5EEAD4;");
    expect(TOKENS_CSS).toContain('[data-theme="light"]');
  });
});

describe("modernize rules", () => {
  it("defines all six rules with stable ids", () => {
    expect(RULES.map((rule) => rule.id)).toEqual([
      "color-token",
      "spacing-scale",
      "component-markup",
      "icon-a11y",
      "focus-visible",
      "reduced-motion",
    ]);
  });

  it("reads colours and the 8px spacing scale from design/tokens.json", () => {
    expect(tokens.colors?.bg).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(tokens.colors?.accent).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(tokens.mapping?.colors?.["#0B0F14"]).toBe("var(--bg)");
    expect(tokens.mapping?.colors?.["#6EA8FE"]).toBe("var(--accent)");
    const spacing = Object.values(tokens.spacing ?? {}).map((value) => Number.parseFloat(value));
    expect(spacing).toContain(8);
    expect(spacing).toContain(16);
    expect(spacing.filter((px) => px > 0).every((px) => px % 4 === 0)).toBe(true);
  });

  it("transforms every rule correctly on a fixture", () => {
    const result = modernizeText(FIXTURE, { tokens, file: "fixture.css" });
    const out = result.text;

    // (a) legacy hex → token variable
    expect(out).toContain("background: var(--bg);");
    expect(out).toContain("color: var(--accent);");
    expect(out).not.toContain("#0B0F14");
    expect(out).not.toContain("#6EA8FE");

    // (b) off-grid spacing → nearest token; on-grid 16px and zero stay
    expect(out).toContain("padding: var(--space-2) 16px;");
    expect(out).toContain("margin: var(--space-1);");
    expect(out).toContain("gap: 0;");
    expect(out).not.toContain("padding: 10px");

    // (c) legacy button/input markup → shared component classes
    expect(out).toContain('<button class="btn ui-btn focus-ring" id="zoom-in" title="Zoom in" aria-label="Zoom in">');
    expect(out).toContain('<button class="btn ui-btn focus-ring" id="go">');
    expect(out).toContain('<input id="email" type="email" class="ui-input focus-ring">');

    // (d) icon-only button gets aria-label from title; text button does not
    expect(out).toContain('aria-label="Zoom in"');
    expect(out).not.toContain('id="go" aria-label');

    // (e) focus-visible class on interactive elements
    expect(out).toContain('<a href="/x" class="focus-ring">x</a>');

    // (f) animation added a reduced-motion block
    expect(out).toContain("@media (prefers-reduced-motion: reduce)");
    expect(result.issues.map((issue) => issue.rule)).toEqual(
      expect.arrayContaining(["color-token", "spacing-scale", "component-markup", "icon-a11y", "focus-visible", "reduced-motion"]),
    );
  });

  it("derives aria-label from id and marks decorative svg aria-hidden", () => {
    const input = '<button class="icon" id="zoom-out"><svg viewBox="0 0 8 8"></svg></button>';
    const out = modernizeText(input, { tokens }).text;
    expect(out).toContain('aria-label="zoom out"');
    expect(out).toContain('<svg aria-hidden="true" viewBox="0 0 8 8">');
  });

  it("inserts the reduced-motion block inside a TS CSS template, not after the code", () => {
    const ts = 'const CSS = `\n.a { animation: spin 1s linear infinite; }\n`;\nexport default CSS;\n';
    const out = modernizeText(ts, { tokens, file: "page.ts" }).text;
    expect(out).toContain("@media (prefers-reduced-motion: reduce)");
    expect(out.indexOf("@media")).toBeLessThan(out.indexOf("`;"));
    expect(out.endsWith("export default CSS;\n")).toBe(true);
  });

  it("is idempotent: a second pass changes nothing", () => {
    const first = modernizeText(FIXTURE, { tokens, file: "fixture.css" });
    const second = modernizeText(first.text, { tokens, file: "fixture.css" });
    expect(second.text).toBe(first.text);
    expect(second.issues).toEqual([]);
  });

  it("supports --only for one rule", () => {
    const result = modernizeText(FIXTURE, { tokens, only: "color-token", file: "fixture.css" });
    expect(result.text).toContain("background: var(--bg);");
    expect(result.text).toContain("padding: 10px 16px;");
    expect(result.text).not.toContain("ui-btn");
    expect(result.text).not.toContain("prefers-reduced-motion");
    expect(result.issues.map((issue) => issue.rule)).toEqual(["color-token"]);
  });

  it("keeps the current repo clean without writing anything", () => {
    const before = DEFAULT_TARGETS.map((file) => readFileSync(resolve(repo, file), "utf8"));
    const results = checkFiles(DEFAULT_TARGETS, { tokens });
    const after = DEFAULT_TARGETS.map((file) => readFileSync(resolve(repo, file), "utf8"));
    expect(after).toEqual(before);
    expect(results).toEqual([]);
  });
});

describe("modernize CLI", () => {
  it("--check lists issues and exits 1 without writing; --write applies once", () => {
    const file = tempFixture("fixture.css", FIXTURE);
    const run = (args: string[]) =>
      execFileSync(process.execPath, [script, ...args, file], { cwd: repo, encoding: "utf8" });

    let checkExit = 0;
    try {
      run(["--check"]);
    } catch (error) {
      const failure = error as { status?: number; stdout?: string };
      checkExit = failure.status ?? -1;
      expect(failure.stdout).toContain("[color-token]");
      expect(failure.stdout).toContain("[spacing-scale]");
    }
    expect(checkExit).toBe(1);
    expect(readFileSync(file, "utf8")).toBe(FIXTURE);

    const firstWrite = run(["--write"]);
    expect(firstWrite).toContain("wrote");
    const afterFirst = readFileSync(file, "utf8");
    expect(afterFirst).toContain("var(--bg)");

    const secondWrite = run(["--write"]);
    expect(secondWrite).toContain("0 change(s)");
    expect(readFileSync(file, "utf8")).toBe(afterFirst);

    expect(run(["--check"])).toContain("0 issue(s)");
  });

  it("--only applies a single rule and rejects an unknown rule", () => {
    const file = tempFixture("fixture.css", FIXTURE);
    execFileSync(process.execPath, [script, "--write", "--only=color-token", file], { cwd: repo });
    const out = readFileSync(file, "utf8");
    expect(out).toContain("color: var(--accent);");
    expect(out).toContain("padding: 10px 16px;");
    expect(out).not.toContain("focus-ring");

    let exitCode = 0;
    try {
      execFileSync(process.execPath, [script, "--check", "--only=nope", file], { cwd: repo, stdio: "pipe" });
    } catch (error) {
      exitCode = (error as { status?: number }).status ?? -1;
    }
    expect(exitCode).toBe(2);
  });

  it("writeFiles keeps bytes identical on a second run", () => {
    const file = tempFixture("page.ts", 'const CSS = `\n.a { padding: 10px; color: #6EA8FE; animation: a 1s; }\n`;\n');
    expect(writeFiles([file], { tokens })).toHaveLength(1);
    const once = readFileSync(file, "utf8");
    expect(writeFiles([file], { tokens })).toHaveLength(0);
    expect(readFileSync(file, "utf8")).toBe(once);
  });
});
