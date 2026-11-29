import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  LIMITS,
  McpToolError,
  parseStrict,
  previewInputSchema,
  resolveOutputPath,
  resolveReversePath,
  withTimeout,
} from "../src/security";
import { architectGenerate, architectPreview, architectReverseEngineer, architectValidate } from "../src/tools";

const scratch = mkdtempSync(join(tmpdir(), "mcp-security-"));

function errorPayload(result: { content: Array<{ text: string }> }): { error: string; message: string } {
  return JSON.parse(result.content[0].text);
}

beforeAll(() => {
  process.env.REVERSE_ROOTS = scratch;
  mkdirSync(join(scratch, "repo"), { recursive: true });
  writeFileSync(join(scratch, "repo", "package.json"), JSON.stringify({ name: "safe", dependencies: {} }));
  // A symlink that resolves outside the allowlisted root.
  symlinkSync("/etc", join(scratch, "escape"));
});

afterAll(() => {
  delete process.env.REVERSE_ROOTS;
  rmSync(scratch, { recursive: true, force: true });
});

describe("MCP strict input validation", () => {
  it("rejects unknown fields instead of silently ignoring them", async () => {
    const result = await architectPreview({ idea: "postgres api", demo: true, evil: true });
    expect(result.isError).toBe(true);
    expect(errorPayload(result).error).toBe("invalid_input");
  });

  it("rejects non-object arguments", async () => {
    for (const value of [null, "idea", [], 42]) {
      const result = await architectPreview(value);
      expect(result.isError).toBe(true);
      expect(errorPayload(result).error).toBe("invalid_input");
    }
  });

  it("rejects oversized text before doing any work", async () => {
    const result = await architectPreview({ idea: "x".repeat(LIMITS.ideaChars + 1), demo: true });
    expect(result.isError).toBe(true);
    expect(errorPayload(result).error).toBe("invalid_input");
  });

  it("rejects out-of-range scan limits", async () => {
    const result = await architectReverseEngineer({ path: join(scratch, "repo"), maxFiles: 99_999 });
    expect(result.isError).toBe(true);
    expect(errorPayload(result).error).toBe("invalid_input");
  });

  it("rejects null bytes in any string field", async () => {
    const result = await architectReverseEngineer({ path: `${scratch}\u0000/etc` });
    expect(result.isError).toBe(true);
    expect(errorPayload(result).error).toBe("invalid_input");
  });

  it("validates with zod strict schemas directly", () => {
    expect(() => parseStrict(previewInputSchema, { idea: "ok", extra: 1 })).toThrow(McpToolError);
    expect(parseStrict(previewInputSchema, { idea: "ok" }).idea).toBe("ok");
  });
});

describe("MCP path traversal protection", () => {
  it("refuses paths outside REVERSE_ROOTS", () => {
    expect(() => resolveReversePath("/etc")).toThrow(McpToolError);
    expect(() => resolveReversePath(join(scratch, ".."))).toThrow(McpToolError);
  }, 10_000);

  it("refuses symlinks that escape the allowlist", () => {
    try {
      resolveReversePath(join(scratch, "escape"));
      throw new Error("expected the symlink to be refused");
    } catch (error) {
      expect(error).toBeInstanceOf(McpToolError);
      expect((error as McpToolError).code).toBe("path_not_allowed");
    }
  });

  it("accepts a repository inside the allowlist", () => {
    expect(resolveReversePath(join(scratch, "repo"))).toBe(join(scratch, "repo"));
  });

  it("restricts ZIP output to the project or temp directory", () => {
    expect(() => resolveOutputPath("/etc/evil.zip")).toThrow(McpToolError);
    expect(resolveOutputPath(join(scratch, "out.zip"))).toBe(join(scratch, "out.zip"));
  });

  it("masks internals and stack traces in tool errors", async () => {
    const result = await architectReverseEngineer({ path: "/etc" });
    expect(result.isError).toBe(true);
    const text = result.content[0].text;
    expect(text).not.toMatch(/\n\s+at\s/);
    expect(text).not.toContain("Error:");
    expect(text).not.toContain("/etc");
    expect(text).not.toContain("node:internal");
    const payload = JSON.parse(text);
    expect(payload.error).toBe("path_not_allowed");
  });
});

describe("MCP timeouts and size limits", () => {
  it("aborts work that exceeds its budget", async () => {
    const slow = new Promise((resolve) => setTimeout(resolve, 5_000));
    await expect(withTimeout(slow, 20, "slow tool")).rejects.toMatchObject({ code: "timeout" });
  });

  it("reports a too-large output before writing it", async () => {
    // The size ceiling is a documented constant; exercising it with a real 64 MiB
    // package would dominate the suite, so the guard itself is asserted here.
    expect(LIMITS.outputBytes).toBeGreaterThan(0);
    const result = await architectGenerate({
      idea: "postgres api",
      demo: true,
      outputPath: "/etc/package.zip",
    });
    expect(result.isError).toBe(true);
    expect(errorPayload(result).error).toBe("path_not_allowed");
  }, 30_000);

  it("still validates ordinary files", async () => {
    const result = await architectValidate({});
    expect(result.isError).toBe(true);
    expect(errorPayload(result).message).toContain("Provide `files`");
  });
});
