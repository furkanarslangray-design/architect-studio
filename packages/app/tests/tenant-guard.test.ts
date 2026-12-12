import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * S2's build-time half: every query on a tenant-protected table must be written
 * inside its own tenant scope, in the source text itself. A file that merely
 * mentions a wrapper somewhere does not count — a second, bare query in the same
 * file is what this test catches.
 *
 * The allowed wrapper per table is the capability the policy expects: a tenant
 * id, a token hash, a session id, the expiry-only cleanup, or the shared webhook
 * ledger. The real proof is `packages/db/tests/tenant-rls.test.ts`, which asks
 * Postgres as `architect_app`.
 */
const ROOT = join(__dirname, "..", "..", "..");

const WRAPPERS: Record<string, readonly string[]> = {
  projects: ["withTenant"],
  usageEvents: ["withTenant"],
  apiKeys: ["withTenant", "withApiKeyHash"],
  sessions: ["withTenant", "withSessionToken", "withSessionId", "withExpiredSessions"],
  processedWebhooks: ["withTenant", "withPublic", "withScope"],
};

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

function calleeName(expression: ts.Expression): string | undefined {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  return undefined;
}

/** True when `node` is inside one of the call's arguments. */
function insideArguments(call: ts.CallExpression, node: ts.Node): boolean {
  return call.arguments.some((argument) => argument.getStart() <= node.getStart() && node.getEnd() <= argument.getEnd());
}

function enclosingWrapper(node: ts.Node, allowed: readonly string[]): string | undefined {
  for (let current: ts.Node | undefined = node.parent; current; current = current.parent) {
    if (!ts.isCallExpression(current)) continue;
    const name = calleeName(current.expression);
    if (name && allowed.includes(name) && insideArguments(current, node)) return name;
  }
  return undefined;
}

describe("tenant query guard", () => {
  it("puts every protected-table query inside its own wrapper", async () => {
    const files = [...(await sourceFiles("packages/db/src")), ...(await sourceFiles("packages/app/src"))];
    const offenders: string[] = [];

    for (const file of files) {
      const source = await readFile(join(ROOT, file), "utf8");
      const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);

      const visit = (node: ts.Node): void => {
        if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)) {
          const qualifier = node.expression.text;
          const table = node.name.text;
          const allowed = qualifier === "schema" ? WRAPPERS[table] : undefined;
          if (allowed && !enclosingWrapper(node, allowed)) {
            const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
            offenders.push(`${file}:${line + 1} schema.${table} (needs ${allowed.join(" or ")})`);
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(sourceFile);
    }

    expect(offenders).toEqual([]);
  });

  it("keeps the wrapper map aligned with the protected tables", async () => {
    const schema = await readFile(join(ROOT, "packages/db/src/schema.ts"), "utf8");
    for (const table of Object.keys(WRAPPERS)) expect(schema).toContain(`${table} = pgTable`);
  });
});
