/**
 * One place that turns a request into an `AuthContext`.
 *
 * Two credential shapes share one header:
 * - `arch_live_…` is a personal API key, verified by hash against the registry.
 * - anything else is an OAuth 2.1 access token from `oauth.ts`.
 *
 * Without `OAUTH_ISSUER_URL` there is no remote deployment to authenticate
 * against, so every request resolves to the local user. That constant is the
 * only compatibility seam: route handlers never ask whether auth is enabled.
 */

import type { IncomingMessage } from "node:http";

import { trimTrailingSlashes } from "@architect-studio/core";

import type { Plan as DbPlan } from "@architect-studio/db";

import type { ApiKeyRegistry } from "./api-keys";
import { HttpError } from "./http";
import type { OAuthServer } from "./oauth";
import { parseCookies, type SessionService } from "./sessions";

/** Plans come from `db`, so auth, billing and the webhook table cannot drift. */
export type Plan = DbPlan;

/** Single tenant used by the CLI, `pnpm dev` and the existing test suite. */
export const LOCAL_USER_ID = "local-user";
/**
 * `users.id` is a uuid in the hosted schema, so the same local user needs a
 * fixed one there. Nothing written by sqlite mode carries this id.
 */
export const LOCAL_USER_UUID = "00000000-0000-4000-8000-000000000001";

/**
 * Tenant key for the Postgres project store.
 *
 * `projects.user_id` is a `uuid` referencing `users.id`, while the local
 * single-user mode is the string `local-user`. This is the **only** place that
 * translates between them, and the mapping is one-way and narrow on purpose:
 *
 * - a signed-in subject (a uuid minted for a GitHub account) passes through
 *   untouched, so a mapping can never merge two real accounts;
 * - only `LOCAL_USER_ID` itself maps, and only callers that are about to write
 *   to Postgres may call this — sqlite keeps the string id, and nothing outside
 *   the hosted project store should persist `LOCAL_USER_UUID`.
 *
 * In other words: a local deployment gains a fixed hosted identity, never the
 * other way round.
 */
export function postgresTenantId(userId: string): string {
  return userId === LOCAL_USER_ID ? LOCAL_USER_UUID : userId;
}
const MAX_TOKEN_LENGTH = 4_096;

export interface AuthContext {
  userId: string;
  kind: "oauth" | "api_key" | "session";
  plan: Plan;
  scopes: string[];
  /** Present only when the user granted repository scope (Task 7 clones). */
  githubToken?: string;
  /** Set for a browser session: the value the client echoes in `X-CSRF-Token`. */
  csrfToken?: string;
}

export interface Authenticator {
  readonly localMode: boolean;
  /** Value for `WWW-Authenticate`, or null in local mode. */
  readonly challenge: string | null;
  resolve(request: Pick<IncomingMessage, "headers">): Promise<AuthContext>;
}

export interface AuthenticatorOptions {
  issuerUrl?: string;
  apiKeys: ApiKeyRegistry;
  oauth?: OAuthServer;
  /** Browser sessions; absent only for an embedding that does not use them. */
  sessions?: SessionService;
  localUserId?: string;
  localPlan?: Plan;
}

export function createAuthenticator(options: AuthenticatorOptions): Authenticator {
  const issuerUrl = options.issuerUrl ? trimTrailingSlashes(options.issuerUrl) : undefined;
  const localUserId = options.localUserId ?? LOCAL_USER_ID;
  const challenge = issuerUrl
    ? `Bearer resource_metadata="${issuerUrl}/.well-known/oauth-protected-resource"`
    : null;

  const unauthorized = () =>
    new HttpError(401, {
      message: "Unauthorized",
      code: "unauthorized",
      headers: challenge ? { "WWW-Authenticate": challenge } : {},
    });

  return {
    localMode: !issuerUrl,
    challenge,

    async resolve(request) {
      const header = request.headers.authorization;
      // In local mode there is no remote identity to authenticate against, so a
      // header is ignored rather than trusted: that keeps `pnpm dev` and the
      // offline suite byte-for-byte the same, junk token included.
      if (issuerUrl && header) {
        const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
        if (!match) throw unauthorized();

        const token = match[1];
        if (token.length > MAX_TOKEN_LENGTH) throw unauthorized();

        // Both verifiers see the token, and the branch is on a verification
        // result, never on the token's own text: a header value can never choose
        // which check runs, so neither path can be skipped. An `arch_live_` key
        // that does not verify falls through and is refused like any other
        // unknown token.
        const verified = await options.apiKeys.verify(token);
        if (verified) {
          return {
            userId: verified.userId,
            kind: "api_key",
            plan: verified.plan,
            scopes: ["architect:read", "architect:write"],
          };
        }

        const info = await options.oauth?.verifyAccessToken(token);
        if (!info) throw unauthorized();
        const { userId, plan } = info.extra;
        return { userId, kind: "oauth", plan, scopes: info.scopes };
      }

      // A browser session is the second credential, and only when no bearer
      // token was sent. A cookie that is present but expired is a 401: falling
      // back to the local user would silently turn a signed-out visitor into
      // the owner of every local row.
      const sessions = options.sessions;
      const cookieHeader = request.headers.cookie;
      const hasSessionCookie = Boolean(
        sessions && parseCookies(Array.isArray(cookieHeader) ? cookieHeader[0] : cookieHeader).has(sessions.cookieName),
      );
      if (sessions && hasSessionCookie) {
        const session = await sessions.resolve(request);
        if (!session) {
          throw new HttpError(401, {
            message: "Session expired",
            code: "session_expired",
            headers: challenge ? { "WWW-Authenticate": challenge } : {},
          });
        }
        return {
          userId: session.userId,
          kind: "session",
          // The plan is resolved per request by `billing.planFor`; the fallback
          // here is the plan of an account that never bought anything.
          plan: "free",
          scopes: ["*"],
          csrfToken: session.csrfToken,
        };
      }

      if (!issuerUrl) {
        return {
          userId: localUserId,
          kind: "oauth",
          plan: options.localPlan ?? "pro",
          scopes: ["*"],
        };
      }

      throw unauthorized();
    },
  };
}
