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

const CANVAS_CSS = `
  :root {
    --bg: #0B0F14;
    --panel: #11161D;
    --card: #151B23;
    --card-hover: #1A222C;
    --border: #232B36;
    --fg: #E6EDF5;
    --muted: #8A97A8;
    --accent: #6EA8FE;
    --green: #4ADE80;
    --amber: #FBBF24;
    --purple: #A78BFA;
    --cyan: #22D3EE;
    --danger: #F87171;
    --danger-bg: #2A1416;
    --ink: #08111C;
    --grid: #121821;
    --radius: 8px;
    --radius-card: 12px;
    --ease: cubic-bezier(0.2, 0, 0, 1);
    --micro: 120ms;
    --panel-motion: 180ms;
    --page-motion: 240ms;
  }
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
    padding: 0 20px;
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
    color: var(--muted); text-decoration: none; font-size: 12px; padding: 6px 9px;
    border-radius: 6px; transition: color var(--micro) var(--ease), background var(--micro) var(--ease);
    white-space: nowrap;
  }
  .topnav a:hover { color: var(--fg); background: var(--card-hover); }
  .top-actions { margin-left: auto; display: flex; gap: 8px; align-items: center; flex: none; }

  .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    font-family: inherit; font-size: 12px; font-weight: 500;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--card-hover);
    color: var(--fg);
    height: 32px; padding: 0 12px;
    cursor: pointer; text-decoration: none; white-space: nowrap;
    transition: border-color var(--micro) var(--ease), background var(--micro) var(--ease), transform var(--micro) var(--ease);
  }
  .btn:hover:not(:disabled) { border-color: var(--accent); background: #1D2734; }
  .btn:active:not(:disabled) { transform: translateY(1px); }
  .btn:disabled { opacity: 0.55; cursor: not-allowed; }
  .btn-sm { height: 28px; padding: 0 10px; font-size: 11px; }
  .btn-primary { background: var(--accent); border-color: var(--accent); color: var(--ink); font-weight: 600; }
  .btn-primary:hover:not(:disabled) { background: #86B8FF; border-color: #86B8FF; }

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
    min-height: 32px; padding: 4px 6px; border-radius: 6px; cursor: pointer;
  }
  .layer:hover { background: var(--card-hover); color: var(--fg); }
  .layer[aria-current="true"] { color: var(--fg); background: var(--card-hover); }
  .layer:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }

  .canvas-wrap { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
  .banner {
    margin: 12px 16px 0;
    padding: 10px 12px;
    border-radius: var(--radius);
    border: 1px solid var(--amber);
    background: #241E12;
    color: var(--fg);
    font-size: 12px;
    display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap;
  }
  .banner[hidden] { display: none; }
  .banner.danger { border-color: var(--danger); background: var(--danger-bg); }
  .guest-bar {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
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
  .banner-body { min-width: 0; display: grid; gap: 2px; }
  .banner .code { color: var(--amber); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; }
  .banner.danger .code { color: var(--danger); }
  .banner-actions { display: flex; gap: 8px; flex-wrap: wrap; }
  .banner-body { display: grid; gap: 2px; }

  .canvas-tools {
    display: flex; align-items: center; gap: 6px;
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
  .node-head { display: flex; align-items: center; gap: 10px; }
  .node-icon { width: 28px; height: 28px; border-radius: var(--radius); flex: none; }
  .node-title { font-size: 13px; font-weight: 600; line-height: 1.2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .node-kind { font-size: 10px; color: var(--muted); }
  .node-meta { margin-top: 10px; font-size: 10px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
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
  .chat { padding-bottom: 14px; margin-bottom: 14px; border-bottom: 1px solid var(--border); }
  .chat h2 { margin-bottom: 10px; }
  .chat form { display: grid; gap: 8px; }
  .chat textarea {
    width: 100%; min-height: 52px; resize: vertical; padding: 8px 10px;
    background: var(--panel); border: 1px solid var(--border); border-radius: var(--radius);
    color: var(--fg); font: inherit; font-size: 13px;
  }
  .chat textarea:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .chat-key summary { cursor: pointer; font-size: 11px; color: var(--muted); }
  .chat-key summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .chat-key input { width: 100%; margin-top: 6px; padding: 6px 8px; background: var(--panel); border: 1px solid var(--border); border-radius: var(--radius); color: var(--fg); font: inherit; font-size: 12px; }
  .chat-reply { margin: 10px 0 0; font-size: 12px; color: var(--fg); white-space: pre-wrap; }
  .chat-changes { list-style: none; margin: 0 0 10px; padding: 0; }
  .chat-changes li { font-size: 12px; padding: 5px 0; border-top: 1px dashed var(--border); color: var(--muted); }
  .chat-changes li:first-child { border-top: 0; }
  .chat-changes strong { color: var(--fg); font-weight: 600; }
  .field { margin-bottom: 12px; }
  .field label { display: block; font-size: 11px; color: var(--muted); margin-bottom: 6px; }
  .field input, .field select {
    width: 100%; min-height: 32px; padding: 0 10px;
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
    padding: 0 20px;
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
    display: grid; place-items: center; padding: 20px;
  }
  .dialog {
    width: min(440px, 100%);
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    padding: 22px;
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
  .step { display: flex; gap: 12px; padding: 10px 0; }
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
  .step-note { font-size: 11px; color: var(--muted); margin-top: 2px; }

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
    display: inline-flex; align-items: center; gap: 6px;
    height: 22px; padding: 0 9px; border-radius: 999px;
    background: rgb(110 168 254 / 0.12); color: var(--accent);
    font-size: 10px; font-weight: 600;
  }
  .badge.bad { background: var(--danger-bg); color: var(--danger); }
  .badge.good { background: rgb(74 222 128 / 0.12); color: var(--green); }
  .tags { display: flex; flex-wrap: wrap; gap: 6px; font-size: 11px; color: var(--muted); }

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
    .topnav { order: 5; width: 100%; margin: 0; overflow-x: auto; padding-bottom: 2px; }
    .top-actions { margin-left: auto; }
    .workspace-name { max-width: 46vw; }
    /* Touch targets: controls are at least 44px tall on a phone. */
    .btn { min-height: 44px; min-width: 44px; padding: 0 12px; }
    .btn-sm { min-height: 44px; min-width: 44px; }
    .topbar .logo { min-width: 44px; min-height: 44px; }
    .topnav a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 10px; }
    .field input, .field select { min-height: 44px; }
    .chat textarea { min-height: 64px; }
    .chat-key summary { display: flex; align-items: center; min-height: 44px; }
    .chat-key input { min-height: 44px; }
    #canvas-view { display: flex; flex-direction: column; }
    #canvas-view .palette { border-right: 0; border-bottom: 1px solid var(--border); padding: 12px; overflow: visible; }
    #canvas-view .palette ul#palette { display: flex; overflow-x: auto; gap: 8px; padding-bottom: 4px; }
    #canvas-view .palette ul#palette li { flex: 0 0 auto; }
    #canvas-view .palette .palette-row { width: auto; min-height: 44px; }
    #canvas-view .palette h2#layers-title { margin-top: 14px; }
    #canvas-view .palette ul.layers { display: flex; flex-wrap: wrap; gap: 6px; }
    #canvas-view .palette .layer { min-height: 44px; }
    .canvas-tools { margin: 8px 8px 0; }
    .canvas-tools .btn { min-width: 44px; }
    .guest-bar .btn { min-height: 44px; }
    .canvas { margin: 8px; min-height: 58vh; }
    .banner { margin: 8px 8px 0; }
    .guest-bar { margin: 8px 8px 0; }
    .inspector { max-height: none; padding: 12px 14px; }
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
      transform: none !important;
      scroll-behavior: auto !important;
    }
    .node.dragging { transform: none !important; }
    .stage { transform: none !important; }
  }
`;

function renderPage(locale: Locale, guest = false): string {
  const tr = (key: string) => messagesFor(locale)[key as keyof ReturnType<typeof messagesFor>] ?? key;
  const messages = JSON.stringify(messagesFor(locale))
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${tr("canvas.pageTitle")}</title>
<style>${CANVAS_CSS}</style>
</head>
<body>
<header class="topbar">
  <a class="logo" href="/workspace" aria-label="${tr("app.homeLabel")}">A</a>
  <span class="brand">architect-studio</span>
  <span class="workspace-name" id="workspace-name">${tr("common.loading")}</span>
  <nav class="topnav" aria-label="${tr("nav.account")}">
    <a href="/workspace">${tr("nav.workspaces")}</a>
    <a href="/hesap/plan">${tr("nav.plan")}</a>
    <a href="/hesap/ayarlar">${tr("nav.settings")}</a>
  </nav>
  <div class="top-actions">
    <button class="btn" id="back" type="button" hidden>${tr("canvas.backToCanvas")}</button>
    <button class="btn" id="preview" type="button" disabled>${tr("canvas.preview")}</button>
    <button class="btn btn-primary" id="generate" type="button" disabled>${tr("canvas.generate")}</button>
  </div>
</header>

<main id="canvas-view" class="view">
  <aside class="palette" aria-label="${tr("canvas.palette")}">
    <h2 id="palette-title">${tr("canvas.nodes")}</h2>
    <ul id="palette" aria-labelledby="palette-title">
      <li><button class="palette-row" type="button" data-kind="service" data-label="${tr("palette.service")}"><span class="dot" style="background:#6EA8FE" aria-hidden="true"></span>${tr("palette.service")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row" type="button" data-kind="database" data-label="${tr("palette.database")}"><span class="dot" style="background:#4ADE80" aria-hidden="true"></span>${tr("palette.database")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row" type="button" data-kind="queue" data-label="${tr("palette.queue")}"><span class="dot" style="background:#FBBF24" aria-hidden="true"></span>${tr("palette.queue")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row" type="button" data-kind="service" data-role="gateway" data-label="${tr("palette.gateway")}"><span class="dot" style="background:#A78BFA" aria-hidden="true"></span>${tr("palette.gateway")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row" type="button" data-kind="service" data-role="worker" data-label="${tr("palette.worker")}"><span class="dot" style="background:#22D3EE" aria-hidden="true"></span>${tr("palette.worker")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row" type="button" data-kind="database" data-role="cache" data-label="${tr("palette.cache")}"><span class="dot" style="background:#8A97A8" aria-hidden="true"></span>${tr("palette.cache")}<span class="plus" aria-hidden="true">+</span></button></li>
    </ul>
    <h2 id="layers-title" style="margin-top:24px">${tr("canvas.layers")}</h2>
    <ul class="layers" id="layers" aria-labelledby="layers-title"></ul>
  </aside>

  <section class="canvas-wrap">
    <div class="guest-bar" id="guest-bar" role="status"${guest ? "" : " hidden"}>
      <span>${tr("guest.banner")}</span>
      <a class="btn btn-sm btn-primary" href="/giris">${tr("guest.signIn")}</a>
    </div>
    <div class="banner" id="banner" role="alert" hidden>
      <div class="banner-body">
        <span id="banner-text"></span>
        <span class="code" id="banner-code"></span>
      </div>
      <div class="banner-actions">
        <button class="btn btn-sm btn-primary" id="reload-latest" type="button" hidden>${tr("canvas.reloadLatest")}</button>
        <button class="btn btn-sm" id="retry-load" type="button" hidden>${tr("common.retry")}</button>
      </div>
    </div>
    <div class="canvas-tools" role="toolbar" aria-label="${tr("canvas.zoomLabel").replace("{percent}", "100")}">
      <button class="btn btn-sm" id="zoom-out" type="button" aria-label="${tr("canvas.zoomOut")}" title="${tr("canvas.zoomOut")}">−</button>
      <span class="zoom-label" id="zoom-level" aria-live="polite">100%</span>
      <button class="btn btn-sm" id="zoom-in" type="button" aria-label="${tr("canvas.zoomIn")}" title="${tr("canvas.zoomIn")}">+</button>
      <button class="btn btn-sm" id="zoom-reset" type="button" aria-label="${tr("canvas.zoomReset")}" title="${tr("canvas.zoomReset")}">1:1</button>
      <span class="spacer" aria-hidden="true"></span>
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
  </section>

  <aside class="inspector" aria-label="${tr("canvas.inspector")}">
  <section class="chat" aria-labelledby="chat-title">
    <h2 id="chat-title">${tr("canvas.chat")}</h2>
    <form id="chat-form" autocomplete="off">
      <div class="field">
        <label for="chat-input">${tr("canvas.chatLabel")}</label>
        <textarea id="chat-input" rows="2" maxlength="500" placeholder="${tr("canvas.chatPlaceholder")}"></textarea>
      </div>
      <details class="chat-key">
        <summary>${tr("canvas.chatKeyLabel")}</summary>
        <input id="chat-key" type="password" autocomplete="off" spellcheck="false" aria-label="${tr("canvas.chatKeyLabel")}" aria-describedby="chat-key-hint">
        <p class="hint" id="chat-key-hint">${tr("canvas.chatKeyHint")}</p>
      </details>
      <button class="btn" id="chat-send" type="submit">${tr("canvas.chatSend")}</button>
    </form>
    <p class="chat-reply" id="chat-reply" role="status" hidden></p>
    <div id="chat-proposal" hidden>
      <h3>${tr("canvas.chatProposal")}</h3>
      <ul class="chat-changes" id="chat-changes"></ul>
      <div class="row">
        <button class="btn btn-primary" id="chat-apply" type="button">${tr("canvas.chatApply")}</button>
        <button class="btn" id="chat-discard" type="button">${tr("canvas.chatDiscard")}</button>
      </div>
    </div>
  </section>

  <section class="chat sync" aria-labelledby="sync-title">
    <h2 id="sync-title">${tr("canvas.sync")}</h2>
    <form id="sync-form" autocomplete="off">
      <div class="field">
        <label for="sync-path">${tr("canvas.syncPath")}</label>
        <input id="sync-path" type="text" maxlength="500" placeholder="${tr("canvas.syncPlaceholder")}">
      </div>
      <button class="btn" id="sync-scan" type="submit">${tr("canvas.syncScan")}</button>
    </form>
    <p class="chat-reply" id="sync-status" role="status" hidden></p>
    <div id="sync-report" hidden>
      <p class="hint" id="sync-counts"></p>
      <ul class="chat-changes" id="sync-list"></ul>
      <div class="row">
        <button class="btn btn-primary" id="sync-apply" type="button">${tr("canvas.syncApply")}</button>
      </div>
    </div>
  </section>

    <h2>${tr("canvas.selectedNode")}</h2>
    <p class="inspector-empty" id="inspector-empty">${tr("canvas.noNode")}</p>
    <form id="inspector" hidden>
      <div class="field">
        <label for="node-name">${tr("canvas.name")}</label>
        <input id="node-name" type="text" autocomplete="off" spellcheck="false">
      </div>
      <div class="field">
        <span class="field-label" id="node-kind-label" style="display:block;font-size:11px;color:var(--muted);margin-bottom:6px">${tr("canvas.kind")}</span>
        <p class="readonly" id="node-kind" aria-labelledby="node-kind-label">—</p>
      </div>
      <div class="field">
        <span class="field-label" id="node-port-label" style="display:block;font-size:11px;color:var(--muted);margin-bottom:6px">${tr("canvas.port")}</span>
        <p class="readonly" id="node-port" aria-labelledby="node-port-label">—</p>
      </div>
      <h3>${tr("canvas.connections")}</h3>
      <ul class="connections" id="connections"></ul>
      <button class="btn btn-primary" id="save" type="button">${tr("canvas.save")}</button>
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
        <button class="btn" id="download" type="button" hidden>${tr("run.download")}</button>
        <button class="btn" id="run-again" type="button">${tr("run.retry")}</button>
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

<div class="modal-backdrop" id="leave-dialog" hidden>
  <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="leave-title" aria-describedby="leave-body">
    <h2 id="leave-title">${tr("canvas.confirmLeaveTitle")}</h2>
    <p id="leave-body">${tr("canvas.confirmLeaveBody")}</p>
    <div class="dialog-actions">
      <button class="btn" id="leave-cancel" type="button">${tr("canvas.confirmStay")}</button>
      <button class="btn btn-primary" id="leave-confirm" type="button">${tr("canvas.confirmLeave")}</button>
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
  var STORE = "architect-studio:canvas:";
  var COLORS = { service: "#6EA8FE", database: "#4ADE80", queue: "#FBBF24", external: "#A78BFA", ui: "#22D3EE" };
  var ROLE_COLORS = { gateway: "#A78BFA", worker: "#22D3EE", cache: "#8A97A8" };
  var KINDS = ["service", "database", "queue", "external", "ui"];
  var LEGACY_KINDS = { gateway: ["service", "gateway"], worker: ["service", "worker"], cache: ["database", "cache"] };

  var state = JSON.parse(JSON.stringify(EMPTY));
  var projectId = null;
  var projectName = "";
  var csrf = null;
  var selectedId = null;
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
  var kindOut = byId("node-kind");
  var portOut = byId("node-port");
  var connections = byId("connections");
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

  function renderEdges() {
    edgeLayer.textContent = "";
    var svgNs = "http://www.w3.org/2000/svg";
    state.edges.forEach(function (edge) {
      var from = nodeById(edge.from);
      var to = nodeById(edge.to);
      if (!from || !to) return;
      var x1 = Number(from.props.x) + 200;
      var y1 = Number(from.props.y) + 48;
      var x2 = Number(to.props.x);
      var y2 = Number(to.props.y) + 48;
      var midX = (x1 + x2) / 2;
      var line = document.createElementNS(svgNs, "polyline");
      line.setAttribute("points", x1 + "," + y1 + " " + midX + "," + y1 + " " + midX + "," + y2 + " " + x2 + "," + y2);
      line.setAttribute("fill", "none");
      line.setAttribute("stroke", "#232B36");
      line.setAttribute("stroke-width", "1");
      line.setAttribute("data-edge", edge.id);
      edgeLayer.appendChild(line);
    });
  }

  function incomingEdgeCount(id) {
    var total = 0;
    state.edges.forEach(function (edge) { if (edge.from === id || edge.to === id) total += 1; });
    return total;
  }

  function cardLabel(node) {
    return T("canvas.nodeLabel", { name: node.name, kind: node.kind, connections: incomingEdgeCount(node.id) });
  }

  function cardFor(node) {
    var card = document.createElement("div");
    card.className = "node";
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
    kind.textContent = node.kind;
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
    return card;
  }

  function renderLayers() {
    layers.textContent = "";
    state.nodes.forEach(function (node) {
      var li = document.createElement("li");
      var button = document.createElement("button");
      button.type = "button";
      button.className = "layer";
      button.textContent = node.name + " · " + node.kind;
      button.setAttribute("data-layer", node.id);
      if (node.id === selectedId) button.setAttribute("aria-current", "true");
      li.appendChild(button);
      layers.appendChild(li);
    });
  }

  function renderInspector() {
    var node = selectedId ? nodeById(selectedId) : null;
    inspector.hidden = !node;
    inspectorEmpty.hidden = !!node;
    if (!node) return;
    if (nameInput.value !== node.name) nameInput.value = node.name;
    kindOut.textContent = node.props.role ? node.kind + " · " + node.props.role : node.kind;
    portOut.textContent = node.props.port ? String(node.props.port) : "—";
    connections.textContent = "";
    var found = 0;
    state.edges.forEach(function (edge) {
      if (edge.from !== node.id && edge.to !== node.id) return;
      found += 1;
      var otherId = edge.from === node.id ? edge.to : edge.from;
      var other = nodeById(otherId);
      var li = document.createElement("li");
      li.textContent = (edge.from === node.id ? "→ " : "← ") + (other ? other.name : otherId) + " (" + edge.protocol + ")";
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
    empty.hidden = state.nodes.length > 0 || !loading.hidden;
    renderEdges();
    renderLayers();
    renderInspector();
    applyTransform();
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
    return ROLE_COLORS[node.props.role] || COLORS[node.kind] || "#8A97A8";
  }

  function addNode(kind, label, role) {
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
      }),
      decisions: input.decisions || [],
      entities: input.entities || []
    };
  }

  function connect(fromId, toId) {
    if (fromId === toId) return;
    var exists = state.edges.some(function (edge) { return edge.from === fromId && edge.to === toId; });
    if (exists) return;
    state.edges.push({ id: "e" + Date.now().toString(36), from: fromId, to: toId, protocol: "http" });
    markDirty();
    persistLocal();
  }

  function onClickNode(id) {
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
      card: card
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
      if (drag.card) drag.card.classList.remove("dragging");
      drag = null;
      if (moved) {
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
    var moved = true;
    if (event.key === "ArrowLeft") node.props.x = Math.max(0, Number(node.props.x) - step);
    else if (event.key === "ArrowRight") node.props.x = Number(node.props.x) + step;
    else if (event.key === "ArrowUp") node.props.y = Math.max(0, Number(node.props.y) - step);
    else if (event.key === "ArrowDown") node.props.y = Number(node.props.y) + step;
    else if (event.key === "Escape") { selectedId = null; render(); return; }
    else moved = false;
    if (!moved) return;
    event.preventDefault();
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

  nameInput.addEventListener("input", function () {
    var node = selectedId ? nodeById(selectedId) : null;
    if (!node) return;
    node.name = nameInput.value;
    markDirty();
    persistLocal();
    var card = nodesLayer.querySelector('[data-node="' + node.id + '"]');
    if (card) {
      var title = card.querySelector(".node-title");
      if (title) title.textContent = node.name;
      card.setAttribute("aria-label", cardLabel(node));
    }
    renderLayers();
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
    var card = nodesLayer.querySelector('[data-node="' + node.id + '"]');
    if (card) { card.style.left = node.props.x + "px"; card.style.top = node.props.y + "px"; }
    renderEdges();
    markDirty();
    persistLocal();
  });

  window.addEventListener("keydown", function (event) {
    var typing = event.target && (event.target.tagName === "INPUT" || event.target.tagName === "SELECT" || event.target.tagName === "TEXTAREA");
    if (event.key === "Escape" && selectedId) { selectedId = null; render(); return; }
    if (!typing && (event.key === "Delete" || event.key === "Backspace") && selectedId) {
      event.preventDefault();
      deleteSelected();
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
    event.preventDefault();
    openLeaveDialog(href);
  }, true);

  // --- run screen (FRONTEND.md §6.6) --------------------------------------

  function showView(name) {
    view = name;
    canvasView.hidden = name !== "canvas";
    runView.hidden = name !== "run";
    backButton.hidden = name === "canvas";
    renderStatus();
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

  function projectIdFromPath() {
    var match = /^\\/workspace\\/([^\\/]+)/.exec(window.location.pathname || "");
    return match && match[1] !== "workspace" ? decodeURIComponent(match[1]) : null;
  }

  function runModeFromUrl() {
    var match = /[?&]mod=(preview|generate)/.exec(window.location.search || "");
    return match ? match[1] : null;
  }

  function boot() {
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
      render();
      return;
    }
    loading.hidden = false;
    empty.hidden = true;
    updateSaveButton();
    var fromUrl = projectIdFromPath();
    var step = fromUrl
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
      return loadCanvas().then(function () {
        return request("GET", "/api/me").then(function (me) {
          if (me.ok && me.data && me.data.csrfToken) csrf = me.data.csrfToken;
        }).catch(function () { return null; });
      });
    }).catch(function () {
      loading.hidden = true;
      showBanner(bannerText, T("common.networkError"), bannerCode, "network_error", "danger");
      retryLoad.hidden = false;
    }).then(function () {
      loading.hidden = true;
      render();
      var mode = runModeFromUrl();
      if (mode) goRun(mode);
    });
  }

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
