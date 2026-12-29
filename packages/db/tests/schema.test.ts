import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  apiKeys,
  creditBalances,
  creditLedger,
  processedWebhooks,
  oauthClients,
  oauthTokens,
  packages,
  projects,
  revisions,
  schema,
  usageEvents,
  users,
} from "../src/schema";

/**
 * Pure, offline inspection of the exported Drizzle tables: no database, no
 * server, no network. These are the invariants the sqlite store cannot express
 * (foreign keys, jsonb, tenant indexes), so a silent schema regression fails
 * here instead of in production.
 */
describe("postgres schema", () => {
  it("exports every table the mission needs", () => {
    expect(Object.keys(schema).sort()).toEqual([
      "apiKeys",
      "creditBalances",
      "creditLedger",
      "oauthClients",
      "oauthTokens",
      "packages",
      "processedWebhooks",
      "projects",
      "rateLimitHits",
      "reverseJobs",
      "revisions",
      "sessions",
      "usageEvents",
      "users",
    ]);
  });

  it("names tables and columns in snake_case for stable SQL", () => {
    expect(getTableConfig(users).name).toBe("users");
    expect(getTableConfig(apiKeys).name).toBe("api_keys");
    expect(getTableConfig(projects).name).toBe("projects");
    expect(getTableConfig(revisions).name).toBe("revisions");
    expect(getTableConfig(packages).name).toBe("packages");
    expect(getTableConfig(oauthClients).name).toBe("oauth_clients");
    expect(getTableConfig(oauthTokens).name).toBe("oauth_tokens");
    expect(getTableConfig(processedWebhooks).name).toBe("processed_webhooks");
    expect(getTableConfig(usageEvents).name).toBe("usage_events");

    expect(getTableConfig(apiKeys).columns.map((column) => column.name).sort()).toEqual([
      "created_at",
      "id",
      "last_used_at",
      "name",
      "prefix",
      "revoked_at",
      "token_hash",
      "user_id",
    ]);
  });

  it("keeps the token secret out of storage", () => {
    const columns = getTableConfig(apiKeys).columns.map((column) => column.name);
    expect(columns).toContain("token_hash");
    expect(columns).toContain("prefix");
    expect(columns).not.toContain("token");
  });

  it("cascades tenant-owned rows when a user is deleted", () => {
    for (const table of [apiKeys, projects, oauthTokens, usageEvents, creditBalances, creditLedger]) {
      const [foreignKey] = getTableConfig(table).foreignKeys;
      expect(foreignKey, `${getTableConfig(table).name} has no foreign key`).toBeDefined();
      expect(foreignKey.onDelete).toBe("cascade");
      const reference = foreignKey.reference();
      expect(reference.foreignTable).toBe(users);
      expect(reference.columns.map((column) => column.name)).toEqual(["user_id"]);
    }

    const [projectReference] = getTableConfig(revisions).foreignKeys;
    expect(projectReference.onDelete).toBe("cascade");
    expect(projectReference.reference().foreignTable).toBe(projects);
  });

  it("indexes the columns every tenant query filters on", () => {
    const projectIndexes = getTableConfig(projects).indexes.map((entry) => entry.config.name);
    expect(projectIndexes).toContain("projects_by_user");

    const revisionIndexes = getTableConfig(revisions).indexes.map((entry) => entry.config.name);
    expect(revisionIndexes).toContain("revisions_by_project");

    const usageIndexes = getTableConfig(usageEvents).indexes.map((entry) => entry.config.name);
    expect(usageIndexes).toContain("usage_by_user");

    const tokenHashIndex = getTableConfig(apiKeys).indexes.find(
      (entry) => entry.config.name === "api_keys_token_hash_key",
    );
    expect(tokenHashIndex?.config.unique).toBe(true);
  });

  it("defaults plan and usage units so inserts cannot omit them", () => {
    expect(users.plan.notNull).toBe(true);
    expect(users.plan.default).toBe("free");
    expect(usageEvents.units.default).toBe(1);
    expect(users.createdAt.hasDefault).toBe(true);
  });

  it("stores state, scopes and redirect uris as jsonb", () => {
    expect(revisions.stateJson.dataType).toBe("json");
    expect(oauthClients.redirectUris.dataType).toBe("json");
    expect(oauthTokens.scopes.dataType).toBe("json");
    expect(getTableConfig(revisions).columns.find((column) => column.name === "state_json")?.notNull).toBe(
      true,
    );
  });

  it("uses the provider event id as the replay guard primary key", () => {
    expect(getTableConfig(processedWebhooks).columns.find((column) => column.name === "event_id")?.primary).toBe(
      true,
    );
  });
});
