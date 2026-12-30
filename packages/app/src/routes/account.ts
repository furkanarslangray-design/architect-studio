import { isLocale } from "@architect-studio/core";
import { periodEnd, periodStart } from "@architect-studio/billing";

import { MAX_DEVICE_ID_LENGTH, TRIAL_DAYS } from "../billing";
import { normalizeEmail } from "../accounts";
import { profileUpdateSchema } from "../contract";
import { HttpError, clientKey, readJsonBody, sendJson } from "../http";
import { parseCookies } from "../sessions";
import type { RouteScope } from "./types";

/**
 * Signed-in account surface: profile, session management, `/api/me`, credits,
 * quota summary and the card-less trial. Authentication and CSRF already ran
 * before this handler is called.
 */
export async function handleAccountRoutes(scope: RouteScope): Promise<boolean> {
  const { request, response, pathname, context, runtime: rt } = scope;
  const { billing, authStore, sessions, enforceRate } = rt;

  if (pathname === "/api/settings/profile") {
    if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
    const cookieLocale = parseCookies(request.headers.cookie).get("arch_locale");
    const localeCookieHeader = (locale: string) =>
      `arch_locale=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
    if (request.method === "GET") {
      const plan = await billing.planFor(context.userId, context.plan);
      const account = await authStore.getAccount(context.userId);
      const savedLocale = isLocale(account?.locale) ? account.locale : isLocale(cookieLocale) ? cookieLocale : undefined;
      sendJson(response, 200, {
        profile: {
          id: context.userId,
          name: account?.name ?? null,
          email: account?.email ?? null,
          plan,
          ...(savedLocale ? { locale: savedLocale } : {}),
        },
      });
      return true;
    }
    if (request.method === "PATCH") {
      await enforceRate(clientKey(request));
      const body = await readJsonBody(request);
      const parsed = profileUpdateSchema.safeParse(body);
      if (!parsed.success) {
        throw new HttpError(400, { message: "Invalid profile update", code: "invalid_profile" });
      }
      const update: { name?: string | null; email?: string; locale?: string } = {};
      if (parsed.data.name !== undefined) update.name = parsed.data.name;
      if (parsed.data.email !== undefined) {
        const email = normalizeEmail(parsed.data.email);
        if (!email) {
          throw new HttpError(400, { message: "Enter a valid email address.", code: "invalid_email" });
        }
        update.email = email;
      }
      if (parsed.data.locale !== undefined) update.locale = parsed.data.locale;
      const result = await authStore.updateAccount(context.userId, update);
      if (!result.ok) {
        // Local mode has no account row: the language choice still sticks
        // through the locale cookie, while other profile fields stay 404.
        if (result.reason === "not_found" && update.locale && update.name === undefined && update.email === undefined) {
          const plan = await billing.planFor(context.userId, context.plan);
          sendJson(
            response,
            200,
            {
              profile: {
                id: context.userId,
                name: null,
                email: null,
                plan,
                locale: update.locale,
              },
            },
            { "Set-Cookie": localeCookieHeader(update.locale) },
          );
          return true;
        }
        if (result.reason === "email_taken") {
          throw new HttpError(409, {
            message: "This email address already has an account.",
            code: "email_taken",
          });
        }
        throw new HttpError(404, { message: "Profile not found", code: "not_found" });
      }
      const plan = await billing.planFor(context.userId, context.plan);
      const headers: Record<string, string> = {};
      if (update.locale) headers["Set-Cookie"] = localeCookieHeader(update.locale);
      sendJson(
        response,
        200,
        {
          profile: {
            id: result.account.id,
            name: result.account.name,
            email: result.account.email,
            plan,
            ...(isLocale(result.account.locale) ? { locale: result.account.locale } : {}),
          },
        },
        headers,
      );
      return true;
    }
    throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
  }

  if (pathname === "/api/settings/sessions") {
    if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
    if (request.method === "GET") {
      const records = await authStore.listSessions(context.userId);
      sendJson(response, 200, {
        sessions: records.map((record) => ({
          id: record.id,
          createdAt: record.createdAt,
          expiresAt: record.expiresAt,
          revokedAt: record.revokedAt,
          current: context.sessionId === record.id,
        })),
      });
      return true;
    }
    throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
  }

  if (pathname === "/api/settings/sessions/revoke-others") {
    if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
    if (request.method !== "POST") {
      throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
    }
    await enforceRate(clientKey(request));
    const revoked = await authStore.revokeAllUserSessions(
      context.userId,
      context.sessionId,
      new Date().toISOString(),
    );
    sendJson(response, 200, { revoked });
    return true;
  }

  const sessionMatch = /^\/api\/settings\/sessions\/([^/]+)$/.exec(pathname);
  if (sessionMatch) {
    if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
    if (request.method !== "DELETE") {
      throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
    }
    await enforceRate(clientKey(request));
    const sessionId = decodeURIComponent(sessionMatch[1]);
    const revoked = await authStore.revokeUserSession(
      context.userId,
      sessionId,
      new Date().toISOString(),
    );
    if (!revoked) throw new HttpError(404, { message: "Unknown session", code: "not_found" });
    const headers: Record<string, string> =
      context.sessionId === sessionId ? { "Set-Cookie": sessions.clearCookie() } : {};
    sendJson(response, 200, { revoked: true, sessionId }, headers);
    return true;
  }

  if (pathname === "/api/me" && request.method === "GET") {
    if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
    const plan = await billing.planFor(context.userId, context.plan);
    const trial = await billing.trial(context.userId);
    const account = await authStore.getAccount(context.userId);
    const endsAt = trial?.endsAt ?? null;
    sendJson(response, 200, {
      user: {
        id: context.userId,
        plan,
        // Present only for an account that signed in with an email; the local
        // single user and an API key have no address of their own.
        email: account?.email ?? null,
        authenticated: context.kind === "session",
      },
      // The value the browser echoes in `X-CSRF-Token` on writes.
      ...(context.csrfToken ? { csrfToken: context.csrfToken } : {}),
      // `active` is computed from the stored end, so a trial that ran out
      // while the process kept running still reads as over immediately.
      trial: { endsAt, active: endsAt ? Date.parse(endsAt) > billing.now() : false },
      quotas: billing.quotas(plan),
    });
    return true;
  }

  if (pathname === "/api/credits" && request.method === "GET") {
    if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
    sendJson(response, 200, { balance: await billing.credits(context.userId) });
    return true;
  }

  if (pathname === "/api/quota" && request.method === "GET") {
    if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
    const plan = await billing.planFor(context.userId, context.plan);
    const limits = billing.quotas(plan);
    const nowMs = billing.now();
    const start = periodStart(nowMs);
    const resetsAt = periodEnd(nowMs).toISOString();
    const daySince = new Date(nowMs - 24 * 60 * 60 * 1000);
    const weekSince = new Date(nowMs - 7 * 24 * 60 * 60 * 1000);
    const actions = [
      ["generate", "architect_generate"],
      ["chat", "architect_chat"],
      ["reverse", "architect_reverse_engineer"],
      ["sandbox", "architect_sandbox"],
    ] as const;
    const quota = {} as Record<
      (typeof actions)[number][0],
      { limit: number; used: number; remaining: number }
    >;
    let dailyUsed = 0;
    let weeklyUsed = 0;
    const tools = actions.map(([, tool]) => tool);
    // Three grouped counts instead of twelve round trips (4 actions x 3 windows).
    const [periodCounts, dayCounts, weekCounts] = await Promise.all([
      billing.countUsageByTool(context.userId, tools, start),
      billing.countUsageByTool(context.userId, tools, daySince),
      billing.countUsageByTool(context.userId, tools, weekSince),
    ]);
    for (const [action, tool] of actions) {
      const limit = limits[action];
      const used = periodCounts[tool] ?? 0;
      quota[action] = { limit, used, remaining: Math.max(0, limit - used) };
      dailyUsed += dayCounts[tool] ?? 0;
      weeklyUsed += weekCounts[tool] ?? 0;
    }
    const balance = await billing.credits(context.userId);
    sendJson(response, 200, {
      plan,
      period: { start: start.toISOString(), end: resetsAt },
      resetsAt,
      quota,
      credits: { balance },
      usage: {
        daily: { used: dailyUsed, since: daySince.toISOString() },
        weekly: { used: weeklyUsed, since: weekSince.toISOString() },
      },
    });
    return true;
  }

  if (pathname === "/api/trial" && request.method === "POST") {
    if (!context) throw new HttpError(401, { message: "Unauthorized", code: "unauthorized" });
    await enforceRate(clientKey(request));
    const body = await readJsonBody(request);
    const email = typeof body.email === "string" ? body.email.trim() : undefined;
    // Client-chosen fingerprint: hashed with the pepper-derived salt before
    // it is stored, and never echoed back or logged.
    const deviceId = typeof body.deviceId === "string" ? body.deviceId.trim() : "";
    if (deviceId.length > MAX_DEVICE_ID_LENGTH) {
      throw new HttpError(400, { message: "Invalid device id", code: "invalid_device" });
    }
    const started = await billing.startTrial(context.userId, email, deviceId || null);
    if (!started.ok) {
      sendJson(response, started.reason === "unknown_user" ? 404 : 409, {
        code:
          started.reason === "unknown_user"
            ? "not_found"
            : started.reason === "device_used"
              ? "device_used"
              : "trial_unavailable",
        reason: started.reason,
        message:
          started.reason === "email_used"
            ? "This email address has already used its trial."
            : started.reason === "device_used"
              ? "This device has already used its trial."
              : started.reason === "already_used"
                ? "This account has already used its trial."
                : "Unknown account.",
      });
      return true;
    }
    sendJson(response, 201, { plan: "pro", trial: { endsAt: started.endsAt, active: true, days: TRIAL_DAYS } });
    return true;
  }

  return false;
}
