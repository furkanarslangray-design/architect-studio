import { describe, expect, it } from "vitest";

import { createApiKeyRegistry, type ApiKeyRegistry } from "../src/api-keys";
import { LOCAL_USER_ID, LOCAL_USER_UUID, createAuthenticator, postgresTenantId } from "../src/auth";
import { HttpError } from "../src/http";
import { createOAuthServer, pkceChallenge } from "../src/oauth";
import type { SessionService } from "../src/sessions";

const ISSUER = "https://architect.example.com";
const VERIFIER = "verifier-".padEnd(60, "x");
const CHALLENGE = pkceChallenge(VERIFIER);

const fakeFetch = (async (input: unknown) => {
  const url = typeof input === "string" ? input : String((input as { url?: string })?.url ?? "");
  if (url.includes("/login/oauth/access_token")) {
    return new Response(JSON.stringify({ access_token: "gh-token" }), { status: 200 });
  }
  return new Response(JSON.stringify({ id: 7, login: "octocat" }), { status: 200 });
}) as unknown as typeof fetch;

function request(authorization?: string) {
  return { headers: authorization ? { authorization } : {} };
}

function setup(clock: { now: number } = { now: Date.now() }) {
  const apiKeys = createApiKeyRegistry();
  const oauth = createOAuthServer({
    issuerUrl: ISSUER,
    now: () => clock.now,
    planForUser: () => "pro",
    github: { clientId: "id", clientSecret: "secret", fetchImpl: fakeFetch },
  });
  const authenticator = createAuthenticator({ issuerUrl: ISSUER, apiKeys, oauth });
  return { apiKeys, oauth, authenticator, clock };
}

async function oauthToken(oauth: ReturnType<typeof createOAuthServer>): Promise<string> {
  const redirectUri = "http://127.0.0.1:4000/callback";
  const client = await oauth.registerClient({ redirectUris: [redirectUri], ip: "127.0.0.1" });
  const { redirectUrl } = await oauth.createAuthorizationRequest({
    clientId: client.clientId,
    redirectUri,
    codeChallenge: CHALLENGE,
    codeChallengeMethod: "S256",
    scopes: ["architect:read"],
  });
  const state = new URL(redirectUrl).searchParams.get("state")!;
  const callback = await oauth.handleGithubCallback({ code: "gh", state });
  const code = new URL(callback.redirectUrl).searchParams.get("code")!;
  const tokens = await oauth.exchangeAuthorizationCode({
    code,
    codeVerifier: VERIFIER,
    clientId: client.clientId,
    redirectUri,
  });
  return tokens.access_token;
}

async function expectUnauthorized(promise: Promise<unknown>): Promise<HttpError> {
  const error = await promise.then(
    () => undefined,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(HttpError);
  const httpError = error as HttpError;
  expect(httpError.status).toBe(401);
  expect(httpError.code).toBe("unauthorized");
  return httpError;
}

describe("authenticator", () => {
  it("answers 401 with a discoverable challenge when the header is missing", async () => {
    const { authenticator } = setup();
    const error = await expectUnauthorized(authenticator.resolve(request()));
    expect(error.headers["WWW-Authenticate"]).toBe(
      `Bearer resource_metadata="${ISSUER}/.well-known/oauth-protected-resource"`,
    );
  });

  it("rejects other schemes and malformed bearer headers", async () => {
    const { authenticator } = setup();
    await expectUnauthorized(authenticator.resolve(request("Basic dXNlcjpwYXNz")));
    await expectUnauthorized(authenticator.resolve(request("Bearer")));
    await expectUnauthorized(authenticator.resolve(request("Bearer one two")));
    await expectUnauthorized(authenticator.resolve(request("Bearer    ")));
  });

  it("rejects an unknown token without echoing it", async () => {
    const { authenticator } = setup();
    const error = await expectUnauthorized(authenticator.resolve(request("Bearer arch_at_nope")));
    expect(JSON.stringify(error)).not.toContain("arch_at_nope");
  });

  it("resolves a valid personal API key", async () => {
    const { authenticator, apiKeys } = setup();
    const issued = await apiKeys.issue("user-1", "laptop");
    const context = await authenticator.resolve(request(`Bearer ${issued.token}`));
    expect(context).toMatchObject({
      userId: "user-1",
      kind: "api_key",
      scopes: ["architect:read", "architect:write"],
    });
  });

  it("rejects a revoked personal API key", async () => {
    const { authenticator, apiKeys } = setup();
    const issued = await apiKeys.issue("user-1");
    await apiKeys.revoke("user-1", issued.key.id);
    await expectUnauthorized(authenticator.resolve(request(`Bearer ${issued.token}`)));
  });

  it("resolves a valid OAuth access token", async () => {
    const { authenticator, oauth } = setup();
    const token = await oauthToken(oauth);
    const context = await authenticator.resolve(request(`Bearer ${token}`));
    expect(context.kind).toBe("oauth");
    expect(context.plan).toBe("pro");
    expect(context.scopes).toEqual(["architect:read"]);
    expect(context.userId.length).toBeGreaterThan(0);
  });

  it("rejects an expired OAuth access token", async () => {
    const clock = { now: Date.now() };
    const { authenticator, oauth } = setup(clock);
    const token = await oauthToken(oauth);
    clock.now += 60 * 60 * 1000 + 1;
    await expectUnauthorized(authenticator.resolve(request(`Bearer ${token}`)));
  });

  it("runs the token verifier even when no header is sent", async () => {
    // The verifier must not depend on the request's Authorization header: a
    // request cannot skip the check by leaving the header out.
    let calls = 0;
    const apiKeys = {
      issue: async () => {
        throw new Error("not used");
      },
      list: async () => [],
      revoke: async () => false,
      verify: async (token: string) => {
        calls += 1;
        expect(token).toBe("");
        return undefined;
      },
    } as unknown as ApiKeyRegistry;
    const authenticator = createAuthenticator({ issuerUrl: ISSUER, apiKeys });

    await expectUnauthorized(authenticator.resolve(request()));
    expect(calls).toBe(1);
  });

  it("refuses a rejected bearer instead of downgrading to its session cookie", async () => {
    const { apiKeys } = setup();
    const authenticator = createAuthenticator({
      issuerUrl: ISSUER,
      apiKeys,
      sessions: {
        cookieName: "architect_session",
        resolve: async () => ({
          sessionId: "session-1",
          userId: "cookie-user",
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
          csrfToken: "csrf",
        }),
      } as unknown as SessionService,
    });
    const cookie = "architect_session=abc.def";

    // The header was sent and did not verify; the cookie next to it must not win.
    await expectUnauthorized(
      authenticator.resolve({ headers: { authorization: "Bearer unknown-token", cookie } }),
    );

    // The same cookie alone is a valid session.
    expect(await authenticator.resolve({ headers: { cookie } })).toMatchObject({
      userId: "cookie-user",
      kind: "session",
    });
  });

  it("resolves every request to the local user when auth is disabled", async () => {
    const apiKeys = createApiKeyRegistry();
    const authenticator = createAuthenticator({ apiKeys });
    expect(authenticator.localMode).toBe(true);
    expect(authenticator.challenge).toBeNull();
    const context = await authenticator.resolve(request());
    expect(context).toEqual({
      userId: LOCAL_USER_ID,
      kind: "oauth",
      plan: "pro",
      scopes: ["*"],
    });
    // Even a junk header cannot fail a local request.
    await expect(authenticator.resolve(request("Bearer whatever"))).resolves.toMatchObject({
      userId: LOCAL_USER_ID,
    });
  });
});

describe("postgres tenant mapping", () => {
  it("gives only the local user a fixed uuid, and never rewrites a hosted subject", () => {
    const hosted = "8a1c0f1e-6a2b-4c3d-9e4f-123456789abc";
    expect(LOCAL_USER_UUID).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(postgresTenantId(LOCAL_USER_ID)).toBe(LOCAL_USER_UUID);
    // One-way: a signed-in tenant is already a uuid and stays exactly itself.
    expect(postgresTenantId(hosted)).toBe(hosted);
    expect(postgresTenantId(LOCAL_USER_UUID)).toBe(LOCAL_USER_UUID);
  });
});
