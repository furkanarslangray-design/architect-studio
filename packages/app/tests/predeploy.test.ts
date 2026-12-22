import { describe, expect, it } from "vitest";
import { applyRoleAndGrants, GRANT_STATEMENTS } from "../../../scripts/predeploy.mjs";

type Call = { kind: "tag" | "unsafe"; sql: string };

/** Minimal stand-in for the postgres.js client: records every statement. */
function fakeClient(existingRole: boolean) {
  const calls: Call[] = [];
  const tag = async (strings: TemplateStringsArray, ...values: unknown[]) => {
    calls.push({ kind: "tag", sql: `${strings.join("?")} ${JSON.stringify(values)}` });
    return existingRole ? [{ exists: 1 }] : [];
  };
  const client = Object.assign(tag, {
    unsafe: async (sql: string) => {
      calls.push({ kind: "unsafe", sql });
      return [];
    },
  });
  return { client, calls };
}

const run = async (existingRole: boolean) => {
  const { client, calls } = fakeClient(existingRole);
  const logs: string[] = [];
  await applyRoleAndGrants(client, "s3cret-pass", (message) => logs.push(message));
  return { calls, logs };
};

const unsafeSql = (calls: Call[]) => calls.filter((call) => call.kind === "unsafe").map((call) => call.sql);

describe("predeploy role step", () => {
  it("never asks for superuser-only role attributes", async () => {
    for (const existingRole of [true, false]) {
      const statements = unsafeSql((await run(existingRole)).calls);
      const forbidden = statements.filter((sql) =>
        /NOSUPERUSER|NOBYPASSRLS|NOCREATEDB|NOCREATEROLE|NOREPLICATION/i.test(sql),
      );
      expect(forbidden).toEqual([]);
      const alterStatements = statements.filter((sql) => /^ALTER ROLE/i.test(sql));
      // The only allowed ALTER ROLE is the password refresh on an existing role.
      for (const sql of alterStatements) {
        expect(sql).toMatch(/^ALTER ROLE architect_app PASSWORD '/);
      }
    }
  });

  it("creates the role with the password when it is missing", async () => {
    const { calls, logs } = await run(false);
    const statements = unsafeSql(calls);
    expect(statements[0]).toBe("CREATE ROLE architect_app LOGIN PASSWORD 's3cret-pass'");
    expect(logs).toContain("predeploy: created role architect_app");
  });

  it("only refreshes the password when the role already exists", async () => {
    const { calls, logs } = await run(true);
    expect(unsafeSql(calls)[0]).toBe("ALTER ROLE architect_app PASSWORD 's3cret-pass'");
    expect(logs).toContain("predeploy: architect_app grants applied");
  });

  it("escapes a quote in the password instead of breaking the statement", async () => {
    const { client, calls } = fakeClient(true);
    await applyRoleAndGrants(client, "pa'ss-word", () => undefined);
    expect(unsafeSql(calls)[0]).toBe("ALTER ROLE architect_app PASSWORD 'pa''ss-word'");
  });

  it("applies every grant the app role needs", async () => {
    const { calls, logs } = await run(true);
    const statements = unsafeSql(calls);
    expect(statements).toEqual(expect.arrayContaining([...GRANT_STATEMENTS]));
    expect(statements).toContain("GRANT USAGE ON SCHEMA public TO architect_app");
    expect(statements).toContain("REVOKE CREATE ON SCHEMA public FROM architect_app");
    expect(statements).toContain(
      "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO architect_app",
    );
    expect(statements).toContain("GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO architect_app");
    expect(statements).toContain("GRANT EXECUTE ON FUNCTION public.project_tenant(uuid) TO architect_app");
    expect(logs).toContain("predeploy: architect_app grants applied");
  });
});
