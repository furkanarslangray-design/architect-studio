import { describe, expect, it } from "vitest";

import { API_KEY_PATTERN, hashApiKey } from "@architect-studio/db";

import { createApiKeyRegistry } from "../src/api-keys";

describe("api key registry", () => {
  it("issues a token once and stores only its hash and prefix", () => {
    const registry = createApiKeyRegistry();
    const { token, key } = registry.issue("user-1", "laptop");
    expect(token).toMatch(API_KEY_PATTERN);
    expect(key.tokenHash).toBe(hashApiKey(token));
    expect(key.prefix).toBe(token.slice(0, 12));
    expect(key.name).toBe("laptop");
    expect(key.revokedAt).toBeNull();
    expect(JSON.stringify(registry.list("user-1"))).not.toContain(token.slice(12));
  });

  it("verifies a valid key and records last use at most once a minute", () => {
    let now = Date.parse("2026-01-01T00:00:00.000Z");
    const registry = createApiKeyRegistry({ now: () => new Date(now), planFor: () => "team" });
    const { token, key } = registry.issue("user-1");

    const first = registry.verify(token);
    expect(first).toMatchObject({ userId: "user-1", keyId: key.id, plan: "team" });
    const stamped = registry.list("user-1")[0].lastUsedAt;
    expect(stamped).toBe("2026-01-01T00:00:00.000Z");

    now += 30_000;
    registry.verify(token);
    expect(registry.list("user-1")[0].lastUsedAt).toBe(stamped);

    now += 31_000;
    registry.verify(token);
    expect(registry.list("user-1")[0].lastUsedAt).toBe("2026-01-01T00:01:01.000Z");
  });

  it("rejects malformed, unknown and revoked keys", () => {
    const registry = createApiKeyRegistry();
    const { token, key } = registry.issue("user-1");
    expect(registry.verify("not-a-key")).toBeUndefined();
    expect(registry.verify("arch_live_" + "a".repeat(43))).toBeUndefined();
    registry.revoke("user-1", key.id);
    expect(registry.verify(token)).toBeUndefined();
    expect(registry.list("user-1")[0].revokedAt).toBeTruthy();
  });

  it("never lets one tenant revoke another tenant's key", () => {
    const registry = createApiKeyRegistry();
    const { token, key } = registry.issue("user-1");
    expect(registry.revoke("user-2", key.id)).toBe(false);
    expect(registry.verify(token)).toBeDefined();
  });

  it("caps how many active keys one account holds", () => {
    const registry = createApiKeyRegistry({ maxPerUser: 2 });
    const first = registry.issue("user-1");
    registry.issue("user-1");
    expect(() => registry.issue("user-1")).toThrowError(/already holds 2 active keys/);
    registry.revoke("user-1", first.key.id);
    expect(() => registry.issue("user-1")).not.toThrow();
  });

  it("lists a tenant's keys newest first and nobody else's", () => {
    let now = Date.parse("2026-01-01T00:00:00.000Z");
    const registry = createApiKeyRegistry({ now: () => new Date(now) });
    registry.issue("user-1", "first");
    now += 1_000;
    registry.issue("user-1", "second");
    registry.issue("user-2", "theirs");
    expect(registry.list("user-1").map((key) => key.name)).toEqual(["second", "first"]);
    expect(registry.list("user-2")).toHaveLength(1);
  });
});
