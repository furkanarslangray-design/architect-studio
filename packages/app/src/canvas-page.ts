/**
 * The architecture canvas, as one self-contained HTML page.
 *
 * The release build is a single ESM bundle (`scripts/build-release.mjs`), so a
 * page that lived in a separate file would not travel with it. The page is kept
 * in a string instead: `GET /canvas` and `/workspace/...` serve it, and it needs
 * no build step, no framework and no dependency.
 *
 * The layout, colours and measurements are the ones in `FRONTEND.md` §3 and §5.
 * The page talks to the real API only: `GET /api/projects`, `POST /api/projects`,
 * `GET /api/projects/{id}`, `GET /api/me` and, on save,
 * `POST /api/projects/{id}/revisions`.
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
    grid-template-columns: 240px 1fr 300px;
    grid-template-areas: "top top top" "palette canvas inspector" "status status status";
    height: 100vh;
    overflow: hidden;
  }
  h2 { font-size: 11px; letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); margin: 0 0 12px; font-weight: 600; }
  h3 { font-size: 11px; letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); margin: 24px 0 8px; font-weight: 600; }

  .topbar {
    grid-area: top;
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
  .top-actions { margin-left: auto; display: flex; gap: 8px; }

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

  .palette {
    grid-area: palette;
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

  .canvas-wrap { grid-area: canvas; position: relative; display: flex; flex-direction: column; min-width: 0; }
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
  .banner .code { color: var(--amber); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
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
    grid-area: inspector;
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
  .readonly { color: var(--fg); font-size: 12px; }
  .connections { margin: 0; padding-left: 16px; font-size: 12px; }
  .connections li { margin-bottom: 4px; }
  .hint { color: var(--muted); font-size: 11px; margin: 8px 0 0; }
  .hint[hidden] { display: none; }
  #save { width: 100%; height: 36px; margin-top: 24px; }

  .statusbar {
    grid-area: status;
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
  @media (prefers-reduced-motion: reduce) {
    * { transition: none !important; animation: none !important; }
  }
  @media (max-width: 1023px) {
    body { grid-template-columns: 200px 1fr; grid-template-areas: "top top" "palette canvas" "status status"; }
    .inspector { display: none; }
  }
</style>
</head>
<body>
<header class="topbar">
  <a class="logo" href="/workspace" aria-label="Workspace listesi">A</a>
  <span class="brand">architect-studio</span>
  <span class="workspace-name" id="workspace-name">yükleniyor…</span>
  <div class="top-actions">
    <button class="btn" id="preview" type="button" disabled title="Önizleme sonraki turda bağlanacak">Önizleme</button>
    <button class="btn btn-primary" id="generate" type="button" disabled title="Üretim sonraki turda bağlanacak">Üret</button>
  </div>
</header>

<aside class="palette" aria-label="Düğüm paleti">
  <h2 id="palette-title">Düğümler</h2>
  <ul id="palette" aria-labelledby="palette-title">
    <li><button class="palette-row" type="button" data-kind="service" data-label="Servis"><span class="dot" style="background:#6EA8FE"></span>Servis<span class="plus">+</span></button></li>
    <li><button class="palette-row" type="button" data-kind="database" data-label="Veritabanı"><span class="dot" style="background:#4ADE80"></span>Veritabanı<span class="plus">+</span></button></li>
    <li><button class="palette-row" type="button" data-kind="queue" data-label="Kuyruk"><span class="dot" style="background:#FBBF24"></span>Kuyruk<span class="plus">+</span></button></li>
    <li><button class="palette-row" type="button" data-kind="gateway" data-label="Geçit"><span class="dot" style="background:#A78BFA"></span>Geçit<span class="plus">+</span></button></li>
    <li><button class="palette-row" type="button" data-kind="worker" data-label="İşçi"><span class="dot" style="background:#22D3EE"></span>İşçi<span class="plus">+</span></button></li>
    <li><button class="palette-row" type="button" data-kind="cache" data-label="Önbellek"><span class="dot" style="background:#8A97A8"></span>Önbellek<span class="plus">+</span></button></li>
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

<footer class="statusbar">
  <span id="counts">0 düğüm · 0 bağlantı</span>
  <span class="status-right"><span class="status-dot" id="status-dot"></span><span id="save-state">kaydedilmedi</span></span>
</footer>

<script>
(function () {
  "use strict";

  var EMPTY = { version: 1, nodes: [], edges: [], decisions: [], entities: [] };
  var STORE = "architect-studio:canvas:";
  var COLORS = { service: "#6EA8FE", database: "#4ADE80", queue: "#FBBF24", gateway: "#A78BFA", worker: "#22D3EE", cache: "#8A97A8" };

  var state = JSON.parse(JSON.stringify(EMPTY));
  var projectId = null;
  var projectName = "";
  var csrf = null;
  var selectedId = null;
  var saving = false;
  var saveState = "kaydedilmedi";
  var reason = "";
  var revisionCount = 0;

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

  function nodeById(id) {
    for (var i = 0; i < state.nodes.length; i += 1) if (state.nodes[i].id === id) return state.nodes[i];
    return null;
  }

  function showBanner(text, code) {
    bannerText.textContent = text;
    bannerCode.textContent = code || "";
    banner.hidden = false;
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
    var code = result.data && result.data.code ? String(result.data.code) : "http_" + result.status;
    var text = result.data && result.data.error ? String(result.data.error) : "İstek başarısız oldu.";
    if (result.status === 402) text = "Aylık hak doldu ya da plan yetersiz. Plan sayfasından yükselt.";
    if (result.status === 401) text = "Bu sunucu oturum istiyor. Giriş yapılmadan tuval kaydedilemez.";
    return { text: text, code: code };
  }

  function markDirty() {
    saveState = "kaydedilmedi";
    renderStatus();
  }

  function renderStatus() {
    counts.textContent = state.nodes.length + " düğüm · " + state.edges.length + " bağlantı";
    saveLabel.textContent = saving ? "kaydediliyor" : saveState;
    statusDot.className = "status-dot" + (saving ? "" : saveState === "kaydedildi" ? " saved" : saveState === "kaydedilmedi" ? " dirty" : "");
  }

  function saveBlocker() {
    if (!projectId) return "Proje yüklenemedi; kayıt için önce bir workspace gerekir.";
    if (state.nodes.length === 0) return "Boş mimari kaydedilemez: sunucu en az bir düğüm ister (400 invalid_state).";
    return "";
  }

  function updateSaveButton() {
    reason = saveBlocker();
    saveButton.disabled = saving || reason !== "";
    saveButton.textContent = saving ? "Kaydediliyor…" : "Kaydet";
    saveReason.textContent = reason;
    saveReason.hidden = reason === "";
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
      line.setAttribute("stroke", edge.id === "edge-" + selectedId ? "#6EA8FE" : "#232B36");
      line.setAttribute("stroke-width", "1");
      line.setAttribute("data-edge", edge.id);
      edgeLayer.appendChild(line);
    });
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
    icon.style.background = COLORS[node.kind] || "#8A97A8";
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

    var meta = document.createElement("div");
    meta.className = "node-meta";
    var port = node.props.port ? ":" + node.props.port : "port yok";
    meta.textContent = port + " · " + incomingEdgeCount(node.id) + " bağlantı";

    card.appendChild(head);
    card.appendChild(meta);
    return card;
  }

  function incomingEdgeCount(id) {
    var total = 0;
    state.edges.forEach(function (edge) { if (edge.from === id || edge.to === id) total += 1; });
    return total;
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
    kindOut.textContent = node.kind;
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

  function addNode(kind, label) {
    var index = state.nodes.length;
    var x = 40 + (index % 3) * 240;
    var y = 80 + Math.floor(index / 3) * 160;
    var id = "n" + Date.now().toString(36) + index;
    state.nodes.push({ id: id, kind: kind, name: label + " " + (index + 1), props: { x: x, y: y } });
    selectedId = id;
    markDirty();
    persistLocal();
    render();
  }

  function connect(fromId, toId) {
    if (fromId === toId) return;
    var exists = state.edges.some(function (edge) { return edge.from === fromId && edge.to === toId; });
    if (exists) return;
    state.edges.push({ id: "e" + Date.now().toString(36), from: fromId, to: toId, protocol: "http" });
    markDirty();
    persistLocal();
  }

  function select(id) { selectedId = id; render(); }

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
    addNode(button.getAttribute("data-kind"), button.getAttribute("data-label"));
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
    if (saving || saveBlocker()) return;
    saving = true;
    renderStatus();
    updateSaveButton();
    request("POST", "/api/projects/" + encodeURIComponent(projectId) + "/revisions", {
      state: state,
      message: "Tuvalden kaydedildi",
      source: "canvas",
    }).then(function (result) {
      saving = false;
      if (!result.ok) {
        var described = describe(result);
        saveState = "kaydedilemedi";
        showBanner(described.text, described.code);
        render();
        return;
      }
      saveState = "kaydedildi";
      revisionCount += 1;
      banner.hidden = true;
      render();
    }).catch(function () {
      saving = false;
      saveState = "kaydedilemedi";
      showBanner("Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "network_error");
      render();
    });
  });

  function boot() {
    loading.hidden = false;
    request("GET", "/api/projects").then(function (list) {
      if (!list.ok) {
        var described = describe(list);
        showBanner(described.text, described.code);
        loading.hidden = true;
        updateSaveButton();
        return null;
      }
      if (list.data.mode === "memory") {
        showBanner("Bu sunucuda geçmiş kalıcı değil (mode: memory). Kayıt yine de revizyon olarak gönderilir.", "");
      }
      var project = list.data.projects && list.data.projects[0];
      if (project) return project;
      return request("POST", "/api/projects", { name: "Mimari " + new Date().toISOString().slice(0, 10) }).then(function (created) {
        if (!created.ok) {
          var failure = describe(created);
          showBanner(failure.text, failure.code);
          return null;
        }
        return created.data.project;
      });
    }).then(function (project) {
      if (!project) { loading.hidden = true; updateSaveButton(); return; }
      projectId = project.id;
      projectName = project.name;
      workspaceName.textContent = projectName;
      return request("GET", "/api/projects/" + encodeURIComponent(projectId)).then(function (detail) {
        if (detail.ok && detail.data.project) {
          projectName = detail.data.project.name;
          workspaceName.textContent = projectName + " · " + (detail.data.revisions ? detail.data.revisions.length : 0) + " revizyon";
          revisionCount = detail.data.revisions ? detail.data.revisions.length : 0;
        }
        return request("GET", "/api/me").then(function (me) {
          if (me.ok && me.data && me.data.csrfToken) csrf = me.data.csrfToken;
        }).catch(function () { return null; });
      }).then(function () {
        var cached = loadLocal();
        if (cached && cached.nodes) state = cached;
        else if (revisionCount > 0) showBanner("Sunucuda " + revisionCount + " revizyon var. Durumu okuyan bir uç yok; tuval yerel kopyadan açıldı.", "state_not_readable");
      });
    }).catch(function () {
      showBanner("Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "network_error");
    }).then(function () {
      loading.hidden = true;
      render();
    });
  }

  boot();
})();
</script>
</body>
</html>
`;
