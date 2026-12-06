#!/usr/bin/env node
/**
 * Renders real CLI output as a terminal-styled SVG (no dependencies).
 *
 *   node scripts/render-terminal-svg.mjs [--out docs/assets/terminal-demo.svg]
 *
 * The transcript below is copied from a real run in a checkout:
 *
 *   pnpm architect doctor . --write --state .architect/state.json
 *   pnpm architect doctor . --state .architect/state.json
 *   pnpm generate -- --json examples/architecture.json --out out/demo.zip --extract out/package
 *
 * Only two things are normalized for display: the absolute checkout path
 * becomes `~/architect-studio`, and the temporary state path becomes
 * `.architect/state.json` (the same file `doctor --write` creates in a checkout
 * without `--state`). Every other character comes from the captured stdout.
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const OUT = resolve(outIndex === -1 ? "docs/assets/terminal-demo.svg" : args[outIndex + 1]);

const TRANSCRIPT = [
  { kind: "prompt", text: "~/architect-studio $ pnpm architect doctor . --state .architect/state.json" },
  { kind: "out", text: "architect doctor → ~/architect-studio" },
  { kind: "out", text: "  state:   .architect/state.json" },
  { kind: "out", text: "  saved:   3 nodes, 0 entities, 0 fields, 1 decisions" },
  { kind: "out", text: "  current: 3 nodes, 0 entities, 0 fields, 1 decisions" },
  { kind: "ok", text: "  ✓ no drift: the saved architecture still matches the repository" },
  {
    kind: "dim",
    text: "  · Artifact files (openapi.yaml, ARCHITECTURE.md) are not parsed back; drift is structural only.",
  },
  { kind: "gap", text: "" },
  {
    kind: "prompt",
    text: "~/architect-studio $ pnpm generate -- --json examples/architecture.json --out out/demo.zip --extract out/package",
  },
  { kind: "out", text: "Package written to out/demo.zip" },
  {
    kind: "hash",
    text: "Package SHA-256: 055ff5d3cd8b5056ec7eacc29f2d767bcd09053d478aca75cfbc57e8d192d6b7",
  },
  { kind: "out", text: "Extracted 23 files to out/package" },
  { kind: "out", text: "Components: 7, entities: 2, tasks: 7" },
  { kind: "good", text: "Metrics: 18/18 passed" },
  { kind: "good", text: "Validation: ok (14 deterministic checks)" },
];

const FONT_SIZE = 12.5;
const LINE_HEIGHT = 21;
const PAD_X = 22;
const TITLEBAR = 40;
const PAD_Y = 20;
const CHAR_WIDTH = FONT_SIZE * 0.6; // monospace approximation
const WIDTH = 960;

const longest = Math.max(...TRANSCRIPT.map((line) => line.text.length));
const needed = PAD_X * 2 + longest * CHAR_WIDTH;
if (needed + 40 > WIDTH) {
  throw new Error(`transcript needs ${Math.round(needed)}px; widen WIDTH or shorten a line`);
}

const HEIGHT = TITLEBAR + PAD_Y * 2 + TRANSCRIPT.length * LINE_HEIGHT + 8;

const esc = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A prompt line: `~/architect-studio $ command`. */
function promptLine(text) {
  const at = text.indexOf("$ ");
  const cwd = text.slice(0, at);
  const command = text.slice(at + 2);
  return `<tspan class="cwd">${esc(cwd)}</tspan><tspan class="dollar"> $ </tspan><tspan class="cmd">${esc(command)}</tspan>`;
}

function bodyLine({ kind, text }) {
  if (kind === "gap") return "";
  if (kind === "prompt") return promptLine(text);
  if (kind === "ok") return `<tspan class="ok">${esc(text)}</tspan>`;
  if (kind === "good") return `<tspan class="good">${esc(text)}</tspan>`;
  if (kind === "dim") return `<tspan class="dim">${esc(text)}</tspan>`;
  if (kind === "hash") {
    const at = text.indexOf(":");
    return `<tspan class="label">${esc(text.slice(0, at + 1))}</tspan><tspan class="hash">${esc(text.slice(at + 1))}</tspan>`;
  }
  if (text.startsWith("architect ")) return `<tspan class="strong">${esc(text)}</tspan>`;
  return `<tspan class="plain">${esc(text)}</tspan>`;
}

const rows = TRANSCRIPT.map((line, index) => {
  const y = TITLEBAR + PAD_Y + (index + 1) * LINE_HEIGHT;
  return `<text x="${PAD_X}" y="${y}" xml:space="preserve">${bodyLine(line)}</text>`;
}).join("\n  ");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${Math.round(HEIGHT)}" viewBox="0 0 ${WIDTH} ${Math.round(HEIGHT)}" role="img" aria-labelledby="title desc">
  <title id="title">Architect Studio CLI: architect doctor reports no drift, architect generate writes a 23-file package</title>
  <desc id="desc">Terminal output of pnpm architect doctor and pnpm generate on the sample state: metrics 18/18 passed and validation ok with 14 deterministic checks.</desc>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#11161d"/>
      <stop offset="1" stop-color="#0b0f14"/>
    </linearGradient>
  </defs>
  <style>
    text { font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace; font-size: ${FONT_SIZE}px; }
    .title { font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 12.5px; fill: #8b98a5; }
    .plain { fill: #d5dde5; }
    .strong { fill: #eef3f8; font-weight: 600; }
    .cwd { fill: #7d8b99; }
    .dollar { fill: #56d364; font-weight: 700; }
    .cmd { fill: #e6edf3; }
    .dim { fill: #7d8b99; }
    .ok { fill: #56d364; }
    .good { fill: #6cb6ff; }
    .label { fill: #8b98a5; }
    .hash { fill: #d2a8ff; }
  </style>
  <rect width="${WIDTH}" height="${Math.round(HEIGHT)}" rx="12" fill="url(#bg)"/>
  <rect width="${WIDTH}" height="${TITLEBAR}" rx="12" fill="#161d26"/>
  <rect y="${TITLEBAR - 12}" width="${WIDTH}" height="12" fill="#161d26"/>
  <circle cx="22" cy="20" r="6" fill="#ff5f57"/>
  <circle cx="42" cy="20" r="6" fill="#febc2e"/>
  <circle cx="62" cy="20" r="6" fill="#28c840"/>
  <text class="title" x="${WIDTH / 2}" y="24" text-anchor="middle">architect-studio — pnpm architect doctor · pnpm generate</text>
  <line x1="0" y1="${TITLEBAR}" x2="${WIDTH}" y2="${TITLEBAR}" stroke="#232c36"/>
  <g>
  ${rows}
  </g>
</svg>
`;

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, svg);
console.log(`terminal: ${TRANSCRIPT.length} lines → ${OUT}`);
