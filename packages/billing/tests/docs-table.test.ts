import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { PLANS } from "@architect-studio/db";

import { DEFAULT_QUOTAS, QUOTA_ACTIONS, quotasFromEnv, type PlanQuotas } from "../src/entitlements";

const root = process.cwd();

/**
 * Reads a plan row out of a Markdown table: ``| `free` | 50 | 25 | 5 | 0 | …``.
 * Extra columns after the four numbers are allowed and ignored.
 */
function planRows(file: string): Map<string, PlanQuotas> {
  const text = readFileSync(resolve(root, file), "utf8");
  const rows = new Map<string, PlanQuotas>();
  const row = /^\|\s*`?([a-z]+)`?\s*\|(.+)\|\s*$/;
  for (const line of text.split("\n")) {
    const match = row.exec(line.trim());
    if (!match) continue;
    const plan = match[1];
    if (!(PLANS as readonly string[]).includes(plan)) continue;
    const cells = match[2].split("|").map((cell) => cell.trim());
    const numbers = cells.map((cell) => Number(cell.replace(/,/g, "")));
    if (numbers.length < QUOTA_ACTIONS.length || numbers.slice(0, 4).some((n) => !Number.isFinite(n))) continue;
    const [generate, chat, reverse, sandbox] = numbers;
    rows.set(plan, { generate, chat, reverse, sandbox });
  }
  return rows;
}

describe("plan table in the documentation", () => {
  it("lists the same plans and numbers as DEFAULT_QUOTAS", () => {
    const documented = planRows("docs/reference/quotas.md");
    expect([...documented.keys()]).toEqual([...PLANS]);
    for (const plan of PLANS) {
      expect(documented.get(plan), `docs/reference/quotas.md is missing ${plan}`).toEqual(DEFAULT_QUOTAS[plan]);
    }
  });

  it("agrees with FRONTEND.md, which is the table the interface reads", () => {
    const documented = planRows("FRONTEND.md");
    expect(documented.size).toBeGreaterThan(0);
    for (const plan of PLANS) {
      expect(documented.get(plan), `FRONTEND.md is missing ${plan}`).toEqual(DEFAULT_QUOTAS[plan]);
    }
  });

  it("changes only when both sides change: an env override is not the default table", () => {
    const overridden = quotasFromEnv({ ARCHITECT_QUOTA_BUSINESS_GENERATE: "7" });
    expect(overridden.business.generate).toBe(7);
    // The documentation table documents the default, so the override must not leak into it.
    expect(DEFAULT_QUOTAS.business.generate).toBe(150_000);
    expect(planRows("docs/reference/quotas.md").get("business")).toEqual(DEFAULT_QUOTAS.business);
  });
});
