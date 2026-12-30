#!/usr/bin/env node
/**
 * Live E2E smoke against the hosted instance (`.github/workflows/live-e2e.yml`).
 *
 * Checks `/api/health`, `/giris`, `/api/docs` and, when `LIVETESTEMAIL` and
 * `LIVETESTPASSWORD` are set, signs in and opens `/workspace`. The canvas smoke
 * runs in an anonymous (guest) context: that canvas is browser-only, so the run
 * leaves no projects, workspaces or other records in the live database.
 *
 * The Render free plan sleeps; every step retries at most three times with an
 * increasing delay and the health check polls for up to 90 s. A failure is
 * never hidden: the run exits 1, and `report.json`, `report.md` and failure
 * screenshots stay in the report directory for the artifact upload.
 *
 * Usage:
 *   LIVETESTEMAIL=... LIVETESTPASSWORD=... node scripts/live-e2e.mjs
 *   LIVE_URL=http://127.0.0.1:3000 node scripts/live-e2e.mjs
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE_URL = (process.env.LIVE_URL || "https://architect-studio.onrender.com").replace(/\/+$/, "");
const REPORT_DIR = process.env.LIVE_E2E_REPORT_DIR || "live-e2e-report";
const EMAIL = process.env.LIVETESTEMAIL || "";
const PASSWORD = process.env.LIVETESTPASSWORD || "";
const HAS_CREDENTIALS = EMAIL.length > 0 && PASSWORD.length > 0;

const MAX_ATTEMPTS = 3;
const RETRY_DELAYS_MS = [10_000, 25_000];
const HEALTH_TIMEOUT_MS = 90_000;
const NAV_TIMEOUT_MS = 45_000;
// Endpoints that would leave persistent records; the run must never call them.
const PERSISTENT_PREFIXES = ["/api/projects", "/api/workspaces", "/api/reverse", "/api/keys", "/api/settings"];

const report = {
  startedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  credentials: HAS_CREDENTIALS ? "present" : "missing (anonymous smoke only)",
  status: "running",
  steps: [],
  screenshots: [],
  pageErrors: [],
  unexpectedWrites: [],
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function slug(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function isPersistentWrite(request) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(request.method())) return false;
  let pathname;
  try {
    pathname = new URL(request.url()).pathname;
  } catch {
    return false;
  }
  return PERSISTENT_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function watchWrites(page) {
  page.on("request", (request) => {
    if (isPersistentWrite(request)) {
      report.unexpectedWrites.push(`${request.method()} ${new URL(request.url()).pathname}`);
    }
  });
}

async function shot(page, name) {
  if (!page) return null;
  const file = join(REPORT_DIR, `${slug(name)}.png`);
  try {
    await page.screenshot({ path: file, fullPage: true });
    report.screenshots.push(file);
    return file;
  } catch {
    return null;
  }
}

async function runStep(name, page, fn) {
  const step = { name, status: "failed", attempts: [] };
  report.steps.push(step);
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const started = Date.now();
    try {
      const detail = await fn(attempt);
      step.attempts.push({ attempt, status: "passed", ms: Date.now() - started, detail: detail ?? null });
      step.status = "passed";
      console.log(`PASS ${name} (attempt ${attempt}, ${Date.now() - started} ms)`);
      return detail;
    } catch (error) {
      const message = error?.message ? error.message.split("\n")[0] : String(error);
      step.attempts.push({ attempt, status: "failed", ms: Date.now() - started, error: message });
      console.log(`FAIL ${name} attempt ${attempt}/${MAX_ATTEMPTS}: ${message}`);
      if (attempt < MAX_ATTEMPTS) {
        await shot(page, `failure-${name}-attempt-${attempt}`);
        await sleep(RETRY_DELAYS_MS[Math.min(attempt - 1, RETRY_DELAYS_MS.length - 1)]);
      }
    }
  }
  const last = step.attempts[step.attempts.length - 1];
  throw new Error(`${name} failed after ${MAX_ATTEMPTS} attempts: ${last?.error ?? "unknown error"}`);
}

async function fetchText(path) {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { accept: "*/*" },
    signal: AbortSignal.timeout(20_000),
  });
  return { status: response.status, contentType: response.headers.get("content-type") || "", body: await response.text() };
}

async function checkHealth() {
  const deadline = Date.now() + HEALTH_TIMEOUT_MS;
  let last = "no answer";
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BASE_URL}/api/health`, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(20_000),
      });
      const text = await response.text();
      if (response.status === 200) {
        let body;
        try {
          body = JSON.parse(text);
        } catch {
          last = "200 with a non-JSON body";
          await sleep(3_000);
          continue;
        }
        if (body?.ok !== true) {
          last = `ok is ${JSON.stringify(body?.ok)}`;
        } else if (typeof body.version !== "string" || body.version.trim() === "") {
          last = "version is empty";
        } else {
          return { status: 200, ok: body.ok, version: body.version };
        }
      } else {
        last = `HTTP ${response.status}`;
      }
    } catch (error) {
      last = error?.message ? error.message.split("\n")[0] : String(error);
    }
    await sleep(3_000);
  }
  throw new Error(`health not ready within ${HEALTH_TIMEOUT_MS / 1000} s: ${last}`);
}

async function visible(locator, label) {
  if (!(await locator.isVisible())) throw new Error(`${label} is not visible`);
}

async function openGiris(page) {
  const response = await page.goto(`${BASE_URL}/giris`, { waitUntil: "domcontentloaded", timeout: NAV_TIMEOUT_MS });
  if (!response || response.status() !== 200) throw new Error(`/giris HTTP ${response?.status() ?? "no response"}`);
  await page.waitForSelector("#auth-form", { state: "visible", timeout: 15_000 });
  await visible(page.locator("#auth-email"), "#auth-email");
  await visible(page.locator("#auth-password"), "#auth-password");
  await visible(page.locator("#auth-submit"), "#auth-submit");
  return { status: 200, form: "#auth-form visible" };
}

async function signIn(page) {
  await openGiris(page);
  await page.fill("#auth-email", EMAIL);
  await page.fill("#auth-password", PASSWORD);
  await page.click("#auth-submit");
  const outcome = await Promise.race([
    page.waitForURL((url) => new URL(url).pathname === "/workspace", { timeout: 30_000 }).then(() => "workspace"),
    page.waitForSelector("#auth-error:not([hidden])", { timeout: 30_000 }).then(() => "error"),
  ]);
  if (outcome === "error") {
    const code = (await page.locator("#auth-error-code").textContent().catch(() => ""))?.trim();
    throw new Error(`sign-in rejected${code ? ` (${code})` : ""}`);
  }
  return { path: new URL(page.url()).pathname };
}

async function checkWorkspace(page, context) {
  await page.waitForSelector("h1", { state: "visible", timeout: 20_000 });
  await page.waitForFunction(
    () => {
      const count = document.getElementById("workspace-count");
      const banner = document.getElementById("workspace-banner");
      const loaded = Boolean(count) && !/yükleniyor/i.test(count.textContent || "");
      const failed = Boolean(banner) && !banner.hidden;
      return loaded || failed;
    },
    undefined,
    { timeout: 20_000 },
  );
  if (await page.locator("#workspace-banner").isVisible()) {
    const text = (await page.locator("#workspace-banner").innerText().catch(() => ""))?.replace(/\s+/g, " ").trim();
    throw new Error(`workspace banner is visible${text ? `: ${text.slice(0, 120)}` : ""}`);
  }
  await visible(page.locator("#library"), "library section");
  const me = await context.request.get(`${BASE_URL}/api/me`, { headers: { accept: "application/json" } });
  if (me.status() !== 200) throw new Error(`/api/me HTTP ${me.status()}`);
  const body = await me.json();
  if (body?.user?.authenticated !== true) throw new Error("/api/me is not authenticated");
  await shot(page, "workspace");
  return { path: new URL(page.url()).pathname, library: true };
}

async function checkDocs() {
  const { status, contentType, body } = await fetchText("/api/docs");
  if (status !== 200) throw new Error(`/api/docs HTTP ${status}`);
  if (!contentType.includes("text/html")) throw new Error(`/api/docs content-type ${contentType || "missing"}`);
  if (!body.includes("/api/health")) throw new Error("/api/docs has no API route table");
  return { status, contentType };
}

async function checkGuestCanvas(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "tr-TR" });
  const page = await context.newPage();
  watchWrites(page);
  try {
    const response = await page.goto(`${BASE_URL}/canvas`, { waitUntil: "domcontentloaded", timeout: NAV_TIMEOUT_MS });
    if (!response || response.status() !== 200) throw new Error(`/canvas HTTP ${response?.status() ?? "no response"}`);
    await page.waitForSelector("#canvas", { state: "visible", timeout: 15_000 });
    await page.waitForSelector("#nodes", { state: "attached", timeout: 15_000 });
    const before = (await page.locator("#zoom-level").textContent())?.trim();
    await page.click("#zoom-in");
    await page.waitForFunction(
      (previous) => (document.getElementById("zoom-level")?.textContent || "").trim() !== previous,
      before,
      { timeout: 5_000 },
    );
    const after = (await page.locator("#zoom-level").textContent())?.trim();
    await shot(page, "canvas-guest");
    return { zoomBefore: before, zoomAfter: after };
  } finally {
    await context.close();
  }
}

async function main() {
  mkdirSync(REPORT_DIR, { recursive: true });
  let browser;
  let page;
  let context;
  try {
    await runStep("health", undefined, () => checkHealth());
    await runStep("docs", undefined, () => checkDocs());

    browser = await chromium.launch({ headless: true });
    context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "tr-TR" });
    page = await context.newPage();
    page.on("pageerror", (error) => report.pageErrors.push(error.message));
    watchWrites(page);

    await runStep("sign-in page", page, () => openGiris(page));

    if (HAS_CREDENTIALS) {
      await runStep("login", page, () => signIn(page));
      await runStep("workspace", page, () => checkWorkspace(page, context));
    } else {
      console.log("SKIP login/workspace: LIVETESTEMAIL and LIVETESTPASSWORD are not both set; anonymous smoke only");
      report.skipped = ["login", "workspace"];
    }

    await runStep("guest canvas smoke", page, () => checkGuestCanvas(browser));

    if (report.unexpectedWrites.length > 0) {
      throw new Error(`unexpected persistent writes: ${report.unexpectedWrites.join(", ")}`);
    }
    report.status = "passed";
  } catch (error) {
    report.status = "failed";
    report.error = error?.message ? error.message.split("\n")[0] : String(error);
    if (page) await shot(page, "failure-final");
    console.error(`FAILED: ${report.error}`);
  } finally {
    if (context) await context.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    report.finishedAt = new Date().toISOString();
    writeFileSync(join(REPORT_DIR, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    const lines = [
      "# Live E2E report",
      "",
      `- Status: **${report.status}**`,
      `- Target: ${report.baseUrl}`,
      `- Credentials: ${report.credentials}`,
      `- Started: ${report.startedAt}`,
      `- Finished: ${report.finishedAt}`,
      ...(report.error ? [`- Error: ${report.error}`] : []),
      "",
      "| Step | Status | Attempts |",
      "| --- | --- | --- |",
      ...report.steps.map((step) => `| ${step.name} | ${step.status} | ${step.attempts.length} |`),
      "",
      ...(report.screenshots.length ? ["Screenshots:", ...report.screenshots.map((file) => `- ${file}`)] : []),
      "",
    ];
    writeFileSync(join(REPORT_DIR, "report.md"), lines.join("\n"));
    console.log(`Report written to ${join(REPORT_DIR, "report.json")}`);
    if (report.status !== "passed") process.exitCode = 1;
  }
}

await main();
