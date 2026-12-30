import { PASSWORD_MIN_LENGTH } from "../accounts";
import { apiKeyCreateSchema } from "../contract";
import { HttpError, clientKey, readFormBody, readJsonBody, sendJson } from "../http";
import { OAuthError } from "../oauth";
import {
  assertCsrf,
  assertScope,
  publicKey,
  requireAuthorizationResponseType,
} from "./shared";
import type { RouteScope } from "./types";

/**
 * Account sign-in/registration, OAuth 2.1 endpoints, personal API keys and the
 * signed guest cookie. Public routes stay ahead of tenant resolution.
 */
export async function handleAuthRoutes(scope: RouteScope): Promise<boolean> {
  const { request, response, pathname, runtime: rt } = scope;
  const {
    accounts,
    sessions,
    authRateLimit,
    guestRateLimit,
    enforceRate,
    authenticator,
    apiKeys,
    authStore,
    oauth,
    guests,
    welcomeOrigin,
  } = rt;
  const { sendMail, sendAccount, redirectTo, authRequired } = scope;

  if (request.method === "POST" && pathname === "/api/auth/register") {
    await enforceRate("auth:" + clientKey(request), authRateLimit);
    const body = await readJsonBody(request);
    const result = await accounts.register({ email: body.email, password: body.password });
    if (!result.ok) {
      if (result.reason === "email_taken") {
        throw new HttpError(409, {
          message: "This email address already has an account.",
          code: "email_taken",
        });
      }
      if (result.reason === "invalid_password") {
        throw new HttpError(400, {
          message: `The password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
          code: "invalid_password",
        });
      }
      throw new HttpError(400, { message: "Enter a valid email address.", code: "invalid_email" });
    }
    // The one message that is tied to an event today: an account was created.
    sendMail({
      template: "welcome",
      to: result.account.email,
      data: {
        name: result.account.email.split("@")[0],
        // Never the request Host header: it is attacker-controlled.
        url: welcomeOrigin(),
      },
    });
    sendAccount(201, result);
    return true;
  }

  if (request.method === "POST" && pathname === "/api/auth/login") {
    await enforceRate("auth:" + clientKey(request), authRateLimit);
    const body = await readJsonBody(request);
    const result = await accounts.login({
      email: body.email,
      password: body.password,
      ip: clientKey(request),
    });
    if (!result.ok) {
      if (result.reason === "rate_limited") {
        throw new HttpError(429, {
          message: "Too many sign-in attempts. Try again later.",
          code: "rate_limited",
          headers: { "Retry-After": "900" },
        });
      }
      // The same answer for an unknown address and a wrong password.
      throw new HttpError(401, { message: "Wrong email or password.", code: "invalid_credentials" });
    }
    sendAccount(200, result);
    return true;
  }

  if (request.method === "POST" && pathname === "/api/auth/logout") {
    const session = await sessions.resolve(request);
    if (session) {
      assertCsrf(request, {
        userId: session.userId,
        kind: "session",
        plan: "free",
        scopes: ["*"],
        csrfToken: session.csrfToken,
      });
    }
    await sessions.revokeRequest(request);
    sendJson(response, 200, { ok: true }, { "Set-Cookie": sessions.clearCookie() });
    return true;
  }

  // Discovery first: an MCP client must find these before it holds a token.
  if (pathname.startsWith("/.well-known/")) {
    if (!oauth) throw authRequired();
    if (request.method !== "GET") {
      throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
    }
    const metadata =
      pathname === "/.well-known/oauth-protected-resource"
        ? oauth.protectedResourceMetadata()
        : pathname === "/.well-known/oauth-authorization-server"
          ? oauth.authorizationServerMetadata()
          : undefined;
    if (!metadata) throw new HttpError(404, { message: "Unknown metadata document", code: "not_found" });
    sendJson(response, 200, metadata);
    return true;
  }

  if (request.method === "POST" && pathname === "/register") {
    if (!oauth) throw authRequired();
    await enforceRate(`register:${clientKey(request)}`);
    const body = await readJsonBody(request);
    const client = await oauth.registerClient({
      clientName: typeof body.client_name === "string" ? body.client_name : undefined,
      redirectUris: body.redirect_uris,
      ip: clientKey(request),
    });
    sendJson(response, 201, {
      client_id: client.clientId,
      client_name: client.clientName,
      redirect_uris: client.redirectUris,
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    });
    return true;
  }

  if (request.method === "GET" && pathname === "/authorize") {
    if (!oauth) throw authRequired();
    const url = new URL(request.url ?? "/authorize", "http://localhost");
    requireAuthorizationResponseType(url.searchParams.get("response_type"));
    const authorization = await oauth.createAuthorizationRequest({
      clientId: url.searchParams.get("client_id") ?? "",
      redirectUri: url.searchParams.get("redirect_uri") ?? "",
      codeChallenge: url.searchParams.get("code_challenge") ?? "",
      codeChallengeMethod: url.searchParams.get("code_challenge_method") ?? "",
      scopes: (url.searchParams.get("scope") ?? "").split(/\s+/).filter(Boolean),
      clientState: url.searchParams.get("state") ?? undefined,
    });
    redirectTo(authorization.redirectUrl);
    return true;
  }

  if (request.method === "GET" && pathname === "/oauth/callback") {
    if (!oauth) throw authRequired();
    const url = new URL(request.url ?? "/oauth/callback", "http://localhost");
    const callback = await oauth.handleGithubCallback({
      code: url.searchParams.get("code") ?? "",
      state: url.searchParams.get("state") ?? "",
    });
    redirectTo(callback.redirectUrl);
    return true;
  }

  if (request.method === "POST" && pathname === "/token") {
    if (!oauth) throw authRequired();
    await enforceRate(`token:${clientKey(request)}`);
    const body = await readFormBody(request);
    const grantType = body.grant_type ?? "";
    const tokens =
      grantType === "authorization_code"
        ? await oauth.exchangeAuthorizationCode({
            code: body.code ?? "",
            codeVerifier: body.code_verifier ?? "",
            clientId: body.client_id ?? "",
            redirectUri: body.redirect_uri,
          })
        : grantType === "refresh_token"
          ? await oauth.exchangeRefreshToken({
              refreshToken: body.refresh_token ?? "",
              clientId: body.client_id,
            })
          : (() => {
              throw new OAuthError(400, "unsupported_grant_type", "Use authorization_code or refresh_token.");
            })();
    sendJson(response, 200, tokens);
    return true;
  }

  if (request.method === "POST" && pathname === "/revoke") {
    if (!oauth) throw authRequired();
    const body = await readFormBody(request);
    await oauth.revoke(body.token ?? "");
    sendJson(response, 200, {});
    return true;
  }

  if (pathname === "/api/keys" || pathname.startsWith("/api/keys/")) {
    const context = await authenticator.resolve(request);
    assertCsrf(request, context);
    if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS") {
      assertScope(context, "architect:write");
    }
    if (request.method === "GET" && pathname === "/api/keys") {
      sendJson(response, 200, { keys: (await apiKeys.list(context.userId)).map(publicKey) });
      return true;
    }
    if (request.method === "POST" && pathname === "/api/keys") {
      await enforceRate(clientKey(request));
      const body = await readJsonBody(request);
      const parsed = apiKeyCreateSchema.safeParse(body);
      if (!parsed.success) {
        throw new HttpError(400, { message: "Invalid API key name", code: "invalid_request" });
      }
      const created = await apiKeys.issue(context.userId, parsed.data.name ?? "");
      const owner = await authStore.getAccount(context.userId);
      if (owner) {
        sendMail({
          template: "key_created",
          to: owner.email,
          data: {
            name: owner.email.split("@")[0],
            keyName: created.key.name || "API key",
            keyPrefix: created.key.prefix,
          },
        });
      }
      // The token is in this response and nowhere else, ever.
      sendJson(response, 201, { token: created.token, key: publicKey(created.key) });
      return true;
    }
    const keyMatch = /^\/api\/keys\/([^/]+)$/.exec(pathname);
    if (request.method === "DELETE" && keyMatch) {
      const keyId = decodeURIComponent(keyMatch[1]);
      // Read the name before the row changes, so the message can name the key.
      const keyName = (await apiKeys.list(context.userId)).find((key) => key.id === keyId)?.name;
      const revoked = await apiKeys.revoke(context.userId, keyId);
      if (!revoked) throw new HttpError(404, { message: "Unknown key", code: "not_found" });
      const owner = await authStore.getAccount(context.userId);
      if (owner) {
        sendMail({
          template: "key_revoked",
          to: owner.email,
          data: { name: owner.email.split("@")[0], keyName: keyName || "API key" },
        });
      }
      sendJson(response, 200, { revoked: true });
      return true;
    }
    throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
  }

  // Anonymous guest identity for the open canvas: a signed cookie, no account.
  // Public on purpose, so the rate limit is the door.
  if (request.method === "POST" && pathname === "/api/guest/session") {
    await enforceRate(`guest:${clientKey(request)}`, guestRateLimit);
    const ensured = guests.ensure(request);
    const headers: Record<string, string> = ensured.cookie ? { "Set-Cookie": ensured.cookie } : {};
    sendJson(response, 200, { guest: { active: true, expiresAt: ensured.guest.expiresAt } }, headers);
    return true;
  }

  return false;
}
