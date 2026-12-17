import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { SCAN_LIMITS, ScanLimitError, ScanTimeoutError, scanRepository } from "../src/scan";

const scratch = mkdtempSync(join(tmpdir(), "scan-limits-"));

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

describe("repository scanner limits", () => {
  it("pins the security budget", () => {
    expect(SCAN_LIMITS).toMatchObject({
      maxFiles: 5_000,
      maxFileBytes: 1024 * 1024,
      maxDepth: 12,
      followSymbolicLinks: false,
      timeoutMs: 30_000,
    });
  });

  it("stops at 5,001 files with a clear file-limit error, quickly", () => {
    const root = join(scratch, "many");
    mkdirSync(root, { recursive: true });
    for (let index = 0; index < 5_001; index += 1) {
      writeFileSync(join(root, `f-${index}.txt`), "x");
    }
    const started = Date.now();
    expect(() => scanRepository(root)).toThrow(ScanLimitError);
    expect(() => scanRepository(root)).toThrow(/file limit/i);
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  it("stops a symlink loop quickly with a file-limit policy error", () => {
    const root = join(scratch, "loop");
    mkdirSync(join(root, "nested"), { recursive: true });
    symlinkSync("..", join(root, "nested", "up"));
    const started = Date.now();
    expect(() => scanRepository(root)).toThrow(ScanLimitError);
    expect(() => scanRepository(root)).toThrow(/file limit policy.*symbolic link loop/i);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  it("skips node_modules, .git, binary files, oversized files and deep paths", () => {
    const root = join(scratch, "filters");
    mkdirSync(join(root, "node_modules"), { recursive: true });
    mkdirSync(join(root, ".git"), { recursive: true });
    mkdirSync(join(root, "src"), { recursive: true });
    writeFileSync(join(root, "node_modules", "dep.js"), "ignored");
    writeFileSync(join(root, ".git", "config"), "ignored");
    writeFileSync(join(root, "src", "ok.ts"), "export const ok = true;\n");
    writeFileSync(join(root, "src", "binary.bin"), Buffer.from([0x00, 0x01, 0x02, 0x03]));
    writeFileSync(join(root, "src", "large.txt"), "a".repeat(1024 * 1024 + 1));
    let deep = join(root, "deep");
    for (let depth = 0; depth < 13; depth += 1) {
      deep = join(deep, `d${depth}`);
      mkdirSync(deep, { recursive: true });
    }
    writeFileSync(join(deep, "too-deep.txt"), "x");

    const result = scanRepository(root);
    const paths = result.files.map((file) => file.relativePath);
    expect(paths).toEqual(["src/ok.ts"]);
    expect(result.skipped).toContain("node_modules");
    expect(result.skipped).toContain(".git");
    expect(result.skipped).toContain("src/binary.bin");
    expect(result.skipped).toContain("src/large.txt");
  });

  it("uses an AbortSignal timeout and ends with a clear timeout error", () => {
    const root = join(scratch, "aborted");
    mkdirSync(root, { recursive: true });
    writeFileSync(join(root, "a.txt"), "x");
    expect(() => scanRepository(root, { signal: AbortSignal.abort() })).toThrow(ScanTimeoutError);
    expect(() => scanRepository(root, { signal: AbortSignal.abort() })).toThrow(/timed out/);
  });
});
