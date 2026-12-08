import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SymlinkWriteError, updateTextFile, writeTextOutcome } from "../src/safe-write";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "safe-write-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("writeTextOutcome", () => {
  it("creates a missing file exclusively", () => {
    const path = join(root, "notes.txt");
    expect(writeTextOutcome(path, "hello\n")).toBe("created");
    expect(readFileSync(path, "utf8")).toBe("hello\n");
  });

  it("reports identical content as unchanged instead of rewriting it", () => {
    const path = join(root, "notes.txt");
    writeFileSync(path, "hello\n");
    expect(writeTextOutcome(path, "hello\n", { overwrite: true })).toBe("unchanged");
  });

  it("refuses to replace different content without overwrite", () => {
    const path = join(root, "notes.txt");
    writeFileSync(path, "theirs\n");
    expect(writeTextOutcome(path, "ours\n")).toBe("exists");
    expect(readFileSync(path, "utf8")).toBe("theirs\n");
  });

  it("replaces different content through one descriptor with overwrite", () => {
    const path = join(root, "notes.txt");
    writeFileSync(path, "theirs\n");
    expect(writeTextOutcome(path, "ours\n", { overwrite: true })).toBe("updated");
    expect(readFileSync(path, "utf8")).toBe("ours\n");
  });

  it("refuses to write through a symlink", () => {
    mkdirSync(join(root, "inside"), { recursive: true });
    const target = join(root, "outside.txt");
    writeFileSync(target, "keep me\n");
    symlinkSync(target, join(root, "inside", "link.txt"));

    expect(() => writeTextOutcome(join(root, "inside", "link.txt"), "overwritten\n", { overwrite: true })).toThrow(
      SymlinkWriteError,
    );
    expect(readFileSync(target, "utf8")).toBe("keep me\n");
  });

  it("does not follow a symlink even when the create path is used", () => {
    const target = join(root, "outside.txt");
    writeFileSync(target, "keep me\n");
    symlinkSync(target, join(root, "link.txt"));

    expect(() => writeTextOutcome(join(root, "link.txt"), "overwritten\n")).toThrow(SymlinkWriteError);
    expect(readFileSync(target, "utf8")).toBe("keep me\n");
  });
});

describe("updateTextFile", () => {
  it("transforms a file in place and reports whether it changed", () => {
    const path = join(root, "agents.md");
    writeFileSync(path, "first\n");

    expect(updateTextFile(path, (current) => `${current}second\n`)).toBe("updated");
    expect(readFileSync(path, "utf8")).toBe("first\nsecond\n");
    expect(updateTextFile(path, (current) => current)).toBe("unchanged");
  });

  it("refuses a symlinked target", () => {
    const target = join(root, "outside.md");
    writeFileSync(target, "keep me\n");
    symlinkSync(target, join(root, "link.md"));

    expect(() => updateTextFile(join(root, "link.md"), (current) => `${current}more\n`)).toThrow(SymlinkWriteError);
    expect(readFileSync(target, "utf8")).toBe("keep me\n");
  });
});
