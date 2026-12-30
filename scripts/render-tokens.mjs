#!/usr/bin/env node
/**
 * Single source for CSS design variables: `design/tokens.json` → `packages/app/src/tokens.ts`.
 *
 *   node scripts/render-tokens.mjs --write   # regenerate packages/app/src/tokens.ts
 *   node scripts/render-tokens.mjs --check   # exit 1 when the committed file is stale
 *
 * Every `--color-*`, `--space-*`, `--radius-*`, `--shadow-*`, `--duration-*`,
 * `--glass-*`, `--focus-*` variable is emitted here. Legacy variable names
 * (`--bg`, `--panel`, `--accent`, …) stay as backward-compatible aliases of
 * the new tokens so old markup keeps working while pages move over.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const TOKENS_PATH = "design/tokens.json";
const OUTPUT_PATH = "packages/app/src/tokens.ts";

/** kebab-case helper for theme keys such as `cardHover`. */
function kebab(key) {
  return key.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

export function renderTokensCss(tokens) {
  const lines = ["/* Generated from design/tokens.json by scripts/render-tokens.mjs — do not edit. */", ":root {"];
  const colors = tokens.colors ?? {};
  for (const [name, value] of Object.entries(colors)) lines.push(`  --color-${kebab(name)}: ${value};`);
  const surfaces = tokens.surfaces ?? {};
  for (const [name, value] of Object.entries(surfaces)) lines.push(`  --surface-${kebab(name)}: ${value};`);
  const borders = tokens.borders ?? {};
  for (const [name, value] of Object.entries(borders)) lines.push(`  --border-${kebab(name)}: ${value};`);
  for (const [name, value] of Object.entries(tokens.glass ?? {})) lines.push(`  --glass-${kebab(name)}: ${value};`);
  for (const [name, value] of Object.entries(tokens.accentStates ?? {})) lines.push(`  --accent-${kebab(name)}: ${value};`);
  const text = tokens.text ?? {};
  lines.push(`  --text-primary: ${text.primary ?? colors.fg};`);
  lines.push(`  --text-secondary: ${text.secondary ?? colors.muted};`);
  lines.push(`  --text-tertiary: ${text.tertiary ?? colors.subtle};`);
  const focus = tokens.focus ?? {};
  lines.push(`  --focus-ring: ${focus.ring ?? colors.accent};`);
  lines.push(`  --focus-ring-width: ${focus.width ?? "2px"};`);
  lines.push(`  --focus-ring-offset: ${focus.offset ?? "2px"};`);
  for (const [name, value] of Object.entries(tokens.spacing ?? {})) lines.push(`  --space-${name}: ${value};`);
  for (const [name, value] of Object.entries(tokens.radius ?? {})) lines.push(`  --radius-${name}: ${value};`);
  for (const [name, value] of Object.entries(tokens.shadowScale ?? {})) lines.push(`  --shadow-${name}: ${value};`);
  for (const [name, value] of Object.entries(tokens.transitions ?? {})) {
    if (name === "ease") lines.push(`  --ease: ${value};`);
    else lines.push(`  --duration-${name}: ${value};`);
  }
  lines.push("  /* Backward-compatible aliases: old page markup keeps working. */");
  lines.push("  --bg: var(--color-bg);");
  lines.push("  --panel: var(--color-panel);");
  lines.push("  --card: var(--color-card);");
  lines.push("  --card-hover: var(--color-card-hover);");
  lines.push("  --card-active: var(--color-card-active);");
  lines.push("  --border: var(--color-border);");
  lines.push("  --fg: var(--color-fg);");
  lines.push("  --muted: var(--color-muted);");
  lines.push("  --accent: var(--color-accent);");
  lines.push("  --accent-strong: var(--color-accent-strong);");
  lines.push("  --green: var(--color-success);");
  lines.push("  --amber: var(--color-warning);");
  lines.push("  --purple: var(--color-purple);");
  lines.push("  --cyan: var(--color-cyan);");
  lines.push("  --danger: var(--color-danger);");
  lines.push("  --danger-bg: var(--color-danger-bg);");
  lines.push("  --warning-bg: var(--color-warning-bg);");
  lines.push("  --ink: var(--color-ink);");
  lines.push("  --grid: var(--color-grid);");
  lines.push("  --radius: var(--radius-md);");
  lines.push("  --radius-card: var(--radius-lg);");
  lines.push("  --micro: var(--duration-fast);");
  lines.push("  --panel-motion: var(--duration-base);");
  lines.push("  --page-motion: var(--duration-slow);");
  lines.push("}");
  const light = tokens.themes?.light;
  if (light) {
    lines.push('[data-theme="light"] {');
    for (const [name, value] of Object.entries(light)) {
      // Theme keys cover both `colors` names and a few semantic aliases.
      const map = {
        bg: "--color-bg",
        surface: "--surface-base",
        panel: "--color-panel",
        card: "--color-card",
        cardHover: "--color-card-hover",
        cardActive: "--color-card-active",
        border: "--color-border",
        borderStrong: "--color-border-strong",
        fg: "--color-fg",
        muted: "--color-muted",
        subtle: "--color-subtle",
        accent: "--color-accent",
        accentStrong: "--color-accent-strong",
        accentHover: "--accent-hover",
        accentActive: "--accent-active",
        success: "--color-success",
        warning: "--color-warning",
        danger: "--color-danger",
        dangerBg: "--color-danger-bg",
        dangerBgHover: "--color-danger-bg-hover",
        ink: "--color-ink",
        grid: "--color-grid",
      };
      lines.push(`  ${map[name] ?? `--color-${kebab(name)}`}: ${value};`);
    }
    lines.push("  --surface-panel: rgba(255, 255, 255, 0.85);");
    lines.push("  --surface-sunken: #E7F1EC;");
    lines.push("  --glass-background: rgba(255, 255, 255, 0.78);");
    lines.push("  --glass-highlight: rgba(11, 31, 26, 0.04);");
    lines.push("  --accent-soft: rgba(15, 118, 110, 0.12);");
    lines.push("  --accent-soft-strong: rgba(15, 118, 110, 0.2);");
    // Semantic aliases used by the v3 layer and the canvas must follow the
    // theme too; otherwise dark text lands on light cards (and the reverse).
    if (light.fg) lines.push(`  --text-primary: ${light.fg};`);
    if (light.muted) lines.push(`  --text-secondary: ${light.muted};`);
    if (light.subtle) lines.push(`  --text-tertiary: ${light.subtle};`);
    if (light.accent) lines.push(`  --focus-ring: ${light.accent};`);
    if (light.card) lines.push(`  --surface-raised: ${light.card};`);
    if (light.border) lines.push(`  --border-subtle: ${light.border};`);
    if (light.borderStrong) lines.push(`  --border-strong: ${light.borderStrong};`);
    lines.push("  --border-glass: rgba(15, 118, 110, 0.22);");
    lines.push("}");
  }
  return `${lines.join("\n")}\n`;
}

export function loadTokens(path = TOKENS_PATH) {
  return JSON.parse(readFileSync(resolve(path), "utf8"));
}

export function renderTokensModule(tokens) {
  const css = renderTokensCss(tokens).replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
  return [
    "// Generated from design/tokens.json by `node scripts/render-tokens.mjs --write`.",
    "// Do not edit by hand: change design/tokens.json and re-run the script.",
    `export const TOKENS_CSS = \`${css}\`;`,
    "",
  ].join("\n");
}

function main(argv) {
  const write = argv.includes("--write");
  const check = argv.includes("--check");
  if (!write && !check) {
    console.error("Usage: node scripts/render-tokens.mjs --write | --check");
    return 2;
  }
  const expected = renderTokensModule(loadTokens());
  const target = resolve(OUTPUT_PATH);
  if (write) {
    writeFileSync(target, expected);
    console.log(`wrote ${OUTPUT_PATH}`);
    return 0;
  }
  const current = readFileSync(target, "utf8");
  if (current !== expected) {
    console.error(`${OUTPUT_PATH} is stale: run node scripts/render-tokens.mjs --write`);
    return 1;
  }
  console.log(`${OUTPUT_PATH} is up to date`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
