// @vitest-environment node
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createMemoryAuthStore } from "../src/auth-store";
import { createServer } from "../src/server";

/**
 * 390px mobile and accessibility pass with a real Chromium through Playwright.
 *
 * The repo has no Playwright dependency (the "no new libraries" rule), so this
 * suite runs when `playwright` or `playwright-core` is resolvable and skips
 * otherwise. Locally, any installed copy on the module path is enough; CI
 * skips this file and the JSDOM suites stay the default gate.
 */

interface Chromium {
  launch(options: Record<string, unknown>): Promise<Browser>;
}

interface Page {
  goto(url: string, options?: Record<string, unknown>): Promise<unknown>;
  waitForTimeout(ms: number): Promise<void>;
  evaluate<T>(fn: () => T): Promise<T>;
  evaluate<T, A>(fn: (arg: A) => T, arg: A): Promise<T>;
  keyboard: { press(key: string): Promise<void> };
  close(): Promise<void>;
}

interface Browser {
  newContext(options: Record<string, unknown>): Promise<BrowserContext>;
  close(): Promise<void>;
}

interface BrowserContext {
  newPage(): Promise<Page>;
  close(): Promise<void>;
}

async function loadChromium(): Promise<Chromium | undefined> {
  for (const name of ["playwright", "playwright-core"]) {
    try {
      const mod = (await import(/* @vite-ignore */ name)) as { chromium?: Chromium };
      if (mod.chromium) return mod.chromium;
    } catch {
      // Not installed; try the next name.
    }
  }
  return undefined;
}

function launchOptions(): Record<string, unknown> {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH?.trim();
  return { headless: true, ...(executablePath ? { executablePath } : {}) };
}

interface Probe {
  scrollWidth: number;
  clientWidth: number;
  smallTargets: string[];
  unnamedFields: string[];
}

/** Runs in the page: overflow, touch targets and form names. */
function probe(): Probe {
  const smallTargets: string[] = [];
  const unnamedFields: string[] = [];
  const controls = document.querySelectorAll<HTMLElement>(
    'button, a[href], input, select, textarea, [tabindex="0"]',
  );
  for (const el of controls) {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    if (el.closest("[hidden]")) continue;
    if (getComputedStyle(el).visibility === "hidden") continue;
    if (rect.height < 44 || rect.width < 44) {
      smallTargets.push(`${el.tagName.toLowerCase()}#${el.id}: ${Math.round(rect.width)}x${Math.round(rect.height)}`);
    }
  }
  for (const el of document.querySelectorAll<HTMLElement>("input, select, textarea")) {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const labelled =
      Boolean(el.getAttribute("aria-label")) ||
      Boolean(el.getAttribute("aria-labelledby")) ||
      (Boolean(el.id) && Boolean(document.querySelector(`label[for="${el.id}"]`))) ||
      Boolean(el.closest("label"));
    if (!labelled) unnamedFields.push(`${el.tagName.toLowerCase()}#${el.id}`);
  }
  return {
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    smallTargets,
    unnamedFields,
  };
}

async function checkFocusRing(page: Page): Promise<boolean> {
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press("Tab");
    const ring = await page.evaluate(() => {
      const active = document.activeElement as HTMLElement | null;
      if (!active || active === document.body) return false;
      const style = getComputedStyle(active);
      return style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) >= 2;
    });
    if (ring) return true;
  }
  return false;
}

describe("390px screens with Playwright", () => {
  let chromium: Chromium | undefined;
  let local: Server;
  let hosted: Server;
  let localUrl = "";
  let hostedUrl = "";

  beforeAll(async () => {
    chromium = await loadChromium();
    local = createServer({ rateLimitPerMinute: 0 });
    await new Promise<void>((resolve) => local.listen(0, "127.0.0.1", () => resolve()));
    localUrl = `http://127.0.0.1:${(local.address() as AddressInfo).port}`;

    hosted = createServer({
      rateLimitPerMinute: 0,
      auth: { issuerUrl: "http://127.0.0.1:4010", store: createMemoryAuthStore(), sessionSecret: "mobile-test-secret" },
    });
    await new Promise<void>((resolve) => hosted.listen(0, "127.0.0.1", () => resolve()));
    hostedUrl = `http://127.0.0.1:${(hosted.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    for (const server of [local, hosted]) {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    }
  });

  it("keeps screens free of horizontal scroll, with 44px targets and named fields", async (context) => {
    if (!chromium) {
      context.skip();
      return;
    }
    const browser = await chromium.launch(launchOptions());
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: "tr-TR",
    });
    try {
      const screens: Array<{ path: string; base: string }> = [
        { path: "/giris", base: hostedUrl },
        { path: "/canvas", base: hostedUrl },
        { path: "/workspace", base: localUrl },
      ];
      for (const screen of screens) {
        const page = await ctx.newPage();
        await page.goto(`${screen.base}${screen.path}`, { waitUntil: "networkidle", timeout: 60_000 });
        await page.waitForTimeout(1_000);
        if (screen.path === "/canvas") {
          // A guest adds two nodes: the cards must stay inside the canvas column.
          await page.evaluate(() => {
            document.querySelectorAll<HTMLButtonElement>(".palette-row")[0]?.click();
            document.querySelectorAll<HTMLButtonElement>(".palette-row")[1]?.click();
          });
        }
        const result = await page.evaluate(probe);
        expect(result.scrollWidth, `${screen.path} scroll width`).toBeLessThanOrEqual(390);
        expect(result.clientWidth, `${screen.path} client width`).toBe(390);
        expect(result.unnamedFields, `${screen.path} unlabeled fields`).toEqual([]);
        expect(result.smallTargets, `${screen.path} small touch targets`).toEqual([]);
        expect(await checkFocusRing(page), `${screen.path} focus ring`).toBe(true);
        await page.close();
      }

      // The workspace library and its filter pills fit 390px in every filter state.
      const libraryPage = await ctx.newPage();
      await libraryPage.goto(`${localUrl}/workspace`, { waitUntil: "networkidle", timeout: 60_000 });
      await libraryPage.waitForTimeout(800);
      for (const filter of ["all", "pattern", "technology", "data"]) {
        const fit = await libraryPage.evaluate((active: string) => {
          const button = document.querySelector<HTMLButtonElement>(`[data-library-filter="${active}"]`);
          button?.click();
          const tabs = document.getElementById("library-tabs");
          const library = document.getElementById("library");
          const cards = [...document.querySelectorAll<HTMLElement>(".library-card")].filter((card) => !card.hidden);
          const rights = cards.map((card) => card.getBoundingClientRect().right);
          return {
            scrollWidth: document.documentElement.scrollWidth,
            tabsScroll: tabs ? tabs.scrollWidth - tabs.clientWidth : 0,
            libraryRight: library ? library.getBoundingClientRect().right : 0,
            cardRight: rights.length ? Math.max(...rights) : 0,
            shown: cards.length,
          };
        }, filter);
        expect(fit.scrollWidth, `${filter} page scroll width`).toBeLessThanOrEqual(390);
        expect(fit.tabsScroll, `${filter} filter tabs overflow`).toBeLessThanOrEqual(1);
        expect(fit.libraryRight, `${filter} library right`).toBeLessThanOrEqual(390);
        expect(fit.cardRight, `${filter} card right`).toBeLessThanOrEqual(390);
        expect(fit.shown, `${filter} card count`).toBeGreaterThan(0);
      }
      await libraryPage.close();

      // Guest canvas shows its sign-in banner.
      const guest = await ctx.newPage();
      await guest.goto(`${hostedUrl}/canvas`, { waitUntil: "networkidle", timeout: 60_000 });
      await guest.waitForTimeout(800);
      const guestState = await guest.evaluate(() => ({
        banner: !document.getElementById("guest-bar")?.hidden,
        text: document.getElementById("guest-bar")?.textContent ?? "",
        href: document.getElementById("guest-bar")?.querySelector("a")?.getAttribute("href"),
      }));
      expect(guestState.banner).toBe(true);
      expect(guestState.text).toContain("Misafir modundasın");
      expect(guestState.href).toBe("/giris");
      await guest.close();
    } finally {
      await ctx.close();
      await browser.close();
    }
  }, 120_000);

  it("honours prefers-reduced-motion", async (context) => {
    if (!chromium) {
      context.skip();
      return;
    }
    const browser = await chromium.launch(launchOptions());
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
      locale: "tr-TR",
    });
    try {
      const page = await ctx.newPage();
      await page.goto(`${hostedUrl}/canvas`, { waitUntil: "networkidle", timeout: 60_000 });
      await page.waitForTimeout(600);
      const durations = await page.evaluate(() => {
        const button = document.getElementById("generate");
        const row = document.querySelector<HTMLElement>(".palette-row");
        return {
          buttonTransition: button ? getComputedStyle(button).transitionDuration : "",
          paletteTransition: row ? getComputedStyle(row).transitionDuration : "",
        };
      });
      const nearZero = (value: string) => /^0(\.0+)?(ms|s)/.test(value.trim().split(",")[0] ?? "");
      expect(nearZero(durations.buttonTransition)).toBe(true);
      expect(nearZero(durations.paletteTransition)).toBe(true);
      await page.close();
    } finally {
      await ctx.close();
      await browser.close();
    }
  }, 60_000);
});
