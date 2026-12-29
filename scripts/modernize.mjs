#!/usr/bin/env node
/**
 * Mechanical UI modernisation: colour, spacing, markup, a11y and motion rules.
 *
 *   node scripts/modernize.mjs --check [files...]        # list issues, write nothing, exit 1 if any
 *   node scripts/modernize.mjs --write [files...]        # apply the fixes in place
 *   node scripts/modernize.mjs --check --only=color-token
 *
 * Targets default to the built-in app page/style sources; pass paths to run on
 * a fixture. Colours and the spacing scale come from `design/tokens.json`
 * (`mapping.colors` and `spacing`). No dependencies, only Node built-ins.
 * Every rule is idempotent: a second `--write` changes nothing.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const DEFAULT_TOKENS_PATH = "design/tokens.json";

export const DEFAULT_TARGETS = [
  "packages/app/src/ui-shell.ts",
  "packages/app/src/auth-page.ts",
  "packages/app/src/canvas-page.ts",
  "packages/app/src/workspaces-page.ts",
  "packages/app/src/plan-page.ts",
  "packages/app/src/settings-page.ts",
];

export function loadTokens(path = DEFAULT_TOKENS_PATH) {
  return JSON.parse(readFileSync(resolve(path), "utf8"));
}

/** Adds a class to an element's attribute text; null when it is already there. */
function addClass(attrs, cls) {
  const double = /\bclass\s*=\s*"([^"]*)"/.exec(attrs);
  if (double) {
    const list = double[1].split(/\s+/).filter(Boolean);
    if (list.includes(cls)) return null;
    return attrs.replace(double[0], `class="${double[1]}${double[1].trim() ? " " : ""}${cls}"`);
  }
  const single = /\bclass\s*=\s*'([^']*)'/.exec(attrs);
  if (single) {
    const list = single[1].split(/\s+/).filter(Boolean);
    if (list.includes(cls)) return null;
    return attrs.replace(single[0], `class='${single[1]}${single[1].trim() ? " " : ""}${cls}'`);
  }
  return `${attrs} class="${cls}"`;
}

function tally(details) {
  const counts = new Map();
  for (const detail of details) counts.set(detail, (counts.get(detail) ?? 0) + 1);
  return [...counts.entries()].map(([detail, count]) => (count > 1 ? `${detail} (x${count})` : detail));
}

function escapeAttr(value) {
  return String(value).replace(/"/g, "&quot;");
}

const colorRule = {
  id: "color-token",
  title: "Eski hex renkleri token değişkenine çevirir",
  apply(text, tokens) {
    const mapping = tokens.mapping?.colors ?? {};
    const lookup = new Map(Object.entries(mapping).map(([hex, token]) => [hex.toLowerCase(), token]));
    const details = [];
    let out = text;
    for (const [hex, token] of lookup) {
      const re = new RegExp(hex.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
      out = out.replace(re, () => {
        details.push(`${hex} → ${token}`);
        return token;
      });
    }
    return { text: out, details: tally(details) };
  },
};

const SPACING_DECLARATION =
  /(\b(?:padding(?:-(?:top|right|bottom|left))?|margin(?:-(?:top|right|bottom|left))?|gap|row-gap|column-gap)\s*:\s*)([^;"'`]+)(?=[;"'`])/g;

const spacingRule = {
  id: "spacing-scale",
  title: "8px ölçeğine oturmayan boşluk/padding değerlerini en yakın token'a çevirir",
  apply(text, tokens) {
    const scale = Object.entries(tokens.spacing ?? {})
      .map(([key, value]) => ({ key, px: Number.parseFloat(value) }))
      .filter((item) => Number.isFinite(item.px))
      .sort((a, b) => a.px - b.px);
    if (scale.length === 0) return { text, details: [] };
    const details = [];
    const out = text.replace(SPACING_DECLARATION, (full, prefix, rawValue) => {
      const value = rawValue.trim();
      if (/var\(|calc\(|clamp\(|env\(/.test(value)) return full;
      const parts = value.split(/\s+/);
      let changed = false;
      const next = parts.map((part) => {
        const match = /^(-?\d+(?:\.\d+)?)px$/i.exec(part);
        if (!match) return part;
        const px = Number.parseFloat(match[1]);
        if (px <= 0) return part;
        if (scale.some((item) => item.px === px)) return part;
        let nearest = scale[0];
        for (const item of scale) {
          if (Math.abs(item.px - px) < Math.abs(nearest.px - px)) nearest = item;
        }
        changed = true;
        details.push(`${prefix.trim()} ${part} → var(--space-${nearest.key}) (${nearest.px}px)`);
        return `var(--space-${nearest.key})`;
      });
      return changed ? `${prefix}${next.join(" ")}` : full;
    });
    return { text: out, details: tally(details) };
  },
};

const componentRule = {
  id: "component-markup",
  title: "Eski buton/input işaretlemesini ortak bileşen sınıfına bağlar",
  apply(text) {
    const details = [];
    const out = text.replace(/<(button|input)\b([^>]*)>/g, (full, tag, attrs) => {
      if (tag === "input") {
        if (/\btype\s*=\s*["']hidden["']/i.test(attrs)) return full;
        const next = addClass(attrs, "ui-input");
        if (!next) return full;
        details.push("input → ui-input");
        return `<${tag}${next}>`;
      }
      if (/\bclass\s*=\s*["'][^"']*\bui-btn\b/.test(attrs)) return full;
      const next = addClass(attrs, "ui-btn");
      if (!next) return full;
      details.push("button → ui-btn");
      return `<${tag}${next}>`;
    });
    return { text: out, details: tally(details) };
  },
};

const iconA11yRule = {
  id: "icon-a11y",
  title: "İkon-only butonlara aria-label, dekoratif ikonlara aria-hidden ekler",
  apply(text) {
    const details = [];
    const out = text.replace(/<button\b([^>]*)>([\s\S]*?)<\/button>/g, (full, attrs, inner) => {
      // Strip tags until the text stops changing, then drop any stray angle
      // brackets: one pass is not enough for nested input like `<scr<script>ipt>`.
      let plain = inner;
      for (;;) {
        const next = plain.replace(/<[^>]*>/g, "");
        if (next === plain) break;
        plain = next;
      }
      plain = plain
        .replace(/[<>]/g, "")
        .replace(/&[a-z#0-9]+;/gi, "")
        .trim();
      const hasGraphic = /<(?:svg|img|i|span)\b/i.test(inner);
      const iconOnly = (!/[A-Za-zÀ-ÖØ-öø-ÿ0-9]/.test(plain) && (plain.length > 0 || hasGraphic));
      if (!iconOnly) return full;
      let nextAttrs = attrs;
      let nextInner = inner;
      const hasLabel = /\baria-label(?:ledby)?\s*=/.test(nextAttrs);
      let label = null;
      if (!hasLabel) {
        const title = /\btitle\s*=\s*"([^"]*)"/.exec(nextAttrs)?.[1];
        const id = /\bid\s*=\s*"([^"]*)"/.exec(nextAttrs)?.[1];
        label = title?.trim() || id?.replace(/[-_]+/g, " ").trim() || "icon button";
        nextAttrs = `${nextAttrs} aria-label="${escapeAttr(label)}"`;
        details.push(`button: aria-label eklendi (${label})`);
      }
      // Inside a labelled icon-only button, graphics are decorative.
      nextInner = nextInner.replace(/<svg\b([^>]*)>/gi, (svgFull, svgAttrs) => {
        if (/\baria-hidden\s*=/.test(svgAttrs)) return svgFull;
        details.push("svg: aria-hidden eklendi");
        return `<svg aria-hidden="true"${svgAttrs}>`;
      });
      nextInner = nextInner.replace(/<span\b([^>]*)>\s*<\/span>/gi, (spanFull, spanAttrs) => {
        if (/\baria-hidden\s*=/.test(spanAttrs)) return spanFull;
        details.push("span: aria-hidden eklendi");
        return `<span aria-hidden="true"${spanAttrs}></span>`;
      });
      return `<button${nextAttrs}>${nextInner}</button>`;
    });
    return { text: out, details: tally(details) };
  },
};

const focusRule = {
  id: "focus-visible",
  title: "Etkileşimli öğelere ortak focus-ring sınıfını ekler",
  apply(text) {
    const details = [];
    const out = text.replace(/<(button|a|input|select|textarea)\b([^>]*)>/g, (full, tag, attrs) => {
      if (tag === "a" && !/\bhref\s*=/.test(attrs)) return full;
      if (/\bclass\s*=\s*["'][^"']*\bfocus-ring\b/.test(attrs)) return full;
      const next = addClass(attrs, "focus-ring");
      if (!next) return full;
      details.push(`${tag} → focus-ring`);
      return `<${tag}${next}>`;
    });
    return { text: out, details: tally(details) };
  },
};

const REDUCED_MOTION_BLOCK = `@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}`;

const reducedMotionRule = {
  id: "reduced-motion",
  title: "Animasyonu olan dosyaya prefers-reduced-motion bloğu ekler",
  apply(text, _tokens, file = "") {
    if (!/\banimation(?:-name)?\s*:/.test(text) || /prefers-reduced-motion\s*:\s*reduce/.test(text)) {
      return { text, details: [] };
    }
    const block = REDUCED_MOTION_BLOCK;
    if (file.endsWith(".css")) {
      return { text: `${text.trimEnd()}\n\n${block}\n`, details: ["prefers-reduced-motion bloğu eklendi"] };
    }
    const styleClose = text.lastIndexOf("</style>");
    if (styleClose !== -1) {
      return {
        text: `${text.slice(0, styleClose)}${block}\n${text.slice(styleClose)}`,
        details: ["prefers-reduced-motion bloğu eklendi"],
      };
    }
    const template = /(?:const|let|export const)\s+\w*CSS\s*=\s*`/.exec(text);
    if (template) {
      const start = template.index + template[0].length;
      const close = text.indexOf("`;", start);
      if (close !== -1) {
        return {
          text: `${text.slice(0, close)}${block}\n${text.slice(close)}`,
          details: ["prefers-reduced-motion bloğu eklendi"],
        };
      }
    }
    return { text, details: [] };
  },
};

export const RULES = [colorRule, spacingRule, componentRule, iconA11yRule, focusRule, reducedMotionRule];

/** Applies the selected rules to one text; returns the new text and per-rule issues. */
export function modernizeText(text, options = {}) {
  const tokens = options.tokens ?? {};
  const only = options.only ?? null;
  const file = options.file ?? "";
  const rules = RULES.filter((rule) => !only || rule.id === only);
  let out = text;
  const issues = [];
  for (const rule of rules) {
    const result = rule.apply(out, tokens, file);
    if (!result.text) continue;
    out = result.text;
    if (result.details.length > 0) issues.push({ rule: rule.id, details: result.details });
  }
  return { text: out, issues };
}

export function checkFiles(files, options = {}) {
  const tokens = options.tokens ?? loadTokens(options.tokensPath ?? DEFAULT_TOKENS_PATH);
  const results = [];
  for (const file of files) {
    const original = readFileSync(resolve(file), "utf8");
    const { issues } = modernizeText(original, { tokens, only: options.only, file });
    if (issues.length > 0) results.push({ file, issues });
  }
  return results;
}

export function writeFiles(files, options = {}) {
  const tokens = options.tokens ?? loadTokens(options.tokensPath ?? DEFAULT_TOKENS_PATH);
  const written = [];
  for (const file of files) {
    const path = resolve(file);
    const original = readFileSync(path, "utf8");
    const { text, issues } = modernizeText(original, { tokens, only: options.only, file });
    if (text !== original) {
      writeFileSync(path, text);
      written.push({ file, issues });
    }
  }
  return written;
}

function usage() {
  return [
    "Usage: node scripts/modernize.mjs --check [--only=<rule>] [files...]",
    "       node scripts/modernize.mjs --write [--only=<rule>] [files...]",
    `Rules: ${RULES.map((rule) => rule.id).join(", ")}`,
  ].join("\n");
}

function main(argv) {
  let mode = null;
  let only = null;
  let tokensPath = null;
  const files = [];
  for (const arg of argv) {
    if (arg === "--check" || arg === "--write") mode = arg.slice(2);
    else if (arg === "--help" || arg === "-h") {
      console.log(usage());
      return 0;
    } else if (arg.startsWith("--only=")) only = arg.slice("--only=".length);
    else if (arg.startsWith("--tokens=")) tokensPath = arg.slice("--tokens=".length);
    else if (arg.startsWith("--")) {
      console.error(`Unknown option: ${arg}\n${usage()}`);
      return 2;
    } else files.push(arg);
  }
  if (!mode) {
    console.error(usage());
    return 2;
  }
  if (only && !RULES.some((rule) => rule.id === only)) {
    console.error(`Unknown rule: ${only}\n${usage()}`);
    return 2;
  }
  const targets = files.length > 0 ? files : DEFAULT_TARGETS;
  const tokens = loadTokens(tokensPath ?? DEFAULT_TOKENS_PATH);
  const options = { tokens, only };

  if (mode === "check") {
    const results = checkFiles(targets, options);
    let total = 0;
    for (const result of results) {
      console.log(result.file);
      for (const issue of result.issues) {
        total += issue.details.length;
        console.log(`  [${issue.rule}] ${issue.details.join(", ")}`);
      }
    }
    console.log(`modernize --check: ${total} issue(s) in ${results.length} file(s)`);
    return total > 0 ? 1 : 0;
  }

  const written = writeFiles(targets, options);
  let total = 0;
  for (const result of written) {
    const count = result.issues.reduce((sum, issue) => sum + issue.details.length, 0);
    total += count;
    console.log(`wrote ${result.file} (${count} change(s))`);
  }
  console.log(`modernize --write: ${total} change(s) in ${written.length} file(s)`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
