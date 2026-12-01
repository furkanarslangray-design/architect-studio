import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";

import { API_KEY_PATTERN, hashApiKey } from "@architect-studio/db";

import { createApiKeyRegistry } from "../src/api-keys";
import { createMemoryAuthStore } from "../src/auth-store";

describe("api key registry", () => {
  it("issues a token once and stores only its hash and prefix", async () => {
    const registry = createApiKeyRegistry();
    const { token, key } = await registry.issue("user-1", "laptop");
    expect(token).toMatch(API_KEY_PATTERN);
    expect(key.tokenHash).toBe(hashApiKey(token));
    expect(key.prefix).toBe(token.slice(0, 12));
    expect(key.name).toBe("laptop");
    expect(key.revokedAt).toBeNull();
    expect(JSON.stringify(await registry.list("user-1"))).not.toContain(token.slice(12));
  });

  it("verifies a valid key and records last use at most once a minute", async () => {
    let now = Date.parse("2026-01-01T00:00:00.000Z");
    const registry = createApiKeyRegistry({ now: () => new Date(now), planFor: () => "team" });
    const { token, key } = await registry.issue("user-1");

    const first = await registry.verify(token);
    expect(first).toMatchObject({ userId: "user-1", keyId: key.id, plan: "team" });
    const stamped = (await registry.list("user-1"))[0].lastUsedAt;
    expect(stamped).toBe("2026-01-01T00:00:00.000Z");

    now += 30_000;
    await registry.verify(token);
    expect((await registry.list("user-1"))[0].lastUsedAt).toBe(stamped);

    now += 31_000;
    await registry.verify(token);
    expect((await registry.list("user-1"))[0].lastUsedAt).toBe("2026-01-01T00:01:01.000Z");
  });

  it("rejects malformed, unknown and revoked keys", async () => {
    const registry = createApiKeyRegistry();
    const { token, key } = await registry.issue("user-1");
    expect(await registry.verify("not-a-key")).toBeUndefined();
    expect(await registry.verify("arch_live_" + "a".repeat(43))).toBeUndefined();
    await registry.revoke("user-1", key.id);
    expect(await registry.verify(token)).toBeUndefined();
    expect((await registry.list("user-1"))[0].revokedAt).toBeTruthy();
  });

  it("never lets one tenant revoke another tenant's key", async () => {
    const registry = createApiKeyRegistry();
    const { token, key } = await registry.issue("user-1");
    expect(await registry.revoke("user-2", key.id)).toBe(false);
    expect(await registry.verify(token)).toBeDefined();
  });

  it("caps how many active keys one account holds", async () => {
    const registry = createApiKeyRegistry({ maxPerUser: 2 });
    const first = await registry.issue("user-1");
    await registry.issue("user-1");
    await expect(registry.issue("user-1")).rejects.toThrowError(/already holds 2 active keys/);
    await registry.revoke("user-1", first.key.id);
    await expect(registry.issue("user-1")).resolves.toMatchObject({ key: { name: "" } });
  });

  it("lists a tenant's keys newest first and nobody else's", async () => {
    let now = Date.parse("2026-01-01T00:00:00.000Z");
    const registry = createApiKeyRegistry({ now: () => new Date(now) });
    await registry.issue("user-1", "first");
    now += 1_000;
    await registry.issue("user-1", "second");
    await registry.issue("user-2", "theirs");
    expect((await registry.list("user-1")).map((key) => key.name)).toEqual(["second", "first"]);
    expect(await registry.list("user-2")).toHaveLength(1);
  });

  it("keeps keys in a shared store so a restarted registry still verifies them", async () => {
    // A process restart is a new registry over the same store; nothing else in
    // the process remembers the key.
    const store = createMemoryAuthStore();
    const beforeRestart = createApiKeyRegistry({ store });
    const userId = randomUUID();
    const issued = await beforeRestart.issue(userId, "laptop");

    const afterRestart = createApiKeyRegistry({ store });
    expect(await afterRestart.verify(issued.token)).toMatchObject({ userId, keyId: issued.key.id });
    expect((await afterRestart.list(userId)).map((key) => key.name)).toEqual(["laptop"]);
  });
});
