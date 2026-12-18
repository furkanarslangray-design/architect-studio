/**
 * The architecture canvas and its run screen, as one self-contained HTML page.
 *
 * The release build is a single ESM bundle (`scripts/build-release.mjs`), so a
 * page that lived in a separate file would not travel with it. The page is kept
 * in a string instead: `GET /canvas` and `/workspace/...` serve it, and it needs
 * no build step, no framework and no dependency.
 *
 * The layout, colours and measurements are the ones in `FRONTEND.md` §3, §5 and
 * §6.6. The page talks to the real API only: `GET /api/projects`,
 * `POST /api/projects`, `GET /api/projects/{id}`, `GET /api/me`,
 * `POST /api/projects/{id}/revisions`, `POST /api/preview`, `POST /api/generate`
 * and `POST /api/sandbox`.
 */

export const CANVAS_PAGE = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>architect-studio — mimari tuvali</title>
<style>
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
    --grid: #121821;
    --radius: 8px;
    --radius-card: 12px;
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; }
  body {
    background: var(--bg);
    color: var(--fg);
    font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
    font-size: 13px;
    display: grid;
    grid-template-rows: 56px 1fr 44px;
    height: 100vh;
    overflow: hidden;
  }
  h2 { font-size: 11px; letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); margin: 0 0 12px; font-weight: 600; }
  h3 { font-size: 11px; letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); margin: 24px 0 8px; font-weight: 600; }

  .topbar {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 16px;
    background: var(--panel);
    border-bottom: 1px solid var(--border);
  }
  .logo {
    width: 24px; height: 24px;
    border-radius: 6px;
    background: var(--accent);
    display: grid; place-items: center;
    color: #08111C; font-weight: 700; text-decoration: none; font-size: 13px;
  }
  .brand { font-weight: 600; }
  .workspace-name { color: var(--muted); margin-left: 8px; }
  .topnav { display: flex; align-items: center; gap: 4px; margin-left: 12px; }
  .topnav a {
    color: var(--muted); text-decoration: none; font-size: 12px; padding: 6px 8px;
    border-radius: 6px; transition: color 120ms cubic-bezier(0.2, 0, 0, 1), background 120ms cubic-bezier(0.2, 0, 0, 1);
  }
  .topnav a:hover { color: var(--fg); background: var(--card-hover); }
  .topnav a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .top-actions { margin-left: auto; display: flex; gap: 8px; align-items: center; }

  .btn {
    font-family: inherit; font-size: 12px; font-weight: 500;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--card-hover);
    color: var(--fg);
    height: 28px; padding: 0 12px;
    cursor: pointer;
  }
  .btn:hover:not(:disabled) { border-color: var(--accent); }
  .btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .btn:disabled { opacity: 0.55; cursor: not-allowed; }
  .btn-primary { background: var(--accent); border-color: var(--accent); color: #08111C; font-weight: 600; }
  .btn-primary:disabled { background: var(--card); color: var(--muted); border-color: var(--border); }
  .btn-lg { height: 36px; padding: 0 16px; font-size: 13px; }

  .view { display: grid; min-height: 0; }
  .view[hidden] { display: none; }
  #canvas-view { grid-template-columns: 240px 1fr 300px; }
  #run-view { grid-template-columns: 320px 1fr; }

  .palette {
    background: var(--panel);
    border-right: 1px solid var(--border);
    padding: 16px;
    overflow-y: auto;
  }
  .palette ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .palette-row {
    display: flex; align-items: center; gap: 12px;
    width: 100%; height: 36px; padding: 0 12px;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--card);
    color: var(--fg); font: inherit; font-weight: 500;
    cursor: pointer; text-align: left;
  }
  .palette-row:hover { background: var(--card-hover); border-color: var(--accent); }
  .palette-row:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .dot { width: 12px; height: 12px; border-radius: 3px; flex: none; }
  .plus { margin-left: auto; color: var(--muted); }
  .layers { gap: 4px !important; }
  .layer {
    width: 100%; text-align: left; font: inherit; font-size: 12px;
    background: none; border: 0; color: var(--muted);
    padding: 4px 6px; border-radius: 6px; cursor: pointer;
  }
  .layer:hover { background: var(--card-hover); color: var(--fg); }
  .layer[aria-current="true"] { color: var(--fg); background: var(--card-hover); }
  .layer:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }

  .canvas-wrap { position: relative; display: flex; flex-direction: column; min-width: 0; }
  .banner {
    margin: 12px 16px 0;
    padding: 10px 12px;
    border-radius: var(--radius);
    border: 1px solid var(--amber);
    background: #241E12;
    color: var(--fg);
    font-size: 12px;
    display: flex; gap: 8px; align-items: baseline;
  }
  .banner[hidden] { display: none; }
  .banner.danger { border-color: var(--danger); background: var(--danger-bg); }
  .banner .code { color: var(--amber); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .banner.danger .code { color: var(--danger); }
  .canvas {
    position: relative;
    flex: 1;
    margin: 12px 16px 16px;
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background-color: var(--bg);
    background-image:
      linear-gradient(to right, var(--grid) 1px, transparent 1px),
      linear-gradient(to bottom, var(--grid) 1px, transparent 1px);
    background-size: 40px 40px;
    overflow: hidden;
  }
  .canvas:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .edges { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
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
  }
  .node:hover { background: var(--card-hover); }
  .node[aria-selected="true"] { border-color: var(--accent); }
  .node:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .node-head { display: flex; align-items: center; gap: 10px; }
  .node-icon { width: 28px; height: 28px; border-radius: var(--radius); flex: none; }
  .node-title { font-size: 13px; font-weight: 600; line-height: 1.2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .node-kind { font-size: 10px; color: var(--muted); }
  .node-meta { margin-top: 10px; font-size: 10px; color: var(--muted); }
  .empty {
    position: absolute;
    inset: 0;
    display: grid; place-items: center;
    color: var(--muted);
    font-size: 13px;
    pointer-events: none;
    margin: 0;
  }
  .empty[hidden] { display: none; }
  .skeleton { position: absolute; inset: 16px; pointer-events: none; }
  .skeleton[hidden] { display: none; }
  .skeleton span {
    display: block; height: 12px; margin-bottom: 12px; border-radius: 6px;
    background: var(--card);
  }
  .skeleton span:nth-child(1) { width: 40%; }
  .skeleton span:nth-child(2) { width: 65%; }
  .skeleton span:nth-child(3) { width: 52%; }

  .inspector {
    background: var(--panel);
    border-left: 1px solid var(--border);
    padding: 16px;
    overflow-y: auto;
  }
  .inspector-empty { color: var(--muted); font-size: 12px; margin: 0; }
  .field { margin-bottom: 12px; }
  .field label { display: block; font-size: 11px; color: var(--muted); margin-bottom: 6px; }
  .field input {
    width: 100%; height: 28px; padding: 0 10px;
    border-radius: 6px; border: 1px solid var(--border);
    background: var(--card); color: var(--fg); font: inherit; font-size: 12px;
  }
  .field input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .readonly { color: var(--fg); font-size: 12px; margin: 0; }
  .connections { margin: 0; padding-left: 16px; font-size: 12px; }
  .connections li { margin-bottom: 4px; }
  .hint { color: var(--muted); font-size: 11px; margin: 8px 0 0; }
  .hint[hidden] { display: none; }
  #save { width: 100%; height: 36px; margin-top: 24px; }

  .statusbar {
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 16px;
    background: var(--panel);
    border-top: 1px solid var(--border);
    font-size: 11px; color: var(--muted);
  }
  .status-right { display: flex; align-items: center; gap: 8px; }
  .status-dot { width: 8px; height: 8px; border-radius: 4px; background: var(--muted); }
  .status-dot.dirty { background: var(--amber); }
  .status-dot.saved { background: var(--green); }

  /* --- uretim ekrani (FRONTEND.md §6.6) --- */
  .steps {
    background: var(--panel);
    border-right: 1px solid var(--border);
    padding: 16px;
    overflow-y: auto;
  }
  .step { display: flex; gap: 12px; padding: 10px 0; }
  .step-mark {
    width: 20px; height: 20px; border-radius: 10px; flex: none;
    display: grid; place-items: center;
    font-size: 10px; font-weight: 700;
    border: 1px solid var(--border); background: var(--card); color: var(--muted);
  }
  .step.done .step-mark { background: var(--green); border-color: var(--green); color: #08111C; }
  .step.active .step-mark { background: var(--accent); border-color: var(--accent); color: #08111C; }
  .step.failed .step-mark { background: var(--danger); border-color: var(--danger); color: #08111C; }
  .step-title { font-size: 13px; font-weight: 500; }
  .step-note { font-size: 11px; color: var(--muted); margin-top: 2px; }

  .run-body { display: flex; flex-direction: column; min-width: 0; padding: 16px; gap: 12px; overflow: hidden; }
  .run-head { display: flex; align-items: center; gap: 12px; }
  .run-title { font-size: 16px; font-weight: 600; }
  .run-actions { margin-left: auto; display: flex; gap: 8px; }
  .meta { display: flex; flex-wrap: wrap; gap: 16px; font-size: 11px; color: var(--muted); }
  .meta strong { color: var(--fg); font-weight: 500; }
  .log {
    flex: 1;
    min-height: 0;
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
  .preview-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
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
    height: 20px; padding: 0 8px; border-radius: 4px;
    background: #1B2A3D; color: var(--accent);
    font-size: 10px; font-weight: 500;
  }
  .badge.bad { background: var(--danger-bg); color: var(--danger); }
  .badge.good { background: #14261A; color: var(--green); }
  .tags { display: flex; flex-wrap: wrap; gap: 6px; font-size: 11px; color: var(--muted); }

  @media (prefers-reduced-motion: reduce) {
    * { transition: none !important; animation: none !important; }
  }
  @media (max-width: 720px) {
    .topnav { display: none; }
  }
  @media (max-width: 1023px) {
    #canvas-view { grid-template-columns: 200px 1fr; }
    #run-view { grid-template-columns: 1fr; }
    .inspector { display: none; }
    .steps { border-right: 0; border-bottom: 1px solid var(--border); }
  }
</style>
</head>
<body>
<header class="topbar">
  <a class="logo" href="/workspace" aria-label="Workspace listesi">A</a>
  <span class="brand">architect-studio</span>
  <span class="workspace-name" id="workspace-name">yükleniyor…</span>
  <nav class="topnav" aria-label="Hesap ve gezinme">
    <a href="/workspace">Workspace'ler</a>
    <a href="/hesap/plan">Plan</a>
    <a href="/hesap/ayarlar">Ayarlar</a>
  </nav>
  <div class="top-actions">
    <button class="btn" id="back" type="button" hidden>Tuval</button>
    <button class="btn" id="preview" type="button" disabled>Önizleme</button>
    <button class="btn btn-primary" id="generate" type="button" disabled>Üret</button>
  </div>
</header>

<main id="canvas-view" class="view">
  <aside class="palette" aria-label="Düğüm paleti">
    <h2 id="palette-title">Düğümler</h2>
    <ul id="palette" aria-labelledby="palette-title">
      <li><button class="palette-row" type="button" data-kind="service" data-label="Servis"><span class="dot" style="background:#6EA8FE"></span>Servis<span class="plus">+</span></button></li>
      <li><button class="palette-row" type="button" data-kind="database" data-label="Veritabanı"><span class="dot" style="background:#4ADE80"></span>Veritabanı<span class="plus">+</span></button></li>
      <li><button class="palette-row" type="button" data-kind="queue" data-label="Kuyruk"><span class="dot" style="background:#FBBF24"></span>Kuyruk<span class="plus">+</span></button></li>
      <li><button class="palette-row" type="button" data-kind="service" data-role="gateway" data-label="Geçit"><span class="dot" style="background:#A78BFA"></span>Geçit<span class="plus">+</span></button></li>
      <li><button class="palette-row" type="button" data-kind="service" data-role="worker" data-label="İşçi"><span class="dot" style="background:#22D3EE"></span>İşçi<span class="plus">+</span></button></li>
      <li><button class="palette-row" type="button" data-kind="database" data-role="cache" data-label="Önbellek"><span class="dot" style="background:#8A97A8"></span>Önbellek<span class="plus">+</span></button></li>
    </ul>
    <h2 id="layers-title" style="margin-top:24px">Katmanlar</h2>
    <ul class="layers" id="layers" aria-labelledby="layers-title"></ul>
  </aside>

  <section class="canvas-wrap">
    <div class="banner" id="banner" role="alert" hidden>
      <span id="banner-text"></span>
      <span class="code" id="banner-code"></span>
    </div>
    <div class="canvas" id="canvas" tabindex="0" role="application" aria-label="Mimari tuvali. Ok tuşları seçili düğümü taşır, Delete siler, Escape seçimi bırakır.">
      <svg class="edges" id="edges" aria-hidden="true"></svg>
      <div class="nodes" id="nodes"></div>
      <p class="empty" id="empty">Mimari boş. Paletten bir düğüm ekle.</p>
      <div class="skeleton" id="loading"><span></span><span></span><span></span></div>
    </div>
  </section>

  <aside class="inspector" aria-label="Inspector">
    <h2>Seçili düğüm</h2>
    <p class="inspector-empty" id="inspector-empty">Düğüm seçilmedi</p>
    <form id="inspector" hidden>
      <div class="field">
        <label for="node-name">Ad</label>
        <input id="node-name" type="text" autocomplete="off" spellcheck="false">
      </div>
      <div class="field">
        <label for="node-kind">Tür</label>
        <p class="readonly" id="node-kind">—</p>
      </div>
      <div class="field">
        <label for="node-port">Port</label>
        <p class="readonly" id="node-port">—</p>
      </div>
      <h3>Bağlantılar</h3>
      <ul class="connections" id="connections"></ul>
      <button class="btn btn-primary" id="save" type="button">Kaydet</button>
      <p class="hint" id="save-reason" hidden></p>
    </form>
  </aside>
</main>

<main id="run-view" class="view" hidden>
  <aside class="steps" aria-label="Adımlar">
    <h2>Adımlar</h2>
    <ol id="steps" style="list-style:none;margin:0;padding:0"></ol>
  </aside>
  <section class="run-body">
    <div class="run-head">
      <span class="run-title" id="run-title">Üretim</span>
      <span class="badge" id="run-state">hazır</span>
      <div class="run-actions">
        <button class="btn" id="download" type="button" hidden>ZIP indir</button>
        <button class="btn" id="run-again" type="button">Yeniden dene</button>
      </div>
    </div>
    <div class="banner" id="run-banner" role="alert" hidden>
      <span id="run-banner-text"></span>
      <span class="code" id="run-banner-code"></span>
    </div>
    <div class="meta" id="meta"></div>
    <div id="preview-result" hidden>
      <div class="preview-grid" id="preview-stats"></div>
      <p class="hint" id="preview-note"></p>
      <div class="tags" id="preview-tags"></div>
    </div>
    <pre class="log" id="log" aria-label="Log" aria-live="polite"></pre>
  </section>
</main>

<footer class="statusbar">
  <span id="counts">0 düğüm · 0 bağlantı</span>
  <span class="status-right"><span class="status-dot" id="status-dot"></span><span id="save-state">kaydedilmedi</span></span>
</footer>

<script>
(function () {
  "use strict";

  var EMPTY = { version: 1, nodes: [], edges: [], decisions: [], entities: [] };
  var STORE = "architect-studio:canvas:";
  // packages/core allows five node kinds; the palette's extra shapes are
  // roles on those kinds, so the state always passes the server schema.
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
  var saveState = "kaydedilmedi";
  var reason = "";
  var revisionCount = 0;
  // Latest server revision id; sent back on save so a second tab gets 409.
  var version = null;
  var view = "canvas";
  var zipBlob = null;
  var zipName = "agent-package.zip";

  function byId(id) { return document.getElementById(id); }

  var canvas = byId("canvas");
  var nodesLayer = byId("nodes");
  var edgeLayer = byId("edges");
  var layers = byId("layers");
  var empty = byId("empty");
  var loading = byId("loading");
  var banner = byId("banner");
  var bannerText = byId("banner-text");
  var bannerCode = byId("banner-code");
  var inspector = byId("inspector");
  var inspectorEmpty = byId("inspector-empty");
  var nameInput = byId("node-name");
  var kindOut = byId("node-kind");
  var portOut = byId("node-port");
  var connections = byId("connections");
  var saveButton = byId("save");
  var saveReason = byId("save-reason");
  var counts = byId("counts");
  var saveLabel = byId("save-state");
  var statusDot = byId("status-dot");
  var workspaceName = byId("workspace-name");
  var previewButton = byId("preview");
  var generateButton = byId("generate");
  var backButton = byId("back");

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
  }

  function request(method, url, body) {
    var headers = { "Accept": "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (csrf) headers["X-CSRF-Token"] = csrf;
    return fetch(url, {
      method: method,
      headers: headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        return { ok: response.ok, status: response.status, data: data };
      });
    });
  }

  function describe(result) {
    var data = result.data || {};
    var code = data.code ? String(data.code) : "http_" + result.status;
    var parts = [];
    if (data.error) parts.push(String(data.error));
    if (data.message && data.message !== data.error) parts.push(String(data.message));
    if (data.reason) parts.push("sebep: " + String(data.reason));
    var text = parts.join(" · ") || "İstek başarısız oldu.";
    if (result.status === 402) text = "Kota doldu ya da plan yetersiz. " + text;
    if (result.status === 503) text = "Uç şu an kapalı. " + text;
    if (result.status === 401) text = "Bu sunucu oturum istiyor. " + text;
    if (result.status === 400) text = "Gövde sunucuya uymadı. " + text;
    if (result.status === 409) text = "Bu tuval başka bir sekmede değişti. Önce son sürümü yükle. " + text;
    return { text: text, code: code };
  }

  function markDirty() {
    saveState = "kaydedilmedi";
    renderStatus();
  }

  function runViewActive() { return view === "run"; }

  function renderStatus() {
    counts.textContent = runViewActive()
      ? "adımlar: " + document.querySelectorAll("#steps .step").length
      : state.nodes.length + " düğüm · " + state.edges.length + " bağlantı";
    saveLabel.textContent = busy ? busy : saving ? "kaydediliyor" : saveState;
    statusDot.className = "status-dot" + (saving ? "" : saveState === "kaydedildi" ? " saved" : runViewActive() ? "" : " dirty");
  }

  function blockers() {
    var list = [];
    if (!projectId) list.push("Proje yok; kaydetmek ve üretmek için bir workspace gerekir.");
    if (state.nodes.length === 0) list.push("Boş mimari gönderilemez: sunucu en az bir düğüm ister (400 invalid_state).");
    return list;
  }

  function updateSaveButton() {
    var list = blockers();
    reason = list.length ? list[0] : "";
    saveButton.disabled = saving || reason !== "";
    saveButton.textContent = saving ? "Kaydediliyor…" : "Kaydet";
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
    generateButton.textContent = busy === "Üretiliyor…" ? "Üretiliyor…" : "Üret";
    previewButton.textContent = busy === "Önizleniyor…" ? "Önizleniyor…" : "Önizleme";
    var why = blocked ? "Üretim için en az bir düğüm gerekir." : "";
    previewButton.setAttribute("title", why);
    generateButton.setAttribute("title", why);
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

  function cardFor(node) {
    var card = document.createElement("div");
    card.className = "node";
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-selected", node.id === selectedId ? "true" : "false");
    card.setAttribute("data-node", node.id);
    card.setAttribute("aria-label", node.name + ", " + node.kind);
    card.style.left = Number(node.props.x) + "px";
    card.style.top = Number(node.props.y) + "px";

    var head = document.createElement("div");
    head.className = "node-head";
    var icon = document.createElement("span");
    icon.className = "node-icon";
    icon.style.background = colorFor(node);
    var titles = document.createElement("div");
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
    var port = node.props.port ? ":" + node.props.port : "port yok";
    info.textContent = port + " · " + incomingEdgeCount(node.id) + " bağlantı";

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
      none.textContent = "Bağlantı yok";
      connections.appendChild(none);
    }
  }

  function render() {
    nodesLayer.textContent = "";
    state.nodes.forEach(function (node) { nodesLayer.appendChild(cardFor(node)); });
    empty.hidden = state.nodes.length > 0;
    renderEdges();
    renderLayers();
    renderInspector();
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
    var x = 40 + (index % 3) * 240;
    var y = 80 + Math.floor(index / 3) * 160;
    var id = "n" + Date.now().toString(36) + index;
    var props = { x: x, y: y };
    if (role) props.role = role;
    state.nodes.push({ id: id, kind: kind, name: label + " " + (index + 1), props: props });
    selectedId = id;
    markDirty();
    persistLocal();
    render();
  }

  /**
   * Older builds wrote glyph kinds (gateway, worker, cache) that the server
   * schema refuses. Map them onto a real kind plus a role on load.
   */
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

  nodesLayer.addEventListener("mousedown", function (event) {
    var card = event.target.closest ? event.target.closest(".node") : null;
    if (!card) return;
    var node = nodeById(card.getAttribute("data-node"));
    if (!node) return;
    event.preventDefault();
    drag = { id: node.id, startX: event.clientX, startY: event.clientY, x: Number(node.props.x), y: Number(node.props.y), moved: false, card: card };
  });

  window.addEventListener("mousemove", function (event) {
    if (!drag) return;
    var dx = event.clientX - drag.startX;
    var dy = event.clientY - drag.startY;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
    drag.moved = true;
    var node = nodeById(drag.id);
    if (!node) return;
    node.props.x = Math.max(0, drag.x + dx);
    node.props.y = Math.max(0, drag.y + dy);
    drag.card.style.left = node.props.x + "px";
    drag.card.style.top = node.props.y + "px";
    renderEdges();
  });

  window.addEventListener("mouseup", function () {
    if (!drag) return;
    var moved = drag.moved;
    var id = drag.id;
    drag = null;
    if (moved) {
      if (selectedId) selectedId = id;
      markDirty();
      persistLocal();
      render();
      return;
    }
    onClickNode(id);
  });

  nodesLayer.addEventListener("keydown", function (event) {
    var card = event.target.closest ? event.target.closest(".node") : null;
    if (!card) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onClickNode(card.getAttribute("data-node"));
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
      card.setAttribute("aria-label", node.name + ", " + node.kind);
    }
    renderLayers();
  });

  canvas.addEventListener("keydown", function (event) {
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
    var typing = event.target && event.target.tagName === "INPUT";
    if (event.key === "Escape" && selectedId) { selectedId = null; render(); return; }
    if (!typing && (event.key === "Delete" || event.key === "Backspace") && selectedId) {
      event.preventDefault();
      deleteSelected();
    }
  });

  saveButton.addEventListener("click", function () {
    if (saving || blockers().length > 0) return;
    saving = true;
    renderStatus();
    updateSaveButton();
    request("PUT", "/api/projects/" + encodeURIComponent(projectId) + "/canvas", {
      state: state,
      version: version,
      message: "Tuvalden kaydedildi",
      source: "canvas",
    }).then(function (result) {
      saving = false;
      if (!result.ok) {
        var described = describe(result);
        saveState = "kaydedilemedi";
        if (result.status === 409 && result.data && typeof result.data.error === "string") {
          showBanner(bannerText, "Bu tuval başka bir sekmede değişti. En son sürümü görmek için sayfayı yenile. " + result.data.error, bannerCode, described.code, "danger");
        } else {
          showBanner(bannerText, described.text, bannerCode, described.code, "danger");
        }
        render();
        return;
      }
      version = result.data.version || result.data.revisionId || version;
      saveState = "kaydedildi";
      revisionCount += 1;
      clearBanner();
      render();
    }).catch(function () {
      saving = false;
      saveState = "kaydedilemedi";
      showBanner(bannerText, "Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", bannerCode, "network_error", "danger");
      render();
    });
  });

  // --- uretim ekrani -------------------------------------------------------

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
    runTitle.textContent = mode === "preview" ? "Önizleme" : "Üretim";
    setRunState("çalışıyor", "");
    if (window.history && window.history.pushState && projectId) {
      window.history.pushState({}, "", "/workspace/" + encodeURIComponent(projectId) + "/uret?mod=" + mode);
    }
    if (mode === "preview") runPreview();
    else runGenerate();
  }

  function previewBody() {
    return { state: state, locale: "tr" };
  }

  function failRun(result, stepIndex, label) {
    var described = describe(result);
    updateStep(stepIndex, "failed", described.code);
    logLine("err", "✗ " + described.text + " · " + described.code);
    showBanner(runBannerText, described.text, runBannerCode, described.code, "danger");
    setRunState("hata", "bad");
    logLine("meta-line", "işlem durduruldu · exitCode yok");
    setBusy(null);
  }

  function runPreview() {
    setSteps([
      { title: "durumu hazırla", state: "done", note: state.nodes.length + " düğüm, " + state.edges.length + " bağlantı" },
      { title: "önizle", state: "active", note: "POST /api/preview" },
      { title: "bitti", state: "pending" }
    ]);
    setBusy("Önizleniyor…");
    logLine("meta-line", "POST /api/preview");
    request("POST", "/api/preview", previewBody()).then(function (result) {
      if (!result.ok) { failRun(result, 1, "önizle"); return; }
      var data = result.data || {};
      updateStep(1, "done", "200 · " + ((data.summary && data.summary.nodes) || 0) + " düğüm");
      updateStep(2, "done", "tamam");
      logLine("ok", "✓ önizleme hazır");
      renderPreview(data);
      setRunState("bitti", "good");
      setBusy(null);
    }).catch(function () {
      failRun({ status: 0, data: { code: "network_error", error: "Sunucuya ulaşılamadı." } }, 1);
    });
  }

  function renderPreview(data) {
    var summary = data.summary || {};
    var validation = data.validation || {};
    previewStats.textContent = "";
    [
      ["düğüm", summary.nodes || 0],
      ["bağlantı", summary.edges || 0],
      ["görev", summary.tasks || 0],
      ["geçen kontrol", validation.checksRun || 0]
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
    previewNote.textContent = "doğrulama: " + (validation.ok ? "geçti" : "başarısız") + " · passRate " + Math.round((validation.passRate || 0) * 100) + "%";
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
      more.textContent = "+" + (artifacts.length - 16) + " dosya";
      previewTags.appendChild(more);
    }
    (data.stateWarnings || []).forEach(function (warning) {
      logLine("meta-line", "uyarı: " + warning);
    });
    previewResult.hidden = false;
    renderMeta([
      { label: "yerel", value: data.locale || "tr" },
      { label: "görev", value: String(summary.tasks || 0) },
      { label: "doğrulama", value: validation.ok ? "ok" : "failed" }
    ]);
  }

  function runGenerate() {
    setSteps([
      { title: "durumu hazırla", state: "done", note: state.nodes.length + " düğüm, " + state.edges.length + " bağlantı" },
      { title: "paket üret", state: "active", note: "POST /api/generate" },
      { title: "paketi çalıştır", state: "pending", note: "POST /api/sandbox" },
      { title: "bitti", state: "pending" }
    ]);
    setBusy("Üretiliyor…");
    var started = Date.now();
    var body = { state: state, locale: "tr", projectId: projectId };
    logLine("meta-line", "POST /api/generate");
    var headers = { "Accept": "application/zip", "Content-Type": "application/json" };
    if (csrf) headers["X-CSRF-Token"] = csrf;
    fetch("/api/generate", { method: "POST", headers: headers, body: JSON.stringify(body) })
      .then(function (response) {
        if (!response.ok) {
          return response.json().catch(function () { return {}; }).then(function (data) {
            failRun({ ok: false, status: response.status, data: data }, 1, "üret");
          });
        }
        var info = {
          validation: response.headers.get("x-validation") || "?",
          tasks: response.headers.get("x-task-count") || "0",
          entities: response.headers.get("x-entities") || "0",
          sha: response.headers.get("x-package-sha256") || "",
          metrics: response.headers.get("x-metrics-passed") || "",
          tokenizer: response.headers.get("x-tokenizer") || "",
          locale: response.headers.get("x-locale") || "tr",
          disposition: response.headers.get("content-disposition") || ""
        };
        var match = /filename="([^"]+)"/.exec(info.disposition);
        if (match) zipName = match[1];
        return response.arrayBuffer().then(function (buffer) {
          zipBlob = buffer;
          var seconds = ((Date.now() - started) / 1000).toFixed(1);
          updateStep(1, "done", "200 · " + (buffer.byteLength / 1024).toFixed(1) + " KB · " + seconds + " sn");
          logLine("ok", "✓ paket üretildi: " + zipName + " (" + buffer.byteLength + " bayt)");
          logLine("meta-line", "sha256 " + info.sha);
          logLine("meta-line", "doğrulama " + info.validation + " · görev " + info.tasks + " · varlık " + info.entities);
          renderMeta([
            { label: "boyut", value: (buffer.byteLength / 1024).toFixed(1) + " KB" },
            { label: "görev", value: info.tasks },
            { label: "doğrulama", value: info.validation },
            { label: "sha256", value: info.sha.slice(0, 12) + "…" }
          ]);
          downloadButton.hidden = false;
          updateStep(2, "active", "POST /api/sandbox");
          logLine("meta-line", "POST /api/sandbox");
          return request("POST", "/api/sandbox", { state: state, locale: "tr", sandbox: "auto" })
            .then(function (sandbox) {
              if (!sandbox.ok) {
                var described = describe(sandbox);
                updateStep(2, "failed", described.code);
                logLine("err", "✗ çalıştırma başarısız: " + described.text);
                showBanner(runBannerText, described.text, runBannerCode, described.code, "danger");
                setRunState("hata", "bad");
                setBusy(null);
                return;
              }
              renderSandbox(sandbox.data || {});
              updateStep(2, "done", "exitCode " + String(sandbox.data.exitCode));
              updateStep(3, "done", "tamam");
              setRunState("bitti", "good");
              setBusy(null);
            });
        });
      })
      .catch(function () {
        failRun({ status: 0, data: { code: "network_error", error: "Sunucuya ulaşılamadı." } }, 1);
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
    if (data.timedOut) logLine("err", "! çalıştırma zaman aşımına uğradı");
    if (data.fallback) logLine("meta-line", "yedek sürücü kullanıldı: " + data.resolved);
    var exit = document.createElement("span");
    exit.className = "meta-line";
    exit.id = "exit-code";
    exit.textContent = "exitCode " + String(data.exitCode) + " · süre " + Math.round(data.durationMs || 0) + " ms";
    log.appendChild(exit);
  }

  downloadButton.addEventListener("click", function () {
    if (!zipBlob) return;
    var target = window.URL && window.URL.createObjectURL ? window.URL.createObjectURL(new Blob([zipBlob], { type: "application/zip" })) : null;
    if (!target) { showBanner(runBannerText, "İndirme bu tarayıcıda desteklenmiyor.", runBannerCode, "download_unsupported", "danger"); return; }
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
    goRun(runTitle.textContent === "Önizleme" ? "preview" : "generate");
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
    loading.hidden = false;
    var fromUrl = projectIdFromPath();
    var step = fromUrl
      ? Promise.resolve({ id: fromUrl })
      : request("GET", "/api/projects").then(function (list) {
          if (!list.ok) {
            var described = describe(list);
            showBanner(bannerText, described.text, bannerCode, described.code, "danger");
            loading.hidden = true;
            updateSaveButton();
            return null;
          }
          if (list.data.mode === "memory") {
            showBanner(bannerText, "Bu sunucuda geçmiş kalıcı değil (mode: memory). Kayıt yine de revizyon olarak gönderilir.", bannerCode, "", "");
          }
          var project = list.data.projects && list.data.projects[0];
          if (project) return project;
          return request("POST", "/api/projects", { name: "Mimari " + new Date().toISOString().slice(0, 10) }).then(function (created) {
            if (!created.ok) {
              var failure = describe(created);
              showBanner(bannerText, failure.text, bannerCode, failure.code, "danger");
              return null;
            }
            return created.data.project;
          });
        });

    step.then(function (project) {
      if (!project) { loading.hidden = true; updateSaveButton(); return; }
      projectId = project.id;
      projectName = project.name || "";
      workspaceName.textContent = projectName;
      return request("GET", "/api/projects/" + encodeURIComponent(projectId) + "/canvas").then(function (detail) {
        if (detail.ok && detail.data.project) {
          projectName = detail.data.project.name;
          workspaceName.textContent = projectName + " · " + (detail.data.revisions ? detail.data.revisions.length : 0) + " revizyon";
          revisionCount = detail.data.revisions ? detail.data.revisions.length : 0;
          version = detail.data.version || detail.data.revisionId || null;
          var serverState = normalizeState(detail.data.state);
          if (serverState) {
            state = serverState;
            saveState = "kaydedildi";
          } else {
            var cached = normalizeState(loadLocal());
            if (cached) state = cached;
          }
        } else if (!detail.ok) {
          var failure = describe(detail);
          showBanner(bannerText, failure.text, bannerCode, failure.code, "danger");
        } else {
          var cachedFallback = normalizeState(loadLocal());
          if (cachedFallback) state = cachedFallback;
        }
        return request("GET", "/api/me").then(function (me) {
          if (me.ok && me.data && me.data.csrfToken) csrf = me.data.csrfToken;
        }).catch(function () { return null; });
      });
    }).catch(function () {
      showBanner(bannerText, "Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", bannerCode, "network_error", "danger");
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
</html>
`;
