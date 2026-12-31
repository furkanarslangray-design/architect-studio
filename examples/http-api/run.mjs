#!/usr/bin/env node
// HTTP API example against a running server (pnpm dev). No API key needed for demo preview.
import { readFileSync } from "node:fs";
const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const state = JSON.parse(readFileSync("examples/architecture.json", "utf8"));
function safe(value) {
  return String(value).replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 500);
}
const health = await fetch(`${base}/api/health`);
console.log("health", health.status, safe(await health.text()));
const preview = await fetch(`${base}/api/preview`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ state, demo: true, locale: "en" }),
});
const body = await preview.json();
const files = Array.isArray(body.files) ? body.files.length : 0;
console.log("preview", Number(preview.status), "files:", files, "result:", preview.ok ? "ok" : "error");
if (!preview.ok) process.exit(1);
