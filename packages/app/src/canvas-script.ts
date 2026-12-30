/**
 * Client script for the canvas page (pure browser JS, no build step).
 * `renderPage` prepends the per-request boot block (theme, locale, messages,
 * seed data) and embeds this text in one `<script>` tag.
 */
import { autoLayout, canvasJson, canvasToSvg, commandSearch, exportFileName, pushHistory } from "./canvas-tools";

/** The single-source helpers serialized for the browser (types are erased by the build). */
export const CANVAS_TOOLS_SOURCE = [autoLayout, canvasJson, canvasToSvg, commandSearch, exportFileName, pushHistory]
  .map((fn) => fn.toString().replace(/^export\s+/, ""))
  .join("\n\n");

export const CANVAS_CLIENT_SCRIPT = `  // Pure helpers come from packages/app/src/canvas-tools.ts (single source).
${CANVAS_TOOLS_SOURCE}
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
  var toastTimer = null;
  var spaceHeld = false;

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
  var statusNodes = byId("status-nodes");
  var statusValidation = byId("status-validation");
  var statusTokens = byId("status-tokens");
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

  function validationPercent() {
    var nodes = state.nodes || [];
    var edges = state.edges || [];
    var total = nodes.length + edges.length;
    if (!total) return 100;
    var ok = 0;
    var seen = {};
    nodes.forEach(function (node) {
      var name = String(node.name == null ? "" : node.name).trim();
      var valid = Boolean(node.id) && !seen[node.id] && name.length >= 1 && name.length <= 80 && NODE_TYPES.indexOf(node.kind) >= 0;
      if (node.id) seen[node.id] = true;
      if (valid) ok += 1;
    });
    edges.forEach(function (edge) {
      var valid = Boolean(edge.from) && Boolean(edge.to) && edge.from !== edge.to && seen[edge.from] && seen[edge.to] && EDGE_TYPES.indexOf(edge.type || "call") >= 0;
      if (valid) ok += 1;
    });
    return Math.round((ok / total) * 100);
  }

  function estimatedTokens() {
    try { return Math.ceil(JSON.stringify(state).length / 4); } catch (error) { return 0; }
  }

  /* Tek bildirim: hata sağ altta teknik kodla görünür, yığın oluşmaz. */
  function errorCodeFor(result) {
    var status = result && result.status;
    var data = (result && result.data) || {};
    var code = data.code ? String(data.code) : "";
    var byCode = {
      invalid_state: "E422", validation_failed: "E422", invalid_request: "E400", invalid_name: "E400",
      version_conflict: "E409", quota_exhausted: "E402", credits_exhausted: "E402", plan_required: "E402",
      unauthorized: "E401", forbidden: "E403", not_found: "E404", rate_limited: "E429", payload_too_large: "E413"
    };
    if (byCode[code]) return byCode[code];
    if (!status) return "E000";
    if (status >= 500) return "E500";
    return "E" + String(status);
  }

  function showToast(message, kind, code) {
    var toast = byId("toast");
    if (!toast) return;
    var prefix = kind === "error" ? (code || "E500") + " · " : "";
    toast.textContent = prefix + message;
    toast.className = "toast" + (kind ? " " + kind : "");
    toast.setAttribute("data-kind", kind || "info");
    toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 6000);
  }

  function renderStatus() {
    counts.textContent = runViewActive()
      ? T("canvas.stepsCount", { count: document.querySelectorAll("#steps .step").length })
      : T("canvas.counts", { nodes: state.nodes.length, edges: state.edges.length });
    if (statusNodes) statusNodes.textContent = String(state.nodes.length);
    if (statusValidation) statusValidation.textContent = validationPercent() + "%";
    if (statusTokens) statusTokens.textContent = String(estimatedTokens());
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
    saveButton.setAttribute("data-state", saving ? "busy" : saveState === "failed" ? "error" : saveState === "saved" ? "done" : "idle");
    saveButton.setAttribute("aria-busy", saving ? "true" : "false");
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
    previewButton.setAttribute("data-state", busy ? "busy" : "idle");
    generateButton.setAttribute("data-state", busy ? "busy" : "idle");
    previewButton.setAttribute("aria-busy", busy ? "true" : "false");
    generateButton.setAttribute("aria-busy", busy ? "true" : "false");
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
    if (spaceHeld) return;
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
      canvas.classList.add("panning");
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
    canvas.classList.remove("panning");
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
    if (!spaceHeld && event.target.closest && event.target.closest(".node")) return;
    if (!spaceHeld && event.target.closest && event.target.closest(".edge-group")) return;
    if (selectedEdgeId && !spaceHeld) { selectedEdgeId = null; render(); }
    if (panDrag) return;
    panDrag = { startX: event.clientX, startY: event.clientY, x: panX, y: panY };
    canvas.classList.add("pan-ready");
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
    if (mod && !event.altKey && (event.key === "s" || event.key === "S")) {
      event.preventDefault();
      if (saving) return;
      if (GUEST) { showToast(T("guest.saveDisabled"), "error", "E403"); return; }
      if (blockers().length === 0 && projectId) {
        writeCanvas({ state: state, version: version, message: T("canvas.messageSaved"), source: "canvas" });
      }
      return;
    }
    if (!typing && (event.key === " " || event.code === "Space") && !mod && !event.altKey) {
      var targetTag = event.target && event.target.tagName;
      var dialogOpen = !byId("command-palette").hidden || !byId("library-drawer").hidden || !byId("tour-dialog").hidden || !byId("shortcuts-dialog").hidden || !byId("leave-dialog").hidden;
      if (!dialogOpen && targetTag !== "BUTTON" && targetTag !== "A" && targetTag !== "SUMMARY") {
        spaceHeld = true;
        canvas.classList.add("pan-ready");
        event.preventDefault();
        return;
      }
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
        showToast(described.text, "error", errorCodeFor(result));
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
      showToast(T("common.networkError"), "error", "E000");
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

  window.addEventListener("keyup", function (event) {
    if (event.key === " " || event.code === "Space") {
      spaceHeld = false;
      if (!panDrag) canvas.classList.remove("pan-ready");
    }
  });
  window.addEventListener("blur", function () {
    spaceHeld = false;
    canvas.classList.remove("pan-ready");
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
    { id: "go-workspace", label: "Sayfa: Workspace'ler", hint: "sayfa geçiş workspace" },
    { id: "go-plan", label: "Sayfa: Plan ve kota", hint: "sayfa hesap plan" },
    { id: "go-settings", label: "Sayfa: Ayarlar", hint: "sayfa hesap ayarlar" },
    { id: "go-docs", label: "Sayfa: API belgeleri", hint: "sayfa docs" },
    { id: "save", label: "Kaydet", hint: "kaydet", keys: "Ctrl+S" },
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
    if (id === "go-workspace") { try { window.location.assign("/workspace"); } catch (error) { window.location.href = "/workspace"; } }
    else if (id === "go-plan") { try { window.location.assign("/hesap/plan"); } catch (error) { window.location.href = "/hesap/plan"; } }
    else if (id === "go-settings") { try { window.location.assign("/hesap/ayarlar"); } catch (error) { window.location.href = "/hesap/ayarlar"; } }
    else if (id === "go-docs") { try { window.location.assign("/api/docs"); } catch (error) { window.location.href = "/api/docs"; } }
    else if (id === "save") {
      if (GUEST) showToast(T("guest.saveDisabled"), "error", "E403");
      else if (!saving && blockers().length === 0 && projectId) writeCanvas({ state: state, version: version, message: T("canvas.messageSaved"), source: "canvas" });
    }
    else if (id === "library") openLibrary();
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

  // Theme init and toggle live in the shared THEME_BOOT_SCRIPT (ui-shell.ts).
  function currentTheme() {
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  }
  function toggleTheme() {
    if (window.__themeToggle) window.__themeToggle();
  }
  function setupTheme() {
    if (window.__themeSetup) window.__themeSetup();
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
`;
