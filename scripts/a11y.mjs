#!/usr/bin/env node
/**
 * Local accessibility scan with Playwright (Chromium) and axe-core.
 *
 * Starts the app on 127.0.0.1, visits /giris, /workspace and /canvas, runs axe
 * WCAG 2.1 A/AA rules plus a keyboard focus check, prints violations sorted by
 * file, severity and rule, and exits 1 when a serious or critical issue exists.
 *
 * Usage: pnpm a11y [--url=http://127.0.0.1:3000] [--json]
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const axePath = require.resolve("axe-core/axe.min.js");
const tsxBin = join(process.cwd(), "node_modules", ".bin", "tsx");

const args = process.argv.slice(2);
const json = args.includes("--json");
const urlArg = args.find((arg) => arg.startsWith("--url="));
const port = Number(args.find((arg) => arg.startsWith("--port="))?.split("=")[1] ?? 3417);
const baseUrl = urlArg ? urlArg.slice(6).replace(/\/$/, "") : `http://127.0.0.1:${port}`;
const routes = ["/giris", "/workspace", "/canvas"];
const severityRank = { critical: 0, serious: 1, moderate: 2, minor: 3 };

function findChromium() {
  if (process.env.PLAYWRIGHT_CHROMIUM_PATH) return process.env.PLAYWRIGHT_CHROMIUM_PATH;
  const expected = chromium.executablePath();
  if (expected && existsSync(expected)) return undefined;
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH || join(process.env.HOME ?? "", ".cache", "ms-playwright");
  if (!existsSync(cache)) return undefined;
  for (const dir of readdirSync(cache).filter((name) => name.startsWith("chromium-")).sort().reverse()) {
    for (const rel of ["chrome-linux64/chrome", "chrome-linux/chrome"]) {
      const candidate = join(cache, dir, rel);
      if (existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

async function waitForHealth(timeoutMs = 60_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return true;
    } catch {
      // Server still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

function startLocalServer() {
  const tempDir = mkdtempSync(join(tmpdir(), "architect-a11y-"));
  const child = spawn(tsxBin, ["packages/app/src/main.ts"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: String(port),
      HOST: "127.0.0.1",
      ARCHITECT_ALLOW_EPHEMERAL_STATE: "1",
      ARCHITECT_DB: join(tempDir, "architect.db"),
      LOG_LEVEL: "silent",
    },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr += String(chunk);
  });
  return {
    child,
    cleanup() {
      child.kill("SIGTERM");
      rmSync(tempDir, { recursive: true, force: true });
    },
    stderr: () => stderr,
  };
}

async function scanRoute(browser, route) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "tr-TR", bypassCSP: true });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  // The route is one of the fixed local paths below, never user input.
  // nosemgrep: javascript.playwright.security.audit.playwright-goto-injection.playwright-goto-injection
  await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle", timeout: 60_000 });
  await page.waitForTimeout(600);
  await page.addScriptTag({ path: axePath });
  const results = await page.evaluate(async () => {
    const axe = globalThis.axe;
    return axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] },
      resultTypes: ["violations"],
    });
  });

  // Keyboard check: Tab must reach a visible element with a visible focus ring.
  const focus = { reached: 0, ringOnFirst: false, first: "" };
  for (let i = 0; i < 15; i += 1) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const active = document.activeElement;
      if (!active || active === document.body) return null;
      const style = getComputedStyle(active);
      const rect = active.getBoundingClientRect();
      return {
        label: `${active.tagName.toLowerCase()}${active.id ? `#${active.id}` : ""}`,
        visible: rect.width > 0 && rect.height > 0 && style.visibility !== "hidden",
        ring: style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) >= 2,
      };
    });
    if (!info?.visible) continue;
    focus.reached += 1;
    if (focus.reached === 1) {
      focus.first = info.label;
      focus.ringOnFirst = info.ring;
    }
  }

  const violations = results.violations.map((violation) => ({
    route,
    impact: violation.impact ?? "minor",
    rule: violation.id,
    help: violation.help,
    nodes: violation.nodes.slice(0, 5).map((node) => ({
      target: node.target.join(" "),
      summary: node.failureSummary?.split("\n").slice(0, 3).join(" ") ?? "",
    })),
    count: violation.nodes.length,
  }));

  await context.close();
  return { route, violations, focus, consoleErrors };
}

async function main() {
  if (args.includes("--help")) {
    console.log("Usage: pnpm a11y [--url=http://127.0.0.1:3000] [--json]");
    return;
  }
  let server;
  if (!urlArg) {
    server = startLocalServer();
    if (!(await waitForHealth())) {
      console.error("a11y: local server did not start.");
      console.error(server.stderr().slice(-2000));
      server.cleanup();
      process.exitCode = 1;
      return;
    }
    // Seed one workspace so the /workspace scan also covers the card actions.
    const seeded = await fetch(`${baseUrl}/api/workspaces`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "a11y check" }),
    });
    if (!seeded.ok) {
      console.error(`a11y: could not seed a workspace (${seeded.status}).`);
      server.cleanup();
      process.exitCode = 1;
      return;
    }
  }
  const executablePath = findChromium();
  const browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  const scans = [];
  try {
    for (const route of routes) scans.push(await scanRoute(browser, route));
  } finally {
    await browser.close();
    server?.cleanup();
  }

  const all = scans.flatMap((scan) => scan.violations).sort((a, b) => {
    if (a.route !== b.route) return a.route.localeCompare(b.route);
    return (severityRank[a.impact] ?? 9) - (severityRank[b.impact] ?? 9);
  });
  const blocking = all.filter((item) => item.impact === "critical" || item.impact === "serious");
  const keyboardIssues = scans.filter((scan) => scan.focus.reached === 0 || !scan.focus.ringOnFirst);

  if (json) {
    console.log(JSON.stringify({ baseUrl, scans, blocking: blocking.length, keyboardIssues }, null, 2));
  } else {
    for (const route of routes) {
      const scan = scans.find((item) => item.route === route);
      const items = all.filter((item) => item.route === route);
      const focus = scan?.focus;
      console.log(`${route}: ${items.length} violation(s), keyboard focus ${focus?.ringOnFirst ? "visible" : "MISSING"} (${focus?.first ?? "none"})`);
      for (const item of items) {
        console.log(`  [${item.impact}] ${item.rule} (${item.count} node(s)): ${item.help}`);
        for (const node of item.nodes) console.log(`    - ${node.target}${node.summary ? ` :: ${node.summary}` : ""}`);
      }
      for (const error of scan?.consoleErrors ?? []) console.log(`  pageerror: ${error}`);
    }
    console.log(`\na11y: ${all.length} violation(s), ${blocking.length} critical/serious, ${keyboardIssues.length} keyboard issue(s).`);
  }
  if (blocking.length > 0 || keyboardIssues.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
