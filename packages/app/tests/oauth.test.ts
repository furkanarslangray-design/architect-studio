import { describe, expect, it } from "vitest";

import {
  ACCESS_TOKEN_TTL_MS,
  AUTH_CODE_TTL_MS,
  OAuthError,
  createOAuthServer,
  isAllowedRedirectUri,
  pkceChallenge,
  sha256,
} from "../src/oauth";

const ISSUER = "https://architect.example.com";
const CALLBACK = "http://127.0.0.1:4000/callback";
const VERIFIER = "verifier-".padEnd(60, "x");
const CHALLENGE = pkceChallenge(VERIFIER);

const fakeFetch = (async (input: unknown) => {
  const url = typeof input === "string" ? input : String((input as { url?: string })?.url ?? "");
  if (url.includes("/login/oauth/access_token")) {
    return new Response(JSON.stringify({ access_token: "gh-token" }), { status: 200 });
  }
  return new Response(JSON.stringify({ id: 42, login: "octocat" }), { status: 200 });
}) as unknown as typeof fetch;

function createServer(clock: { now: number } = { now: Date.now() }) {
  const oauth = createOAuthServer({
    issuerUrl: ISSUER,
    now: () => clock.now,
    github: { clientId: "gh-id", clientSecret: "gh-secret", fetchImpl: fakeFetch },
  });
  return { oauth, clock };
}

function registerClient(
  oauth: ReturnType<typeof createOAuthServer>,
  redirectUri = CALLBACK,
  ip = "127.0.0.1",
) {
  return oauth.registerClient({ clientName: "test client", redirectUris: [redirectUri], ip });
}

/**
 * Runs the whole flow for a freshly registered client and returns the code with
 * the client it belongs to, so a test can never exchange it as someone else by
 * accident.
 */
async function authorize(
  oauth: ReturnType<typeof createOAuthServer>,
  redirectUri = CALLBACK,
): Promise<{ code: string; clientId: string }> {
  const client = await registerClient(oauth, redirectUri);
  const { redirectUrl } = await oauth.createAuthorizationRequest({
    clientId: client.clientId,
    redirectUri,
    codeChallenge: CHALLENGE,
    codeChallengeMethod: "S256",
    scopes: ["architect:read"],
    clientState: "client-state",
  });
  const state = new URL(redirectUrl).searchParams.get("state")!;
  const callback = await oauth.handleGithubCallback({ code: "gh-code", state });
  return { code: new URL(callback.redirectUrl).searchParams.get("code")!, clientId: client.clientId };
}

function exchange(oauth: ReturnType<typeof createOAuthServer>, code: string, clientId: string, verifier = VERIFIER) {
  return oauth.exchangeAuthorizationCode({ code, codeVerifier: verifier, clientId, redirectUri: CALLBACK });
}

describe("oauth client registration", () => {
  it("accepts https and loopback http only", () => {
    expect(isAllowedRedirectUri("https://example.com/cb")).toBe(true);
    expect(isAllowedRedirectUri("http://127.0.0.1:3000/cb")).toBe(true);
    expect(isAllowedRedirectUri("http://localhost:3000/cb")).toBe(true);
    expect(isAllowedRedirectUri("http://example.com/cb")).toBe(false);
    expect(isAllowedRedirectUri("not a url")).toBe(false);
    expect(isAllowedRedirectUri("https://example.com/cb#fragment")).toBe(false);
    expect(isAllowedRedirectUri("ftp://example.com/cb")).toBe(false);
  });

  it("rejects an empty, oversized or non-array redirect_uris", async () => {
    const { oauth } = createServer();
    await expect(oauth.registerClient({ redirectUris: [], ip: "1.1.1.1" })).rejects.toThrowError(OAuthError);
    await expect(
      oauth.registerClient({ redirectUris: "https://example.com/cb", ip: "1.1.1.1" }),
    ).rejects.toThrowError(OAuthError);
    await expect(
      oauth.registerClient({
        redirectUris: Array.from({ length: 6 }, (_, index) => `https://example.com/${index}`),
        ip: "1.1.1.1",
      }),
    ).rejects.toThrowError(/1-5 entries/);
  });

  it("caps registrations per address per hour", async () => {
    const { oauth, clock } = createServer();
    for (let index = 0; index < 10; index += 1) await registerClient(oauth);
    await expect(registerClient(oauth)).rejects.toThrowError(/Too many client registrations/);
    clock.now += 60 * 60 * 1000 + 1;
    await expect(registerClient(oauth)).resolves.toMatchObject({ clientName: "test client" });
  });

  it("publishes discovery metadata", () => {
    const { oauth } = createServer();
    expect(oauth.protectedResourceMetadata()).toMatchObject({
      resource: ISSUER,
      authorization_servers: [ISSUER],
    });
    expect(oauth.authorizationServerMetadata()).toMatchObject({
      issuer: ISSUER,
      authorization_endpoint: `${ISSUER}/authorize`,
      token_endpoint: `${ISSUER}/token`,
      code_challenge_methods_supported: ["S256"],
    });
  });
});

describe("authorization request", () => {
  it("rejects code_challenge_method=plain", async () => {
    const { oauth } = createServer();
    const client = await registerClient(oauth);
    await expect(
      oauth.createAuthorizationRequest({
        clientId: client.clientId,
        redirectUri: CALLBACK,
        codeChallenge: CHALLENGE,
        codeChallengeMethod: "plain",
        scopes: [],
      }),
    ).rejects.toThrowError(/S256/);
  });

  it("rejects a scope outside SUPPORTED_SCOPES with invalid_scope", async () => {
    const { oauth } = createServer();
    const client = await registerClient(oauth);
    const error = await oauth
      .createAuthorizationRequest({
        clientId: client.clientId,
        redirectUri: CALLBACK,
        codeChallenge: CHALLENGE,
        codeChallengeMethod: "S256",
        scopes: ["architect:read", "admin"],
      })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(OAuthError);
    expect((error as OAuthError).code).toBe("invalid_scope");
  });

  it("sends an abort signal with both GitHub calls", async () => {
    const signals: Array<AbortSignal | undefined> = [];
    const recordingFetch = (async (input: unknown, init?: RequestInit) => {
      signals.push(init?.signal ?? undefined);
      const url = typeof input === "string" ? input : String((input as { url?: string })?.url ?? "");
      if (url.includes("/login/oauth/access_token")) {
        return new Response(JSON.stringify({ access_token: "gh-token" }), { status: 200 });
      }
      return new Response(JSON.stringify({ id: 7, login: "ada" }), { status: 200 });
    }) as unknown as typeof fetch;
    const oauth = createOAuthServer({
      issuerUrl: ISSUER,
      github: { clientId: "gh-id", clientSecret: "gh-secret", fetchImpl: recordingFetch },
    });
    const client = await registerClient(oauth);
    const { redirectUrl } = await oauth.createAuthorizationRequest({
      clientId: client.clientId,
      redirectUri: CALLBACK,
      codeChallenge: CHALLENGE,
      codeChallengeMethod: "S256",
      scopes: [],
    });
    const state = new URL(redirectUrl).searchParams.get("state")!;
    await oauth.handleGithubCallback({ code: "gh-code", state });
    expect(signals).toHaveLength(2);
    for (const signal of signals) expect(signal).toBeInstanceOf(AbortSignal);
  });

  it("never redirects to an unregistered redirect_uri", async () => {
    const { oauth } = createServer();
    const client = await registerClient(oauth);
    await expect(
      oauth.createAuthorizationRequest({
        clientId: client.clientId,
        redirectUri: "https://attacker.example.com/cb",
        codeChallenge: CHALLENGE,
        codeChallengeMethod: "S256",
        scopes: [],
      }),
    ).rejects.toThrowError(/not registered/);
  });

  it("sends the browser to GitHub with a state it can verify", async () => {
    const { oauth } = createServer();
    const client = await registerClient(oauth);
    const { redirectUrl } = await oauth.createAuthorizationRequest({
      clientId: client.clientId,
      redirectUri: CALLBACK,
      codeChallenge: CHALLENGE,
      codeChallengeMethod: "S256",
      scopes: [],
    });
    const url = new URL(redirectUrl);
    expect(url.origin + url.pathname).toBe("https://github.com/login/oauth/authorize");
    expect(url.searchParams.get("scope")).toBe("read:user user:email");
    expect(url.searchParams.get("state")).toBeTruthy();
    expect(url.searchParams.get("state")).not.toBe("client-state");
  });
});

describe("code exchange", () => {
  it("issues a bearer token for the matching verifier", async () => {
    const { oauth } = createServer();
    const { code, clientId } = await authorize(oauth);
    const tokens = await exchange(oauth, code, clientId);
    expect(tokens.token_type).toBe("Bearer");
    expect(tokens.access_token.startsWith("arch_at_")).toBe(true);
    expect(tokens.scope).toBe("architect:read");
    const info = await oauth.verifyAccessToken(tokens.access_token);
    expect(info?.scopes).toEqual(["architect:read"]);
    expect(info?.extra.userId).toBeTruthy();
  });

  it("rejects a wrong verifier", async () => {
    const { oauth } = createServer();
    const { code, clientId } = await authorize(oauth);
    await expect(exchange(oauth, code, clientId, "y".repeat(60))).rejects.toThrowError(/does not match/);
  });

  it("rejects a reused code", async () => {
    const { oauth } = createServer();
    const { code, clientId } = await authorize(oauth);
    await exchange(oauth, code, clientId);
    await expect(exchange(oauth, code, clientId)).rejects.toThrowError(/already used/);
  });

  it("rejects an expired code", async () => {
    const { oauth, clock } = createServer();
    const { code, clientId } = await authorize(oauth);
    clock.now += AUTH_CODE_TTL_MS + 1;
    await expect(exchange(oauth, code, clientId)).rejects.toThrowError(/Unknown, expired/);
  });

  it("rejects a code presented by another client", async () => {
    const { oauth } = createServer();
    const { code } = await authorize(oauth);
    const other = await oauth.registerClient({ redirectUris: ["https://other.example.com/cb"], ip: "2.2.2.2" });
    await expect(
      oauth.exchangeAuthorizationCode({
        code,
        codeVerifier: VERIFIER,
        clientId: other.clientId,
        redirectUri: "https://other.example.com/cb",
      }),
    ).rejects.toThrowError(/another client/);
  });
});

describe("tokens", () => {
  it("rotates refresh tokens", async () => {
    const { oauth } = createServer();
    const { code, clientId } = await authorize(oauth);
    const first = await exchange(oauth, code, clientId);
    const second = await oauth.exchangeRefreshToken({ refreshToken: first.refresh_token });
    expect(second.access_token).not.toBe(first.access_token);
    expect(second.refresh_token).not.toBe(first.refresh_token);
    await expect(oauth.exchangeRefreshToken({ refreshToken: first.refresh_token })).rejects.toThrowError(
      /already used|expired/,
    );
  });

  it("stops verifying once revoked or expired", async () => {
    const { oauth, clock } = createServer();
    const { code, clientId } = await authorize(oauth);
    const tokens = await exchange(oauth, code, clientId);
    expect(await oauth.verifyAccessToken(tokens.access_token)).toBeDefined();
    await oauth.revoke(tokens.access_token);
    expect(await oauth.verifyAccessToken(tokens.access_token)).toBeUndefined();

    const again = await oauth.exchangeRefreshToken({ refreshToken: tokens.refresh_token });
    clock.now += ACCESS_TOKEN_TTL_MS + 1;
    expect(await oauth.verifyAccessToken(again.access_token)).toBeUndefined();
  });

  it("never accepts a token it did not issue", async () => {
    const { oauth } = createServer();
    expect(sha256("arch_at_abc")).toMatch(/^[0-9a-f]{64}$/);
    expect(await oauth.verifyAccessToken("arch_at_not-issued")).toBeUndefined();
    expect(await oauth.revoke("arch_at_not-issued")).toBe(false);
  });
});
