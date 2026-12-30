import {
  DEFAULT_LOCALE,
  isLocale,
  localeNames,
  messagesFor,
  normalizeLocale,
  type Locale,
} from "@architect-studio/core";

import { renderAuthPage } from "../auth-page";
import { renderCanvasPage } from "../canvas-page";
import { clientKey, sendHtml, sendJson } from "../http";
import { renderPlanPage } from "../plan-page";
import { renderSettingsPage } from "../settings-page";
import {
  MANIFEST_WEBMANIFEST,
  ROBOTS_TXT,
  SITE_ICON_SVG,
  SITEMAP_XML,
} from "../site-assets";
import { renderWorkspacesPage } from "../workspaces-page";
import { parseCookies } from "../sessions";
import type { RouteScope } from "./types";

/** Public site assets, locale catalog, app screens and the root redirect. */
export async function handleStaticRoutes(scope: RouteScope): Promise<boolean> {
  const { request, response, pathname, runtime: rt } = scope;
  const { enforceRate, guestRateLimit, guests, sessions, authenticator, authStore, issuerUrl } = rt;

  // Public site assets: icon, manifest, robots and sitemap. Served before
  // auth so crawlers and browsers get them without an account.
  const siteAsset =
    request.method === "GET"
      ? pathname === "/favicon.ico"
        ? { body: SITE_ICON_SVG, type: "image/svg+xml; charset=utf-8", cache: "public, max-age=86400" }
        : pathname === "/manifest.webmanifest"
          ? { body: MANIFEST_WEBMANIFEST, type: "application/manifest+json; charset=utf-8", cache: "public, max-age=3600" }
          : pathname === "/robots.txt"
            ? { body: ROBOTS_TXT, type: "text/plain; charset=utf-8", cache: "public, max-age=3600" }
            : pathname === "/sitemap.xml"
              ? { body: SITEMAP_XML, type: "application/xml; charset=utf-8", cache: "public, max-age=3600" }
              : null
      : null;
  if (siteAsset) {
    response.writeHead(200, {
      "Content-Type": siteAsset.type,
      "Content-Length": String(Buffer.byteLength(siteAsset.body)),
      "Cache-Control": siteAsset.cache,
    });
    response.end(siteAsset.body);
    return true;
  }

  if (request.method === "GET" && request.url?.startsWith("/api/i18n")) {
    await enforceRate(clientKey(request));
    const url = new URL(request.url, "http://localhost");
    const requestedParam = url.searchParams.get("locale");
    let savedLocale: string | undefined;
    const cookieLocale = parseCookies(request.headers.cookie).get("arch_locale");
    if (isLocale(cookieLocale)) savedLocale = cookieLocale;
    if (!requestedParam && !savedLocale) {
      // Only a browser session carries a saved account locale; without its
      // cookie there is nothing to resolve and no store read to make.
      const hasSessionCookie = parseCookies(request.headers.cookie).has(sessions.cookieName);
      if (hasSessionCookie) {
        try {
          const ctx = await authenticator.resolve(request);
          savedLocale = (await authStore.getAccount(ctx.userId))?.locale ?? undefined;
        } catch {
          savedLocale = undefined;
        }
      }
    }
    const requested = isLocale(requestedParam)
      ? requestedParam
      : isLocale(savedLocale)
        ? savedLocale
        : normalizeLocale(requestedParam ?? request.headers["accept-language"], DEFAULT_LOCALE);
    sendJson(response, 200, {
      locale: requested,
      defaultLocale: DEFAULT_LOCALE,
      locales: localeNames(),
      messages: messagesFor(requested),
    });
    return true;
  }

  // The app screens (FRONTEND.md §2, §6). Every page is static; every
  // read and write it makes goes through the API routes above.
  if (request.method === "GET") {
    const pagePath =
      pathname === "/giris" ||
      pathname === "/workspace" ||
      pathname === "/hesap/plan" ||
      pathname === "/hesap/ayarlar" ||
      pathname === "/canvas" ||
      pathname.startsWith("/workspace/");
    if (pagePath) {
      await enforceRate(`page:${clientKey(request)}`, guestRateLimit);
      let savedLocale: string | undefined;
      let signedIn = false;
      const cookies = parseCookies(request.headers.cookie);
      // No session cookie means no session lookup and no account read.
      if (cookies.has(sessions.cookieName)) {
        try {
          const ctx = await authenticator.resolve(request);
          signedIn = true;
          savedLocale = (await authStore.getAccount(ctx.userId))?.locale ?? undefined;
        } catch {
          signedIn = false;
          savedLocale = undefined;
        }
      }
      const cookieLocale = cookies.get("arch_locale");
      const pageLocale: Locale = isLocale(savedLocale)
        ? savedLocale
        : isLocale(cookieLocale)
          ? cookieLocale
          : normalizeLocale(request.headers["accept-language"], "tr");
      if (pathname === "/giris") {
        sendHtml(response, 200, renderAuthPage(pageLocale));
        return true;
      }
      if (pathname === "/workspace") {
        sendHtml(response, 200, renderWorkspacesPage(pageLocale));
        return true;
      }
      if (pathname === "/hesap/plan") {
        sendHtml(response, 200, renderPlanPage(pageLocale));
        return true;
      }
      if (pathname === "/hesap/ayarlar") {
        sendHtml(response, 200, renderSettingsPage(pageLocale));
        return true;
      }
      // The open canvas: a visitor without an account gets a guest cookie and
      // a browser-only canvas. Signed-in users keep the normal save flow.
      let guest = false;
      if (!signedIn && issuerUrl) {
        await enforceRate(`guest:${clientKey(request)}`, guestRateLimit);
        const ensured = guests.ensure(request);
        if (ensured.cookie) response.setHeader("Set-Cookie", ensured.cookie);
        guest = true;
      }
      sendHtml(response, 200, renderCanvasPage(pageLocale, { guest }));
      return true;
    }
  }

  // A browser that opens the bare host lands on a page, not on the API
  // route list. `/api/*` keeps its JSON answers.
  if (request.method === "GET" && request.url === "/") {
    scope.redirectTo("/giris");
    return true;
  }

  return false;
}
