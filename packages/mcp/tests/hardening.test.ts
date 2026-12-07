import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createMemoryStore } from "@architect-studio/cloud";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  LIMITS,
  McpToolError,
  createConcurrencyLimiter,
  generateInputSchema,
  parseStrict,
  resolveReversePath,
  withTimeout,
} from "../src/security";
import { architectGenerate, paymentRequiredFailure } from "../src/tools";

/**
 * The MCP boundary, exercised the way an agent reaches it: hostile arguments,
 * symlinked repositories, queued expensive work, and a tenant-less hosted call.
 */
describe("MCP refusal payload", () => {
  it("answers payment_required with the same fields as the HTTP body", () => {
    const result = paymentRequiredFailure({
      ok: false,
      reason: "quota_exhausted",
      tool: "architect_generate",
      plan: "free",
      action: "generate",
      limit: 50,
      used: 50,
      resetsAt: "2026-06-01T00:00:00.000Z",
      upgrade: "pro",
      checkoutUrl: "https://polar.sh/architect/checkout",
    });
    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      code: "payment_required",
      plan: "free",
      action: "generate",
      limit: 50,
      used: 50,
      resetsAt: "2026-06-01T00:00:00.000Z",
      upgradeUrl: "https://polar.sh/architect/checkout",
    });
    const text = (result.content[0] as { text: string }).text;
    expect(text).toMatch(/payment_required/);
    expect(text).not.toMatch(/stack|at \//);
  });
});

describe("MCP input hardening", () => {
  it("rejects unknown fields instead of ignoring them", () => {
    expect(() =>
      parseStrict(generateInputSchema, { idea: "orders api", surprise: "rm -rf" }),
    ).toThrowError(/surprise/);
  });

  it("rejects oversized payloads and non-object arguments", () => {
    const huge = "a".repeat(LIMITS.ideaChars + 1);
    expect(() => parseStrict(generateInputSchema, { idea: huge })).toThrowError(/at most/);
    expect(() => parseStrict(generateInputSchema, ["idea"])).toThrowError(/JSON object/);
    expect(() => parseStrict(generateInputSchema, null)).toThrowError(/JSON object/);
  });

  it("refuses null bytes in a path", () => {
    expect(() => resolveReversePath("repos/\u0000/etc")).toThrowError(/null bytes/);
  });
});

describe("MCP path hardening", () => {
  let root = "";
  let outside = "";

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "mcp-root-"));
    outside = mkdtempSync(join(tmpdir(), "mcp-outside-"));
    mkdirSync(join(root, "repo"));
    writeFileSync(join(outside, "secret.txt"), "nope");
    symlinkSync(outside, join(root, "link"));
    process.env.REVERSE_ROOTS = root;
  });

  afterAll(() => {
    delete process.env.REVERSE_ROOTS;
    rmSync(root, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  });

  it("allows a real directory inside the root", () => {
    expect(resolveReversePath(join(root, "repo"))).toBe(join(root, "repo"));
  });

  it("refuses traversal, absolute and tilde paths", () => {
    expect(() => resolveReversePath("../../etc")).toThrow(McpToolError);
    expect(() => resolveReversePath("/etc")).toThrow(/not readable/);
    expect(() => resolveReversePath("~")).toThrow(McpToolError);
  });

  it("refuses a symlink even when it sits inside the root", () => {
    expect(() => resolveReversePath(join(root, "link"))).toThrow(/Symlinked/);
  });
});

describe("MCP execution limits", () => {
  it("runs at most `max` tasks at once and queues the rest", async () => {
    const run = createConcurrencyLimiter(2);
    let active = 0;
    let peak = 0;
    const task = () =>
      run(async () => {
        active += 1;
        peak = Math.max(peak, active);
        await new Promise((resolve) => setTimeout(resolve, 10));
        active -= 1;
      });
    await Promise.all([task(), task(), task(), task(), task(), task()]);
    expect(peak).toBe(2);
  });

  it("times out a slow call with a timeout code, not a stack", async () => {
    await expect(withTimeout(new Promise((resolve) => setTimeout(resolve, 50)), 5, "slow")).rejects.toMatchObject({
      code: "timeout",
    });
  });

  it("refuses hosted storage without a tenant", async () => {
    const result = await architectGenerate(
      { idea: "orders api", demo: true },
      { userId: "", plan: "free", storage: createMemoryStore() },
    );
    expect(result.isError).toBe(true);
    const payload = JSON.parse((result.content[0] as { text: string }).text) as { error: string; message: string };
    expect(payload.error).toBe("invalid_input");
    expect(payload.message).toMatch(/authenticated tenant/);
    expect(payload).not.toHaveProperty("stack");
  });
});
