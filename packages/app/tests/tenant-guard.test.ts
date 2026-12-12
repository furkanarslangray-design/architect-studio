import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * S2's build-time half: a query on a tenant-protected table must go through a
 * tenant scope. The scan is deliberately coarse — it reads the source of the
 * database and app packages and fails when a file names one of the five tables
 * without also naming a scoped helper — so a new call site cannot slip in
 * without a reviewer seeing the wrapper.
 *
 * The real proof is in `packages/db/tests/tenant-rls.test.ts`, which asks
 * Postgres as `architect_app`; this test only stops the regression at review
 * time.
 */
const ROOT = join(__dirname, "..", "..", "..");

const PROTECTED_TABLES = [
  "schema.projects",
  "schema.apiKeys",
  "schema.usageEvents",
  "schema.sessions",
  "schema.processedWebhooks",
];

const SCOPED_HELPERS = ["withTenant", "withApiKeyHash", "withSessionToken", "withSessionId", "withPublic"];

async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(join(ROOT, directory), { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const relative = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await sourceFiles(relative)));
    } else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")) {
      files.push(relative);
    }
  }
  return files;
}

describe("tenant query guard", () => {
  it("scopes every query on a protected table", async () => {
    const files = [...(await sourceFiles("packages/db/src")), ...(await sourceFiles("packages/app/src"))];
    const offenders: string[] = [];

    for (const file of files) {
      const source = await readFile(join(ROOT, file), "utf8");
      const namesProtectedTable = PROTECTED_TABLES.some((table) => source.includes(table));
      if (!namesProtectedTable) continue;
      const usesScope = SCOPED_HELPERS.some((helper) => source.includes(helper));
      if (!usesScope) offenders.push(file);
    }

    expect(offenders).toEqual([]);
  });

  it("keeps the schema the single list of protected tables", async () => {
    const schema = await readFile(join(ROOT, "packages/db/src/schema.ts"), "utf8");
    for (const table of PROTECTED_TABLES) expect(schema).toContain(table.replace("schema.", ""));
  });
});
