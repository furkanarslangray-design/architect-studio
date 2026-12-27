/**
 * The architecture canvas and its run screen, as one self-contained HTML page.
 *
 * The release build is a single ESM bundle (`scripts/build-release.mjs`), so a
 * page that lived in a separate file would not travel with it. The page is kept
 * in a string instead: `GET /canvas` and `/workspace/...` serve it, and it needs
 * no build step, no framework and no dependency.
 *
 * Layout, colours and measurements are the ones in `FRONTEND.md` §3, §5 and
 * §6.6. Every visible string comes from the shared catalog (`canvas.*`,
 * `palette.*`, `run.*`) in the page's locale. The page talks to the real API
 * only: `GET /api/projects`, `POST /api/projects`,
 * `GET/PUT /api/projects/{id}/canvas`, `GET /api/me`, `POST /api/preview`,
 * `POST /api/generate` and `POST /api/sandbox`.
 */

import { messagesFor, type Locale } from "@architect-studio/core";

import { KIND_LABELS, LIBRARY_CARDS, LIBRARY_FILTERS, NODE_TARGETS, PATTERN_SEEDS } from "./library";
import { SITE_HEAD_TAGS } from "./site-assets";

import { TOKENS_CSS } from "./tokens";

const CANVAS_CSS = `${TOKENS_CSS}

  
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  html, body { height: 100%; margin: 0; }
  html { max-width: 100%; }
  body {
    background:
      radial-gradient(900px 420px at 80% -10%, rgb(110 168 254 / 0.08), transparent 70%),
      var(--bg);
    color: var(--fg);
    font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
    font-size: 13px;
    line-height: 1.5;
    display: grid;
    grid-template-rows: 56px 1fr 44px;
    height: 100vh;
    overflow: hidden;
    max-width: 100%;
  }
  h2 { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); margin: 0 0 12px; font-weight: 600; }
  h3 { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); margin: 24px 0 8px; font-weight: 600; }
  button, input, select { font: inherit; }
  button:focus-visible, a:focus-visible, input:focus-visible, [tabindex]:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .topbar {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 var(--space-4);
    background: rgb(17 22 29 / 0.94);
    backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--border);
    min-width: 0;
  }
  .logo {
    width: 26px; height: 26px;
    border-radius: 7px;
    background: linear-gradient(145deg, var(--accent), var(--purple));
    display: grid; place-items: center;
    color: var(--ink); font-weight: 700; text-decoration: none; font-size: 13px;
    flex: none;
  }
  .brand { font-weight: 600; letter-spacing: -0.01em; white-space: nowrap; }
  .workspace-name {
    color: var(--muted); margin-left: 4px; min-width: 0;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .topnav { display: flex; align-items: center; gap: 4px; margin-left: 8px; }
  .topnav a {
    color: var(--muted); text-decoration: none; font-size: 12px; padding: var(--space-1) var(--space-2);
    border-radius: 6px; transition: color var(--micro) var(--ease), background var(--micro) var(--ease);
    white-space: nowrap;
  }
  .topnav a:hover { color: var(--fg); background: var(--card-hover); }
  .top-actions { margin-left: auto; display: flex; gap: 8px; align-items: center; flex: none; }

  .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: var(--space-1);
    font-family: inherit; font-size: 12px; font-weight: 500;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--card-hover);
    color: var(--fg);
    height: 32px; padding: 0 12px;
    cursor: pointer; text-decoration: none; white-space: nowrap;
    transition: border-color var(--micro) var(--ease), background var(--micro) var(--ease), transform var(--micro) var(--ease);
  }
  .btn:hover:not(:disabled) { border-color: var(--accent); background: var(--card-active); }
  .btn:active:not(:disabled) { transform: translateY(1px); }
  .btn:disabled { opacity: 0.55; cursor: not-allowed; }
  .btn-sm { height: 28px; padding: 0 var(--space-2); font-size: 11px; }
  .btn-primary { background: var(--accent); border-color: var(--accent); color: var(--ink); font-weight: 600; }
  .btn-primary:hover:not(:disabled) { background: var(--accent-strong); border-color: var(--accent-strong); }

  .view { display: grid; min-height: 0; min-width: 0; }
  .view[hidden] { display: none; }
  #canvas-view { grid-template-columns: 240px minmax(0, 1fr) 300px; }
  #run-view { grid-template-columns: 320px minmax(0, 1fr); }

  .palette {
    background: var(--panel);
    border-right: 1px solid var(--border);
    padding: 16px;
    overflow-y: auto;
    min-width: 0;
  }
  .palette ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .palette-row {
    display: flex; align-items: center; gap: 12px;
    width: 100%; min-height: 36px; padding: 0 12px;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--card);
    color: var(--fg); font: inherit; font-weight: 500;
    cursor: pointer; text-align: left;
    transition: background var(--micro) var(--ease), border-color var(--micro) var(--ease);
  }
  .palette-row:hover { background: var(--card-hover); border-color: var(--accent); }
  .palette-row:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .dot { width: 12px; height: 12px; border-radius: 3px; flex: none; }
  .plus { margin-left: auto; color: var(--muted); }
  .layers { gap: 4px !important; }
  .layer {
    width: 100%; text-align: left; font: inherit; font-size: 12px;
    background: none; border: 0; color: var(--muted);
    min-height: 32px; padding: 4px var(--space-1); border-radius: 6px; cursor: pointer;
  }
  .layer:hover { background: var(--card-hover); color: var(--fg); }
  .layer[aria-current="true"] { color: var(--fg); background: var(--card-hover); }
  .layer:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }

  .canvas-wrap { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
  .banner {
    margin: 12px 16px 0;
    padding: var(--space-2) 12px;
    border-radius: var(--radius);
    border: 1px solid var(--amber);
    background: var(--warning-bg);
    color: var(--fg);
    font-size: 12px;
    display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap;
  }
  .banner[hidden] { display: none; }
  .banner.danger { border-color: var(--danger); background: var(--danger-bg); }
  .guest-bar {
    display: flex; align-items: center; justify-content: space-between; gap: var(--space-2);
    margin: 12px 16px 0; padding: 8px 12px; flex-wrap: wrap;
    border-radius: var(--radius); border: 1px solid rgb(110 168 254 / 0.45);
    background: rgb(110 168 254 / 0.10); color: var(--fg); font-size: 12px;
  }
  .guest-bar[hidden] { display: none; }
  .guest-bar a { flex: none; }
  .sr-only {
    position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
    overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
  }
  .banner-body { min-width: 0; display: grid; gap: var(--space-0); }
  .banner .code { color: var(--amber); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; }
  .banner.danger .code { color: var(--danger); }
  .banner-actions { display: flex; gap: 8px; flex-wrap: wrap; }
  .banner-body { display: grid; gap: var(--space-0); }

  .canvas-tools {
    display: flex; align-items: center; gap: var(--space-1);
    margin: 12px 16px 0;
  }
  .canvas-tools .zoom-label {
    color: var(--muted); font-size: 11px; min-width: 64px; text-align: center;
    font-variant-numeric: tabular-nums;
  }
  .canvas-tools .spacer { flex: 1; }
  .canvas {
    position: relative;
    flex: 1;
    margin: 8px 16px 16px;
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background-color: var(--bg);
    background-image:
      linear-gradient(to right, var(--grid) 1px, transparent 1px),
      linear-gradient(to bottom, var(--grid) 1px, transparent 1px);
    background-size: 40px 40px;
    overflow: hidden;
    touch-action: none;
    min-height: 240px;
  }
  .canvas:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .stage { position: absolute; inset: 0; transform-origin: 0 0; will-change: transform; }
  .edges { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
  .nodes { position: absolute; inset: 0; }
  .node {
    position: absolute;
    width: 200px; height: 96px;
    padding: 12px 16px;
    border-radius: var(--radius-card);
    border: 1px solid var(--border);
    background: var(--card);
    color: var(--fg);
    cursor: grab;
    user-select: none;
    touch-action: none;
    transition: border-color var(--micro) var(--ease), background var(--micro) var(--ease);
  }
  .node:hover { background: var(--card-hover); }
  .node[aria-selected="true"] { border-color: var(--accent); }
  .node:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .node.dragging { cursor: grabbing; border-color: var(--accent); }
  .node-head { display: flex; align-items: center; gap: var(--space-2); }
  .node-icon { width: 28px; height: 28px; border-radius: var(--radius); flex: none; }
  .node-title { font-size: 13px; font-weight: 600; line-height: 1.2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .node-kind { font-size: 10px; color: var(--muted); }
  .node-meta { margin-top: var(--space-2); font-size: 10px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .empty {
    position: absolute; inset: 0;
    display: grid; place-items: center; text-align: center; padding: 16px;
    color: var(--muted); font-size: 13px;
    pointer-events: none; margin: 0;
  }
  .empty[hidden] { display: none; }
  .skeleton { position: absolute; inset: 16px; pointer-events: none; }
  .skeleton[hidden] { display: none; }
  .skeleton span {
    display: block; height: 14px; margin-bottom: 12px; border-radius: 6px;
    background: linear-gradient(90deg, var(--card) 20%, var(--card-hover) 50%, var(--card) 80%);
    background-size: 200% 100%;
    animation: skeleton-pulse 1.3s ease-in-out infinite;
  }
  .skeleton span:nth-child(1) { width: 40%; }
  .skeleton span:nth-child(2) { width: 65%; }
  .skeleton span:nth-child(3) { width: 52%; }
  @keyframes skeleton-pulse { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }

  .inspector {
    background: var(--panel);
    border-left: 1px solid var(--border);
    padding: 16px;
    overflow-y: auto;
    min-width: 0;
  }
  .inspector-empty { color: var(--muted); font-size: 12px; margin: 0; }
  .chat { padding-bottom: var(--space-3); margin-bottom: var(--space-3); border-bottom: 1px solid var(--border); }
  .chat h2 { margin-bottom: var(--space-2); }
  .chat form { display: grid; gap: 8px; }
  .chat textarea {
    width: 100%; min-height: 52px; resize: vertical; padding: 8px var(--space-2);
    background: var(--panel); border: 1px solid var(--border); border-radius: var(--radius);
    color: var(--fg); font: inherit; font-size: 13px;
  }
  .chat textarea:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .chat-key summary { cursor: pointer; font-size: 11px; color: var(--muted); }
  .chat-key summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .chat-key input { width: 100%; margin-top: var(--space-1); padding: var(--space-1) 8px; background: var(--panel); border: 1px solid var(--border); border-radius: var(--radius); color: var(--fg); font: inherit; font-size: 12px; }
  .chat-reply { margin: var(--space-2) 0 0; font-size: 12px; color: var(--fg); white-space: pre-wrap; }
  .chat-changes { list-style: none; margin: 0 0 var(--space-2); padding: 0; }
  .chat-changes li { font-size: 12px; padding: var(--space-1) 0; border-top: 1px dashed var(--border); color: var(--muted); }
  .chat-changes li:first-child { border-top: 0; }
  .chat-changes strong { color: var(--fg); font-weight: 600; }
  .field { margin-bottom: 12px; }
  .field label { display: block; font-size: 11px; color: var(--muted); margin-bottom: var(--space-1); }
  .field input, .field select {
    width: 100%; min-height: 32px; padding: 0 var(--space-2);
    border-radius: 6px; border: 1px solid var(--border);
    background: var(--card); color: var(--fg); font: inherit; font-size: 12px;
  }
  .readonly { color: var(--fg); font-size: 12px; margin: 0; }
  .connections { margin: 0; padding-left: 16px; font-size: 12px; }
  .connections li { margin-bottom: 4px; }
  .hint { color: var(--muted); font-size: 11px; margin: 8px 0 0; }
  #save { width: 100%; height: 38px; margin-top: 24px; }

  .statusbar {
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 var(--space-4);
    background: var(--panel);
    border-top: 1px solid var(--border);
    font-size: 11px; color: var(--muted);
    gap: 8px; min-width: 0;
  }
  .statusbar > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .status-right { display: flex; align-items: center; gap: 8px; flex: none; }
  .status-dot { width: 8px; height: 8px; border-radius: 4px; background: var(--muted); }
  .status-dot.dirty { background: var(--amber); }
  .status-dot.saved { background: var(--green); }

  .modal-backdrop {
    position: fixed; inset: 0; z-index: 50;
    background: rgb(0 0 0 / 0.65);
    display: grid; place-items: center; padding: var(--space-4);
  }
  .dialog {
    width: min(440px, 100%);
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    padding: var(--space-5);
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.45);
  }
  .dialog h2 { font-size: 16px; letter-spacing: 0; text-transform: none; color: var(--fg); margin: 0 0 8px; }
  .dialog p { color: var(--muted); margin: 0 0 16px; }
  .dialog-actions { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; margin-top: 16px; }

  /* --- run screen (FRONTEND.md §6.6) --- */
  .steps {
    background: var(--panel);
    border-right: 1px solid var(--border);
    padding: 16px;
    overflow-y: auto;
    min-width: 0;
  }
  .step { display: flex; gap: 12px; padding: var(--space-2) 0; }
  .step-mark {
    width: 20px; height: 20px; border-radius: 10px; flex: none;
    display: grid; place-items: center;
    font-size: 10px; font-weight: 700;
    border: 1px solid var(--border); background: var(--card); color: var(--muted);
  }
  .step.done .step-mark { background: var(--green); border-color: var(--green); color: var(--ink); }
  .step.active .step-mark { background: var(--accent); border-color: var(--accent); color: var(--ink); }
  .step.failed .step-mark { background: var(--danger); border-color: var(--danger); color: var(--ink); }
  .step-title { font-size: 13px; font-weight: 500; }
  .step-note { font-size: 11px; color: var(--muted); margin-top: var(--space-0); }

  .run-body { display: flex; flex-direction: column; min-width: 0; padding: 16px; gap: 12px; overflow: hidden; }
  .run-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .run-title { font-size: 16px; font-weight: 600; }
  .run-actions { margin-left: auto; display: flex; gap: 8px; flex-wrap: wrap; }
  .meta { display: flex; flex-wrap: wrap; gap: 16px; font-size: 11px; color: var(--muted); }
  .meta strong { color: var(--fg); font-weight: 500; }
  .log {
    flex: 1;
    min-height: 120px;
    overflow: auto;
    margin: 0;
    padding: 16px;
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--card);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12px;
    line-height: 1.6;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .log .out { color: var(--fg); }
  .log .err { color: var(--danger); }
  .log .meta-line { color: var(--muted); }
  .log .ok { color: var(--green); }
  .preview-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 12px; }
  .stat {
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--card);
  }
  .stat-label { font-size: 11px; color: var(--muted); }
  .stat-value { font-size: 20px; font-weight: 600; margin-top: 4px; }
  .badge {
    display: inline-flex; align-items: center; gap: var(--space-1);
    height: 22px; padding: 0 var(--space-2); border-radius: 999px;
    background: rgb(110 168 254 / 0.12); color: var(--accent);
    font-size: 10px; font-weight: 600;
  }
  .badge.bad { background: var(--danger-bg); color: var(--danger); }
  .badge.good { background: rgb(74 222 128 / 0.12); color: var(--green); }
  .tags { display: flex; flex-wrap: wrap; gap: var(--space-1); font-size: 11px; color: var(--muted); }

  @media (max-width: 1023px) {
    #canvas-view { grid-template-columns: 200px minmax(0, 1fr); }
    #run-view { grid-template-columns: minmax(0, 1fr); }
    .inspector {
      grid-column: 1 / -1;
      border-left: 0; border-top: 1px solid var(--border);
      max-height: 240px;
    }
    .steps { border-right: 0; border-bottom: 1px solid var(--border); }
  }
  @media (max-width: 760px) {
    html, body { height: auto; min-height: 100%; }
    body { grid-template-rows: auto 1fr auto; overflow: auto; }
    .topbar { flex-wrap: wrap; padding: 8px 12px; gap: 8px; min-height: 56px; }
    .brand { display: none; }
    .topnav { order: 5; width: 100%; margin: 0; overflow-x: auto; padding-bottom: var(--space-0); }
    .top-actions { margin-left: auto; }
    .workspace-name { max-width: 46vw; }
    /* Touch targets: controls are at least 44px tall on a phone. */
    .btn { min-height: 44px; min-width: 44px; padding: 0 12px; }
    .btn-sm { min-height: 44px; min-width: 44px; }
    .topbar .logo { min-width: 44px; min-height: 44px; }
    .topnav a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 var(--space-2); }
    .field input, .field select { min-height: 44px; }
    .chat textarea { min-height: 64px; }
    .chat-key summary { display: flex; align-items: center; min-height: 44px; }
    .chat-key input { min-height: 44px; }
    #canvas-view { display: flex; flex-direction: column; }
    #canvas-view .palette { border-right: 0; border-bottom: 1px solid var(--border); padding: 12px; overflow: visible; }
    #canvas-view .palette ul#palette { display: flex; overflow-x: auto; gap: 8px; padding-bottom: 4px; }
    #canvas-view .palette ul#palette li { flex: 0 0 auto; }
    #canvas-view .palette .palette-row { width: auto; min-height: 44px; }
    #canvas-view .palette h2#layers-title { margin-top: var(--space-3); }
    #canvas-view .palette ul.layers { display: flex; flex-wrap: wrap; gap: var(--space-1); }
    #canvas-view .palette .layer { min-height: 44px; }
    .canvas-tools { margin: 8px 8px 0; }
    .canvas-tools .btn { min-width: 44px; }
    .guest-bar .btn { min-height: 44px; }
    .canvas { margin: 8px; min-height: 58vh; }
    .banner { margin: 8px 8px 0; }
    .guest-bar { margin: 8px 8px 0; }
    .inspector { max-height: none; padding: 12px var(--space-3); overflow-x: hidden; }
    .edge-types { flex-direction: column; align-items: stretch; }
    .edge-type-option { min-height: 44px; justify-content: flex-start; width: 100%; }
    #save { margin-top: 12px; }
    .statusbar { padding: 8px 12px; min-height: 44px; flex-wrap: wrap; }
    .run-body { padding: 12px; overflow: visible; }
    .steps { padding: 12px; }
    .log { max-height: 50vh; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      transition: none !important;
      animation: none !important;
      scroll-behavior: auto !important;
    }
    .node.dragging { transform: none !important; }
    .node-enter { transform: none !important; }
  }
  /* ===== v3 canvas layer (design/tokens.json): zümrüt cam, mint vurgu, yüzen kontroller ===== */
  @keyframes edge-dash { to { stroke-dashoffset: -72; } }
  @keyframes page-enter { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  .topbar {
    background: var(--glass-background);
    -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.35);
    backdrop-filter: blur(var(--glass-blur)) saturate(1.35);
    border-bottom: 1px solid var(--border-subtle);
    box-shadow: var(--shadow-xs);
    padding: 0 var(--space-4);
  }
  .logo {
    width: 28px; height: 28px; border-radius: 9px;
    background: linear-gradient(145deg, var(--accent-hover), var(--accent-strong));
    color: var(--ink);
    box-shadow: 0 0 22px rgb(94 234 212 / 0.35), inset 0 1px 0 rgb(255 255 255 / 0.35);
  }
  .brand { font-weight: 650; letter-spacing: -0.025em; }
  .topnav a { border-radius: 999px; padding: 8px var(--space-3); }
  .topnav a:hover { color: var(--accent-hover); background: var(--accent-soft); }
  .btn {
    height: 34px; padding: 0 var(--space-3); border-radius: 999px;
    border: 1px solid var(--border-strong); background: var(--glass-background);
    color: var(--text-primary); font-weight: 550;
    box-shadow: var(--shadow-xs), inset 0 1px 0 var(--glass-highlight);
    transition: border-color var(--duration-fast) var(--ease), background var(--duration-fast) var(--ease), transform var(--duration-fast) var(--ease), box-shadow var(--duration-fast) var(--ease);
  }
  .btn:hover:not(:disabled) { border-color: var(--border-glass); background: var(--color-card-hover); transform: translateY(-1px); }
  .btn-sm { height: 30px; padding: 0 12px; font-size: 12px; }
  .btn-primary { background: linear-gradient(180deg, var(--accent-hover), var(--accent)); border-color: transparent; color: var(--ink); font-weight: 650; box-shadow: 0 8px 24px rgb(94 234 212 / 0.22), inset 0 1px 0 rgb(255 255 255 / 0.4); }
  .btn-primary:hover:not(:disabled) { background: var(--accent-hover); border-color: transparent; filter: brightness(1.04); }
  .canvas-tabs { margin-left: 12px; }
  .canvas-tabs .tab { height: 30px; padding: 0 var(--space-3); }
  .tab[aria-selected="true"] { background: linear-gradient(180deg, var(--accent-hover), var(--accent)); color: var(--ink); font-weight: 650; box-shadow: 0 4px 14px rgb(94 234 212 / 0.2); }
  .palette {
    background: linear-gradient(180deg, rgb(11 29 24 / 0.62), rgb(4 17 13 / 0.42));
    border-right: 1px solid var(--border-subtle);
    -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
    padding: var(--space-4) 16px;
  }
  .palette-row {
    min-height: 40px; padding: 0 12px; border-radius: 14px;
    border: 1px solid var(--border-subtle); background: var(--surface-panel);
    box-shadow: inset 0 1px 0 var(--glass-highlight);
    transition: background var(--duration-fast) var(--ease), border-color var(--duration-fast) var(--ease), transform var(--duration-fast) var(--ease);
  }
  .palette-row:hover { background: var(--color-card-hover); border-color: var(--border-glass); transform: translateX(2px); }
  .palette-row .dot { width: 10px; height: 10px; border-radius: 999px; box-shadow: 0 0 10px currentColor; }
  .layer { border-radius: 999px; padding: var(--space-1) 12px; min-height: 34px; }
  .layer[aria-current="true"] { background: var(--accent-soft); color: var(--accent-hover); }
  .inspector {
    background: linear-gradient(180deg, rgb(11 29 24 / 0.6), rgb(4 17 13 / 0.4));
    border-left: 1px solid var(--border-subtle);
    -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
  }
  .canvas-wrap { position: relative; }
  .canvas {
    border: 1px solid var(--border-subtle); border-radius: 20px;
    background-color: var(--surface-base);
    background-image:
      radial-gradient(700px 320px at 78% -10%, rgb(94 234 212 / 0.08), transparent 70%),
      linear-gradient(to right, var(--color-grid) 1px, transparent 1px),
      linear-gradient(to bottom, var(--color-grid) 1px, transparent 1px);
    background-size: auto, 40px 40px, 40px 40px;
    box-shadow: inset 0 1px 0 var(--glass-highlight), var(--shadow-sm);
  }
  .node {
    border-radius: 16px; border: 1px solid var(--border-subtle);
    background: linear-gradient(180deg, var(--surface-raised), var(--surface-panel));
    -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
    box-shadow: var(--shadow-sm), inset 0 1px 0 var(--glass-highlight);
    transition: border-color var(--duration-fast) var(--ease), box-shadow var(--duration-fast) var(--ease), transform var(--duration-fast) var(--ease);
  }
  .node:hover { border-color: var(--border-strong); transform: translateY(-1px); }
  .node[aria-selected="true"] { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent-soft-strong), var(--shadow-md), var(--shadow-glow); }
  .node-icon { border-radius: 10px; box-shadow: 0 0 14px rgb(94 234 212 / 0.28); }
  .node-title { font-weight: 620; letter-spacing: -0.01em; }
  .node-kind {
    display: inline-flex; align-items: center; margin-top: 4px;
    padding: var(--space-0) var(--space-2); border-radius: 999px; font-size: 10px; font-weight: 600;
    background: var(--accent-soft); border: 1px solid var(--border-glass); color: var(--accent-hover);
  }
  .edge-flow { animation: edge-dash 1.6s linear infinite; pointer-events: none; }
  .edge-group { pointer-events: auto; cursor: pointer; }
  .edge-group:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 8px; }
  .edge-hit { stroke: transparent; pointer-events: stroke; }
  .edge-line { pointer-events: none; stroke-linecap: round; stroke-linejoin: round; }
  .edge-group.selected .edge-line { filter: drop-shadow(0 0 5px rgb(94 234 212 / 0.65)); }
  .edge-pill-bg { fill: var(--surface-raised); stroke: var(--border-subtle); stroke-width: 1; pointer-events: none; }
  .edge-pill-text { fill: var(--text-secondary); font-size: 9px; font-weight: 600; pointer-events: none; }
  .edge-group.selected .edge-pill-bg { stroke: var(--accent); }
  .edge-group.selected .edge-pill-text { fill: var(--accent-hover); }
  @keyframes edge-draw { from { stroke-dashoffset: 100; } to { stroke-dashoffset: 0; } }
  .edge-draw { stroke-dasharray: 100 !important; stroke-dashoffset: 100; animation: edge-draw 0.45s ease-out forwards !important; }
  @keyframes edge-arrive { 0% { box-shadow: 0 0 0 0 rgb(94 234 212 / 0.7); } 100% { box-shadow: 0 0 0 10px rgb(94 234 212 / 0); } }
  @keyframes node-enter { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: none; } }
  .node-enter { animation: node-enter 0.24s ease-out both; }
  .node-port { position: absolute; right: -5px; top: 50%; width: 10px; height: 10px; margin-top: -5px; border-radius: 50%; background: var(--surface-raised); border: 2px solid var(--border-strong); pointer-events: none; }
  .node-port.flash { animation: edge-arrive 0.5s ease-out; border-color: var(--accent); }
  .edge-inspector { padding-bottom: var(--space-3); margin-bottom: var(--space-3); border-bottom: 1px solid var(--border-subtle); }
  .edge-inspector[hidden] { display: none; }
  .edge-inspector .hint { overflow-wrap: anywhere; }
  .edge-types { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-1); max-width: 100%; }
  .edge-type-option { display: inline-flex; align-items: center; gap: var(--space-1); min-height: 34px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--border-subtle); background: var(--surface-panel); color: var(--text-secondary); font-size: 12px; font-weight: 550; cursor: pointer; max-width: 100%; }
  .edge-type-option[aria-checked="true"] { border-color: var(--accent); background: var(--accent-soft); color: var(--accent-hover); }
  .edge-swatch { width: 22px; height: 0; border-top: 2px solid var(--accent); flex: none; }
  .edge-swatch-event { border-top: 2px dashed var(--purple); }
  .edge-swatch-dependency { border-top: 2px dotted var(--muted); }
  .guest-bar {
    border-radius: 999px; border: 1px solid var(--border-glass);
    background: linear-gradient(100deg, var(--accent-soft), transparent 70%), var(--surface-panel);
    padding: var(--space-2) 16px;
  }
  .banner { border-radius: 16px; border-color: rgb(251 191 36 / 0.4); background: var(--color-warning-bg); padding: 12px 16px; }
  .banner.danger { border-color: rgb(248 113 113 / 0.45); background: var(--danger-bg); }
  .tabs { display: inline-flex; gap: 4px; padding: 4px; border-radius: 999px; border: 1px solid var(--border-subtle); background: var(--surface-sunken); align-items: center; }
  .tab {
    display: inline-flex; align-items: center; gap: var(--space-1); border: 1px solid transparent;
    border-radius: 999px; background: transparent; color: var(--text-secondary);
    font: inherit; font-size: 12px; font-weight: 550; cursor: pointer;
    transition: background var(--duration-fast) var(--ease), color var(--duration-fast) var(--ease);
  }
  .tab:hover { color: var(--text-primary); }
  .canvas-tools {
    position: absolute; left: 50%; bottom: 32px; transform: translateX(-50%);
    z-index: 6; margin: 0; padding: var(--space-1); border-radius: 999px;
    background: var(--glass-background);
    -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.3);
    backdrop-filter: blur(var(--glass-blur)) saturate(1.3);
    border: 1px solid var(--border-glass);
    box-shadow: var(--shadow-md), var(--shadow-glow);
    gap: 4px;
  }
  .canvas-tools .btn { border-radius: 999px; border-color: transparent; background: transparent; box-shadow: none; min-width: 34px; height: 34px; padding: 0 var(--space-2); }
  .canvas-tools .btn:hover:not(:disabled) { background: var(--accent-soft); color: var(--accent-hover); border-color: transparent; transform: none; }
  .canvas-tools .zoom-label { min-width: 54px; font-weight: 600; color: var(--text-primary); }
  .minimap {
    position: absolute; right: 32px; bottom: 32px; z-index: 5;
    width: 156px; height: 96px; border-radius: 16px; overflow: hidden;
    border: 1px solid var(--border-glass); background: var(--glass-background);
    -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
    box-shadow: var(--shadow-sm);
  }
  .minimap-label { position: absolute; left: 10px; top: 8px; font-size: 9px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--text-tertiary); }
  .minimap-node { position: absolute; border-radius: 4px; background: var(--accent-soft-strong); border: 1px solid var(--border-glass); }
  .dialog {
    background: var(--surface-raised); border: 1px solid var(--border-strong); border-radius: 20px;
    box-shadow: var(--shadow-lg), inset 0 1px 0 var(--glass-highlight);
  }
  .shortcut-list { list-style: none; margin: 0 0 4px; padding: 0; display: grid; gap: 8px; }
  .shortcut-list li { display: flex; justify-content: space-between; gap: 16px; align-items: center; color: var(--text-secondary); font-size: 13px; }
  .shortcut-list kbd { font-family: ui-monospace, Menlo, monospace; font-size: 11px; padding: var(--space-0) 8px; border-radius: 999px; border: 1px solid var(--border-glass); background: var(--surface-sunken); color: var(--text-primary); }
  .field input, .field textarea, .field select { border-radius: 12px; border-color: var(--border-subtle); background: var(--surface-sunken); color: var(--text-primary); }
  .btn:focus-visible, a:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible, [tabindex]:focus-visible, .node:focus-visible, .palette-row:focus-visible, .layer:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring);
    outline-offset: var(--focus-ring-offset);
  }
  @media (max-width: 1100px) {
    .canvas-tabs { margin-left: 0; }
    .minimap { width: 120px; height: 78px; right: 20px; bottom: 28px; }
  }
  @media (max-width: 900px) {
    .topnav { display: none; }
    .minimap { display: none; }
  }
  @media (max-width: 760px) {
    .btn, .btn-sm { min-height: 44px; min-width: 44px; }
    .tab { min-height: 44px; min-width: 44px; }
    .edge-type-option { min-height: 44px; width: 100%; justify-content: flex-start; }
    .edge-types { flex-direction: column; align-items: stretch; }
    .topbar { gap: 8px; padding: 0 12px; }
    .topbar .brand, .topbar .workspace-name { display: none; }
    .canvas-tabs { position: static; margin-left: 0; }
    .top-actions { gap: var(--space-1); }
  }
  @media (max-width: 640px) {
    /* Yüzen sahnе kontrol çubuğu telefonda alta yapışır. */
    .canvas-tools {
      position: fixed; left: 8px; right: 8px; bottom: 52px; transform: none;
      justify-content: center; margin: 0; border-radius: 999px;
    }
    .canvas-tools .btn { min-width: 44px; min-height: 44px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .edge-flow, .edge-draw, .edge-particles, .node-enter, .node-port.flash { animation: none !important; }
    .edge-flow { opacity: 0; }
    .edge-draw { stroke-dashoffset: 0; }
    .node-enter { opacity: 1; transform: none; }
    .node, .palette-row, .btn { transition: none !important; }
    .library-drawer { animation: none !important; }
  }

  /* ===== kütüphane çekmecesi (D31), komut paleti (D32), kullanım halkası (D35), tur (D36) ===== */
  .drawer-backdrop { position: fixed; inset: 0; z-index: 55; background: rgb(2 8 6 / 0.45); }
  .library-drawer {
    position: fixed; top: 0; right: 0; bottom: 0; z-index: 56;
    width: min(420px, 100vw); max-width: 100%;
    display: flex; flex-direction: column; gap: var(--space-2);
    padding: 16px; overflow-y: auto;
    background: var(--glass-background);
    -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.35);
    backdrop-filter: blur(var(--glass-blur)) saturate(1.35);
    border-left: 1px solid var(--border-subtle);
    box-shadow: 0 20px 60px rgb(0 0 0 / 0.45);
    animation: drawer-in var(--duration-base) var(--ease) both;
  }
  @keyframes drawer-in { from { transform: translateX(24px); opacity: 0; } to { transform: none; opacity: 1; } }
  .drawer-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .drawer-head h2 { margin: 0; font-size: 14px; letter-spacing: 0; text-transform: none; color: var(--fg); }
  .filter-chips { display: flex; flex-wrap: wrap; gap: var(--space-1); }
  .filter-chip { border-radius: 999px; border: 1px solid var(--border-subtle); background: var(--glass-background); color: var(--text-secondary); padding: var(--space-1) 12px; font: inherit; font-size: 12px; cursor: pointer; }
  .filter-chip[aria-pressed="true"] { background: var(--accent-soft); color: var(--accent-hover); border-color: var(--border-glass); }
  .library-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .library-card-btn { width: 100%; text-align: left; border-radius: 16px; border: 1px solid var(--border-subtle); background: var(--surface-panel); color: var(--fg); padding: var(--space-2) 12px; cursor: pointer; font: inherit; display: grid; gap: 4px; }
  .library-card-btn[aria-selected="true"] { border-color: var(--accent); background: var(--accent-soft); }
  .library-card-btn small { color: var(--text-secondary); font-size: 11px; }
  .library-detail { border-top: 1px solid var(--border-subtle); padding-top: 12px; display: grid; gap: 8px; }
  .library-detail h3 { margin: 0; font-size: 14px; letter-spacing: 0; text-transform: none; color: var(--fg); }
  .library-detail p { margin: 0; color: var(--text-secondary); font-size: 12px; }
  .library-detail ul { margin: 0; padding-left: var(--space-4); color: var(--text-secondary); font-size: 12px; display: grid; gap: 4px; }
  .palette-dialog { width: min(520px, 92vw); }
  .palette-dialog input { width: 100%; margin-bottom: var(--space-2); }
  .palette-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; max-height: 52vh; overflow-y: auto; }
  .palette-list li button { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px; text-align: left; border: 0; border-radius: 12px; padding: var(--space-2) 12px; background: none; color: var(--fg); cursor: pointer; font: inherit; }
  .palette-list li button[aria-selected="true"], .palette-list li button:hover { background: var(--accent-soft); }
  .palette-list kbd { font: 11px ui-monospace, Menlo, monospace; color: var(--text-secondary); }
  .palette-empty { color: var(--text-secondary); font-size: 12px; padding: 8px; }
  .usage-chip { display: inline-flex; align-items: center; gap: var(--space-1); padding: 4px var(--space-2) 4px var(--space-1); border-radius: 999px; border: 1px solid var(--border-subtle); background: var(--glass-background); color: var(--text-secondary); font-size: 11px; }
  .usage-chip svg { width: 22px; height: 22px; transform: rotate(-90deg); }
  .usage-chip circle { fill: none; stroke-width: 4; }
  .usage-track { stroke: var(--surface-sunken); }
  .usage-fill { stroke: var(--accent); stroke-linecap: round; }
  .tour-steps { list-style: none; margin: 0 0 12px; padding: 0; display: flex; gap: var(--space-1); }
  .tour-steps li { width: 24px; height: 4px; border-radius: 999px; background: var(--surface-sunken); }
  .tour-steps li[aria-current="step"] { background: var(--accent); }
  .minimap { cursor: pointer; }
  html[data-theme="light"] .topbar { background: var(--glass-background); }
  html[data-theme="light"] body { background: var(--bg); }
  html[data-theme="light"] .canvas { background-color: var(--bg); }
  @media (max-width: 640px) {
    .library-drawer { width: 100%; border-left: 0; padding: 12px; }
    .usage-chip span { display: none; }
    .canvas-tools { flex-wrap: wrap; }
    .canvas-tools .btn { padding: 0 var(--space-2); }
  }

`;

function renderPage(locale: Locale, guest = false): string {
  const tr = (key: string) => messagesFor(locale)[key as keyof ReturnType<typeof messagesFor>] ?? key;
  const messages = JSON.stringify(messagesFor(locale))
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  const safeJson = (value: unknown) =>
    JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${SITE_HEAD_TAGS}<title>${tr("canvas.pageTitle")}</title>
<style>${CANVAS_CSS}</style>
</head>
<body data-design="D01 D02 D03 D04 D05 D06 D07 D08 D09 D10 D11 D12 D18 D19 D20 D21 D22 D23 D24 D27 D28 D29 D30 D31 D32 D33 D34 D35 D36 D37">
<header class="topbar" data-design="D07">
  <a class="logo focus-ring" href="/workspace" aria-label="${tr("app.homeLabel")}">A</a>
  <span class="brand">architect-studio</span>
  <span class="workspace-name" id="workspace-name">${tr("common.loading")}</span>
  <div class="tabs canvas-tabs" role="tablist" aria-label="Görünüm" data-design="D19">
    <button class="tab ui-btn focus-ring" id="tab-canvas" role="tab" type="button" aria-selected="true">Tuval</button>
    <button class="tab ui-btn focus-ring" id="tab-run" role="tab" type="button" aria-selected="false">Üretim</button>
  </div>
  <nav class="topnav" aria-label="${tr("nav.account")}">
    <a href="/workspace" class="focus-ring">${tr("nav.workspaces")}</a>
    <a href="/hesap/plan" class="focus-ring">${tr("nav.plan")}</a>
    <a href="/hesap/ayarlar" class="focus-ring">${tr("nav.settings")}</a>
  </nav>
  <div class="top-actions">
    <button class="btn ui-btn focus-ring" id="library-open" type="button" aria-label="Kütüphaneyi aç" title="Kütüphane" data-design="D31">Kütüphane</button>
    <button class="btn btn-sm ui-btn focus-ring" id="command-open" type="button" aria-label="Komut paleti (Ctrl+K)" title="Komut paleti (Ctrl+K)" data-design="D32">⌘K</button>
    <button class="btn btn-sm ui-btn focus-ring" id="theme-toggle" type="button" aria-label="Temayı değiştir" aria-pressed="false" title="Tema" data-design="D34">◐</button>
    <div class="usage-chip" id="usage-ring" hidden data-design="D35" title="Plan ve kota">
      <svg viewBox="0 0 36 36" aria-hidden="true"><circle class="usage-track" cx="18" cy="18" r="14"></circle><circle class="usage-fill" id="usage-ring-fill" cx="18" cy="18" r="14" stroke-dasharray="87.96" stroke-dashoffset="87.96"></circle></svg>
      <span id="usage-ring-text">—</span>
    </div>
    <button class="btn ui-btn focus-ring" id="back" type="button" hidden>${tr("canvas.backToCanvas")}</button>
    <button class="btn ui-btn focus-ring" id="preview" type="button" disabled>${tr("canvas.preview")}</button>
    <button class="btn btn-primary ui-btn focus-ring" id="generate" type="button" disabled>${tr("canvas.generate")}</button>
  </div>
</header>

<main id="canvas-view" class="view">
  <aside class="palette" aria-label="${tr("canvas.palette")}">
    <h2 id="palette-title">${tr("canvas.nodes")}</h2>
    <ul id="palette" aria-labelledby="palette-title">
      <li><button class="palette-row ui-btn focus-ring" type="button" data-kind="service" data-label="${tr("palette.service")}"><span class="dot" style="background:var(--accent)" aria-hidden="true"></span>${tr("palette.service")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row ui-btn focus-ring" type="button" data-kind="database" data-label="${tr("palette.database")}"><span class="dot" style="background:var(--success)" aria-hidden="true"></span>${tr("palette.database")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row ui-btn focus-ring" type="button" data-kind="queue" data-label="${tr("palette.queue")}"><span class="dot" style="background:var(--warning)" aria-hidden="true"></span>${tr("palette.queue")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row ui-btn focus-ring" type="button" data-kind="service" data-role="gateway" data-label="${tr("palette.gateway")}"><span class="dot" style="background:var(--purple)" aria-hidden="true"></span>${tr("palette.gateway")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row ui-btn focus-ring" type="button" data-kind="service" data-role="worker" data-label="${tr("palette.worker")}"><span class="dot" style="background:var(--cyan)" aria-hidden="true"></span>${tr("palette.worker")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row ui-btn focus-ring" type="button" data-kind="database" data-role="cache" data-label="${tr("palette.cache")}"><span class="dot" style="background:var(--muted)" aria-hidden="true"></span>${tr("palette.cache")}<span class="plus" aria-hidden="true">+</span></button></li>
    </ul>
    <h2 id="layers-title" style="margin-top:24px">${tr("canvas.layers")}</h2>
    <ul class="layers" id="layers" aria-labelledby="layers-title"></ul>
  </aside>

  <section class="canvas-wrap">
    <div class="guest-bar" id="guest-bar" role="status"${guest ? "" : " hidden"}>
      <span>${tr("guest.banner")}</span>
      <a class="btn btn-sm btn-primary focus-ring" href="/giris">${tr("guest.signIn")}</a>
    </div>
    <div class="banner" id="banner" role="alert" hidden>
      <div class="banner-body">
        <span id="banner-text"></span>
        <span class="code" id="banner-code"></span>
      </div>
      <div class="banner-actions">
        <button class="btn btn-sm btn-primary ui-btn focus-ring" id="reload-latest" type="button" hidden>${tr("canvas.reloadLatest")}</button>
        <button class="btn btn-sm ui-btn focus-ring" id="retry-load" type="button" hidden>${tr("common.retry")}</button>
      </div>
    </div>
    <div class="canvas-tools" role="toolbar" aria-label="${tr("canvas.zoomLabel").replace("{percent}", "100")}" data-design="D21 D24">
      <button class="btn btn-sm ui-btn focus-ring" id="undo" type="button" aria-label="Geri al (Ctrl+Z)" title="Geri al (Ctrl+Z)" disabled data-design="D37">↶</button>
      <button class="btn btn-sm ui-btn focus-ring" id="redo" type="button" aria-label="İleri al (Ctrl+Shift+Z)" title="İleri al (Ctrl+Shift+Z)" disabled data-design="D37">↷</button>
      <button class="btn btn-sm ui-btn focus-ring" id="zoom-out" type="button" aria-label="${tr("canvas.zoomOut")}" title="${tr("canvas.zoomOut")}">−</button>
      <span class="zoom-label" id="zoom-level" aria-live="polite">100%</span>
      <button class="btn btn-sm ui-btn focus-ring" id="zoom-in" type="button" aria-label="${tr("canvas.zoomIn")}" title="${tr("canvas.zoomIn")}">+</button>
      <button class="btn btn-sm ui-btn focus-ring" id="zoom-reset" type="button" aria-label="${tr("canvas.zoomReset")}" title="${tr("canvas.zoomReset")}">1:1</button>
      <button class="btn btn-sm ui-btn focus-ring" id="auto-layout" type="button" aria-label="Otomatik yerleşim" title="Otomatik yerleşim" data-design="D37">⤢</button>
      <button class="btn btn-sm ui-btn focus-ring" id="export-png" type="button" aria-label="PNG olarak dışa aktar" title="PNG olarak dışa aktar">PNG</button>
      <span class="spacer" aria-hidden="true"></span>
      <button class="btn btn-sm ui-btn focus-ring" id="shortcuts-open" type="button" aria-label="Klavye kısayolları" title="Klavye kısayolları" data-design="D18">?</button>
    </div>
    <p class="sr-only" id="canvas-help">${tr("canvas.keyboardHelp")}</p>
    <div class="canvas" id="canvas" tabindex="0" role="application" aria-label="${tr("canvas.label")}" aria-describedby="canvas-help">
      <div class="stage" id="stage">
        <svg class="edges" id="edges" aria-hidden="true"></svg>
        <div class="nodes" id="nodes"></div>
      </div>
      <p class="empty" id="empty">${tr("canvas.empty")}</p>
      <div class="skeleton" id="loading"><span></span><span></span><span></span></div>
    </div>
    <div class="minimap" id="minimap" role="button" tabindex="0" aria-label="Tuval mini haritası; tıkla ve o bölgeye git" data-design="D24 D33">
      <span class="minimap-label" aria-hidden="true">Mini harita</span>
      <div id="minimap-nodes" aria-hidden="true"></div>
    </div>
  </section>

  <aside class="inspector" aria-label="${tr("canvas.inspector")}">
  <section class="chat" aria-labelledby="chat-title">
    <h2 id="chat-title">${tr("canvas.chat")}</h2>
    <form id="chat-form" autocomplete="off">
      <div class="field">
        <label for="chat-input">${tr("canvas.chatLabel")}</label>
        <textarea id="chat-input" rows="2" maxlength="500" placeholder="${tr("canvas.chatPlaceholder")}" class="focus-ring"></textarea>
      </div>
      <details class="chat-key">
        <summary>${tr("canvas.chatKeyLabel")}</summary>
        <input id="chat-key" type="password" autocomplete="off" spellcheck="false" aria-label="${tr("canvas.chatKeyLabel")}" aria-describedby="chat-key-hint" class="ui-input focus-ring">
        <p class="hint" id="chat-key-hint">${tr("canvas.chatKeyHint")}</p>
      </details>
      <button class="btn ui-btn focus-ring" id="chat-send" type="submit">${tr("canvas.chatSend")}</button>
    </form>
    <p class="chat-reply" id="chat-reply" role="status" hidden></p>
    <div id="chat-proposal" hidden>
      <h3>${tr("canvas.chatProposal")}</h3>
      <ul class="chat-changes" id="chat-changes"></ul>
      <div class="row">
        <button class="btn btn-primary ui-btn focus-ring" id="chat-apply" type="button">${tr("canvas.chatApply")}</button>
        <button class="btn ui-btn focus-ring" id="chat-discard" type="button">${tr("canvas.chatDiscard")}</button>
      </div>
    </div>
  </section>

  <section class="chat sync" aria-labelledby="sync-title">
    <h2 id="sync-title">${tr("canvas.sync")}</h2>
    <form id="sync-form" autocomplete="off">
      <div class="field">
        <label for="sync-path">${tr("canvas.syncPath")}</label>
        <input id="sync-path" type="text" maxlength="500" placeholder="${tr("canvas.syncPlaceholder")}" class="ui-input focus-ring">
      </div>
      <button class="btn ui-btn focus-ring" id="sync-scan" type="submit">${tr("canvas.syncScan")}</button>
    </form>
    <p class="chat-reply" id="sync-status" role="status" hidden></p>
    <div id="sync-report" hidden>
      <p class="hint" id="sync-counts"></p>
      <ul class="chat-changes" id="sync-list"></ul>
      <div class="row">
        <button class="btn btn-primary ui-btn focus-ring" id="sync-apply" type="button">${tr("canvas.syncApply")}</button>
      </div>
    </div>
  </section>

    <section class="edge-inspector" id="edge-inspector" aria-labelledby="edge-inspector-title" hidden data-design="D20 D21 D22">
      <h2 id="edge-inspector-title">Seçili bağlantı</h2>
      <p class="hint" id="edge-summary"></p>
      <div class="field">
        <span class="field-label" id="edge-type-label">Bağlantı türü</span>
        <div class="edge-types" id="edge-types" role="radiogroup" aria-labelledby="edge-type-label">
          <button class="edge-type-option ui-btn focus-ring" type="button" role="radio" aria-checked="false" data-edge-type-option="call"><span class="edge-swatch edge-swatch-call" aria-hidden="true"></span>Çağrı</button>
          <button class="edge-type-option ui-btn focus-ring" type="button" role="radio" aria-checked="false" data-edge-type-option="event"><span class="edge-swatch edge-swatch-event" aria-hidden="true"></span>Olay</button>
          <button class="edge-type-option ui-btn focus-ring" type="button" role="radio" aria-checked="false" data-edge-type-option="dependency"><span class="edge-swatch edge-swatch-dependency" aria-hidden="true"></span>Bağımlılık</button>
        </div>
        <p class="hint">Çağrı: eşzamanlı istek. Olay: eşzamansız mesaj. Bağımlılık: zayıf bağ.</p>
      </div>
      <button class="btn ui-btn focus-ring" id="edge-delete" type="button">Bağlantıyı sil</button>
    </section>

    <h2>${tr("canvas.selectedNode")}</h2>
    <p class="inspector-empty" id="inspector-empty">${tr("canvas.noNode")}</p>
    <form id="inspector" hidden>
      <div class="field">
        <label for="node-name">${tr("canvas.name")}</label>
        <input id="node-name" type="text" maxlength="80" required autocomplete="off" spellcheck="false" aria-describedby="node-name-hint" class="ui-input focus-ring">
        <p class="hint" id="node-name-hint" hidden>Ad 1-80 karakter olmalı; baş ve son boşluk kırpılır.</p>
      </div>
      <div class="field">
        <label for="node-kind">${tr("canvas.kind")}</label>
        <select id="node-kind" class="ui-input focus-ring">
          <option value="service">Servis</option>
          <option value="database">Veritabanı</option>
          <option value="queue">Kuyruk</option>
          <option value="gateway">Ağ geçidi</option>
          <option value="worker">İşçi</option>
          <option value="cache">Önbellek</option>
          <option value="client">İstemci</option>
          <option value="other">Diğer</option>
        </select>
      </div>
      <div class="field">
        <span class="field-label" id="node-port-label" style="display:block;font-size:11px;color:var(--muted);margin-bottom:var(--space-1)">${tr("canvas.port")}</span>
        <p class="readonly" id="node-port" aria-labelledby="node-port-label">—</p>
      </div>
      <h3>${tr("canvas.connections")}</h3>
      <ul class="connections" id="connections"></ul>
      <button class="btn btn-primary ui-btn focus-ring" id="save" type="button">${tr("canvas.save")}</button>
      <p class="hint" id="save-reason" hidden></p>
    </form>
  </aside>
</main>

<main id="run-view" class="view" hidden>
  <aside class="steps" aria-label="${tr("run.steps")}">
    <h2>${tr("run.steps")}</h2>
    <ol id="steps" style="list-style:none;margin:0;padding:0"></ol>
  </aside>
  <section class="run-body">
    <div class="run-head">
      <span class="run-title" id="run-title">${tr("run.title")}</span>
      <span class="badge" id="run-state">${tr("run.ready")}</span>
      <div class="run-actions">
        <button class="btn ui-btn focus-ring" id="download" type="button" hidden>${tr("run.download")}</button>
        <button class="btn ui-btn focus-ring" id="run-again" type="button">${tr("run.retry")}</button>
      </div>
    </div>
    <div class="banner" id="run-banner" role="alert" hidden>
      <div class="banner-body">
        <span id="run-banner-text"></span>
        <span class="code" id="run-banner-code"></span>
      </div>
    </div>
    <div class="meta" id="meta"></div>
    <div id="preview-result" hidden>
      <div class="preview-grid" id="preview-stats"></div>
      <p class="hint" id="preview-note"></p>
      <div class="tags" id="preview-tags"></div>
    </div>
    <pre class="log" id="log" aria-label="${tr("run.logLabel")}" aria-live="polite"></pre>
  </section>
</main>

<footer class="statusbar">
  <span id="counts">0</span>
  <span class="status-right"><span class="status-dot" id="status-dot" aria-hidden="true"></span><span id="save-state">${tr("canvas.unsaved")}</span></span>
</footer>

<div class="drawer-backdrop" id="library-backdrop" hidden></div>
<aside class="library-drawer" id="library-drawer" role="dialog" aria-modal="true" aria-labelledby="library-title" hidden data-design="D31">
  <div class="drawer-head">
    <h2 id="library-title">Kütüphane</h2>
    <button class="btn btn-sm ui-btn focus-ring" id="library-close" type="button" aria-label="Kütüphaneyi kapat">Kapat</button>
  </div>
  <label class="sr-only" for="library-search">Kütüphanede ara</label>
  <input class="input ui-input focus-ring" id="library-search" type="search" placeholder="Desen, teknoloji ara…" autocomplete="off">
  <div class="filter-chips" id="library-filters" role="group" aria-label="Kütüphane filtresi"></div>
  <ul class="library-list" id="library-list" role="listbox" aria-label="Kütüphane kartları"></ul>
  <p class="hint" id="library-empty" hidden>Sonuç yok. Aramanı temizle veya başka bir filtre seç.</p>
  <div class="library-detail" id="library-detail" hidden>
    <h3 id="library-detail-name"></h3>
    <p id="library-detail-summary"></p>
    <ul id="library-detail-items"></ul>
    <button class="btn btn-primary ui-btn focus-ring" id="library-add" type="button">Tuvale ekle</button>
  </div>
</aside>

<div class="modal-backdrop" id="command-palette" hidden>
  <div class="dialog palette-dialog" role="dialog" aria-modal="true" aria-label="Komut paleti" data-design="D32">
    <label class="sr-only" for="command-input">Komut ara</label>
    <input class="input ui-input focus-ring" id="command-input" type="search" placeholder="Komut ara… (örn. kütüphane, yerleşim, PNG)" autocomplete="off" role="combobox" aria-controls="command-list" aria-expanded="true">
    <ul class="palette-list" id="command-list" role="listbox" aria-label="Komutlar"></ul>
  </div>
</div>

<div class="modal-backdrop" id="tour-dialog" hidden>
  <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="tour-step-title" aria-describedby="tour-step-body" data-design="D36">
    <ol class="tour-steps" id="tour-steps" aria-hidden="true"></ol>
    <h2 id="tour-step-title"></h2>
    <p id="tour-step-body"></p>
    <p class="hint" id="tour-count" aria-live="polite"></p>
    <div class="dialog-actions">
      <button class="btn ui-btn focus-ring" id="tour-skip" type="button">Atla</button>
      <button class="btn ui-btn focus-ring" id="tour-back" type="button">Geri</button>
      <button class="btn btn-primary ui-btn focus-ring" id="tour-next" type="button">İleri</button>
    </div>
  </div>
</div>

<div class="modal-backdrop" id="shortcuts-dialog" hidden>
  <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title" data-design="D18">
    <h2 id="shortcuts-title">Klavye kısayolları</h2>
    <ul class="shortcut-list">
      <li><span>Düğüm seç ve taşı</span><kbd>Tab / oklar</kbd></li>
      <li><span>Yakınlaştır</span><kbd>+ / -</kbd></li>
      <li><span>Görünümü sıfırla</span><kbd>0</kbd></li>
      <li><span>Kütüphane çekmecesi</span><kbd>Kütüphane</kbd></li>
      <li><span>Komut paleti</span><kbd>Ctrl + K</kbd></li>
      <li><span>Geri al / İleri al</span><kbd>Ctrl + Z / Ctrl + Shift + Z</kbd></li>
      <li><span>Otomatik yerleşim</span><kbd>⤢</kbd></li>
      <li><span>Dışa aktar (PNG / SVG / JSON)</span><kbd>Komut paleti</kbd></li>
      <li><span>Bu yardım</span><kbd>?</kbd></li>
      <li><span>Kapat</span><kbd>Esc</kbd></li>
    </ul>
    <div class="dialog-actions">
      <button class="btn btn-primary ui-btn focus-ring" id="shortcuts-close" type="button">Kapat</button>
    </div>
  </div>
</div>

<div class="modal-backdrop" id="leave-dialog" hidden>
  <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="leave-title" aria-describedby="leave-body">
    <h2 id="leave-title">${tr("canvas.confirmLeaveTitle")}</h2>
    <p id="leave-body">${tr("canvas.confirmLeaveBody")}</p>
    <div class="dialog-actions">
      <button class="btn ui-btn focus-ring" id="leave-cancel" type="button">${tr("canvas.confirmStay")}</button>
      <button class="btn btn-primary ui-btn focus-ring" id="leave-confirm" type="button">${tr("canvas.confirmLeave")}</button>
    </div>
  </div>
</div>

<script>
window.__LOCALE__ = ${JSON.stringify(locale)};
window.__MESSAGES__ = ${messages};
window.__GUEST__ = ${guest ? "true" : "false"};
(function () {
  "use strict";

  var LOCALE = window.__LOCALE__ || "tr";
  var MESSAGES = window.__MESSAGES__ || {};
  var GUEST = window.__GUEST__ === true;
  function T(key, vars) {
    var template = Object.prototype.hasOwnProperty.call(MESSAGES, key) ? MESSAGES[key] : key;
    if (!vars) return template;
    return String(template).replace(/\\{(\\w+)\\}/g, function (match, name) {
      return vars[name] === undefined ? match : String(vars[name]);
    });
  }

  var EMPTY = { version: 1, nodes: [], edges: [], decisions: [], entities: [] };
  var PATTERN_SEEDS = ${safeJson(PATTERN_SEEDS)};
  var LIBRARY = ${safeJson(LIBRARY_CARDS)};
  var LIBRARY_FILTERS = ${safeJson(LIBRARY_FILTERS)};
  var KIND_LABELS = ${safeJson(KIND_LABELS)};
  var NODE_TARGETS = ${safeJson(NODE_TARGETS)};
  // Pure helpers mirror packages/app/src/canvas-tools.ts (tested there).
  function autoLayout(state) {
    var NODE_W = 200;
    var NODE_H = 96;
    var GAP_X = 80;
    var GAP_Y = 52;
    var PAD = 24;
    var clone = JSON.parse(JSON.stringify(state));
    var nodes = clone.nodes || [];
    var edges = clone.edges || [];
    var index = {};
    nodes.forEach(function (node, i) { index[node.id] = i; });
    var layer = nodes.map(function () { return 0; });
    var incoming = nodes.map(function () { return 0; });
    edges.forEach(function (edge) {
      if (edge.from === edge.to) return;
      if (index[edge.from] === undefined || index[edge.to] === undefined) return;
      incoming[index[edge.to]] += 1;
    });
    var queue = [];
    nodes.forEach(function (_node, i) { if (incoming[i] === 0) queue.push(i); });
    var seen = {};
    while (queue.length) {
      var i = queue.shift();
      if (seen[i]) continue;
      seen[i] = true;
      edges.forEach(function (edge) {
        if (index[edge.from] !== i) return;
        var j = index[edge.to];
        if (j === undefined || j === i || seen[j]) return;
        if (layer[j] < layer[i] + 1) layer[j] = layer[i] + 1;
        incoming[j] -= 1;
        if (incoming[j] <= 0) queue.push(j);
      });
    }
    nodes.forEach(function (_node, i) {
      if (seen[i]) return;
      var max = 0;
      edges.forEach(function (edge) {
        if (index[edge.to] === i && index[edge.from] !== undefined && index[edge.from] !== i) {
          max = Math.max(max, layer[index[edge.from]] + 1);
        }
      });
      layer[i] = max;
    });
    var rows = {};
    nodes.forEach(function (node, i) {
      var l = layer[i];
      var row = rows[l] || 0;
      rows[l] = row + 1;
      node.props = node.props && typeof node.props === "object" ? node.props : {};
      node.props.x = PAD + l * (NODE_W + GAP_X);
      node.props.y = PAD + row * (NODE_H + GAP_Y);
    });
    return clone;
  }
  function exportFileName(projectName, date, ext) {
    var ascii = String(projectName || "").trim()
      .replace(/ı/g, "i").replace(/İ/g, "i").replace(/ş/g, "s").replace(/Ş/g, "s")
      .replace(/ğ/g, "g").replace(/Ğ/g, "g").replace(/ç/g, "c").replace(/Ç/g, "c")
      .replace(/ö/g, "o").replace(/Ö/g, "o").replace(/ü/g, "u").replace(/Ü/g, "u")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    var day = date instanceof Date
      ? date.toISOString().slice(0, 10)
      : /^\\d{4}-\\d{2}-\\d{2}$/.test(String(date || "")) ? String(date) : new Date().toISOString().slice(0, 10);
    var suffix = String(ext || "txt").replace(/^\\.+/, "").toLowerCase();
    return (ascii || "architect-canvas") + "-" + day + "." + suffix;
  }
  function canvasJson(state) {
    return JSON.stringify(state, null, 2) + "\\n";
  }
  function canvasToSvg(state, title) {
    var nodes = (state && state.nodes) || [];
    var edges = (state && state.edges) || [];
    var maxX = 0;
    var maxY = 0;
    nodes.forEach(function (node) {
      maxX = Math.max(maxX, Number(node.props && node.props.x) || 0);
      maxY = Math.max(maxY, Number(node.props && node.props.y) || 0);
    });
    var width = Math.max(480, maxX + 200 + 60);
    var height = Math.max(280, maxY + 96 + 60);
    function esc(value) {
      return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    var pos = {};
    nodes.forEach(function (node) {
      pos[node.id] = { x: 30 + (Number(node.props && node.props.x) || 0), y: 30 + (Number(node.props && node.props.y) || 0) };
    });
    var lines = edges.map(function (edge) {
      var a = pos[edge.from];
      var b = pos[edge.to];
      if (!a || !b || edge.from === edge.to) return "";
      return '<line x1="' + (a.x + 200) + '" y1="' + (a.y + 48) + '" x2="' + b.x + '" y2="' + (b.y + 48) + '" stroke="#5EEAD4" stroke-width="2" />';
    }).join("");
    var boxes = nodes.map(function (node) {
      var p = pos[node.id];
      var label = esc(String(node.name || "").slice(0, 26));
      var kind = esc(node.props && node.props.role ? node.props.role : node.kind);
      return '<g><rect x="' + p.x + '" y="' + p.y + '" width="200" height="96" rx="16" fill="#10231D" stroke="#1E3D34" />' +
        '<text x="' + (p.x + 16) + '" y="' + (p.y + 40) + '" fill="#E6F4EF" font-family="Inter, system-ui, sans-serif" font-size="14" font-weight="600">' + label + '</text>' +
        '<text x="' + (p.x + 16) + '" y="' + (p.y + 64) + '" fill="#93B4AA" font-family="Inter, system-ui, sans-serif" font-size="11">' + kind + '</text></g>';
    }).join("");
    var heading = title ? '<title>' + esc(title) + '</title>' : "";
    return '<?xml version="1.0" encoding="UTF-8"?>\\n<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '">' + heading + '<rect width="' + width + '" height="' + height + '" fill="#06120F" />' + lines + boxes + '</svg>\\n';
  }
  function pushHistory(stack, snapshot, limit) {
    var max = typeof limit === "number" && limit > 0 ? limit : 50;
    var next = (stack || []).concat([snapshot]);
    return next.length > max ? next.slice(next.length - max) : next;
  }
  function commandSearch(commands, query) {
    var needle = String(query || "").trim().toLocaleLowerCase("tr-TR");
    if (!needle) return (commands || []).slice();
    var words = needle.split(/\\s+/);
    return (commands || []).filter(function (command) {
      var haystack = [command.label, command.hint || "", command.id].join(" ").toLocaleLowerCase("tr-TR");
      return words.every(function (word) { return haystack.indexOf(word) !== -1; });
    });
  }
  var STORE = "architect-studio:canvas:";
  var COLORS = { service: "var(--accent)", database: "var(--success)", queue: "var(--warning)", external: "var(--purple)", ui: "var(--cyan)" };
  var ROLE_COLORS = { gateway: "var(--purple)", worker: "var(--cyan)", cache: "var(--muted)" };
  var KINDS = ["service", "database", "queue", "external", "ui"];
  var LEGACY_KINDS = { gateway: ["service", "gateway"], worker: ["service", "worker"], cache: ["database", "cache"] };
  var EDGE_TYPES = ["call", "event", "dependency"];
  var EDGE_TYPE_LABELS = { call: "Çağrı", event: "Olay", dependency: "Bağımlılık" };
  var EDGE_STYLES = {
    call: { color: "var(--accent)", width: 2, dash: "", marker: "arrow-call" },
    event: { color: "var(--purple)", width: 2, dash: "8 6", marker: "arrow-event" },
    dependency: { color: "var(--muted)", width: 1.25, dash: "2 5", marker: "arrow-dependency" }
  };
  var NODE_TYPES = ["service", "database", "queue", "gateway", "worker", "cache", "client", "other"];
  var NODE_TYPE_LABELS = { service: "Servis", database: "Veritabanı", queue: "Kuyruk", gateway: "Ağ geçidi", worker: "İşçi", cache: "Önbellek", client: "İstemci", other: "Diğer" };

  var state = JSON.parse(JSON.stringify(EMPTY));
  var projectId = null;
  var projectName = "";
  var csrf = null;
  var selectedId = null;
  var selectedEdgeId = null;
  var animateEdgeId = null;
  var animateNodeId = null;
  var animatePortId = null;
  var saving = false;
  var busy = null;
  var saveState = "unsaved";
  var dirty = false;
  var reason = "";
  var revisionCount = 0;
  var version = null;
  var view = "canvas";
  var zipBlob = null;
  var zipName = "agent-package.zip";
  var zoom = 1;
  var panX = 0;
  var panY = 0;
  var conflictMode = false;
  var pendingHref = null;
  var lastFocusBeforeDialog = null;
  var historyUndo = [];
  var historyRedo = [];
  var HISTORY_LIMIT = 50;
  var nameEditPushed = false;
  var paletteLastFocus = null;

  function byId(id) { return document.getElementById(id); }

  var canvas = byId("canvas");
  var stage = byId("stage");
  var nodesLayer = byId("nodes");
  var edgeLayer = byId("edges");
  var layers = byId("layers");
  var empty = byId("empty");
  var loading = byId("loading");
  var banner = byId("banner");
  var guestBar = byId("guest-bar");
  var bannerText = byId("banner-text");
  var bannerCode = byId("banner-code");
  var reloadLatest = byId("reload-latest");
  var retryLoad = byId("retry-load");
  var inspector = byId("inspector");
  var inspectorEmpty = byId("inspector-empty");
  var nameInput = byId("node-name");
  var nameHint = byId("node-name-hint");
  var kindSelect = byId("node-kind");
  var portOut = byId("node-port");
  var connections = byId("connections");
  var edgeInspector = byId("edge-inspector");
  var edgeSummary = byId("edge-summary");
  var edgeTypes = byId("edge-types");
  var saveButton = byId("save");
  var saveReason = byId("save-reason");
  var chatForm = byId("chat-form");
  var chatInput = byId("chat-input");
  var chatKey = byId("chat-key");
  var chatSend = byId("chat-send");
  var chatReply = byId("chat-reply");
  var chatProposal = byId("chat-proposal");
  var chatChanges = byId("chat-changes");
  var chatApply = byId("chat-apply");
  var chatDiscard = byId("chat-discard");
  var syncForm = byId("sync-form");
  var syncPath = byId("sync-path");
  var syncScan = byId("sync-scan");
  var syncStatus = byId("sync-status");
  var syncReport = byId("sync-report");
  var syncCounts = byId("sync-counts");
  var syncList = byId("sync-list");
  var syncApply = byId("sync-apply");
  var counts = byId("counts");
  var saveLabel = byId("save-state");
  var statusDot = byId("status-dot");
  var workspaceName = byId("workspace-name");
  var previewButton = byId("preview");
  var generateButton = byId("generate");
  var backButton = byId("back");
  var zoomLevel = byId("zoom-level");
  var zoomInButton = byId("zoom-in");
  var zoomOutButton = byId("zoom-out");
  var zoomResetButton = byId("zoom-reset");
  var leaveDialog = byId("leave-dialog");
  var leaveCancel = byId("leave-cancel");
  var leaveConfirm = byId("leave-confirm");

  var runView = byId("run-view");
  var canvasView = byId("canvas-view");
  var runTitle = byId("run-title");
  var runState = byId("run-state");
  var runBanner = byId("run-banner");
  var runBannerText = byId("run-banner-text");
  var runBannerCode = byId("run-banner-code");
  var stepsList = byId("steps");
  var log = byId("log");
  var meta = byId("meta");
  var previewResult = byId("preview-result");
  var previewStats = byId("preview-stats");
  var previewNote = byId("preview-note");
  var previewTags = byId("preview-tags");
  var downloadButton = byId("download");
  var runAgainButton = byId("run-again");

  function nodeById(id) {
    for (var i = 0; i < state.nodes.length; i += 1) if (state.nodes[i].id === id) return state.nodes[i];
    return null;
  }

  function showBanner(textEl, text, codeEl, code, kind) {
    textEl.textContent = text;
    codeEl.textContent = code || "";
    var host = textEl.closest ? textEl.closest(".banner") : null;
    if (!host) return;
    host.hidden = false;
    if (kind === "danger") host.classList.add("danger");
    else host.classList.remove("danger");
  }

  function clearBanner() {
    banner.hidden = true;
    runBanner.hidden = true;
    banner.classList.remove("danger");
    runBanner.classList.remove("danger");
    reloadLatest.hidden = true;
    retryLoad.hidden = true;
    conflictMode = false;
  }

  function request(method, url, body) {
    var headers = { "Accept": "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (csrf) headers["X-CSRF-Token"] = csrf;
    return fetch(url, {
      method: method,
      headers: headers,
      credentials: "same-origin",
      body: body === undefined ? undefined : JSON.stringify(body),
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        return { ok: response.ok, status: response.status, data: data || {} };
      });
    });
  }

  function describe(result) {
    var data = result.data || {};
    var code = data.code ? String(data.code) : "http_" + result.status;
    var parts = [];
    if (data.error) parts.push(String(data.error));
    if (data.message && data.message !== data.error) parts.push(String(data.message));
    if (data.reason) parts.push(T("run.reason", { reason: String(data.reason) }));
    // Kept simple: guest writes never leave the browser, so there is no server error to show.
    var text = parts.join(" · ") || T("common.requestFailed");
    if (result.status === 402) text = T("run.quota") + " " + text;
    if (result.status === 503) text = T("run.endpointClosed") + " " + text;
    if (result.status === 401) text = T("run.sessionRequired") + " " + text;
    if (result.status === 400) text = T("run.bodyMismatch") + " " + text;
    if (result.status === 409) text = T("canvas.conflict") + " " + text;
    return { text: text, code: code };
  }

  function markDirty() {
    dirty = true;
    saveState = "unsaved";
    renderStatus();
  }

  function runViewActive() { return view === "run"; }

  function renderStatus() {
    counts.textContent = runViewActive()
      ? T("canvas.stepsCount", { count: document.querySelectorAll("#steps .step").length })
      : T("canvas.counts", { nodes: state.nodes.length, edges: state.edges.length });
    var stateKey = saveState === "saved" ? "canvas.saved" : saveState === "failed" ? "canvas.saveFailed" : "canvas.unsaved";
    var label = busy ? busy : saving ? T("canvas.savingState") : T(stateKey);
    saveLabel.textContent = label;
    statusDot.className = "status-dot" + (saving ? "" : saveState === "saved" ? " saved" : runViewActive() ? "" : " dirty");
  }

  function blockers() {
    var list = [];
    // A guest canvas is browser-only: nothing can be saved or run.
    if (GUEST) list.push(T("guest.saveDisabled"));
    if (!projectId) list.push(T("canvas.blockNoProject"));
    if (state.nodes.length === 0) list.push(T("canvas.blockEmpty"));
    return list;
  }

  function updateSaveButton() {
    var list = blockers();
    reason = list.length ? list[0] : "";
    saveButton.disabled = saving || reason !== "";
    saveButton.textContent = saving ? T("canvas.saving") : T("canvas.save");
    saveReason.textContent = reason;
    saveReason.hidden = reason === "";
    saveReason.setAttribute("title", list.join(" "));
    updateRunButtons();
  }

  function updateRunButtons() {
    var blocked = blockers().length > 0;
    var running = busy !== null;
    previewButton.disabled = blocked || running;
    generateButton.disabled = blocked || running;
    generateButton.textContent = busy === T("canvas.generating") ? T("canvas.generating") : T("canvas.generate");
    previewButton.textContent = busy === T("canvas.previewing") ? T("canvas.previewing") : T("canvas.preview");
    var why = blocked ? T("canvas.blockRun") : "";
    previewButton.setAttribute("title", why);
    generateButton.setAttribute("title", why);
  }

  function applyTransform() {
    stage.style.transform = "translate(" + panX + "px, " + panY + "px) scale(" + zoom + ")";
    canvas.style.backgroundSize = (40 * zoom) + "px " + (40 * zoom) + "px";
    canvas.style.backgroundPosition = panX + "px " + panY + "px";
    zoomLevel.textContent = Math.round(zoom * 100) + "%";
  }

  function setZoom(next, originX, originY) {
    var clamped = Math.min(2, Math.max(0.4, next));
    if (originX === undefined) originX = 0;
    if (originY === undefined) originY = 0;
    var ratio = clamped / zoom;
    panX = originX - (originX - panX) * ratio;
    panY = originY - (originY - panY) * ratio;
    zoom = clamped;
    applyTransform();
  }

  /**
   * Fit every node inside the visible canvas. Small screens use this on load so
   * seeded pattern nodes are not cut off by the right edge; the user can still
   * pan, zoom and drag after that.
   */
  function fitView() {
    if (!state.nodes.length) {
      zoom = 1;
      panX = 0;
      panY = 0;
      applyTransform();
      return;
    }
    var minX = Infinity;
    var minY = Infinity;
    var maxX = -Infinity;
    var maxY = -Infinity;
    state.nodes.forEach(function (node) {
      var x = Number(node.props.x) || 0;
      var y = Number(node.props.y) || 0;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + 200);
      maxY = Math.max(maxY, y + 96);
    });
    var width = Math.max(1, maxX - minX);
    var height = Math.max(1, maxY - minY);
    var cw = canvas.clientWidth || 0;
    var ch = canvas.clientHeight || 0;
    if (!cw || !ch) {
      applyTransform();
      return;
    }
    var pad = 16;
    zoom = Math.min(1, Math.max(0.25, Math.min((cw - pad * 2) / width, (ch - pad * 2) / height)));
    panX = (cw - width * zoom) / 2 - minX * zoom;
    panY = (ch - height * zoom) / 2 - minY * zoom;
    applyTransform();
  }

  function edgeTypeOf(edge) {
    return edge && EDGE_TYPES.indexOf(edge.type) !== -1 ? edge.type : "call";
  }

  function edgeById(id) {
    for (var i = 0; i < state.edges.length; i += 1) if (state.edges[i].id === id) return state.edges[i];
    return null;
  }

  function renderEdgeDefs(svgNs) {
    var defs = document.createElementNS(svgNs, "defs");
    EDGE_TYPES.forEach(function (type) {
      var style = EDGE_STYLES[type];
      var marker = document.createElementNS(svgNs, "marker");
      marker.setAttribute("id", style.marker);
      marker.setAttribute("viewBox", "0 0 10 10");
      marker.setAttribute("refX", "8");
      marker.setAttribute("refY", "5");
      marker.setAttribute("markerWidth", type === "dependency" ? "5" : "7");
      marker.setAttribute("markerHeight", type === "dependency" ? "5" : "7");
      marker.setAttribute("orient", "auto-start-reverse");
      var arrow = document.createElementNS(svgNs, "path");
      arrow.setAttribute("d", "M0,0 L10,5 L0,10 z");
      arrow.setAttribute("fill", type === "event" ? "var(--surface-base)" : style.color);
      arrow.setAttribute("stroke", style.color);
      arrow.setAttribute("stroke-width", type === "event" || type === "dependency" ? "1.5" : "0");
      marker.appendChild(arrow);
      defs.appendChild(marker);
    });
    edgeLayer.appendChild(defs);
  }

  function selectEdge(id) {
    selectedEdgeId = id;
    selectedId = null;
    render();
    var group = edgeLayer.querySelector('[data-edge-group="' + id + '"]');
    if (group && group.focus) {
      try { group.focus({ preventScroll: true }); } catch (error) { group.focus(); }
    }
  }

  function renderEdges() {
    edgeLayer.textContent = "";
    var svgNs = "http://www.w3.org/2000/svg";
    renderEdgeDefs(svgNs);
    state.edges.forEach(function (edge) {
      var from = nodeById(edge.from);
      var to = nodeById(edge.to);
      if (!from || !to) return;
      var type = edgeTypeOf(edge);
      var style = EDGE_STYLES[type];
      var x1 = Number(from.props.x) + 200;
      var y1 = Number(from.props.y) + 48;
      var x2 = Number(to.props.x);
      var y2 = Number(to.props.y) + 48;
      var midX = (x1 + x2) / 2;
      var midY = (y1 + y2) / 2;
      var points = x1 + "," + y1 + " " + midX + "," + y1 + " " + midX + "," + y2 + " " + x2 + "," + y2;

      var group = document.createElementNS(svgNs, "g");
      group.setAttribute("class", "edge-group edge-" + type + (edge.id === selectedEdgeId ? " selected" : ""));
      group.setAttribute("data-edge-group", edge.id);
      group.setAttribute("data-edge-type", type);
      group.setAttribute("tabindex", "0");
      group.setAttribute("role", "button");
      group.setAttribute("aria-label", EDGE_TYPE_LABELS[type] + ": " + from.name + " → " + to.name);

      var hit = document.createElementNS(svgNs, "polyline");
      hit.setAttribute("points", points);
      hit.setAttribute("fill", "none");
      hit.setAttribute("stroke", "transparent");
      hit.setAttribute("stroke-width", "14");
      hit.setAttribute("class", "edge-hit");
      group.appendChild(hit);

      var line = document.createElementNS(svgNs, "polyline");
      line.setAttribute("points", points);
      line.setAttribute("fill", "none");
      line.setAttribute("stroke", style.color);
      line.setAttribute("stroke-width", String(style.width));
      if (style.dash) line.setAttribute("stroke-dasharray", style.dash);
      line.setAttribute("marker-end", "url(#" + style.marker + ")");
      line.setAttribute("data-edge", edge.id);
      line.setAttribute("data-edge-kind", type);
      line.setAttribute("class", "edge-line" + (edge.id === animateEdgeId ? " edge-draw" : ""));
      if (edge.id === animateEdgeId) line.setAttribute("pathLength", "100");
      group.appendChild(line);

      var pillText = EDGE_TYPE_LABELS[type];
      var pillWidth = pillText.length * 6 + 14;
      var pillBg = document.createElementNS(svgNs, "rect");
      pillBg.setAttribute("x", String(midX - pillWidth / 2));
      pillBg.setAttribute("y", String(midY - 9));
      pillBg.setAttribute("width", String(pillWidth));
      pillBg.setAttribute("height", "18");
      pillBg.setAttribute("rx", "9");
      pillBg.setAttribute("class", "edge-pill-bg");
      group.appendChild(pillBg);
      var pill = document.createElementNS(svgNs, "text");
      pill.setAttribute("x", String(midX));
      pill.setAttribute("y", String(midY + 3));
      pill.setAttribute("text-anchor", "middle");
      pill.setAttribute("class", "edge-pill-text");
      pill.setAttribute("data-edge-label", edge.id);
      pill.textContent = pillText;
      group.appendChild(pill);

      if (type === "event") {
        var flow = document.createElementNS(svgNs, "polyline");
        flow.setAttribute("points", points);
        flow.setAttribute("fill", "none");
        flow.setAttribute("stroke", "var(--accent-hover)");
        flow.setAttribute("stroke-width", "3");
        flow.setAttribute("stroke-linecap", "round");
        flow.setAttribute("stroke-dasharray", "2 16");
        flow.setAttribute("class", "edge-flow edge-particles");
        flow.setAttribute("data-edge-particles", edge.id);
        flow.setAttribute("aria-hidden", "true");
        group.appendChild(flow);
      }

      group.addEventListener("click", function (event) {
        if (event.stopPropagation) event.stopPropagation();
        selectEdge(edge.id);
      });
      group.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectEdge(edge.id);
        }
      });
      edgeLayer.appendChild(group);
    });
    animateEdgeId = null;
  }

  function incomingEdgeCount(id) {
    var total = 0;
    state.edges.forEach(function (edge) { if (edge.from === id || edge.to === id) total += 1; });
    return total;
  }

  function cardLabel(node) {
    return T("canvas.nodeLabel", { name: node.name, kind: node.kind, connections: incomingEdgeCount(node.id) });
  }

  function nodeTypeOf(node) {
    if (node.kind === "database" && node.props.role === "cache") return "cache";
    if (node.kind === "service" && node.props.role === "gateway") return "gateway";
    if (node.kind === "service" && node.props.role === "worker") return "worker";
    if (node.kind === "ui") return "client";
    if (node.kind === "external") return "other";
    if (node.kind === "service" || node.kind === "database" || node.kind === "queue") return node.kind;
    return "other";
  }

  function applyNodeType(node, type) {
    if (type === "queue") node.kind = "queue";
    else if (type === "database" || type === "cache") node.kind = "database";
    else if (type === "client") node.kind = "ui";
    else if (type === "other") node.kind = "external";
    else node.kind = "service";
    if (type === "gateway" || type === "worker" || type === "cache") node.props.role = type;
    else delete node.props.role;
  }

  function cardFor(node) {
    var card = document.createElement("div");
    card.className = "node" + (node.id === animateNodeId ? " node-enter" : "");
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-selected", node.id === selectedId ? "true" : "false");
    card.setAttribute("data-node", node.id);
    card.setAttribute("aria-label", cardLabel(node));
    card.style.left = Number(node.props.x) + "px";
    card.style.top = Number(node.props.y) + "px";

    var head = document.createElement("div");
    head.className = "node-head";
    var icon = document.createElement("span");
    icon.className = "node-icon";
    icon.style.background = colorFor(node);
    icon.setAttribute("aria-hidden", "true");
    var titles = document.createElement("div");
    titles.style.minWidth = "0";
    var title = document.createElement("div");
    title.className = "node-title";
    title.textContent = node.name;
    var kind = document.createElement("div");
    kind.className = "node-kind";
    kind.textContent = NODE_TYPE_LABELS[nodeTypeOf(node)] || node.kind;
    titles.appendChild(title);
    titles.appendChild(kind);
    head.appendChild(icon);
    head.appendChild(titles);

    var info = document.createElement("div");
    info.className = "node-meta";
    var port = node.props.port ? ":" + node.props.port : T("canvas.portMissing");
    info.textContent = T("canvas.nodeMeta", { port: port, connections: incomingEdgeCount(node.id) });

    card.appendChild(head);
    card.appendChild(info);
    var portDot = document.createElement("span");
    portDot.className = "node-port" + (node.id === animatePortId ? " flash" : "");
    portDot.setAttribute("aria-hidden", "true");
    card.appendChild(portDot);
    return card;
  }

  function renderMinimap() {
    var host = byId("minimap-nodes");
    if (!host) return;
    host.textContent = "";
    var bounds = minimapBounds();
    state.nodes.forEach(function (node) {
      var x = Number(node.props.x) || 0;
      var y = Number(node.props.y) || 0;
      var rect = document.createElement("span");
      rect.className = "minimap-node";
      rect.style.left = (4 + (x / bounds.width) * 148) + "px";
      rect.style.top = (18 + (y / bounds.height) * 62) + "px";
      rect.style.width = "16px";
      rect.style.height = "8px";
      host.appendChild(rect);
    });
  }

  function renderLayers() {
    layers.textContent = "";
    state.nodes.forEach(function (node) {
      var li = document.createElement("li");
      var button = document.createElement("button");
      button.type = "button";
      button.className = "layer";
      button.textContent = node.name + " · " + (NODE_TYPE_LABELS[nodeTypeOf(node)] || node.kind);
      button.setAttribute("data-layer", node.id);
      if (node.id === selectedId) button.setAttribute("aria-current", "true");
      li.appendChild(button);
      layers.appendChild(li);
    });
  }

  function renderInspector() {
    var edge = selectedEdgeId ? edgeById(selectedEdgeId) : null;
    if (selectedEdgeId && !edge) selectedEdgeId = null;
    var node = edge ? null : (selectedId ? nodeById(selectedId) : null);
    if (edge) selectedId = null;
    inspector.hidden = !node;
    edgeInspector.hidden = !edge;
    inspectorEmpty.hidden = !!node || !!edge;
    if (edge) {
      var edgeFrom = nodeById(edge.from);
      var edgeTo = nodeById(edge.to);
      edgeSummary.textContent = (edgeFrom ? edgeFrom.name : edge.from) + " → " + (edgeTo ? edgeTo.name : edge.to);
      var currentType = edgeTypeOf(edge);
      Array.prototype.forEach.call(edgeTypes.querySelectorAll("[data-edge-type-option]"), function (option) {
        option.setAttribute("aria-checked", option.getAttribute("data-edge-type-option") === currentType ? "true" : "false");
      });
      return;
    }
    if (!node) return;
    if (document.activeElement !== nameInput && nameInput.value !== node.name) nameInput.value = node.name;
    kindSelect.value = nodeTypeOf(node);
    portOut.textContent = node.props.port ? String(node.props.port) : "—";
    connections.textContent = "";
    var found = 0;
    state.edges.forEach(function (edgeItem) {
      if (edgeItem.from !== node.id && edgeItem.to !== node.id) return;
      found += 1;
      var otherId = edgeItem.from === node.id ? edgeItem.to : edgeItem.from;
      var other = nodeById(otherId);
      var li = document.createElement("li");
      li.textContent = (edgeItem.from === node.id ? "→ " : "← ") + (other ? other.name : otherId) + " (" + edgeItem.protocol + " · " + EDGE_TYPE_LABELS[edgeTypeOf(edgeItem)] + ")";
      connections.appendChild(li);
    });
    if (found === 0) {
      var none = document.createElement("li");
      none.textContent = T("canvas.noConnections");
      connections.appendChild(none);
    }
  }

  function render() {
    nodesLayer.textContent = "";
    state.nodes.forEach(function (node) { nodesLayer.appendChild(cardFor(node)); });
    animateNodeId = null;
    animatePortId = null;
    empty.hidden = state.nodes.length > 0 || !loading.hidden;
    renderEdges();
    renderLayers();
    renderInspector();
    applyTransform();
    renderMinimap();
    renderStatus();
    updateSaveButton();
  }

  function persistLocal() {
    if (!projectId) return;
    try { window.localStorage.setItem(STORE + projectId, JSON.stringify(state)); } catch (error) { /* storage may be off */ }
  }

  function loadLocal() {
    if (!projectId) return null;
    try {
      var raw = window.localStorage.getItem(STORE + projectId);
      return raw ? JSON.parse(raw) : null;
    } catch (error) { return null; }
  }

  function colorFor(node) {
    return ROLE_COLORS[node.props.role] || COLORS[node.kind] || "var(--muted)";
  }

  function addNode(kind, label, role) {
    remember();
    var index = state.nodes.length;
    // Wrap cards into as many columns as the canvas can show, so a phone
    // gets one column of fully visible cards instead of cards off the edge.
    var canvasWidth = canvas.clientWidth || 640;
    var cols = Math.max(1, Math.floor((canvasWidth - 24) / 212));
    var x = 12 + (index % cols) * 212;
    var y = 24 + Math.floor(index / cols) * 132;
    var id = "n" + Date.now().toString(36) + index;
    var props = { x: x, y: y };
    if (role) props.role = role;
    state.nodes.push({ id: id, kind: kind, name: label + " " + (index + 1), props: props });
    selectedId = id;
    selectedEdgeId = null;
    animateNodeId = id;
    markDirty();
    persistLocal();
    render();
  }

  function normalizeState(input) {
    if (!input || !input.nodes) return null;
    var nodes = [];
    input.nodes.forEach(function (node) {
      var kind = node.kind;
      var props = node.props && typeof node.props === "object" ? node.props : {};
      if (KINDS.indexOf(kind) === -1) {
        var legacy = LEGACY_KINDS[kind];
        if (legacy) {
          kind = legacy[0];
          props = Object.assign({}, props, { role: props.role || legacy[1] });
        } else {
          kind = "service";
        }
      }
      nodes.push({ id: node.id, kind: kind, name: node.name || kind, props: props });
    });
    var ids = nodes.map(function (node) { return node.id; });
    return {
      version: 1,
      nodes: nodes,
      edges: (input.edges || []).filter(function (edge) {
        return edge.from !== edge.to && ids.indexOf(edge.from) !== -1 && ids.indexOf(edge.to) !== -1;
      }).map(function (edge) {
        var normalized = { id: edge.id, from: edge.from, to: edge.to, protocol: edge.protocol || "http", type: edgeTypeOf(edge) };
        if (edge.contractRef) normalized.contractRef = edge.contractRef;
        return normalized;
      }),
      decisions: input.decisions || [],
      entities: input.entities || []
    };
  }

  function connect(fromId, toId) {
    if (fromId === toId) return;
    var exists = state.edges.some(function (edge) { return edge.from === fromId && edge.to === toId; });
    if (exists) return;
    remember();
    var edgeId = "e" + Date.now().toString(36);
    state.edges.push({ id: edgeId, from: fromId, to: toId, protocol: "http", type: "call" });
    animateEdgeId = edgeId;
    animatePortId = toId;
    markDirty();
    persistLocal();
  }

  function onClickNode(id) {
    selectedEdgeId = null;
    if (selectedId && selectedId !== id) {
      connect(selectedId, id);
      selectedId = id;
      render();
      return;
    }
    selectedId = id;
    render();
  }

  function deleteSelected() {
    if (!selectedId) return;
    remember();
    state.nodes = state.nodes.filter(function (node) { return node.id !== selectedId; });
    state.edges = state.edges.filter(function (edge) { return edge.from !== selectedId && edge.to !== selectedId; });
    selectedId = null;
    markDirty();
    persistLocal();
    render();
  }

  var drag = null;
  var panDrag = null;

  function pointOf(event) {
    if (event.touches && event.touches.length) {
      return { x: event.touches[0].clientX, y: event.touches[0].clientY };
    }
    return { x: event.clientX, y: event.clientY };
  }

  function startNodeDrag(card, clientX, clientY) {
    var node = nodeById(card.getAttribute("data-node"));
    if (!node) return false;
    drag = {
      id: node.id,
      startX: clientX,
      startY: clientY,
      x: Number(node.props.x),
      y: Number(node.props.y),
      moved: false,
      card: card,
      before: snapshot()
    };
    card.classList.add("dragging");
    return true;
  }

  nodesLayer.addEventListener("mousedown", function (event) {
    var card = event.target.closest ? event.target.closest(".node") : null;
    if (!card) return;
    event.preventDefault();
    startNodeDrag(card, event.clientX, event.clientY);
  });

  window.addEventListener("mousemove", function (event) {
    if (drag) {
      var dx = event.clientX - drag.startX;
      var dy = event.clientY - drag.startY;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      drag.moved = true;
      var node = nodeById(drag.id);
      if (!node) return;
      node.props.x = Math.max(0, Math.round((drag.x + dx / zoom) * 100) / 100);
      node.props.y = Math.max(0, Math.round((drag.y + dy / zoom) * 100) / 100);
      drag.card.style.left = node.props.x + "px";
      drag.card.style.top = node.props.y + "px";
      renderEdges();
      return;
    }
    if (panDrag) {
      panX = panDrag.x + (event.clientX - panDrag.startX);
      panY = panDrag.y + (event.clientY - panDrag.startY);
      applyTransform();
    }
  });

  window.addEventListener("mouseup", function () {
    if (drag) {
      var moved = drag.moved;
      var id = drag.id;
      if (drag.card) drag.card.classList.remove("dragging");
      drag = null;
      if (moved) {
        recordSnapshot(drag && drag.before);
        markDirty();
        persistLocal();
        render();
        return;
      }
      onClickNode(id);
    }
    panDrag = null;
  });

  nodesLayer.addEventListener("touchstart", function (event) {
    var card = event.target.closest ? event.target.closest(".node") : null;
    if (!card) return;
    var point = pointOf(event);
    if (startNodeDrag(card, point.x, point.y) && event.cancelable) event.preventDefault();
  }, { passive: false });

  canvas.addEventListener("touchstart", function (event) {
    if (drag) return;
    if (event.target.closest && event.target.closest(".node")) return;
    var point = pointOf(event);
    panDrag = { startX: point.x, startY: point.y, x: panX, y: panY };
  }, { passive: true });

  canvas.addEventListener("touchmove", function (event) {
    var point = pointOf(event);
    if (drag) {
      var dx = (point.x - drag.startX) / zoom;
      var dy = (point.y - drag.startY) / zoom;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      drag.moved = true;
      var node = nodeById(drag.id);
      if (!node) return;
      node.props.x = Math.max(0, Math.round((drag.x + dx) * 100) / 100);
      node.props.y = Math.max(0, Math.round((drag.y + dy) * 100) / 100);
      drag.card.style.left = node.props.x + "px";
      drag.card.style.top = node.props.y + "px";
      renderEdges();
      if (event.cancelable) event.preventDefault();
      return;
    }
    if (panDrag) {
      panX = panDrag.x + (point.x - panDrag.startX);
      panY = panDrag.y + (point.y - panDrag.startY);
      applyTransform();
      if (event.cancelable) event.preventDefault();
    }
  }, { passive: false });

  canvas.addEventListener("touchend", function () {
    if (drag) {
      var moved = drag.moved;
      var id = drag.id;
      var dragBefore = drag.before;
      if (drag.card) drag.card.classList.remove("dragging");
      drag = null;
      if (moved) {
        recordSnapshot(dragBefore);
        markDirty();
        persistLocal();
        render();
      } else {
        onClickNode(id);
      }
    }
    panDrag = null;
  });

  canvas.addEventListener("mousedown", function (event) {
    if (event.target.closest && event.target.closest(".node")) return;
    if (event.target.closest && event.target.closest(".edge-group")) return;
    if (selectedEdgeId) { selectedEdgeId = null; render(); }
    if (panDrag) return;
    panDrag = { startX: event.clientX, startY: event.clientY, x: panX, y: panY };
  });

  canvas.addEventListener("wheel", function (event) {
    if (!event.deltaY) return;
    event.preventDefault();
    var rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { left: 0, top: 0 };
    var factor = event.deltaY < 0 ? 1.1 : 0.9;
    setZoom(zoom * factor, event.clientX - rect.left, event.clientY - rect.top);
  }, { passive: false });

  nodesLayer.addEventListener("keydown", function (event) {
    var card = event.target.closest ? event.target.closest(".node") : null;
    if (!card) return;
    var id = card.getAttribute("data-node");
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onClickNode(id);
      return;
    }
    var node = nodeById(id);
    if (!node) return;
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      selectedId = id;
      deleteSelected();
      return;
    }
    var step = event.shiftKey ? 1 : 8;
    var beforeMove = snapshot();
    var moved = true;
    if (event.key === "ArrowLeft") node.props.x = Math.max(0, Number(node.props.x) - step);
    else if (event.key === "ArrowRight") node.props.x = Number(node.props.x) + step;
    else if (event.key === "ArrowUp") node.props.y = Math.max(0, Number(node.props.y) - step);
    else if (event.key === "ArrowDown") node.props.y = Number(node.props.y) + step;
    else if (event.key === "Escape") { selectedId = null; render(); return; }
    else moved = false;
    if (!moved) return;
    event.preventDefault();
    recordSnapshot(beforeMove);
    selectedId = id;
    card.style.left = node.props.x + "px";
    card.style.top = node.props.y + "px";
    card.setAttribute("aria-selected", "true");
    renderEdges();
    markDirty();
    persistLocal();
  });

  byId("palette").addEventListener("click", function (event) {
    var button = event.target.closest ? event.target.closest(".palette-row") : null;
    if (!button) return;
    addNode(button.getAttribute("data-kind"), button.getAttribute("data-label"), button.getAttribute("data-role"));
  });

  layers.addEventListener("click", function (event) {
    var button = event.target.closest ? event.target.closest(".layer") : null;
    if (!button) return;
    selectedId = button.getAttribute("data-layer");
    selectedEdgeId = null;
    render();
    var node = selectedId ? nodeById(selectedId) : null;
    if (node) {
      var targetX = node.props.x * zoom + panX;
      var targetY = node.props.y * zoom + panY;
      panX -= Math.max(0, targetX - canvas.clientWidth / 2);
      panY -= Math.max(0, targetY - canvas.clientHeight / 2);
      applyTransform();
    }
  });

  function commitName(raw, finalize) {
    var node = selectedId ? nodeById(selectedId) : null;
    if (!node) return;
    var value = String(raw == null ? "" : raw).slice(0, 80);
    var trimmed = value.trim();
    if (!trimmed) {
      nameInput.setAttribute("aria-invalid", "true");
      nameHint.hidden = false;
      if (finalize) {
        nameInput.value = node.name;
        nameInput.removeAttribute("aria-invalid");
        nameHint.hidden = true;
      }
      return;
    }
    node.name = trimmed;
    nameInput.removeAttribute("aria-invalid");
    nameHint.hidden = true;
    if (finalize && nameInput.value !== trimmed) nameInput.value = trimmed;
    markDirty();
    persistLocal();
    var card = nodesLayer.querySelector('[data-node="' + node.id + '"]');
    if (card) {
      var title = card.querySelector(".node-title");
      if (title) title.textContent = node.name;
      card.setAttribute("aria-label", cardLabel(node));
    }
    renderLayers();
  }

  nameInput.addEventListener("input", function () {
    var value = nameInput.value.slice(0, 80);
    if (nameInput.value !== value) nameInput.value = value;
    var editing = selectedId ? nodeById(selectedId) : null;
    if (editing && editing.name !== value && !nameEditPushed) { remember(); nameEditPushed = true; }
    commitName(value, false);
  });
  nameInput.addEventListener("change", function () { commitName(nameInput.value, true); nameEditPushed = false; });
  nameInput.addEventListener("blur", function () { commitName(nameInput.value, true); nameEditPushed = false; });

  kindSelect.addEventListener("change", function () {
    var node = selectedId ? nodeById(selectedId) : null;
    if (!node) return;
    remember();
    applyNodeType(node, kindSelect.value);
    markDirty();
    persistLocal();
    render();
  });

  edgeTypes.addEventListener("click", function (event) {
    var option = event.target.closest ? event.target.closest("[data-edge-type-option]") : null;
    if (!option) return;
    var edge = selectedEdgeId ? edgeById(selectedEdgeId) : null;
    if (!edge) return;
    remember();
    edge.type = option.getAttribute("data-edge-type-option") || "call";
    markDirty();
    persistLocal();
    render();
  });

  zoomInButton.addEventListener("click", function () { setZoom(zoom * 1.2, canvas.clientWidth / 2, canvas.clientHeight / 2); });
  zoomOutButton.addEventListener("click", function () { setZoom(zoom / 1.2, canvas.clientWidth / 2, canvas.clientHeight / 2); });
  zoomResetButton.addEventListener("click", function () { zoom = 1; panX = 0; panY = 0; applyTransform(); });

  canvas.addEventListener("keydown", function (event) {
    if (event.key === "+" || event.key === "=") { event.preventDefault(); setZoom(zoom * 1.2); return; }
    if (event.key === "-" || event.key === "_") { event.preventDefault(); setZoom(zoom / 1.2); return; }
    if (event.key === "0") { event.preventDefault(); zoom = 1; panX = 0; panY = 0; applyTransform(); return; }
    if (!selectedId) return;
    var node = nodeById(selectedId);
    if (!node) return;
    var step = event.shiftKey ? 1 : 8;
    var beforeMove = snapshot();
    var moved = true;
    if (event.key === "ArrowLeft") node.props.x = Math.max(0, Number(node.props.x) - step);
    else if (event.key === "ArrowRight") node.props.x = Number(node.props.x) + step;
    else if (event.key === "ArrowUp") node.props.y = Math.max(0, Number(node.props.y) - step);
    else if (event.key === "ArrowDown") node.props.y = Number(node.props.y) + step;
    else if (event.key === "Escape") { selectedId = null; render(); return; }
    else if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); deleteSelected(); return; }
    else moved = false;
    if (!moved) return;
    event.preventDefault();
    recordSnapshot(beforeMove);
    var card = nodesLayer.querySelector('[data-node="' + node.id + '"]');
    if (card) { card.style.left = node.props.x + "px"; card.style.top = node.props.y + "px"; }
    renderEdges();
    markDirty();
    persistLocal();
  });

  window.addEventListener("keydown", function (event) {
    var typing = event.target && (event.target.tagName === "INPUT" || event.target.tagName === "SELECT" || event.target.tagName === "TEXTAREA");
    var mod = event.ctrlKey || event.metaKey;
    if (mod && !event.altKey && (event.key === "k" || event.key === "K")) {
      event.preventDefault();
      if (byId("command-palette").hidden) openPalette(); else closePalette();
      return;
    }
    if (mod && !event.altKey && (event.key === "z" || event.key === "Z")) {
      if (typing) return;
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
      return;
    }
    if (mod && !event.altKey && (event.key === "y" || event.key === "Y")) {
      if (typing) return;
      event.preventDefault();
      redo();
      return;
    }
    if (!typing && event.key === "?" && byId("command-palette").hidden && byId("library-drawer").hidden && byId("tour-dialog").hidden) {
      event.preventDefault();
      if (byId("shortcuts-dialog").hidden) openShortcutsDialog(); else byId("shortcuts-dialog").hidden = true;
      return;
    }
    if (event.key === "Escape" && (selectedId || selectedEdgeId)) { selectedId = null; selectedEdgeId = null; render(); return; }
    if (!typing && (event.key === "Delete" || event.key === "Backspace")) {
      if (selectedId) { event.preventDefault(); deleteSelected(); return; }
      if (selectedEdgeId) { event.preventDefault(); deleteSelectedEdge(); return; }
    }
  });

  // --- save, reload and leave guard ---------------------------------------

  function loadCanvas() {
    if (!projectId) return Promise.resolve(null);
    loading.hidden = false;
    empty.hidden = true;
    return request("GET", "/api/projects/" + encodeURIComponent(projectId) + "/canvas").then(function (detail) {
      loading.hidden = true;
      if (!detail.ok) {
        var failure = describe(detail);
        showBanner(bannerText, failure.text, bannerCode, failure.code, "danger");
        retryLoad.hidden = false;
        render();
        return null;
      }
      if (detail.data.project) {
        projectName = detail.data.project.name || projectName;
        workspaceName.textContent = projectName + " · " + (detail.data.revisions ? detail.data.revisions.length : revisionCount) + " rev";
      }
      revisionCount = detail.data.revisions ? detail.data.revisions.length : revisionCount;
      version = detail.data.version || detail.data.revisionId || null;
      var serverState = normalizeState(detail.data.state);
      if (serverState) {
        state = serverState;
        dirty = false;
        saveState = "saved";
        clearBanner();
      } else {
        var cached = normalizeState(loadLocal());
        if (cached) {
          state = cached;
          dirty = true;
          saveState = "unsaved";
        } else {
          state = JSON.parse(JSON.stringify(EMPTY));
          dirty = false;
          saveState = "unsaved";
        }
      }
      selectedId = selectedId && nodeById(selectedId) ? selectedId : null;
      render();
      return detail;
    }).catch(function () {
      loading.hidden = true;
      showBanner(bannerText, T("common.networkError"), bannerCode, "network_error", "danger");
      retryLoad.hidden = false;
      render();
      return null;
    });
  }

  reloadLatest.addEventListener("click", function () {
    clearBanner();
    loadCanvas();
  });

  retryLoad.addEventListener("click", function () {
    clearBanner();
    if (!projectId) boot();
    else loadCanvas();
  });

  // --- code → canvas -------------------------------------------------------
  // The scan is real repository data (the same reverse engine the CLI uses).
  // It never writes: the report is shown, and only "apply" saves a revision.

  var scanning = false;
  var codeMerge = null;

  function clearSyncReport() {
    codeMerge = null;
    syncReport.hidden = true;
    syncList.textContent = "";
    syncApply.disabled = true;
  }

  function renderSyncReport(report) {
    syncList.textContent = "";
    var counts = report.counts || {};
    syncCounts.textContent =
      (counts.total || 0) === 0
        ? T("canvas.syncNone")
        : String(counts.onlyCanvas || 0) + " " + T("canvas.syncOnlyCanvas") + " · " +
          String(counts.onlyCode || 0) + " " + T("canvas.syncOnlyCode") + " · " +
          String(counts.changed || 0) + " " + T("canvas.syncChanged");
    [
      ["canvas.syncOnlyCanvas", report.onlyCanvas || []],
      ["canvas.syncOnlyCode", report.onlyCode || []],
      ["canvas.syncChanged", report.changed || []],
    ].forEach(function (group) {
      group[1].forEach(function (entry) {
        var item = document.createElement("li");
        var head = document.createElement("strong");
        head.textContent = T(group[0]) + " · " + String(entry.kind) + ": " + String(entry.label || entry.id);
        item.appendChild(head);
        if (entry.detail) item.appendChild(document.createTextNode(" — " + String(entry.detail)));
        syncList.appendChild(item);
      });
    });
    syncReport.hidden = false;
  }

  syncForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (scanning || !projectId) return;
    var path = syncPath.value.trim();
    if (!path) {
      syncPath.focus();
      return;
    }
    scanning = true;
    syncScan.disabled = true;
    clearSyncReport();
    syncStatus.hidden = true;
    request("POST", "/api/projects/" + encodeURIComponent(projectId) + "/drift", {
      path: path,
      state: state,
    })
      .then(function (result) {
        scanning = false;
        syncScan.disabled = false;
        if (!result.ok) {
          var failed = describe(result);
          showBanner(bannerText, failed.text, bannerCode, failed.code, "danger");
          return;
        }
        var data = result.data || {};
        var merged = data.merged || {};
        codeMerge = merged.state || null;
        syncStatus.hidden = false;
        syncStatus.textContent = (data.code && data.code.summary) || data.path || "";
        renderSyncReport(data.drift || {});
        var changes =
          (merged.addedNodes || []).length + (merged.updatedNodes || []).length + (merged.addedEdges || []).length;
        syncApply.disabled = !codeMerge || changes === 0;
      })
      .catch(function () {
        scanning = false;
        syncScan.disabled = false;
        showBanner(bannerText, T("common.networkError"), bannerCode, "network_error", "danger");
      });
  });

  syncApply.addEventListener("click", function () {
    if (!codeMerge || saving || !projectId) return;
    var merged = codeMerge;
    writeCanvas(
      { state: merged, version: version, message: T("canvas.sync"), source: "code" },
      function () {
        state = merged;
        clearSyncReport();
      },
    );
  });

  // One write path for canvas saves and approved chat proposals: the same
  // version check and the same 409 conflict branch.
  function writeCanvas(change, onSaved) {
    saving = true;
    renderStatus();
    updateSaveButton();
    request("PUT", "/api/projects/" + encodeURIComponent(projectId) + "/canvas", change).then(function (result) {
      saving = false;
      if (!result.ok) {
        saveState = "failed";
        var described = describe(result);
        if (result.status === 409) {
          conflictMode = true;
          showBanner(bannerText, T("canvas.conflict"), bannerCode, described.code, "danger");
          reloadLatest.hidden = false;
        } else {
          showBanner(bannerText, described.text, bannerCode, described.code, "danger");
        }
        render();
        return;
      }
      if (onSaved) onSaved(result.data);
      version = result.data.version || result.data.revisionId || version;
      saveState = "saved";
      dirty = false;
      revisionCount += 1;
      clearBanner();
      render();
    }).catch(function () {
      saving = false;
      saveState = "failed";
      showBanner(bannerText, T("common.networkError"), bannerCode, "network_error", "danger");
      render();
    });
  }

  // --- chat proposals ------------------------------------------------------
  // A chat answer is only a proposal: the page shows the diff and writes
  // nothing until the user presses "approve and save".

  var chatting = false;
  var proposal = null;

  function clearProposal() {
    proposal = null;
    chatProposal.hidden = true;
    chatChanges.textContent = "";
    chatApply.disabled = true;
  }

  function renderProposal() {
    chatChanges.textContent = "";
    var changes = proposal && proposal.changes ? proposal.changes : [];
    if (!changes.length) {
      var none = document.createElement("li");
      none.textContent = T("canvas.chatEmpty");
      chatChanges.appendChild(none);
      chatApply.disabled = true;
    } else {
      changes.forEach(function (change) {
        var item = document.createElement("li");
        var head = document.createElement("strong");
        head.textContent = String(change.action || "updated") + " " + String(change.type || "") + ": " + String(change.target || "");
        item.appendChild(head);
        if (change.detail) {
          item.appendChild(document.createTextNode(" — " + String(change.detail)));
        }
        chatChanges.appendChild(item);
      });
      chatApply.disabled = false;
    }
    chatProposal.hidden = false;
  }

  chatForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (GUEST || chatting || !projectId) return;
    var message = chatInput.value.trim();
    if (!message) {
      chatInput.focus();
      return;
    }
    chatting = true;
    chatSend.disabled = true;
    clearProposal();
    chatReply.hidden = true;
    var body = { state: state, message: message, locale: LOCALE };
    var key = chatKey && chatKey.value ? chatKey.value.trim() : "";
    if (key) body.apiKey = key;
    else body.demo = true;
    request("POST", "/api/chat", body).then(function (result) {
      chatting = false;
      chatSend.disabled = false;
      if (!result.ok) {
        var failed = describe(result);
        showBanner(bannerText, failed.text, bannerCode, failed.code, "danger");
        return;
      }
      var chat = result.data.chat || {};
      chatReply.hidden = false;
      chatReply.textContent = String(chat.reply || "");
      // The server sends the edited state; the page keeps its own state until the
      // user approves, so a proposal can never leak into an unsaved canvas.
      proposal = { state: result.data.state, changes: chat.changes || [], message: message };
      renderProposal();
    }).catch(function () {
      chatting = false;
      chatSend.disabled = false;
      showBanner(bannerText, T("common.networkError"), bannerCode, "network_error", "danger");
    });
  });

  chatDiscard.addEventListener("click", function () {
    clearProposal();
    chatReply.hidden = true;
  });

  chatApply.addEventListener("click", function () {
    if (!proposal || saving || !projectId) return;
    var approved = proposal;
    writeCanvas(
      {
        state: approved.state,
        version: version,
        message: approved.message.slice(0, 500),
        source: "chat",
      },
      function () {
        remember();
        state = approved.state;
        clearProposal();
      },
    );
  });

  saveButton.addEventListener("click", function () {
    if (saving || blockers().length > 0) return;
    writeCanvas({ state: state, version: version, message: T("canvas.messageSaved"), source: "canvas" });
  });

  window.addEventListener("beforeunload", function (event) {
    if (!dirty || GUEST) return;
    event.preventDefault();
    event.returnValue = "";
    return "";
  });

  function openLeaveDialog(href) {
    pendingHref = href;
    lastFocusBeforeDialog = document.activeElement;
    leaveDialog.hidden = false;
    if (leaveCancel && leaveCancel.focus) leaveCancel.focus();
  }

  function closeLeaveDialog() {
    leaveDialog.hidden = true;
    pendingHref = null;
    if (lastFocusBeforeDialog && lastFocusBeforeDialog.focus) lastFocusBeforeDialog.focus();
  }

  leaveCancel.addEventListener("click", closeLeaveDialog);
  leaveConfirm.addEventListener("click", function () {
    var href = pendingHref;
    dirty = false;
    leaveDialog.hidden = true;
    pendingHref = null;
    if (href) {
      try { window.location.assign(href); } catch (error) { window.location.href = href; }
    }
  });
  leaveDialog.addEventListener("keydown", function (event) {
    if (event.key === "Escape") { event.preventDefault(); closeLeaveDialog(); return; }
    if (event.key !== "Tab") return;
    var focusables = leaveDialog.querySelectorAll("button:not(:disabled)");
    if (!focusables.length) return;
    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  document.addEventListener("click", function (event) {
    if (!dirty || GUEST) return;
    var link = event.target.closest ? event.target.closest("a[href]") : null;
    if (!link) return;
    var href = link.getAttribute("href") || "";
    if (!href || href.charAt(0) === "#") return;
    if (link.getAttribute("target") === "_blank") return;
    // Export downloads are generated blobs, not navigation: never guard them.
    if (link.hasAttribute("download")) return;
    if (/^(blob:|data:)/i.test(href)) return;
    event.preventDefault();
    openLeaveDialog(href);
  }, true);

  // --- run screen (FRONTEND.md §6.6) --------------------------------------

  function showView(name) {
    view = name;
    canvasView.hidden = name !== "canvas";
    runView.hidden = name !== "run";
    backButton.hidden = name === "canvas";
    var tabCanvas = byId("tab-canvas");
    var tabRun = byId("tab-run");
    if (tabCanvas) tabCanvas.setAttribute("aria-selected", name === "canvas" ? "true" : "false");
    if (tabRun) tabRun.setAttribute("aria-selected", name === "run" ? "true" : "false");
    renderStatus();
  }

  function setupTabs() {
    var tabCanvas = byId("tab-canvas");
    var tabRun = byId("tab-run");
    if (tabCanvas) tabCanvas.addEventListener("click", function () { showView("canvas"); });
    if (tabRun) tabRun.addEventListener("click", function () { showView("run"); });
  }

  var shortcutsLastFocus = null;
  function openShortcutsDialog() {
    var dialog = byId("shortcuts-dialog");
    var closeBtn = byId("shortcuts-close");
    if (!dialog) return;
    shortcutsLastFocus = document.activeElement;
    dialog.hidden = false;
    if (closeBtn) closeBtn.focus();
  }
  function closeShortcutsDialog() {
    var dialog = byId("shortcuts-dialog");
    if (!dialog) return;
    dialog.hidden = true;
    if (shortcutsLastFocus && shortcutsLastFocus.focus) shortcutsLastFocus.focus();
  }
  function setupShortcuts() {
    var dialog = byId("shortcuts-dialog");
    var openBtn = byId("shortcuts-open");
    var closeBtn = byId("shortcuts-close");
    if (!dialog || !openBtn) return;
    openBtn.addEventListener("click", openShortcutsDialog);
    if (closeBtn) closeBtn.addEventListener("click", closeShortcutsDialog);
    dialog.addEventListener("click", function (event) { if (event.target === dialog) closeShortcutsDialog(); });
    dialog.addEventListener("keydown", function (event) {
      if (event.key === "Escape") { event.preventDefault(); closeShortcutsDialog(); return; }
      if (event.key !== "Tab") return;
      var focusables = dialog.querySelectorAll("button:not(:disabled)");
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
  }

  function setSteps(rows) {
    stepsList.textContent = "";
    rows.forEach(function (row) {
      var li = document.createElement("li");
      li.className = "step " + (row.state || "pending");
      var mark = document.createElement("span");
      mark.className = "step-mark";
      mark.textContent = row.state === "done" ? "✓" : row.state === "failed" ? "!" : "";
      var body = document.createElement("div");
      var title = document.createElement("div");
      title.className = "step-title";
      title.textContent = row.title;
      body.appendChild(title);
      if (row.note) {
        var note = document.createElement("div");
        note.className = "step-note";
        note.textContent = row.note;
        body.appendChild(note);
      }
      li.appendChild(mark);
      li.appendChild(body);
      stepsList.appendChild(li);
    });
    renderStatus();
  }

  function updateStep(index, stepState, note) {
    var li = stepsList.children[index];
    if (!li) return;
    li.className = "step " + stepState;
    var mark = li.querySelector(".step-mark");
    if (mark) mark.textContent = stepState === "done" ? "✓" : stepState === "failed" ? "!" : "";
    var noteEl = li.querySelector(".step-note");
    if (note && noteEl) noteEl.textContent = note;
  }

  function logLine(kind, str) {
    var span = document.createElement("span");
    span.className = kind;
    span.textContent = str + "\\n";
    log.appendChild(span);
  }

  function clearLog() { log.textContent = ""; }

  function setRunState(label, kind) {
    runState.textContent = label;
    runState.className = "badge" + (kind === "bad" ? " bad" : kind === "good" ? " good" : "");
  }

  function renderMeta(items) {
    meta.textContent = "";
    items.forEach(function (item) {
      var span = document.createElement("span");
      var strong = document.createElement("strong");
      strong.textContent = item.value;
      span.textContent = item.label + ": ";
      span.appendChild(strong);
      meta.appendChild(span);
    });
  }

  function setBusy(label) {
    busy = label;
    updateRunButtons();
    renderStatus();
  }

  function goRun(mode) {
    persistLocal();
    clearBanner();
    showView("run");
    clearLog();
    meta.textContent = "";
    previewResult.hidden = true;
    downloadButton.hidden = true;
    zipBlob = null;
    runTitle.textContent = mode === "preview" ? T("run.previewTitle") : T("run.title");
    setRunState(T("run.running"), "");
    if (window.history && window.history.pushState && projectId) {
      window.history.pushState({}, "", "/workspace/" + encodeURIComponent(projectId) + "/uret?mod=" + mode);
    }
    if (mode === "preview") runPreview();
    else runGenerate();
  }

  function previewBody() {
    return { state: state, locale: LOCALE };
  }

  function failRun(result, stepIndex) {
    var described = describe(result);
    updateStep(stepIndex, "failed", described.code);
    logLine("err", "✗ " + described.text + " · " + described.code);
    showBanner(runBannerText, described.text, runBannerCode, described.code, "danger");
    setRunState(T("run.error"), "bad");
    logLine("meta-line", T("run.logStopped"));
    setBusy(null);
  }

  function runPreview() {
    setSteps([
      { title: T("run.stepPrepare"), state: "done", note: T("run.stepSummary", { nodes: state.nodes.length, edges: state.edges.length }) },
      { title: T("run.stepPreview"), state: "active", note: "POST /api/preview" },
      { title: T("run.stepDone"), state: "pending" }
    ]);
    setBusy(T("canvas.previewing"));
    logLine("meta-line", "POST /api/preview");
    request("POST", "/api/preview", previewBody()).then(function (result) {
      if (!result.ok) { failRun(result, 1); return; }
      var data = result.data || {};
      updateStep(1, "done", "200 · " + T("run.stepSummary", { nodes: (data.summary && data.summary.nodes) || 0, edges: (data.summary && data.summary.edges) || 0 }));
      updateStep(2, "done", T("run.stepDone"));
      logLine("ok", T("run.previewReady"));
      renderPreview(data);
      setRunState(T("run.done"), "good");
      setBusy(null);
    }).catch(function () {
      failRun({ status: 0, data: { code: "network_error", error: T("common.networkError") } }, 1);
    });
  }

  function renderPreview(data) {
    var summary = data.summary || {};
    var validation = data.validation || {};
    previewStats.textContent = "";
    [
      [T("run.statNodes"), summary.nodes || 0],
      [T("run.statEdges"), summary.edges || 0],
      [T("run.statTasks"), summary.tasks || 0],
      [T("run.statChecks"), validation.checksRun || 0]
    ].forEach(function (pair) {
      var cell = document.createElement("div");
      cell.className = "stat";
      var label = document.createElement("div");
      label.className = "stat-label";
      label.textContent = pair[0];
      var value = document.createElement("div");
      value.className = "stat-value";
      value.textContent = String(pair[1]);
      cell.appendChild(label);
      cell.appendChild(value);
      previewStats.appendChild(cell);
    });
    previewNote.textContent = T("run.validation", {
      status: validation.ok ? T("run.passed") : T("run.failed"),
      rate: Math.round((validation.passRate || 0) * 100)
    });
    previewTags.textContent = "";
    var artifacts = data.artifacts || [];
    artifacts.slice(0, 16).forEach(function (name) {
      var tag = document.createElement("span");
      tag.className = "badge";
      tag.textContent = name;
      previewTags.appendChild(tag);
    });
    if (artifacts.length > 16) {
      var more = document.createElement("span");
      more.className = "badge";
      more.textContent = T("run.extraFiles", { count: artifacts.length - 16 });
      previewTags.appendChild(more);
    }
    (data.stateWarnings || []).forEach(function (warning) {
      logLine("meta-line", T("run.warning", { text: warning }));
    });
    previewResult.hidden = false;
    renderMeta([
      { label: T("run.metaLocale"), value: data.locale || LOCALE },
      { label: T("run.metaTask"), value: String(summary.tasks || 0) },
      { label: T("run.metaValidation"), value: validation.ok ? "ok" : "failed" }
    ]);
  }

  function runGenerate() {
    setSteps([
      { title: T("run.stepPrepare"), state: "done", note: T("run.stepSummary", { nodes: state.nodes.length, edges: state.edges.length }) },
      { title: T("run.stepBuild"), state: "active", note: "POST /api/generate" },
      { title: T("run.stepRun"), state: "pending", note: "POST /api/sandbox" },
      { title: T("run.stepDone"), state: "pending" }
    ]);
    setBusy(T("canvas.generating"));
    var started = Date.now();
    var body = { state: state, locale: LOCALE, projectId: projectId };
    logLine("meta-line", "POST /api/generate");
    var headers = { "Accept": "application/zip", "Content-Type": "application/json" };
    if (csrf) headers["X-CSRF-Token"] = csrf;
    fetch("/api/generate", { method: "POST", headers: headers, credentials: "same-origin", body: JSON.stringify(body) })
      .then(function (response) {
        if (!response.ok) {
          return response.json().catch(function () { return {}; }).then(function (data) {
            failRun({ ok: false, status: response.status, data: data }, 1);
          });
        }
        var info = {
          validation: response.headers.get("x-validation") || "?",
          tasks: response.headers.get("x-task-count") || "0",
          entities: response.headers.get("x-entities") || "0",
          sha: response.headers.get("x-package-sha256") || "",
          metrics: response.headers.get("x-metrics-passed") || "",
          tokenizer: response.headers.get("x-tokenizer") || "",
          locale: response.headers.get("x-locale") || LOCALE,
          disposition: response.headers.get("content-disposition") || ""
        };
        var match = /filename="([^"]+)"/.exec(info.disposition);
        if (match) zipName = match[1];
        return response.arrayBuffer().then(function (buffer) {
          zipBlob = buffer;
          var seconds = ((Date.now() - started) / 1000).toFixed(1);
          updateStep(1, "done", "200 · " + (buffer.byteLength / 1024).toFixed(1) + " KB · " + seconds + " " + T("run.seconds"));
          logLine("ok", T("run.packageBuilt", { name: zipName, bytes: buffer.byteLength }));
          logLine("meta-line", "sha256 " + info.sha);
          logLine("meta-line", T("run.metaValidation") + " " + info.validation + " · " + T("run.metaTask") + " " + info.tasks + " · " + info.entities);
          renderMeta([
            { label: T("run.metaSize"), value: (buffer.byteLength / 1024).toFixed(1) + " KB" },
            { label: T("run.metaTask"), value: info.tasks },
            { label: T("run.metaValidation"), value: info.validation },
            { label: "sha256", value: info.sha.slice(0, 12) + "…" }
          ]);
          downloadButton.hidden = false;
          updateStep(2, "active", "POST /api/sandbox");
          logLine("meta-line", "POST /api/sandbox");
          return request("POST", "/api/sandbox", { state: state, locale: LOCALE, sandbox: "auto" })
            .then(function (sandbox) {
              if (!sandbox.ok) {
                var described = describe(sandbox);
                updateStep(2, "failed", described.code);
                logLine("err", T("run.packageFailed", { text: described.text }));
                showBanner(runBannerText, described.text, runBannerCode, described.code, "danger");
                setRunState(T("run.error"), "bad");
                setBusy(null);
                return;
              }
              renderSandbox(sandbox.data || {});
              updateStep(2, "done", "exitCode " + String(sandbox.data.exitCode));
              updateStep(3, "done", T("run.stepDone"));
              setRunState(T("run.done"), "good");
              setBusy(null);
            });
        });
      })
      .catch(function () {
        failRun({ status: 0, data: { code: "network_error", error: T("common.networkError") } }, 1);
      });
  }

  function renderSandbox(data) {
    updateStep(2, "done", "exitCode " + String(data.exitCode));
    logLine("meta-line", "$ " + (data.command || "—"));
    if (data.workspace) logLine("meta-line", "workspace " + data.workspace);
    String(data.stdout || "").split("\\n").forEach(function (line) {
      if (line) logLine("out", line);
    });
    String(data.stderr || "").split("\\n").forEach(function (line) {
      if (line) logLine("err", line);
    });
    if (data.timedOut) logLine("err", T("run.timeout"));
    if (data.fallback) logLine("meta-line", T("run.fallback", { driver: data.resolved || "?" }));
    var exit = document.createElement("span");
    exit.className = "meta-line";
    exit.id = "exit-code";
    exit.textContent = "exitCode " + String(data.exitCode) + " · " + Math.round(data.durationMs || 0) + " ms";
    log.appendChild(exit);
  }

  downloadButton.addEventListener("click", function () {
    if (!zipBlob) return;
    var target = window.URL && window.URL.createObjectURL ? window.URL.createObjectURL(new Blob([zipBlob], { type: "application/zip" })) : null;
    if (!target) { showBanner(runBannerText, T("run.downloadUnsupported"), runBannerCode, "download_unsupported", "danger"); return; }
    var link = document.createElement("a");
    link.href = target;
    link.download = zipName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(target);
  });

  backButton.addEventListener("click", function () {
    showView("canvas");
    if (window.history && window.history.pushState && projectId) {
      window.history.pushState({}, "", "/workspace/" + encodeURIComponent(projectId));
    }
    render();
  });

  runAgainButton.addEventListener("click", function () {
    goRun(runTitle.textContent === T("run.previewTitle") ? "preview" : "generate");
  });

  previewButton.addEventListener("click", function () {
    if (busy || blockers().length > 0) return;
    goRun("preview");
  });

  generateButton.addEventListener("click", function () {
    if (busy || blockers().length > 0) return;
    goRun("generate");
  });

  function urlParam(name) {
    var match = new RegExp("[?&]" + name + "=([^&]*)").exec(window.location.search || "");
    return match ? decodeURIComponent(match[1].replace(/\\+/g, " ")) : "";
  }

  function seedNode(kind, role, name, x, y) {
    var id = "n" + Date.now().toString(36) + state.nodes.length + Math.random().toString(36).slice(2, 5);
    var props = { x: x, y: y };
    if (role) props.role = role;
    state.nodes.push({ id: id, kind: kind, name: name, props: props });
    return id;
  }

  function applyUrlSeed() {
    if (state.nodes.length > 0) return false;
    var pattern = urlParam("pattern");
    var add = urlParam("add");
    var addName = urlParam("name");
    if (pattern) {
      var seed = PATTERN_SEEDS[pattern];
      if (!seed || !Array.isArray(seed.nodes) || seed.nodes.length === 0) return false;
      var ids = [];
      var edgeId = 0;
      seed.nodes.forEach(function (item) {
        ids.push(seedNode(item.kind, item.role || null, item.name, item.x, item.y));
      });
      (seed.edges || []).forEach(function (edge) {
        if (ids[edge.from] === undefined || ids[edge.to] === undefined) return;
        edgeId += 1;
        state.edges.push({
          id: "e" + Date.now().toString(36) + edgeId,
          from: ids[edge.from],
          to: ids[edge.to],
          protocol: edge.protocol || "http",
          type: edge.type || (edge.protocol === "event" ? "event" : "call")
        });
      });
      markDirty();
      return true;
    }
    if (add) {
      var role = add === "gateway" || add === "worker" || add === "cache" ? add : "";
      var kind = add === "gateway" || add === "worker" ? "service" : add === "cache" ? "database" : add;
      if (KINDS.indexOf(kind) === -1) kind = "service";
      seedNode(kind, role || null, addName || add, 40, 48);
      markDirty();
      return true;
    }
    return false;
  }

  function projectIdFromPath() {
    var match = /^\\/workspace\\/([^\\/]+)/.exec(window.location.pathname || "");
    return match && match[1] !== "workspace" ? decodeURIComponent(match[1]) : null;
  }

  // --- history, library drawer, palette, export, theme, tour, usage ----------

  function snapshot() { return JSON.stringify(state); }
  function updateHistoryButtons() {
    var undoBtn = byId("undo");
    var redoBtn = byId("redo");
    if (undoBtn) undoBtn.disabled = historyUndo.length === 0;
    if (redoBtn) redoBtn.disabled = historyRedo.length === 0;
  }
  function remember() {
    historyUndo = pushHistory(historyUndo, snapshot(), HISTORY_LIMIT);
    historyRedo = [];
    updateHistoryButtons();
  }
  function recordSnapshot(raw) {
    if (!raw || raw === snapshot()) return;
    historyUndo = pushHistory(historyUndo, raw, HISTORY_LIMIT);
    historyRedo = [];
    updateHistoryButtons();
  }
  function restoreSnapshot(raw) {
    var restored;
    try { restored = normalizeState(JSON.parse(raw)); } catch (error) { restored = null; }
    if (!restored) return;
    state = restored;
    selectedId = null;
    selectedEdgeId = null;
    markDirty();
    persistLocal();
    render();
    updateHistoryButtons();
  }
  function undo() {
    if (!historyUndo.length) return;
    var prev = historyUndo[historyUndo.length - 1];
    historyUndo = historyUndo.slice(0, -1);
    historyRedo = pushHistory(historyRedo, snapshot(), HISTORY_LIMIT);
    restoreSnapshot(prev);
  }
  function redo() {
    if (!historyRedo.length) return;
    var next = historyRedo[historyRedo.length - 1];
    historyRedo = historyRedo.slice(0, -1);
    historyUndo = pushHistory(historyUndo, snapshot(), HISTORY_LIMIT);
    restoreSnapshot(next);
  }
  function deleteSelectedEdge() {
    if (!selectedEdgeId) return;
    remember();
    state.edges = state.edges.filter(function (edge) { return edge.id !== selectedEdgeId; });
    selectedEdgeId = null;
    markDirty();
    persistLocal();
    render();
  }
  function runAutoLayout() {
    if (!state.nodes.length) return;
    remember();
    state = autoLayout(state);
    selectedId = null;
    selectedEdgeId = null;
    markDirty();
    persistLocal();
    render();
    fitView();
  }
  function exportBaseName() { return projectName || "architect-canvas"; }
  function todayIso() { return new Date().toISOString().slice(0, 10); }
  function downloadBlob(blob, name) {
    if (!window.URL || typeof window.URL.createObjectURL !== "function") return;
    var url = window.URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    try { window.setTimeout(function () { window.URL.revokeObjectURL(url); }, 1000); } catch (error) { /* ignore */ }
  }
  function exportCanvas(kind) {
    if (!state.nodes.length) return;
    var name = exportBaseName();
    if (kind === "json") {
      downloadBlob(new Blob([canvasJson(state)], { type: "application/json" }), exportFileName(name, todayIso(), "json"));
      return;
    }
    var svg = canvasToSvg(state, name);
    if (kind === "svg") {
      downloadBlob(new Blob([svg], { type: "image/svg+xml" }), exportFileName(name, todayIso(), "svg"));
      return;
    }
    try {
      if (!window.URL || typeof window.URL.createObjectURL !== "function") return;
      var url = window.URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      var img = new window.Image();
      img.onload = function () {
        var bitmap = document.createElement("canvas");
        bitmap.width = img.width || 1200;
        bitmap.height = img.height || 800;
        var ctx = bitmap.getContext("2d");
        if (!ctx) { window.URL.revokeObjectURL(url); return; }
        ctx.drawImage(img, 0, 0);
        window.URL.revokeObjectURL(url);
        if (bitmap.toBlob) bitmap.toBlob(function (png) { if (png) downloadBlob(png, exportFileName(name, todayIso(), "png")); }, "image/png");
      };
      img.onerror = function () { window.URL.revokeObjectURL(url); };
      img.src = url;
    } catch (error) { /* ignore */ }
  }

  var libraryDrawer = byId("library-drawer");
  var libraryBackdrop = byId("library-backdrop");
  var libraryBtn = byId("library-open");
  var libraryClose = byId("library-close");
  var librarySearch = byId("library-search");
  var libraryFilters = byId("library-filters");
  var libraryList = byId("library-list");
  var libraryDetail = byId("library-detail");
  var libraryDetailName = byId("library-detail-name");
  var libraryDetailSummary = byId("library-detail-summary");
  var libraryDetailItems = byId("library-detail-items");
  var libraryAddBtn = byId("library-add");
  var libraryEmpty = byId("library-empty");
  var libraryFilter = "all";
  var librarySelected = null;
  var libraryLastFocus = null;

  function libraryMatches(card) {
    if (libraryFilter === "all") return true;
    if (libraryFilter === "client") return card.kind === "client";
    if (libraryFilter === "data") return card.kind === "data" || card.kind === "client";
    return card.kind === libraryFilter;
  }
  function libraryQuery(card, query) {
    var needle = String(query || "").trim().toLocaleLowerCase("tr-TR");
    if (!needle) return true;
    var hay = [card.name, card.summary].concat(card.tags || []).join(" ").toLocaleLowerCase("tr-TR");
    return needle.split(/\\s+/).every(function (word) { return hay.indexOf(word) !== -1; });
  }
  function renderLibraryFilters() {
    if (!libraryFilters) return;
    libraryFilters.textContent = "";
    var chips = [{ id: "all", label: "Tümü" }].concat(
      LIBRARY_FILTERS.filter(function (f) { return f.id !== "all"; }),
      [{ id: "client", label: "İstemci" }]
    );
    chips.forEach(function (f) {
      var chip = document.createElement("button");
      chip.type = "button";
      chip.className = "filter-chip ui-btn focus-ring";
      chip.setAttribute("data-filter", f.id);
      chip.setAttribute("aria-pressed", f.id === libraryFilter ? "true" : "false");
      chip.textContent = f.label;
      chip.addEventListener("click", function () { libraryFilter = f.id; renderLibraryFilters(); renderLibrary(); });
      libraryFilters.appendChild(chip);
    });
  }
  function renderLibraryDetail() {
    if (!libraryDetail) return;
    if (!librarySelected) { libraryDetail.hidden = true; return; }
    libraryDetail.hidden = false;
    libraryDetailName.textContent = librarySelected.name;
    libraryDetailSummary.textContent = librarySelected.summary;
    libraryDetailItems.textContent = "";
    (librarySelected.details || []).forEach(function (detail) {
      var li = document.createElement("li");
      li.textContent = detail;
      libraryDetailItems.appendChild(li);
    });
  }
  function selectLibraryCard(card) {
    librarySelected = card;
    Array.prototype.forEach.call(libraryList.querySelectorAll("[data-slug]"), function (el) {
      el.setAttribute("aria-selected", el.getAttribute("data-slug") === card.slug ? "true" : "false");
    });
    renderLibraryDetail();
  }
  function renderLibrary() {
    if (!libraryList) return;
    var query = librarySearch ? librarySearch.value || "" : "";
    var cards = LIBRARY.filter(function (card) { return libraryMatches(card) && libraryQuery(card, query); });
    libraryList.textContent = "";
    if (librarySelected && !cards.some(function (c) { return c.slug === librarySelected.slug; })) librarySelected = null;
    cards.forEach(function (card) {
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "library-card-btn ui-btn focus-ring";
      btn.setAttribute("role", "option");
      btn.setAttribute("data-slug", card.slug);
      btn.setAttribute("aria-selected", librarySelected && librarySelected.slug === card.slug ? "true" : "false");
      var name = document.createElement("strong");
      name.textContent = card.name;
      var meta = document.createElement("small");
      meta.textContent = (KIND_LABELS[card.kind] || card.kind) + " · " + card.summary;
      btn.appendChild(name);
      btn.appendChild(meta);
      btn.addEventListener("click", function () { selectLibraryCard(card); });
      li.appendChild(btn);
      libraryList.appendChild(li);
    });
    if (libraryEmpty) libraryEmpty.hidden = cards.length > 0;
    renderLibraryDetail();
  }
  function libraryTarget(card) {
    var target = card && card.slug ? NODE_TARGETS[card.slug] : "";
    if (target === "gateway") return { kind: "service", role: "gateway" };
    if (target === "worker") return { kind: "service", role: "worker" };
    if (target === "cache") return { kind: "database", role: "cache" };
    if (target === "database") return { kind: "database", role: null };
    if (target === "queue") return { kind: "queue", role: null };
    if (target === "ui") return { kind: "ui", role: null };
    if (target === "external") return { kind: "external", role: null };
    return { kind: "service", role: null };
  }
  function addLibraryCard() {
    if (!librarySelected) return;
    var spec = libraryTarget(librarySelected);
    var cw = canvas.clientWidth || 640;
    var ch = canvas.clientHeight || 420;
    var offset = (state.nodes.length % 5) * 24;
    var x = Math.max(0, Math.round(((cw / 2) - panX) / zoom - 100 + offset));
    var y = Math.max(0, Math.round(((ch / 2) - panY) / zoom - 48 + offset));
    var baseName = librarySelected.name;
    var existing = 0;
    state.nodes.forEach(function (node) { if (node.name && node.name.indexOf(baseName) === 0) existing += 1; });
    var name = existing > 0 ? baseName + " " + (existing + 1) : baseName;
    remember();
    var id = seedNode(spec.kind, spec.role, name, x, y);
    selectedId = id;
    selectedEdgeId = null;
    markDirty();
    persistLocal();
    render();
    closeLibrary();
  }
  function openLibrary() {
    if (!libraryDrawer) return;
    libraryLastFocus = document.activeElement;
    libraryBackdrop.hidden = false;
    libraryDrawer.hidden = false;
    renderLibraryFilters();
    renderLibrary();
    if (librarySearch) librarySearch.focus();
  }
  function closeLibrary() {
    if (!libraryDrawer || libraryDrawer.hidden) return;
    libraryDrawer.hidden = true;
    libraryBackdrop.hidden = true;
    if (libraryLastFocus && libraryLastFocus.focus) libraryLastFocus.focus();
  }
  function setupLibrary() {
    if (!libraryDrawer) return;
    if (libraryBtn) libraryBtn.addEventListener("click", openLibrary);
    if (libraryClose) libraryClose.addEventListener("click", closeLibrary);
    if (libraryBackdrop) libraryBackdrop.addEventListener("click", closeLibrary);
    if (librarySearch) librarySearch.addEventListener("input", renderLibrary);
    if (libraryAddBtn) libraryAddBtn.addEventListener("click", addLibraryCard);
    libraryList.addEventListener("keydown", function (event) {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") return;
      var buttons = Array.prototype.slice.call(libraryList.querySelectorAll("button"));
      if (!buttons.length) return;
      var index = buttons.indexOf(document.activeElement);
      if (index === -1) index = 0;
      if (event.key === "ArrowDown") index = Math.min(buttons.length - 1, index + 1);
      else if (event.key === "ArrowUp") index = Math.max(0, index - 1);
      else if (event.key === "Home") index = 0;
      else index = buttons.length - 1;
      event.preventDefault();
      buttons[index].focus();
    });
    libraryDrawer.addEventListener("keydown", function (event) {
      if (event.key === "Escape") { event.preventDefault(); closeLibrary(); return; }
      if (event.key !== "Tab") return;
      var focusables = libraryDrawer.querySelectorAll("input, button:not(:disabled)");
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
  }

  var COMMANDS = [
    { id: "library", label: "Kütüphaneyi aç", hint: "desen teknoloji kart" },
    { id: "new-node", label: "Yeni düğüm ekle", hint: "servis düğüm" },
    { id: "layout", label: "Otomatik yerleşim", hint: "düzen hizala" },
    { id: "fit", label: "Görünümü sığdır", hint: "zoom" },
    { id: "export-png", label: "Dışa aktar: PNG", hint: "indir görsel" },
    { id: "export-svg", label: "Dışa aktar: SVG", hint: "indir vektör" },
    { id: "export-json", label: "Dışa aktar: JSON", hint: "indir veri" },
    { id: "undo", label: "Geri al", hint: "geri", keys: "Ctrl+Z" },
    { id: "redo", label: "İleri al", hint: "yinele", keys: "Ctrl+Shift+Z" },
    { id: "theme", label: "Tema değiştir", hint: "açık koyu" },
    { id: "shortcuts", label: "Kısayollar", hint: "yardım klavye", keys: "?" },
    { id: "tour", label: "Tanıtım turunu aç", hint: "yardım tur" },
  ];
  var paletteIndex = 0;
  var paletteResults = [];
  function runCommand(id) {
    closePalette();
    if (id === "library") openLibrary();
    else if (id === "new-node") addNode("service", "Servis");
    else if (id === "layout") runAutoLayout();
    else if (id === "fit") fitView();
    else if (id === "export-png") exportCanvas("png");
    else if (id === "export-svg") exportCanvas("svg");
    else if (id === "export-json") exportCanvas("json");
    else if (id === "undo") undo();
    else if (id === "redo") redo();
    else if (id === "theme") toggleTheme();
    else if (id === "shortcuts") openShortcutsDialog();
    else if (id === "tour") openTour();
  }
  function paletteRender() {
    var input = byId("command-input");
    var list = byId("command-list");
    if (!input || !list) return;
    paletteResults = commandSearch(COMMANDS, input.value || "");
    if (paletteIndex >= paletteResults.length) paletteIndex = Math.max(0, paletteResults.length - 1);
    list.textContent = "";
    if (!paletteResults.length) {
      var empty = document.createElement("li");
      empty.className = "palette-empty";
      empty.textContent = "Komut bulunamadı.";
      list.appendChild(empty);
      input.removeAttribute("aria-activedescendant");
      return;
    }
    paletteResults.forEach(function (command, index) {
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.id = "command-option-" + index;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", index === paletteIndex ? "true" : "false");
      var label = document.createElement("span");
      label.textContent = command.label;
      btn.appendChild(label);
      if (command.keys) {
        var kbd = document.createElement("kbd");
        kbd.textContent = command.keys;
        btn.appendChild(kbd);
      }
      btn.addEventListener("click", function () { runCommand(command.id); });
      li.appendChild(btn);
      list.appendChild(li);
    });
    input.setAttribute("aria-activedescendant", "command-option-" + paletteIndex);
    var active = list.querySelector('[aria-selected="true"]');
    if (active && active.scrollIntoView) active.scrollIntoView({ block: "nearest" });
  }
  function openPalette() {
    var modal = byId("command-palette");
    if (!modal) return;
    paletteLastFocus = document.activeElement;
    paletteIndex = 0;
    var input = byId("command-input");
    if (input) input.value = "";
    modal.hidden = false;
    paletteRender();
    if (input) input.focus();
  }
  function closePalette() {
    var modal = byId("command-palette");
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    if (paletteLastFocus && paletteLastFocus.focus) paletteLastFocus.focus();
  }
  function setupPalette() {
    var modal = byId("command-palette");
    if (!modal) return;
    var input = byId("command-input");
    var openBtn = byId("command-open");
    if (openBtn) openBtn.addEventListener("click", openPalette);
    input.addEventListener("input", function () { paletteIndex = 0; paletteRender(); });
    input.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (paletteResults.length) { paletteIndex = (paletteIndex + 1) % paletteResults.length; paletteRender(); }
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        if (paletteResults.length) { paletteIndex = (paletteIndex - 1 + paletteResults.length) % paletteResults.length; paletteRender(); }
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        if (paletteResults[paletteIndex]) runCommand(paletteResults[paletteIndex].id);
        return;
      }
      if (event.key === "Escape") { event.preventDefault(); closePalette(); return; }
      if (event.key === "Tab") {
        var focusables = modal.querySelectorAll("input, button:not(:disabled)");
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
    modal.addEventListener("click", function (event) { if (event.target === modal) closePalette(); });
  }

  var THEME_KEY = "architect-theme";
  function currentTheme() {
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  }
  function applyTheme(theme) {
    var light = theme === "light";
    document.documentElement.setAttribute("data-theme", light ? "light" : "dark");
    var toggle = byId("theme-toggle");
    if (toggle) toggle.setAttribute("aria-pressed", light ? "true" : "false");
  }
  function toggleTheme() {
    var next = currentTheme() === "light" ? "dark" : "light";
    applyTheme(next);
    try { window.localStorage.setItem(THEME_KEY, next); } catch (error) { /* private mode */ }
  }
  function setupTheme() {
    var saved = null;
    try { saved = window.localStorage.getItem(THEME_KEY); } catch (error) { saved = null; }
    if (saved !== "light" && saved !== "dark") {
      var prefersLight = false;
      try { prefersLight = Boolean(window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches); } catch (error) { prefersLight = false; }
      saved = prefersLight ? "light" : "dark";
    }
    applyTheme(saved);
    var toggle = byId("theme-toggle");
    if (toggle) toggle.addEventListener("click", toggleTheme);
  }

  var TOUR_KEY = "architect-canvas-tour";
  var TOUR_STEPS = [
    { title: "Tuval", body: "Düğümleri soldaki listeden ekle; sürükle, bağla, adını ve türünü sağdaki panelden değiştir." },
    { title: "Kütüphane", body: "Üstteki Kütüphane düğmesi desen ve teknoloji kartlarını açar. Karta tıkla, Tuvale ekle ile görünür ortaya koy." },
    { title: "Komut paleti", body: "Ctrl+K (Cmd+K) ile komut ara: otomatik yerleşim, dışa aktarma, tema ve kısayollar burada." },
    { title: "Dışa aktarma", body: "Tuvali PNG, SVG veya JSON olarak indir. Dosya adı proje adı ve tarihten gelir." },
  ];
  var tourStep = 0;
  var tourLastFocus = null;
  function renderTour() {
    var step = TOUR_STEPS[tourStep];
    byId("tour-step-title").textContent = step.title;
    byId("tour-step-body").textContent = step.body;
    var dots = byId("tour-steps");
    dots.textContent = "";
    TOUR_STEPS.forEach(function (_item, index) {
      var li = document.createElement("li");
      if (index === tourStep) li.setAttribute("aria-current", "step");
      dots.appendChild(li);
    });
    byId("tour-back").disabled = tourStep === 0;
    byId("tour-next").textContent = tourStep === TOUR_STEPS.length - 1 ? "Bitti" : "İleri";
    byId("tour-count").textContent = String(tourStep + 1) + " / " + String(TOUR_STEPS.length);
  }
  function openTour() {
    var dialog = byId("tour-dialog");
    if (!dialog) return;
    tourLastFocus = document.activeElement;
    tourStep = 0;
    renderTour();
    dialog.hidden = false;
    byId("tour-next").focus();
  }
  function closeTour() {
    var dialog = byId("tour-dialog");
    if (!dialog) return;
    dialog.hidden = true;
    try { window.localStorage.setItem(TOUR_KEY, "1"); } catch (error) { /* private mode */ }
    if (tourLastFocus && tourLastFocus.focus) tourLastFocus.focus();
  }
  function setupTour() {
    var seen = false;
    try { seen = window.localStorage.getItem(TOUR_KEY) === "1"; } catch (error) { seen = false; }
    byId("tour-skip").addEventListener("click", closeTour);
    byId("tour-back").addEventListener("click", function () { if (tourStep > 0) { tourStep -= 1; renderTour(); } });
    byId("tour-next").addEventListener("click", function () {
      if (tourStep < TOUR_STEPS.length - 1) { tourStep += 1; renderTour(); } else closeTour();
    });
    var dialog = byId("tour-dialog");
    dialog.addEventListener("keydown", function (event) {
      if (event.key === "Escape") { event.preventDefault(); closeTour(); return; }
      if (event.key !== "Tab") return;
      var focusables = dialog.querySelectorAll("button:not(:disabled)");
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    if (!seen) openTour();
  }

  function updateUsage(data) {
    var chip = byId("usage-ring");
    if (!chip) return;
    if (GUEST || !data || !data.user) { chip.hidden = true; return; }
    chip.hidden = false;
    var textEl = byId("usage-ring-text");
    var plan = String(data.user.plan || "free");
    var label = plan.charAt(0).toLocaleUpperCase("tr-TR") + plan.slice(1);
    if (textEl) textEl.textContent = label;
    request("GET", "/api/quota").then(function (res) {
      if (!res.ok || !res.data || !res.data.quota || !res.data.quota.generate) return;
      var quota = res.data.quota.generate;
      var used = Number(quota.used) || 0;
      var limit = Number(quota.limit) || 0;
      var ratio = limit > 0 ? Math.max(0, Math.min(1, used / limit)) : 0;
      var fill = byId("usage-ring-fill");
      if (fill) {
        var circumference = 2 * Math.PI * 14;
        fill.setAttribute("stroke-dasharray", String(circumference));
        fill.style.strokeDashoffset = String(circumference * (1 - ratio));
      }
      if (textEl) textEl.textContent = label + " " + used + "/" + limit;
      chip.setAttribute("title", "Plan: " + label + " · üretim kotası " + used + " / " + limit);
    }).catch(function () { /* silent */ });
  }

  function minimapBounds() {
    var maxX = 0;
    var maxY = 0;
    state.nodes.forEach(function (node) {
      maxX = Math.max(maxX, (Number(node.props.x) || 0) + 200);
      maxY = Math.max(maxY, (Number(node.props.y) || 0) + 96);
    });
    return { width: Math.max(480, maxX + 200), height: Math.max(320, maxY + 160) };
  }
  function minimapGo(clientX, clientY) {
    var map = byId("minimap");
    if (!map) return;
    var rect = map.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var bounds = minimapBounds();
    var fx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    var fy = Math.max(0, Math.min(1, (clientY - rect.top - 16) / Math.max(1, rect.height - 20)));
    panX = (canvas.clientWidth || 640) / 2 - fx * bounds.width * zoom;
    panY = (canvas.clientHeight || 420) / 2 - fy * bounds.height * zoom;
    applyTransform();
  }
  function setupMinimap() {
    var map = byId("minimap");
    if (!map) return;
    map.addEventListener("click", function (event) { minimapGo(event.clientX, event.clientY); });
    map.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        var rect = map.getBoundingClientRect();
        minimapGo(rect.left + rect.width / 2, rect.top + rect.height / 2);
      }
    });
  }

  function setupTools() {
    var undoBtn = byId("undo");
    var redoBtn = byId("redo");
    var layoutBtn = byId("auto-layout");
    var pngBtn = byId("export-png");
    var edgeDeleteBtn = byId("edge-delete");
    if (undoBtn) undoBtn.addEventListener("click", undo);
    if (redoBtn) redoBtn.addEventListener("click", redo);
    if (layoutBtn) layoutBtn.addEventListener("click", runAutoLayout);
    if (pngBtn) pngBtn.addEventListener("click", function () { exportCanvas("png"); });
    if (edgeDeleteBtn) edgeDeleteBtn.addEventListener("click", deleteSelectedEdge);
  }

  function runModeFromUrl() {
    var match = /[?&]mod=(preview|generate)/.exec(window.location.search || "");
    return match ? match[1] : null;
  }

  function boot() {
    setupTabs();
    setupShortcuts();
    setupLibrary();
    setupPalette();
    setupTheme();
    setupTour();
    setupMinimap();
    setupTools();
    updateHistoryButtons();
    if (GUEST) {
      // Browser-only canvas: no API call, no project, no save.
      guestBar.hidden = false;
      workspaceName.textContent = T("guest.workspaceName");
      projectId = "guest";
      loading.hidden = true;
      chatInput.disabled = true;
      chatKey.disabled = true;
      chatSend.disabled = true;
      syncPath.disabled = true;
      syncScan.disabled = true;
      var cachedGuest = normalizeState(loadLocal());
      state = cachedGuest || JSON.parse(JSON.stringify(EMPTY));
      if (cachedGuest) dirty = true;
      applyUrlSeed();
      render();
      fitView();
      return;
    }
    loading.hidden = false;
    empty.hidden = true;
    updateSaveButton();
    var fromUrl = projectIdFromPath();
    // The CSRF token comes from /api/me, so fetch it before the first write
    // (POST /api/projects) instead of after the project already exists.
    var step = request("GET", "/api/me")
      .then(function (me) {
        if (me.ok && me.data && me.data.csrfToken) csrf = me.data.csrfToken;
        updateUsage(me.ok ? me.data : null);
      })
      .catch(function () { return null; })
      .then(function () {
        return fromUrl
          ? Promise.resolve({ project: null, id: fromUrl })
          : request("GET", "/api/projects").then(function (list) {
          if (!list.ok) {
            var described = describe(list);
            showBanner(bannerText, described.text, bannerCode, described.code, "danger");
            retryLoad.hidden = false;
            loading.hidden = true;
            updateSaveButton();
            return null;
          }
          if (list.data.mode === "memory") {
            showBanner(bannerText, T("canvas.memoryNote"), bannerCode, "", "");
          }
          var project = list.data.projects && list.data.projects[0];
          if (project) return { project: project, id: project.id };
          var date = new Date().toISOString().slice(0, 10);
          return request("POST", "/api/projects", { name: T("canvas.defaultProjectName", { date: date }) }).then(function (created) {
            if (!created.ok) {
              var failure = describe(created);
              showBanner(bannerText, failure.text, bannerCode, failure.code, "danger");
              retryLoad.hidden = false;
              loading.hidden = true;
              return null;
            }
            return { project: created.data.project, id: created.data.project.id };
          });
        });
      });

    step.then(function (found) {
      if (!found || !found.id) {
        loading.hidden = true;
        updateSaveButton();
        render();
        return null;
      }
      projectId = found.id;
      projectName = found.project && found.project.name ? found.project.name : "";
      workspaceName.textContent = projectName || T("common.loading");
      return loadCanvas();
    }).catch(function () {
      loading.hidden = true;
      showBanner(bannerText, T("common.networkError"), bannerCode, "network_error", "danger");
      retryLoad.hidden = false;
    }).then(function () {
      loading.hidden = true;
      applyUrlSeed();
      render();
      fitView();
      var mode = runModeFromUrl();
      if (mode) goRun(mode);
    });
  }

  // A phone rotation or resize refits the seeded canvas so nothing stays cut off.
  window.addEventListener("resize", function () {
    if (window.innerWidth <= 760) fitView();
  });

  boot();
})();
</script>
</body>
</html>`;
}

export const CANVAS_PAGE = renderPage("tr");

export interface CanvasPageOptions {
  /** Render the open, browser-only canvas for a visitor without an account. */
  guest?: boolean;
}

export function renderCanvasPage(locale: Locale, options: CanvasPageOptions = {}): string {
  const guest = options.guest === true;
  return locale === "tr" && !guest ? CANVAS_PAGE : renderPage(locale, guest);
}
