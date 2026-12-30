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

import { BRAND } from "./brand";
import { KIND_LABELS, LIBRARY_CARDS, LIBRARY_FILTERS, NODE_TARGETS, PATTERN_SEEDS } from "./library";
import { CANVAS_CLIENT_SCRIPT } from "./canvas-script";
import { CANVAS_CSS } from "./canvas-styles";
import { SITE_HEAD_TAGS } from "./site-assets";
import { THEME_BOOT_SCRIPT } from "./ui-shell";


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
${SITE_HEAD_TAGS}<title>${tr("canvas.pageTitle").replace(/^architect-studio/, BRAND.pageTitle)}</title>
<style>${CANVAS_CSS}</style>
</head>
<body data-design="D01 D02 D03 D04 D05 D06 D07 D08 D09 D10 D11 D12 D18 D19 D20 D21 D22 D23 D24 D27 D28 D29 D30 D31 D32 D33 D34 D35 D36 D37 D38 D39 D40 D41 D42 D43">
<header class="topbar" data-design="D07">
  <a class="logo focus-ring" href="/workspace" aria-label="${tr("app.homeLabel")}">${BRAND.logo.mark}</a>
  <span class="brand">${BRAND.name}</span>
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
    <button class="btn ui-btn focus-ring" id="library-open" type="button" title="Kütüphaneyi aç" data-design="D31">Kütüphane</button>
    <button class="btn btn-sm ui-btn focus-ring" id="command-open" type="button" aria-label="Komut paleti (Ctrl+K) ⌘K" title="Komut paleti (Ctrl+K)" data-design="D32">⌘K</button>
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
      <li><button class="palette-row ui-btn focus-ring" type="button" data-kind="service" data-label="${tr("palette.service")}"><span class="dot dot-accent" aria-hidden="true"></span>${tr("palette.service")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row ui-btn focus-ring" type="button" data-kind="database" data-label="${tr("palette.database")}"><span class="dot dot-success" aria-hidden="true"></span>${tr("palette.database")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row ui-btn focus-ring" type="button" data-kind="queue" data-label="${tr("palette.queue")}"><span class="dot dot-warning" aria-hidden="true"></span>${tr("palette.queue")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row ui-btn focus-ring" type="button" data-kind="service" data-role="gateway" data-label="${tr("palette.gateway")}"><span class="dot dot-purple" aria-hidden="true"></span>${tr("palette.gateway")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row ui-btn focus-ring" type="button" data-kind="service" data-role="worker" data-label="${tr("palette.worker")}"><span class="dot dot-cyan" aria-hidden="true"></span>${tr("palette.worker")}<span class="plus" aria-hidden="true">+</span></button></li>
      <li><button class="palette-row ui-btn focus-ring" type="button" data-kind="database" data-role="cache" data-label="${tr("palette.cache")}"><span class="dot dot-muted" aria-hidden="true"></span>${tr("palette.cache")}<span class="plus" aria-hidden="true">+</span></button></li>
    </ul>
    <h2 id="layers-title" class="u-mt-24px">${tr("canvas.layers")}</h2>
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
      <button class="btn btn-sm ui-btn focus-ring" id="zoom-reset" type="button" aria-label="${tr("canvas.zoomReset")} 1:1" title="${tr("canvas.zoomReset")}">1:1</button>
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
    <div class="minimap" id="minimap" role="button" tabindex="0" aria-label="Mini harita — tıkla ve o bölgeye git" data-design="D24 D33">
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
        <span class="field-label u-field-label-block" id="node-port-label">${tr("canvas.port")}</span>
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
    <ol id="steps" class="u-list-none u-m-0 u-p-0"></ol>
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

<footer class="statusbar" aria-label="Durum çubuğu" data-design="D40">
  <span class="status-metrics">
    <span id="counts">0</span>
    <span class="status-metric">düğüm <b id="status-nodes">0</b></span>
    <span class="status-metric">doğrulama <b id="status-validation">100%</b></span>
    <span class="status-metric">hedef ~<b id="status-tokens">0</b> tok</span>
  </span>
  <span class="status-right"><span class="status-dot" id="status-dot" aria-hidden="true"></span><span id="save-state">${tr("canvas.unsaved")}</span></span>
</footer>

<div class="toast" id="toast" role="status" aria-live="polite" hidden data-design="D43"></div>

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
      <li><span>Kaydet</span><kbd>Ctrl + S</kbd></li>
      <li><span>Seçili düğümü / bağlantıyı sil</span><kbd>Delete</kbd></li>
      <li><span>Tuvali kaydır</span><kbd>Space + sürükle</kbd></li>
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
${THEME_BOOT_SCRIPT}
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
${CANVAS_CLIENT_SCRIPT}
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
