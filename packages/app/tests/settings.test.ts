import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  apiKeyCreatedSchema,
  apiKeysResponseSchema,
  errorEnvelopeSchema,
  profileResponseSchema,
  sessionRevokedSchema,
  sessionsResponseSchema,
  sessionsRevokedSchema,
} from "../src/contract";
import { createMemoryAuthStore } from "../src/auth-store";
import { createServer } from "../src/server";

interface UserSession {
  id: string;
  cookie: string;
  csrf: string;
}

let server: Server;
let baseUrl = "";

beforeAll(async () => {
  server = createServer({
    rateLimitPerMinute: 0,
    auth: {
      issuerUrl: "https://auth.example.test",
      store: createMemoryAuthStore(),
      sessionSecret: "settings-test-secret",
    },
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

async function register(email: string): Promise<UserSession> {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "correct horse battery" }),
  });
  expect(response.status).toBe(201);
  const body = (await response.json()) as { user: { id: string }; csrfToken: string };
  const cookie = (response.headers.getSetCookie?.() ?? [])[0]?.split(";")[0] ?? "";
  return { id: body.user.id, cookie, csrf: body.csrfToken };
}

async function login(email: string): Promise<UserSession> {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "correct horse battery" }),
  });
  expect(response.status).toBe(200);
  const body = (await response.json()) as { user: { id: string }; csrfToken: string };
  const cookie = (response.headers.getSetCookie?.() ?? [])[0]?.split(";")[0] ?? "";
  return { id: body.user.id, cookie, csrf: body.csrfToken };
}

function headersFor(user: UserSession, method = "GET"): Record<string, string> {
  return {
    cookie: user.cookie,
    ...(method !== "GET" ? { "content-type": "application/json", "x-csrf-token": user.csrf } : {}),
  };
}

describe("settings profile", () => {
  it("reads and updates name and email for the signed-in account", async () => {
    const user = await register("profile-ada@example.test");

    const initial = await fetch(`${baseUrl}/api/settings/profile`, { headers: headersFor(user) });
    expect(initial.status).toBe(200);
    expect(profileResponseSchema.parse(await initial.json())).toEqual({
      profile: { id: user.id, name: null, email: "profile-ada@example.test", plan: "free" },
    });

    const renamed = await fetch(`${baseUrl}/api/settings/profile`, {
      method: "PATCH",
      headers: headersFor(user, "PATCH"),
      body: JSON.stringify({ name: "  Ada Lovelace  ", email: "Ada.New@Example.test" }),
    });
    expect(renamed.status).toBe(200);
    expect(profileResponseSchema.parse(await renamed.json()).profile).toMatchObject({
      id: user.id,
      name: "Ada Lovelace",
      email: "ada.new@example.test",
    });

    const reloaded = profileResponseSchema.parse(
      await (await fetch(`${baseUrl}/api/settings/profile`, { headers: headersFor(user) })).json(),
    );
    expect(reloaded.profile.name).toBe("Ada Lovelace");
  });

  it("rejects invalid input, taken email, missing auth and other accounts' collisions", async () => {
    const alice = await register("profile-alice@example.test");
    const bob = await register("profile-bob@example.test");

    const emptyBody = await fetch(`${baseUrl}/api/settings/profile`, {
      method: "PATCH",
      headers: headersFor(alice, "PATCH"),
      body: JSON.stringify({}),
    });
    expect(emptyBody.status).toBe(400);
    expect(errorEnvelopeSchema.parse(await emptyBody.json()).code).toBe("invalid_profile");

    const invalidEmail = await fetch(`${baseUrl}/api/settings/profile`, {
      method: "PATCH",
      headers: headersFor(alice, "PATCH"),
      body: JSON.stringify({ email: "not-an-email" }),
    });
    expect(invalidEmail.status).toBe(400);
    expect(errorEnvelopeSchema.parse(await invalidEmail.json()).code).toBe("invalid_email");

    const taken = await fetch(`${baseUrl}/api/settings/profile`, {
      method: "PATCH",
      headers: headersFor(alice, "PATCH"),
      body: JSON.stringify({ email: "profile-bob@example.test" }),
    });
    expect(taken.status).toBe(409);
    expect(errorEnvelopeSchema.parse(await taken.json()).code).toBe("email_taken");

    expect((await fetch(`${baseUrl}/api/settings/profile`)).status).toBe(401);

    // Bob still has his own profile; no field of Alice leaked into it.
    const bobProfile = profileResponseSchema.parse(
      await (await fetch(`${baseUrl}/api/settings/profile`, { headers: headersFor(bob) })).json(),
    );
    expect(bobProfile.profile.email).toBe("profile-bob@example.test");
    expect(bobProfile.profile.name).toBeNull();

    // A local-mode accountless request cannot update a missing account.
    const localServer = createServer({ rateLimitPerMinute: 0 });
    await new Promise<void>((resolve) => localServer.listen(0, "127.0.0.1", () => resolve()));
    const localUrl = `http://127.0.0.1:${(localServer.address() as AddressInfo).port}`;
    try {
      const response = await fetch(`${localUrl}/api/settings/profile`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Local" }),
      });
      expect(response.status).toBe(404);
      expect(errorEnvelopeSchema.parse(await response.json()).code).toBe("not_found");
    } finally {
      await new Promise<void>((resolve, reject) =>
        localServer.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });
});

describe("settings API keys", () => {
  it("shows the plaintext token once, then lists only a masked prefix", async () => {
    const user = await register("keys-ada@example.test");
    const other = await register("keys-bob@example.test");

    const createdResponse = await fetch(`${baseUrl}/api/keys`, {
      method: "POST",
      headers: headersFor(user, "POST"),
      body: JSON.stringify({ name: "laptop" }),
    });
    expect(createdResponse.status).toBe(201);
    const created = apiKeyCreatedSchema.parse(await createdResponse.json());
    expect(created.token).toMatch(/^arch_live_/);
    expect(created.key.name).toBe("laptop");
    expect(JSON.stringify(created.key)).not.toContain(created.token);
    expect(created.key.prefix).toBe(created.token.slice(0, 12));

    const list = apiKeysResponseSchema.parse(
      await (await fetch(`${baseUrl}/api/keys`, { headers: headersFor(user) })).json(),
    );
    expect(list.keys).toHaveLength(1);
    expect(list.keys[0]).toMatchObject({ id: created.key.id, prefix: created.key.prefix });
    expect(JSON.stringify(list)).not.toContain(created.token);
    expect(JSON.stringify(list)).not.toContain("tokenHash");

    // Another account cannot revoke Alice's key; it looks like an unknown id.
    const foreignDelete = await fetch(`${baseUrl}/api/keys/${created.key.id}`, {
      method: "DELETE",
      headers: headersFor(other, "DELETE"),
    });
    expect(foreignDelete.status).toBe(404);

    const deleted = await fetch(`${baseUrl}/api/keys/${created.key.id}`, {
      method: "DELETE",
      headers: headersFor(user, "DELETE"),
    });
    expect(deleted.status).toBe(200);
    expect(await deleted.json()).toEqual({ revoked: true });

    const after = apiKeysResponseSchema.parse(
      await (await fetch(`${baseUrl}/api/keys`, { headers: headersFor(user) })).json(),
    );
    expect(after.keys[0].revokedAt).toBeTruthy();

    expect((await fetch(`${baseUrl}/api/keys`)).status).toBe(401);
    const invalid = await fetch(`${baseUrl}/api/keys`, {
      method: "POST",
      headers: headersFor(user, "POST"),
      body: JSON.stringify({ name: "x".repeat(81) }),
    });
    expect(invalid.status).toBe(400);
    expect(errorEnvelopeSchema.parse(await invalid.json()).code).toBe("invalid_request");

    const missing = await fetch(`${baseUrl}/api/keys/no-such-key`, {
      method: "DELETE",
      headers: headersFor(user, "DELETE"),
    });
    expect(missing.status).toBe(404);
  });
});

describe("settings sessions", () => {
  it("lists sessions, revokes one and revokes all others", async () => {
    const first = await register("sessions-ada@example.test");
    const second = await login("sessions-ada@example.test");
    const third = await login("sessions-ada@example.test");

    const listedResponse = await fetch(`${baseUrl}/api/settings/sessions`, {
      headers: headersFor(first),
    });
    expect(listedResponse.status).toBe(200);
    const listed = sessionsResponseSchema.parse(await listedResponse.json());
    expect(listed.sessions).toHaveLength(3);
    expect(listed.sessions.filter((session) => session.current)).toHaveLength(1);
    expect(JSON.stringify(listed)).not.toContain("tokenHash");
    const currentSession = listed.sessions.find((session) => session.current)!;
    const secondSession = listed.sessions.find((session) => !session.current)!;
    expect(secondSession).toBeTruthy();

    const revokedOne = await fetch(`${baseUrl}/api/settings/sessions/${secondSession.id}`, {
      method: "DELETE",
      headers: headersFor(first, "DELETE"),
    });
    expect(revokedOne.status).toBe(200);
    expect(sessionRevokedSchema.parse(await revokedOne.json())).toEqual({
      revoked: true,
      sessionId: secondSession.id,
    });

    // Exactly one of the other browser cookies was revoked by that delete.
    const secondStatus = (await fetch(`${baseUrl}/api/settings/profile`, { headers: headersFor(second) })).status;
    const thirdStatus = (await fetch(`${baseUrl}/api/settings/profile`, { headers: headersFor(third) })).status;
    expect([secondStatus, thirdStatus].sort()).toEqual([200, 401]);
    // Revoking the same session again is a 404, not a silent success.
    expect(
      (
        await fetch(`${baseUrl}/api/settings/sessions/${secondSession.id}`, {
          method: "DELETE",
          headers: headersFor(first, "DELETE"),
        })
      ).status,
    ).toBe(404);

    // Two active sessions remain: first (current) and one of the two logins.
    const revokeOthers = await fetch(`${baseUrl}/api/settings/sessions/revoke-others`, {
      method: "POST",
      headers: headersFor(first, "POST"),
      body: "{}",
    });
    expect(revokeOthers.status).toBe(200);
    expect(sessionsRevokedSchema.parse(await revokeOthers.json())).toEqual({ revoked: 1 });

    expect((await fetch(`${baseUrl}/api/settings/profile`, { headers: headersFor(second) })).status).toBe(
      401,
    );
    expect((await fetch(`${baseUrl}/api/settings/profile`, { headers: headersFor(third) })).status).toBe(
      401,
    );
    expect((await fetch(`${baseUrl}/api/settings/profile`, { headers: headersFor(first) })).status).toBe(
      200,
    );

    // Another account cannot revoke Alice's still-active session.
    const other = await register("sessions-bob@example.test");
    const foreignDelete = await fetch(`${baseUrl}/api/settings/sessions/${currentSession.id}`, {
      method: "DELETE",
      headers: headersFor(other, "DELETE"),
    });
    expect(foreignDelete.status).toBe(404);

    expect((await fetch(`${baseUrl}/api/settings/sessions`)).status).toBe(401);
  });
});
