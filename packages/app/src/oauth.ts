/**
 * OAuth 2.1 authorization server for MCP clients.
 *
 * Deliberately hand-rolled on `node:crypto` instead of pulling the SDK's
 * `mcpAuthRouter` (Express-only) or an auth framework: this server is a plain
 * `node:http` router, the flows are the four required ones, and every secret in
 * here is a hash at rest.
 *
 * Rules that are not negotiable:
 * - `S256` only; `plain` is rejected as `invalid_request`.
 * - codes live 60 s and are single use; a reused code fails with `invalid_grant`.
 * - refresh tokens rotate: presenting one revokes it and returns a fresh pair.
 * - redirect URIs must be https, except loopback http for local MCP clients.
 */

import { createHash, randomBytes, randomUUID } from "node:crypto";

import type { Plan } from "./auth";

export const ACCESS_TOKEN_TTL_MS = 60 * 60 * 1000;
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const AUTH_CODE_TTL_MS = 60 * 1000;
export const AUTHORIZATION_REQUEST_TTL_MS = 10 * 60 * 1000;

const MAX_REDIRECT_URIS = 5;
const MAX_REDIRECT_URI_LENGTH = 2_000;
const MAX_CLIENT_NAME_LENGTH = 80;
const MAX_CLIENTS_PER_IP_PER_HOUR = 10;
const MIN_VERIFIER_LENGTH = 43;
const MAX_VERIFIER_LENGTH = 128;

export const SUPPORTED_SCOPES = ["architect:read", "architect:write"] as const;
export const DEFAULT_SCOPES = ["architect:read", "architect:write"] as const;

/** Protocol-level failure with the status and JSON body OAuth clients expect. */
export class OAuthError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
    this.name = "OAuthError";
  }

  toJSON(): { error: string; error_description: string } {
    return { error: this.code, error_description: this.message };
  }
}

export interface OAuthClientRecord {
  clientId: string;
  clientName: string;
  redirectUris: string[];
  createdAt: string;
  ip: string | null;
}

export interface AuthInfoLike {
  token: string;
  clientId: string;
  scopes: string[];
  expiresAt: number;
  extra: { userId: string; plan: Plan };
}

export interface TokenResponse {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_token: string;
  scope: string;
}

export interface AuthorizationRequestInput {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scopes: string[];
  clientState?: string;
}

export interface GithubConfig {
  clientId: string;
  clientSecret: string;
  authorizeUrl?: string;
  tokenUrl?: string;
  userUrl?: string;
  fetchImpl?: typeof fetch;
}

export interface OAuthServerOptions {
  issuerUrl: string;
  github?: GithubConfig;
  now?: () => number;
  /** Plan lookup; the billing task replaces this with a database read. */
  planForUser?: (userId: string) => Plan;
  maxClientsPerIpPerHour?: number;
}

interface PendingAuthorization {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: string[];
  clientState?: string;
  expiresAt: number;
}

interface StoredCode {
  clientId: string;
  userId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: string[];
  expiresAt: number;
}

interface StoredToken {
  userId: string;
  clientId: string;
  scopes: string[];
  expiresAt: number;
}

export interface OAuthServer {
  readonly issuerUrl: string;
  readonly githubConfigured: boolean;
  protectedResourceMetadata(): Record<string, unknown>;
  authorizationServerMetadata(): Record<string, unknown>;
  registerClient(input: { clientName?: string; redirectUris: unknown; ip?: string }): OAuthClientRecord;
  createAuthorizationRequest(input: AuthorizationRequestInput): { redirectUrl: string };
  handleGithubCallback(input: { code: string; state: string }): Promise<{ redirectUrl: string }>;
  exchangeAuthorizationCode(input: {
    code: string;
    codeVerifier: string;
    clientId: string;
    redirectUri?: string;
  }): TokenResponse;
  exchangeRefreshToken(input: { refreshToken: string; clientId?: string }): TokenResponse;
  verifyAccessToken(token: string): AuthInfoLike | undefined;
  revoke(token: string): boolean;
  readonly clientCount: number;
}

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function pkceChallenge(verifier: string): string {
  return createHash("sha256").update(verifier, "utf8").digest("base64url");
}

function opaqueToken(prefix: string): string {
  return `${prefix}${randomBytes(32).toString("base64url")}`;
}

function isLoopbackHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]" || hostname === "::1";
}

/** https everywhere; plain http only for loopback clients during development. */
export function isAllowedRedirectUri(value: string): boolean {
  if (value.length === 0 || value.length > MAX_REDIRECT_URI_LENGTH) return false;
  if (value.includes("#")) return false; // fragments are not legal in a redirect URI
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol === "https:") return true;
  if (url.protocol === "http:") return isLoopbackHostname(url.hostname);
  return false;
}

function readScopes(value: unknown): string[] {
  const raw = typeof value === "string" ? value.split(/\s+/).filter(Boolean) : [];
  const requested = raw.filter((scope) => (SUPPORTED_SCOPES as readonly string[]).includes(scope));
  return requested.length > 0 ? requested : [...DEFAULT_SCOPES];
}

export function createOAuthServer(options: OAuthServerOptions): OAuthServer {
  const issuerUrl = options.issuerUrl.replace(/\/+$/, "");
  if (!/^https?:\/\//.test(issuerUrl)) throw new Error("OAUTH_ISSUER_URL must be an absolute http(s) URL.");
  const now = options.now ?? Date.now;
  const planForUser = options.planForUser ?? (() => "free" as Plan);
  const maxClientsPerIpPerHour = options.maxClientsPerIpPerHour ?? MAX_CLIENTS_PER_IP_PER_HOUR;
  const github = options.github;

  const clients = new Map<string, OAuthClientRecord>();
  const registrationsByIp = new Map<string, number[]>();
  const pending = new Map<string, PendingAuthorization>();
  const codes = new Map<string, StoredCode>();
  const accessTokens = new Map<string, StoredToken>();
  const refreshTokens = new Map<string, StoredToken>();
  const usersByGithubId = new Map<string, string>();

  const githubAuthorizeUrl = github?.authorizeUrl ?? "https://github.com/login/oauth/authorize";
  const githubTokenUrl = github?.tokenUrl ?? "https://github.com/login/oauth/access_token";
  const githubUserUrl = github?.userUrl ?? "https://api.github.com/user";

  function sweep(): void {
    const at = now();
    for (const [key, value] of pending) if (value.expiresAt <= at) pending.delete(key);
    for (const [key, value] of codes) if (value.expiresAt <= at) codes.delete(key);
    for (const [key, value] of accessTokens) if (value.expiresAt <= at) accessTokens.delete(key);
    for (const [key, value] of refreshTokens) if (value.expiresAt <= at) refreshTokens.delete(key);
  }

  function issueTokens(userId: string, clientId: string, scopes: string[]): TokenResponse {
    sweep();
    const at = now();
    const access = opaqueToken("arch_at_");
    const refresh = opaqueToken("arch_rt_");
    accessTokens.set(sha256(access), { userId, clientId, scopes, expiresAt: at + ACCESS_TOKEN_TTL_MS });
    refreshTokens.set(sha256(refresh), {
      userId,
      clientId,
      scopes,
      expiresAt: at + REFRESH_TOKEN_TTL_MS,
    });
    return {
      access_token: access,
      token_type: "Bearer",
      expires_in: Math.floor(ACCESS_TOKEN_TTL_MS / 1000),
      refresh_token: refresh,
      scope: scopes.join(" "),
    };
  }

  function requireClient(clientId: string): OAuthClientRecord {
    const client = clients.get(clientId);
    if (!client) throw new OAuthError(400, "invalid_client", "Unknown client_id.");
    return client;
  }

  function verifyPkce(verifier: string, challenge: string): void {
    if (verifier.length < MIN_VERIFIER_LENGTH || verifier.length > MAX_VERIFIER_LENGTH) {
      throw new OAuthError(400, "invalid_grant", "code_verifier length must be 43-128 characters.");
    }
    const expected = Buffer.from(challenge, "utf8");
    const actual = Buffer.from(pkceChallenge(verifier), "utf8");
    const equal = expected.length === actual.length && timingSafe(expected, actual);
    if (!equal) throw new OAuthError(400, "invalid_grant", "code_verifier does not match code_challenge.");
  }

  return {
    issuerUrl,

    get githubConfigured() {
      return Boolean(github?.clientId && github?.clientSecret);
    },

    get clientCount() {
      return clients.size;
    },

    protectedResourceMetadata() {
      return {
        resource: issuerUrl,
        authorization_servers: [issuerUrl],
        bearer_methods_supported: ["header"],
        scopes_supported: [...SUPPORTED_SCOPES],
        resource_name: "Architect Studio MCP",
      };
    },

    authorizationServerMetadata() {
      return {
        issuer: issuerUrl,
        authorization_endpoint: `${issuerUrl}/authorize`,
        token_endpoint: `${issuerUrl}/token`,
        registration_endpoint: `${issuerUrl}/register`,
        revocation_endpoint: `${issuerUrl}/revoke`,
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code", "refresh_token"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: ["none"],
        scopes_supported: [...SUPPORTED_SCOPES],
      };
    },

    registerClient(input) {
      const at = now();
      const ip = input.ip ?? "unknown";
      const recent = (registrationsByIp.get(ip) ?? []).filter((stamp) => at - stamp < 60 * 60 * 1000);
      if (recent.length >= maxClientsPerIpPerHour) {
        throw new OAuthError(429, "temporarily_unavailable", "Too many client registrations from this address.");
      }

      const redirectUris = Array.isArray(input.redirectUris) ? input.redirectUris : [];
      if (redirectUris.length === 0 || redirectUris.length > MAX_REDIRECT_URIS) {
        throw new OAuthError(
          400,
          "invalid_redirect_uri",
          `redirect_uris must contain 1-${MAX_REDIRECT_URIS} entries.`,
        );
      }
      for (const uri of redirectUris) {
        if (typeof uri !== "string" || !isAllowedRedirectUri(uri)) {
          throw new OAuthError(
            400,
            "invalid_redirect_uri",
            "Every redirect URI must be https (http is allowed for 127.0.0.1/localhost only).",
          );
        }
      }

      const rawName = typeof input.clientName === "string" ? input.clientName.trim() : "";
      const client: OAuthClientRecord = {
        clientId: `arch_client_${randomBytes(16).toString("base64url")}`,
        clientName: (rawName || "MCP client").slice(0, MAX_CLIENT_NAME_LENGTH),
        redirectUris: redirectUris as string[],
        createdAt: new Date(at).toISOString(),
        ip,
      };
      clients.set(client.clientId, client);
      registrationsByIp.set(ip, [...recent, at]);
      return { ...client };
    },

    createAuthorizationRequest(input) {
      if (!github?.clientId || !github.clientSecret) {
        throw new OAuthError(503, "temporarily_unavailable", "GitHub sign-in is not configured on this server.");
      }
      if (input.codeChallengeMethod !== "S256") {
        throw new OAuthError(400, "invalid_request", "Only code_challenge_method=S256 is supported.");
      }
      if (!/^[A-Za-z0-9_-]{43}$/.test(input.codeChallenge)) {
        throw new OAuthError(400, "invalid_request", "code_challenge must be 43 base64url characters.");
      }
      const client = requireClient(input.clientId);
      if (!client.redirectUris.includes(input.redirectUri)) {
        throw new OAuthError(400, "invalid_request", "redirect_uri is not registered for this client.");
      }

      sweep();
      const state = randomBytes(24).toString("base64url");
      pending.set(state, {
        clientId: client.clientId,
        redirectUri: input.redirectUri,
        codeChallenge: input.codeChallenge,
        scopes: input.scopes.length > 0 ? input.scopes : [...DEFAULT_SCOPES],
        clientState: input.clientState,
        expiresAt: now() + AUTHORIZATION_REQUEST_TTL_MS,
      });

      const url = new URL(githubAuthorizeUrl);
      url.searchParams.set("client_id", github.clientId);
      url.searchParams.set("redirect_uri", `${issuerUrl}/oauth/callback`);
      url.searchParams.set("scope", "read:user user:email");
      url.searchParams.set("state", state);
      return { redirectUrl: url.toString() };
    },

    async handleGithubCallback(input) {
      const record = pending.get(input.state);
      pending.delete(input.state);
      if (!record || record.expiresAt <= now()) {
        throw new OAuthError(400, "invalid_request", "Unknown or expired authorization state.");
      }
      if (!github?.clientId || !github.clientSecret) {
        throw new OAuthError(503, "temporarily_unavailable", "GitHub sign-in is not configured on this server.");
      }
      const fetchImpl = github.fetchImpl ?? fetch;
      const tokenResponse = await fetchImpl(githubTokenUrl, {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/json" },
        body: JSON.stringify({
          client_id: github.clientId,
          client_secret: github.clientSecret,
          code: input.code,
          redirect_uri: `${issuerUrl}/oauth/callback`,
        }),
      });
      if (!tokenResponse.ok) {
        throw new OAuthError(502, "server_error", "GitHub rejected the authorization code exchange.");
      }
      const tokenBody = (await tokenResponse.json()) as { access_token?: string };
      if (!tokenBody.access_token) {
        throw new OAuthError(502, "server_error", "GitHub returned no access token.");
      }
      const userResponse = await fetchImpl(githubUserUrl, {
        headers: {
          accept: "application/vnd.github+json",
          authorization: `Bearer ${tokenBody.access_token}`,
          "user-agent": "architect-studio",
        },
      });
      if (!userResponse.ok) {
        throw new OAuthError(502, "server_error", "GitHub rejected the user lookup.");
      }
      const githubUser = (await userResponse.json()) as { id?: number | string; login?: string };
      const githubId = githubUser.id === undefined ? "" : String(githubUser.id);
      if (!githubId) throw new OAuthError(502, "server_error", "GitHub returned no user id.");

      let userId = usersByGithubId.get(githubId);
      if (!userId) {
        userId = randomUUID();
        usersByGithubId.set(githubId, userId);
      }

      sweep();
      const code = randomBytes(24).toString("base64url");
      codes.set(sha256(code), {
        clientId: record.clientId,
        userId,
        redirectUri: record.redirectUri,
        codeChallenge: record.codeChallenge,
        scopes: record.scopes,
        expiresAt: now() + AUTH_CODE_TTL_MS,
      });

      const redirect = new URL(record.redirectUri);
      redirect.searchParams.set("code", code);
      if (record.clientState) redirect.searchParams.set("state", record.clientState);
      return { redirectUrl: redirect.toString() };
    },

    exchangeAuthorizationCode(input) {
      sweep();
      const key = sha256(input.code);
      const record = codes.get(key);
      // Single use: the code is gone whether or not the exchange succeeds.
      codes.delete(key);
      if (!record) throw new OAuthError(400, "invalid_grant", "Unknown, expired or already used authorization code.");
      if (record.expiresAt <= now()) throw new OAuthError(400, "invalid_grant", "Authorization code expired.");
      if (record.clientId !== input.clientId) {
        throw new OAuthError(400, "invalid_grant", "Authorization code was issued to another client.");
      }
      if (input.redirectUri && input.redirectUri !== record.redirectUri) {
        throw new OAuthError(400, "invalid_grant", "redirect_uri does not match the authorization request.");
      }
      verifyPkce(input.codeVerifier, record.codeChallenge);
      return issueTokens(record.userId, record.clientId, record.scopes);
    },

    exchangeRefreshToken(input) {
      sweep();
      const key = sha256(input.refreshToken);
      const record = refreshTokens.get(key);
      refreshTokens.delete(key);
      if (!record) throw new OAuthError(400, "invalid_grant", "Unknown, expired or already used refresh token.");
      if (record.expiresAt <= now()) throw new OAuthError(400, "invalid_grant", "Refresh token expired.");
      if (input.clientId && input.clientId !== record.clientId) {
        throw new OAuthError(400, "invalid_grant", "Refresh token was issued to another client.");
      }
      return issueTokens(record.userId, record.clientId, record.scopes);
    },

    verifyAccessToken(token) {
      sweep();
      const record = accessTokens.get(sha256(token));
      if (!record || record.expiresAt <= now()) return undefined;
      return {
        token,
        clientId: record.clientId,
        scopes: record.scopes,
        expiresAt: Math.floor(record.expiresAt / 1000),
        extra: { userId: record.userId, plan: planForUser(record.userId) },
      };
    },

    revoke(token) {
      const hash = sha256(token);
      const removedAccess = accessTokens.delete(hash);
      const removedRefresh = refreshTokens.delete(hash);
      return removedAccess || removedRefresh;
    },
  };
}

function timingSafe(a: Buffer, b: Buffer): boolean {
  // Length is checked by the caller, so this only compares equal-length buffers.
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) diff |= a[index] ^ b[index];
  return diff === 0;
}
