import { TOKENS_CSS } from "./tokens";
import { UTILITY_CSS } from "./layout-utilities";

/** Canvas page CSS; `TOKENS_CSS` is the shared design-token sheet. */
export const CANVAS_CSS = `${TOKENS_CSS}
${UTILITY_CSS}

  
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

  /* ===== CAD v4 layer: mat yüzey, 1px kenar, ince noktalı ızgara, 0.1s geçiş, mint yalnız aktif öğe ve durum çubuğu ===== */
  *, *::before, *::after { animation: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }
  body {
    grid-template-rows: 38px 1fr 26px;
    font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
    font-size: 12px; line-height: 1.4;
    background: var(--bg);
  }
  h2 { font-size: 10px; letter-spacing: 0.1em; color: var(--muted); margin: 0 0 8px; }
  h3 { font-size: 10px; letter-spacing: 0.08em; color: var(--muted); margin: 14px 0 6px; }
  .topbar { background: var(--panel); border-bottom: 1px solid var(--border); box-shadow: none; padding: 0 10px; gap: 8px; }
  .logo { width: 22px; height: 22px; border-radius: var(--radius-sm); background: var(--card); border: 1px solid var(--border-strong); color: var(--fg); box-shadow: none; font-size: 11px; }
  .brand { font-weight: 600; letter-spacing: 0; font-size: 13px; }
  .workspace-name { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; font-size: 11px; color: var(--muted); }
  .topnav { gap: 2px; margin-left: 6px; }
  .topnav a { border-radius: var(--radius-sm); padding: 2px 8px; font-size: 12px; color: var(--muted); }
  .topnav a:hover { color: var(--fg); background: var(--card-hover); }
  .top-actions { gap: 6px; }
  .btn {
    height: 26px; padding: 0 9px; border-radius: var(--radius-md); border: 1px solid var(--border-strong);
    background: var(--card); color: var(--fg); font-size: 12px; font-weight: 500;
    box-shadow: none; transition: background 100ms linear, border-color 100ms linear, color 100ms linear;
  }
  .btn:hover:not(:disabled) { border-color: var(--border-strong); background: var(--card-hover); color: var(--fg); transform: none; box-shadow: none; filter: none; }
  .btn:active:not(:disabled) { transform: none; }
  .btn-sm { height: 24px; padding: 0 7px; font-size: 11px; }
  .btn-primary { background: var(--fg); border-color: var(--fg); color: var(--ink); font-weight: 600; box-shadow: none; }
  .btn-primary:hover:not(:disabled) { background: var(--fg); border-color: var(--fg); color: var(--ink); filter: none; opacity: 0.92; }
  .btn[data-state="busy"] { opacity: 0.8; }
  .btn[data-state="busy"]::before, .btn[data-state="done"]::before, .btn[data-state="error"]::before {
    content: ""; display: inline-block; width: 6px; height: 6px; border-radius: 1px; flex: none; background: var(--warning);
  }
  .btn[data-state="done"]::before { background: var(--success); }
  .btn[data-state="error"]::before { background: var(--danger); }
  .btn[data-state="error"] { border-color: var(--danger); }
  .tabs { border-radius: var(--radius-sm); padding: 2px; gap: 2px; background: var(--surface); border: 1px solid var(--border); }
  .tab { height: 24px; padding: 0 9px; border-radius: var(--radius-sm); font-size: 12px; }
  .tab[aria-selected="true"] { background: var(--card-active); color: var(--accent); font-weight: 600; box-shadow: none; }
  #canvas-view { grid-template-columns: 196px minmax(0, 1fr) 280px; }
  .palette { background: var(--surface); border-right: 1px solid var(--border); padding: 10px 8px; }
  .palette ul { gap: 4px; }
  .palette-row {
    min-height: 28px; padding: 0 8px; gap: 8px; border-radius: var(--radius-sm);
    border: 1px solid var(--border); background: var(--card); box-shadow: none; font-size: 12px;
    transition: background 100ms linear, border-color 100ms linear;
  }
  .palette-row:hover { background: var(--card-hover); border-color: var(--border-strong); transform: none; }
  .palette-row .dot { width: 8px; height: 8px; border-radius: 2px; box-shadow: none; }
  .layer { border-radius: var(--radius-sm); padding: 2px 8px; min-height: 24px; font-size: 11px; }
  .layer[aria-current="true"] { background: var(--card); color: var(--accent); border: 1px solid var(--border); }
  .canvas-wrap { position: relative; }
  .canvas {
    border: 1px solid var(--border); border-radius: var(--radius-lg);
    background-color: var(--bg);
    background-image: radial-gradient(circle, var(--color-grid) 1px, transparent 1px);
    background-size: 16px 16px;
    box-shadow: none; margin: 8px 10px 10px;
  }
  html[data-theme="light"] .canvas { background-color: var(--bg); }
  .canvas.pan-ready { cursor: grab; }
  .canvas.pan-ready .node { cursor: grab; }
  .canvas.panning { cursor: grabbing; }
  .canvas.panning .node { cursor: grabbing; }
  .node {
    border-radius: var(--radius-sm); border: 1px solid var(--border-strong);
    background: var(--card); box-shadow: none;
    transition: border-color 100ms linear, background 100ms linear;
  }
  .node:hover { border-color: var(--border-strong); background: var(--card-hover); transform: none; }
  .node[aria-selected="true"] { border-color: var(--accent); box-shadow: inset 2px 0 0 var(--accent); }
  .node-icon { border-radius: var(--radius-sm); box-shadow: none; }
  .node-title { font-weight: 600; letter-spacing: 0; }
  .node-kind {
    border-radius: var(--radius-sm); background: var(--card-hover); border: 1px solid var(--border); color: var(--muted);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; margin-top: 2px; padding: 0 5px;
  }
  .node-meta { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
  .edge-flow { animation: none; }
  .edge-group.selected .edge-line { filter: none; }
  .edge-pill-bg { fill: var(--card-hover); stroke: var(--border); }
  .edge-pill-text { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .edge-group.selected .edge-pill-text { fill: var(--accent); }
  .edge-port, .node-port { border-radius: 2px; background: var(--card-hover); border: 1px solid var(--border-strong); }
  .edge-type-option { border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--card); color: var(--muted); font-size: 11px; }
  .edge-type-option[aria-checked="true"] { border-color: var(--accent); background: var(--card-active); color: var(--accent); }
  .inspector { background: var(--surface); border-left: 1px solid var(--border); padding: 10px; }
  .chat { padding-bottom: 10px; margin-bottom: 10px; border-bottom: 1px solid var(--border); }
  .chat textarea, .chat-key input, .field input, .field select { border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--surface-sunken); color: var(--fg); }
  .guest-bar { border-radius: var(--radius-md); border: 1px solid var(--border-strong); background: var(--surface); padding: 6px 10px; font-size: 11px; }
  .banner { border-radius: var(--radius-md); border: 1px solid var(--warning); background: var(--color-warning-bg); padding: 6px 10px; font-size: 11px; }
  .banner.danger { border-color: var(--danger); background: var(--danger-bg); }
  .canvas-tools {
    left: 50%; bottom: 10px; transform: translateX(-50%); padding: 2px; gap: 2px;
    border-radius: var(--radius-md); background: var(--panel); border: 1px solid var(--border); box-shadow: none;
  }
  .canvas-tools .btn { border-radius: var(--radius-sm); border-color: transparent; height: 24px; min-width: 24px; padding: 0 6px; }
  .canvas-tools .btn:hover:not(:disabled) { background: var(--card-hover); color: var(--fg); }
  .canvas-tools .zoom-label { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; color: var(--fg); min-width: 44px; }
  .minimap {
    right: 12px; bottom: 12px; width: 140px; height: 84px; border-radius: var(--radius-md);
    border: 1px solid var(--border); background: var(--panel); box-shadow: none;
  }
  .minimap-label { left: 6px; top: 5px; font-size: 8px; color: var(--muted); }
  .minimap-node { border-radius: 1px; background: var(--border-strong); border: 0; }
  .statusbar {
    height: 26px; padding: 0 10px; background: var(--surface); border-top: 1px solid var(--border);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums;
    font-size: 10px; color: var(--muted); gap: 10px;
  }
  .status-metrics { display: inline-flex; align-items: center; gap: 10px; min-width: 0; overflow: hidden; white-space: nowrap; }
  .status-metric { color: var(--muted); }
  .status-metric b { color: var(--accent); font-weight: 600; }
  .statusbar #counts { color: var(--muted); }
  .status-dot { width: 6px; height: 6px; border-radius: 1px; }
  .status-dot.dirty { background: var(--warning); }
  .status-dot.saved { background: var(--success); }
  .dialog { background: var(--surface-raised); border: 1px solid var(--border-strong); border-radius: var(--radius-lg); box-shadow: none; padding: 14px; }
  .palette-dialog { width: min(520px, 92vw); }
  .palette-list li button { border-radius: var(--radius-sm); padding: 6px 8px; }
  .palette-list li button[aria-selected="true"], .palette-list li button:hover { background: var(--card-active); color: var(--accent); }
  .palette-list kbd { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--muted); }
  .library-drawer {
    background: var(--panel); border-left: 1px solid var(--border); box-shadow: none; padding: 12px; animation: none;
  }
  .library-drawer .input { border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--surface-sunken); height: 30px; }
  .filter-chip { border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--card); color: var(--muted); padding: 2px 8px; font-size: 11px; }
  .filter-chip[aria-pressed="true"] { background: var(--card-active); color: var(--accent); border-color: var(--border-strong); }
  .library-card-btn { border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--card); padding: 6px 8px; }
  .library-card-btn[aria-selected="true"] { border-color: var(--accent); background: var(--card-active); }
  .library-detail { border-top: 1px solid var(--border); padding-top: 10px; }
  .usage-chip { border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--card); color: var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .usage-track { stroke: var(--surface-sunken); }
  .usage-fill { stroke: var(--muted); }
  .shortcut-list li { color: var(--muted); font-size: 12px; }
  .shortcut-list kbd { border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--surface-sunken); color: var(--fg); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; padding: 0 5px; }
  .steps { background: var(--surface); border-right: 1px solid var(--border); padding: 10px; }
  .run-body { padding: 10px; gap: 8px; }
  .log { border-radius: var(--radius-md); border: 1px solid var(--border); background: var(--surface-sunken); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; padding: 10px; }
  .stat { border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--card); padding: 8px; }
  .stat-value { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
  .badge { border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--card-hover); color: var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .badge.bad { background: var(--danger-bg); border-color: var(--danger); color: var(--danger); }
  .badge.good { background: var(--card-hover); color: var(--success); }
  .toast {
    position: fixed; right: 12px; bottom: 36px; z-index: 60; max-width: min(360px, calc(100vw - 24px));
    padding: 7px 10px; border-radius: var(--radius-md); border: 1px solid var(--danger); background: var(--surface-raised); color: var(--fg);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; font-size: 12px;
  }
  .toast.success { border-color: var(--border-strong); }
  @media (max-width: 1023px) {
    #canvas-view { grid-template-columns: 180px minmax(0, 1fr); }
  }
  @media (max-width: 760px) {
    body { grid-template-rows: auto 1fr auto; }
    .topbar { flex-wrap: wrap; padding: 4px 8px; gap: 6px; min-height: 38px; }
    .canvas { margin: 6px; }
    .statusbar { height: auto; min-height: 34px; padding: 4px 8px; }
  }

`;
