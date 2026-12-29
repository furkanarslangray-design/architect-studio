#!/usr/bin/env node
/**
 * Watchtower: scheduled check of the live showcase and the repository.
 *
 * Checks:
 * - the live site (`/` and `/canvas`) answers, retrying through a free Render wake-up;
 * - the public links in README.md (badges excluded) answer;
 * - `scripts/check-links.mjs` finds no broken internal links;
 * - recent main workflow runs have no failed conclusions;
 * - open Dependabot alerts are counted.
 *
 * Problems are written to one issue labelled `watchtower`; a green run closes
 * that issue. No dependencies, no secrets beyond the workflow token.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN ?? "";
const repo = process.env.GITHUB_REPOSITORY ?? "furkanarslangray-design/architect-studio";
const api = `https://api.github.com/repos/${repo}`;
const dryRun = process.argv.includes("--dry-run");
const TIMEOUT_MS = 15_000;

async function request(url, options = {}, timeoutMs = TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function checkUrl(url, attempts = 1) {
  let last = "no response";
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      // GET, not HEAD: the app redirects `/` with GET and answers 404 to HEAD.
      const response = await request(url, { method: "GET", redirect: "follow" });
      void response.body?.cancel().catch(() => undefined);
      if (response.status < 500) return response.status;
      last = `HTTP ${response.status}`;
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, 10_000));
  }
  return last;
}

function readmeLinks() {
  const text = readFileSync("README.md", "utf8");
  const skip = /(shields\.io|badge\.svg|m8ven\.ai\/badge|actions\/workflows|github\.com\/[^)]+\/releases\/tag|github\.com\/[^)]+\/blob|github\.com\/[^)]+\/tree|\/stargazers|\/network\/|\/graphs\/|127\.0\.0\.1|localhost|m8ven\.ai)/i;
  const links = new Set();
  for (const match of text.matchAll(/https?:\/\/[^\s)\]>"]+/g)) {
    const url = match[0].replace(/[.,;:]+$/, "");
    if (skip.test(url)) continue;
    if (url.startsWith("https://architect-studio.onrender.com")) continue;
    links.add(url);
  }
  return [...links].slice(0, 25);
}

async function github(path, options = {}) {
  if (!token) return { ok: false, status: 0, data: null };
  const response = await request(`${api}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { ok: response.ok, status: response.status, data };
}

async function main() {
  const problems = [];
  const notes = [];

  const site = "https://architect-studio.onrender.com";
  const home = await checkUrl(site, 5);
  if (typeof home === "number" && home < 500) notes.push(`live /: HTTP ${home}`);
  else problems.push(`live site ${site}/ did not answer (${home})`);

  let canvasOk = false;
  if (typeof home === "number" && home < 500) {
    try {
      const canvas = await request(`${site}/canvas`, { redirect: "follow" }, 30_000);
      const body = await canvas.text();
      canvasOk = canvas.status === 200 && (body.includes("canvas") || body.includes("data-design"));
      if (!canvasOk) problems.push(`live /canvas answered HTTP ${canvas.status} without the canvas page`);
      else notes.push("live /canvas: HTTP 200");
    } catch (error) {
      problems.push(`live /canvas failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  } else {
    problems.push("live /canvas skipped: site did not wake up");
  }

  for (const url of readmeLinks()) {
    const status = await checkUrl(url, 2);
    if (typeof status !== "number" || status >= 400) problems.push(`README link failed: ${url} (${status})`);
  }

  const links = spawnSync(process.execPath, ["scripts/check-links.mjs"], { encoding: "utf8" });
  if (links.status !== 0) problems.push(`check-links failed:\n${(links.stdout || links.stderr || "").trim().slice(0, 1500)}`);
  else notes.push("internal links: ok");

  const runs = await github("/actions/runs?branch=main&per_page=15");
  if (!runs.ok) notes.push(`workflow runs skipped (HTTP ${runs.status})`);
  else {
    const failed = (runs.data?.workflow_runs ?? []).filter((run) => run.conclusion && !["success", "skipped", "neutral"].includes(run.conclusion));
    const latest = new Map();
    for (const run of failed) {
      if (!latest.has(run.name)) latest.set(run.name, run);
    }
    for (const run of latest.values()) {
      problems.push(`workflow ${run.name} is ${run.conclusion}: ${run.html_url}`);
    }
    if (latest.size === 0) notes.push("workflow runs: green");
  }

  const alerts = await github("/dependabot/alerts?state=open&per_page=100");
  if (!alerts.ok) notes.push(`Dependabot alerts skipped (HTTP ${alerts.status})`);
  else {
    const count = Array.isArray(alerts.data) ? alerts.data.length : 0;
    if (count > 0) problems.push(`${count} open Dependabot alert(s): https://github.com/${repo}/security/dependabot`);
    else notes.push("Dependabot alerts: none open");
  }

  const stamp = new Date().toISOString();
  const body = [
    `Watchtower ran at ${stamp}.`,
    "",
    problems.length ? `## Problems (${problems.length})` : "## All green",
    ...problems.map((problem) => `- ${problem}`),
    "",
    "## Checks",
    ...notes.map((note) => `- ${note}`),
    "",
    "_This issue is maintained by `.github/workflows/watchtower.yml`._",
  ].join("\n");

  console.log(body);
  if (dryRun) return;

  const existing = await github("/issues?state=open&labels=watchtower&per_page=10");
  const issue = existing.ok && Array.isArray(existing.data) ? existing.data.find((item) => !item.pull_request) : undefined;
  if (problems.length > 0) {
    if (issue) {
      await github(`/issues/${issue.number}`, { method: "PATCH", body: JSON.stringify({ title: "Watchtower: showcase or repository needs attention", body }) });
      console.log(`updated issue #${issue.number}`);
    } else {
      const created = await github("/issues", {
        method: "POST",
        body: JSON.stringify({ title: "Watchtower: showcase or repository needs attention", body, labels: ["watchtower"] }),
      });
      console.log(created.ok ? `opened issue #${created.data.number}` : `could not open issue (HTTP ${created.status})`);
      if (!created.ok) process.exitCode = 1;
    }
  } else if (issue) {
    await github(`/issues/${issue.number}/comments`, { method: "POST", body: JSON.stringify({ body: `All green again at ${stamp}. Closing.` }) });
    await github(`/issues/${issue.number}`, { method: "PATCH", body: JSON.stringify({ state: "closed" }) });
    console.log(`closed issue #${issue.number}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
