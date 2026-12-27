/**
 * OAuth 2.1 authorization server for MCP clients.
 *
 * Deliberately hand-rolled on `node:crypto` instead of pulling the SDK's
 * `mcpAuthRouter` (Express-only) or an auth framework: this server is a plain
 * `node:http` router, the flows are the four required ones, and every secret in
 * here is a hash at rest.
 *
 * Durable state (clients, issued tokens, the GitHub account -> user mapping)
 * lives behind an `AuthStore`: the in-memory one by default, the Postgres one
 * when `DATABASE_URL` is set, so a restart no longer invalidates every token.
 * Short-lived protocol state (a 10 min authorization request, a 60 s code) stays
 * in memory on purpose — losing it only forces the client to start over.
 *
 * Rules that are not negotiable:
 * - `S256` only; `plain` is rejected as `invalid_request`.
 * - codes live 60 s and are single use; a reused code fails with `invalid_grant`.
 * - refresh tokens rotate: presenting one revokes it and returns a fresh pair.
 * - redirect URIs must be https, except loopback http for local MCP clients.
 */

import { createHash, randomBytes } from "node:crypto";

import { trimTrailingSlashes } from "@architect-studio/core";
import type { AuthClientRecord, AuthStore } from "@architect-studio/db";

import { createMemoryAuthStore } from "./auth-store";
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
/** Expired token rows are swept at most once a minute, not on every issue. */
const PRUNE_INTERVAL_MS = 60 * 1000;
/** Upper bound for the in-process registration throttle bookkeeping. */
export const MAX_TRACKED_REGISTRATION_IPS = 500;
const REGISTRATION_WINDOW_MS = 60 * 60 * 1000;
/** Outbound GitHub calls must fail fast instead of hanging the sign-in. */
export const GITHUB_FETCH_TIMEOUT_MS = 10_000;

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

export type OAuthClientRecord = AuthClientRecord;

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
  /** Durable state; defaults to an in-memory store. */
  store?: AuthStore;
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

export interface OAuthServer {
  readonly issuerUrl: string;
  readonly githubConfigured: boolean;
  protectedResourceMetadata(): Record<string, unknown>;
  authorizationServerMetadata(): Record<string, unknown>;
  registerClient(input: { clientName?: string; redirectUris: unknown; ip?: string }): Promise<OAuthClientRecord>;
  createAuthorizationRequest(input: AuthorizationRequestInput): Promise<{ redirectUrl: string }>;
  handleGithubCallback(input: { code: string; state: string }): Promise<{ redirectUrl: string }>;
  exchangeAuthorizationCode(input: {
    code: string;
    codeVerifier: string;
    clientId: string;
    redirectUri?: string;
  }): Promise<TokenResponse>;
  exchangeRefreshToken(input: { refreshToken: string; clientId?: string }): Promise<TokenResponse>;
  verifyAccessToken(token: string): Promise<AuthInfoLike | undefined>;
  revoke(token: string): Promise<boolean>;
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

export function createOAuthServer(options: OAuthServerOptions): OAuthServer {
  const issuerUrl = trimTrailingSlashes(options.issuerUrl);
  if (!/^https?:\/\//.test(issuerUrl)) throw new Error("OAUTH_ISSUER_URL must be an absolute http(s) URL.");
  const now = options.now ?? Date.now;
  const planForUser = options.planForUser ?? (() => "free" as Plan);
  const maxClientsPerIpPerHour = options.maxClientsPerIpPerHour ?? MAX_CLIENTS_PER_IP_PER_HOUR;
  const github = options.github;
  const store = options.store ?? createMemoryAuthStore();

  // Short-lived protocol state: a restart invalidates it, which is correct.
  const registrationsByIp = new Map<string, number[]>();
  const pending = new Map<string, PendingAuthorization>();
  const codes = new Map<string, StoredCode>();
  let lastPrune = 0;

  const githubAuthorizeUrl = github?.authorizeUrl ?? "https://github.com/login/oauth/authorize";
  const githubTokenUrl = github?.tokenUrl ?? "https://github.com/login/oauth/access_token";
  const githubUserUrl = github?.userUrl ?? "https://api.github.com/user";

  function sweepRegistrations(at: number): void {
    for (const [ip, stamps] of registrationsByIp) {
      const live = stamps.filter((stamp) => at - stamp < REGISTRATION_WINDOW_MS);
      if (live.length === 0) registrationsByIp.delete(ip);
      else if (live.length !== stamps.length) registrationsByIp.set(ip, live);
    }
    while (registrationsByIp.size > MAX_TRACKED_REGISTRATION_IPS) {
      const oldest = registrationsByIp.keys().next();
      if (oldest.done) break;
      registrationsByIp.delete(oldest.value);
    }
  }

  function sweep(): void {
    const at = now();
    for (const [key, value] of pending) if (value.expiresAt <= at) pending.delete(key);
    for (const [key, value] of codes) if (value.expiresAt <= at) codes.delete(key);
    sweepRegistrations(at);
  }

  async function issueTokens(userId: string, clientId: string, scopes: string[]): Promise<TokenResponse> {
    sweep();
    const at = now();
    const access = opaqueToken("arch_at_");
    const refresh = opaqueToken("arch_rt_");
    if (at - lastPrune >= PRUNE_INTERVAL_MS) {
      lastPrune = at;
      await store.pruneOAuthTokens(new Date(at).toISOString());
    }
    // One row per token, so an access token and its refresh token expire on
    // their own schedule and neither can keep the other alive.
    await store.saveOAuthToken({
      tokenHash: sha256(access),
      clientId,
      userId,
      scopes,
      expiresAt: new Date(at + ACCESS_TOKEN_TTL_MS).toISOString(),
      revokedAt: null,
    });
    await store.saveOAuthToken({
      tokenHash: sha256(refresh),
      clientId,
      userId,
      scopes,
      expiresAt: new Date(at + REFRESH_TOKEN_TTL_MS).toISOString(),
      revokedAt: null,
    });
    return {
      access_token: access,
      token_type: "Bearer",
      expires_in: Math.floor(ACCESS_TOKEN_TTL_MS / 1000),
      refresh_token: refresh,
      scope: scopes.join(" "),
    };
  }

  async function requireClient(clientId: string): Promise<OAuthClientRecord> {
    const client = await store.getOAuthClient(clientId);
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

    async registerClient(input) {
      const at = now();
      const ip = input.ip ?? "unknown";
      // The throttle is per process on purpose: it guards a burst, not identity.
      const recent = (registrationsByIp.get(ip) ?? []).filter((stamp) => at - stamp < REGISTRATION_WINDOW_MS);
      sweepRegistrations(at);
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
      await store.saveOAuthClient(client);
      // Re-insert so the map order doubles as recency for the size cap.
      registrationsByIp.delete(ip);
      registrationsByIp.set(ip, [...recent, at]);
      sweepRegistrations(at);
      return { ...client };
    },

    async createAuthorizationRequest(input) {
      if (!github?.clientId || !github.clientSecret) {
        throw new OAuthError(503, "temporarily_unavailable", "GitHub sign-in is not configured on this server.");
      }
      if (input.codeChallengeMethod !== "S256") {
        throw new OAuthError(400, "invalid_request", "Only code_challenge_method=S256 is supported.");
      }
      if (!/^[A-Za-z0-9_-]{43}$/.test(input.codeChallenge)) {
        throw new OAuthError(400, "invalid_request", "code_challenge must be 43 base64url characters.");
      }
      const client = await requireClient(input.clientId);
      if (!client.redirectUris.includes(input.redirectUri)) {
        throw new OAuthError(400, "invalid_request", "redirect_uri is not registered for this client.");
      }
      const requestedScopes = input.scopes.length > 0 ? input.scopes : [...DEFAULT_SCOPES];
      const unsupported = requestedScopes.filter(
        (scope) => !(SUPPORTED_SCOPES as readonly string[]).includes(scope),
      );
      if (unsupported.length > 0) {
        throw new OAuthError(400, "invalid_scope", `Unsupported scope(s): ${unsupported.join(" ")}.`);
      }

      sweep();
      const state = randomBytes(24).toString("base64url");
      pending.set(state, {
        clientId: client.clientId,
        redirectUri: input.redirectUri,
        codeChallenge: input.codeChallenge,
        scopes: requestedScopes,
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
        signal: AbortSignal.timeout(GITHUB_FETCH_TIMEOUT_MS),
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
        signal: AbortSignal.timeout(GITHUB_FETCH_TIMEOUT_MS),
      });
      if (!userResponse.ok) {
        throw new OAuthError(502, "server_error", "GitHub rejected the user lookup.");
      }
      const githubUser = (await userResponse.json()) as { id?: number | string; login?: string };
      const githubId = githubUser.id === undefined ? "" : String(githubUser.id);
      if (!githubId) throw new OAuthError(502, "server_error", "GitHub returned no user id.");

      // The mapping is in the store, so a returning account keeps its tenant.
      const userId = await store.resolveGithubUser({ githubId, githubLogin: githubUser.login });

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

    async exchangeAuthorizationCode(input) {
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

    async exchangeRefreshToken(input) {
      sweep();
      const key = sha256(input.refreshToken);
      const record = await store.getOAuthToken(key);
      // Single use: the refresh token is consumed before any other check.
      if (record) await store.revokeOAuthToken(key, new Date(now()).toISOString());
      if (!record || record.revokedAt) {
        throw new OAuthError(400, "invalid_grant", "Unknown, expired or already used refresh token.");
      }
      if (Date.parse(record.expiresAt) <= now()) {
        throw new OAuthError(400, "invalid_grant", "Refresh token expired.");
      }
      if (input.clientId && input.clientId !== record.clientId) {
        throw new OAuthError(400, "invalid_grant", "Refresh token was issued to another client.");
      }
      return issueTokens(record.userId, record.clientId, record.scopes);
    },

    async verifyAccessToken(token) {
      sweep();
      const record = await store.getOAuthToken(sha256(token));
      if (!record || record.revokedAt || Date.parse(record.expiresAt) <= now()) return undefined;
      return {
        token,
        clientId: record.clientId,
        scopes: record.scopes,
        expiresAt: Math.floor(Date.parse(record.expiresAt) / 1000),
        extra: { userId: record.userId, plan: planForUser(record.userId) },
      };
    },

    revoke(token) {
      return store.revokeOAuthToken(sha256(token), new Date(now()).toISOString());
    },
  };
}

function timingSafe(a: Buffer, b: Buffer): boolean {
  // Length is checked by the caller, so this only compares equal-length buffers.
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) diff |= a[index] ^ b[index];
  return diff === 0;
}
