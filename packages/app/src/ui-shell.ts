import { messagesFor, t, type AnyMessageKey, type Locale } from "@architect-studio/core";

/**
 * Shared HTML shell, design tokens and browser helpers for the app screens
 * (`/giris`, `/workspace`, `/hesap/plan`, `/hesap/ayarlar`).
 *
 * The canvas page keeps its own compact stylesheet for the canvas grid and
 * nodes; the screens use these tokens and components so every surface has the
 * same header, side menu, spacing, focus ring and motion language.
 */

export const UI_CSS = `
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
    --radius: 8px;
    --radius-card: 12px;
    --ease: cubic-bezier(0.2, 0, 0, 1);
    --micro: 120ms;
    --panel-motion: 180ms;
    --page-motion: 240ms;
  }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  html { min-height: 100%; }
  body {
    margin: 0;
    min-height: 100vh;
    background:
      radial-gradient(900px 420px at 80% -10%, rgb(110 168 254 / 0.08), transparent 70%),
      radial-gradient(700px 360px at 0% 100%, rgb(167 139 250 / 0.05), transparent 70%),
      var(--bg);
    color: var(--fg);
    font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
    font-size: 13px;
    line-height: 1.5;
  }
  a { color: var(--accent); }
  h1, h2, h3, p { margin-top: 0; }
  h1 { font-size: 22px; line-height: 1.25; letter-spacing: -0.01em; margin-bottom: 6px; }
  h2 { font-size: 13px; font-weight: 600; margin: 0 0 12px; }
  h3 { font-size: 13px; font-weight: 600; margin: 0 0 4px; }
  .label {
    display: block;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--muted);
    margin: 0 0 8px;
  }
  .muted { color: var(--muted); }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .sr-only {
    position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
    overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
  }
  .focus-ring:focus-visible, button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  button, input { font: inherit; }

  .app-header {
    position: sticky;
    top: 0;
    z-index: 20;
    height: 56px;
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 0 20px;
    background: rgb(17 22 29 / 0.94);
    backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--border);
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    color: var(--fg);
    text-decoration: none;
    font-weight: 600;
    letter-spacing: -0.01em;
    white-space: nowrap;
  }
  .logo {
    width: 26px;
    height: 26px;
    border-radius: 7px;
    background: linear-gradient(145deg, var(--accent), var(--purple));
    display: grid;
    place-items: center;
    color: var(--ink);
    font-weight: 700;
    font-size: 13px;
    text-decoration: none;
    flex: none;
  }
  .header-nav {
    display: none;
    align-items: center;
    gap: 4px;
    margin-left: 8px;
  }
  .header-nav a {
    color: var(--muted);
    text-decoration: none;
    font-size: 12px;
    padding: 6px 9px;
    border-radius: 6px;
    transition: color var(--micro) var(--ease), background var(--micro) var(--ease);
  }
  .header-nav a:hover, .header-nav a[aria-current="page"] { color: var(--fg); background: var(--card-hover); }
  .header-right { margin-left: auto; display: flex; align-items: center; gap: 10px; min-width: 0; }
  .header-user { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .user-email {
    color: var(--muted);
    font-size: 12px;
    max-width: 220px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .app-shell {
    display: grid;
    grid-template-columns: 232px minmax(0, 1fr);
    min-height: calc(100vh - 56px);
  }
  .sidebar {
    background: rgb(17 22 29 / 0.55);
    border-right: 1px solid var(--border);
    padding: 24px 12px;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  .sidebar-group { display: grid; gap: 4px; }
  .sidebar-label {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--muted);
    padding: 0 10px 6px;
  }
  .nav-link {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 36px;
    padding: 0 10px;
    border-radius: var(--radius);
    color: var(--muted);
    text-decoration: none;
    font-weight: 500;
    border: 1px solid transparent;
    transition: background var(--micro) var(--ease), color var(--micro) var(--ease), border-color var(--micro) var(--ease);
  }
  .nav-link:hover { background: var(--card-hover); color: var(--fg); }
  .nav-link[aria-current="page"] {
    background: rgb(110 168 254 / 0.1);
    color: var(--fg);
    border-color: rgb(110 168 254 / 0.35);
  }
  .nav-glyph {
    width: 18px;
    height: 18px;
    display: grid;
    place-items: center;
    color: var(--accent);
    font-size: 12px;
    flex: none;
  }
  .sidebar-foot {
    margin-top: auto;
    padding: 14px 10px 0;
    border-top: 1px solid var(--border);
    display: grid;
    gap: 10px;
  }
  .main {
    min-width: 0;
    padding: 32px 36px 56px;
    max-width: 1240px;
    width: 100%;
  }
  .page-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 24px;
  }
  .page-head p { margin: 0; color: var(--muted); max-width: 62ch; }
  .page-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }

  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 34px;
    padding: 0 14px;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--card-hover);
    color: var(--fg);
    font-size: 12px;
    font-weight: 500;
    text-decoration: none;
    cursor: pointer;
    white-space: nowrap;
    transition: border-color var(--micro) var(--ease), background var(--micro) var(--ease), color var(--micro) var(--ease), transform var(--micro) var(--ease);
  }
  .btn:hover:not(:disabled) { border-color: var(--accent); background: #1D2734; }
  .btn:active:not(:disabled) { transform: translateY(1px); }
  .btn:disabled { opacity: 0.55; cursor: not-allowed; }
  .btn-sm { height: 28px; padding: 0 10px; font-size: 11px; }
  .btn-lg { height: 40px; padding: 0 18px; font-size: 13px; }
  .btn-primary {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--ink);
    font-weight: 600;
  }
  .btn-primary:hover:not(:disabled) { background: #86B8FF; border-color: #86B8FF; }
  .btn-primary:disabled { background: var(--card); color: var(--muted); border-color: var(--border); }
  .btn-danger { background: var(--danger-bg); border-color: rgb(248 113 113 / 0.5); color: var(--danger); }
  .btn-danger:hover:not(:disabled) { border-color: var(--danger); background: #35181B; }
  .btn-ghost { background: transparent; border-color: transparent; color: var(--muted); }
  .btn-ghost:hover:not(:disabled) { background: var(--card-hover); color: var(--fg); border-color: var(--border); }

  .panel, .card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
  }
  .panel { padding: 20px; background: var(--panel); }
  .card { padding: 18px; transition: border-color var(--panel-motion) var(--ease), background var(--panel-motion) var(--ease), transform var(--panel-motion) var(--ease); }
  .card-interactive:hover { border-color: rgb(110 168 254 / 0.55); background: var(--card-hover); }
  .stack { display: grid; gap: 16px; }
  .stack-lg { display: grid; gap: 24px; }
  .row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .row-between { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  .grid-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 16px; }
  .grid-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 16px; }
  .quota-row { display: grid; grid-template-columns: minmax(130px, 1.1fr) minmax(120px, 2fr) auto; gap: 14px; align-items: center; }
  .stat-value { font-size: 26px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.15; margin-top: 4px; }
  .stat-label { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
  .stat-note { color: var(--muted); font-size: 11px; margin: 6px 0 0; }

  .badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-height: 22px;
    padding: 2px 9px;
    border-radius: 999px;
    background: rgb(110 168 254 / 0.12);
    color: var(--accent);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }
  .badge.good { background: rgb(74 222 128 / 0.12); color: var(--green); }
  .badge.warn { background: rgb(251 191 36 / 0.12); color: var(--amber); }
  .badge.bad { background: var(--danger-bg); color: var(--danger); }
  .badge.neutral { background: var(--card-hover); color: var(--muted); }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--muted); flex: none; }
  .dot.good { background: var(--green); }
  .dot.warn { background: var(--amber); }
  .dot.bad { background: var(--danger); }

  .banner {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 14px;
    border-radius: var(--radius);
    border: 1px solid var(--accent);
    background: rgb(110 168 254 / 0.08);
    color: var(--fg);
    font-size: 12px;
  }
  .banner.warn { border-color: var(--amber); background: #241E12; }
  .banner.danger { border-color: var(--danger); background: var(--danger-bg); }
  .banner-body { min-width: 0; }
  .banner-code { display: block; margin-top: 4px; color: var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; }
  .banner .btn { flex: none; }

  .field { display: grid; gap: 6px; margin-bottom: 14px; }
  .field label { font-size: 11px; font-weight: 600; color: var(--muted); }
  .input {
    width: 100%;
    height: 38px;
    padding: 0 12px;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--bg);
    color: var(--fg);
    font-size: 13px;
    transition: border-color var(--micro) var(--ease), background var(--micro) var(--ease);
  }
  .input:hover { border-color: #334050; }
  .input:focus { border-color: var(--accent); outline: none; }
  .input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .input[aria-invalid="true"] { border-color: var(--danger); }
  .field-error { color: var(--danger); font-size: 11px; margin: 0; }
  .hint { color: var(--muted); font-size: 11px; margin: 6px 0 0; }
  .form-error {
    border: 1px solid var(--danger);
    background: var(--danger-bg);
    color: var(--fg);
    border-radius: var(--radius);
    padding: 10px 12px;
    font-size: 12px;
    margin: 0 0 12px;
  }

  .progress {
    width: 100%;
    height: 8px;
    border-radius: 999px;
    background: var(--bg);
    border: 1px solid var(--border);
    overflow: hidden;
  }
  .progress > span {
    display: block;
    height: 100%;
    min-width: 2px;
    border-radius: inherit;
    background: linear-gradient(90deg, var(--accent), var(--cyan));
    transition: width var(--page-motion) var(--ease);
  }
  .progress.warn > span { background: var(--amber); }
  .progress.bad > span { background: var(--danger); }
  .progress.good > span { background: var(--green); }

  .skeleton { display: grid; gap: 10px; }
  .skeleton span {
    display: block;
    height: 14px;
    border-radius: 6px;
    background: linear-gradient(90deg, var(--card) 20%, var(--card-hover) 50%, var(--card) 80%);
    background-size: 200% 100%;
    animation: skeleton-pulse 1.30s ease-in-out infinite;
  }
  .skeleton span:nth-child(1) { width: 42%; }
  .skeleton span:nth-child(2) { width: 78%; }
  .skeleton span:nth-child(3) { width: 58%; }
  .skeleton-card { min-height: 150px; display: grid; gap: 10px; align-content: start; }
  @keyframes skeleton-pulse { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }

  .empty-state {
    padding: 40px 24px;
    border: 1px dashed var(--border);
    border-radius: var(--radius-card);
    background: rgb(21 27 35 / 0.55);
    text-align: center;
    display: grid;
    justify-items: center;
    gap: 8px;
  }
  .empty-state h2 { font-size: 16px; margin: 0; }
  .empty-state p { color: var(--muted); max-width: 46ch; margin: 0 0 10px; }

  .toast {
    position: fixed;
    right: 20px;
    bottom: 20px;
    z-index: 60;
    max-width: min(380px, calc(100vw - 32px));
    padding: 12px 14px;
    border-radius: var(--radius);
    border: 1px solid var(--accent);
    background: var(--panel);
    color: var(--fg);
    font-size: 12px;
    transition: opacity var(--panel-motion) var(--ease), transform var(--panel-motion) var(--ease);
  }
  .toast.success { border-color: var(--green); }
  .toast.error { border-color: var(--danger); }

  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 50;
    background: rgb(0 0 0 / 0.65);
    display: grid;
    place-items: center;
    padding: 20px;
  }
  .dialog {
    width: min(440px, 100%);
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    padding: 22px;
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.45);
  }
  .dialog.wide { width: min(560px, 100%); }
  .dialog h2 { font-size: 17px; margin: 0 0 8px; }
  .dialog p { color: var(--muted); margin: 0 0 16px; }
  .dialog-actions { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; margin-top: 18px; }
  .token-box {
    display: grid;
    gap: 8px;
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg);
    margin-bottom: 12px;
  }
  .token-value { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; word-break: break-all; color: var(--fg); }
  .callout {
    border: 1px solid var(--amber);
    background: #241E12;
    border-radius: var(--radius);
    padding: 10px 12px;
    font-size: 12px;
    color: var(--fg);
  }

  @media (min-width: 901px) {
    .header-nav { display: none; }
  }
  @media (max-width: 900px) {
    .header-nav { display: flex; }
    .app-shell { grid-template-columns: 1fr; }
    .sidebar { display: none; }
    .main { padding: 24px 16px 40px; }
    .app-header { padding: 0 14px; gap: 8px; }
    .user-email { max-width: 140px; }
    .brand-text { display: none; }
  }
  @media (max-width: 520px) {
    .header-nav a { padding: 6px 6px; font-size: 11px; }
    .header-right { gap: 6px; }
    .user-email { display: none; }
    .page-head { gap: 10px; }
    .grid-stats { grid-template-columns: 1fr; }
    .dialog-actions .btn { flex: 1 1 auto; }
  }
  @media (max-width: 600px) {
    /* A quota row keeps its number, bar and badge on one line only when the
       viewport has room for all three; on a phone the bar takes its own row. */
    .quota-row { grid-template-columns: minmax(0, 1fr) auto; gap: 10px 12px; }
    .quota-row .progress { grid-column: 1 / -1; order: 3; }
  }
  @media (max-width: 760px) {
    /* Touch targets: every control on a phone is at least 44px tall. */
    .btn, .btn-sm, .btn-lg { min-height: 44px; min-width: 44px; }
    .input { height: 44px; }
    .field label { font-size: 12px; }
    .header-nav a { display: inline-flex; align-items: center; min-height: 44px; }
    .app-header .brand { min-width: 44px; min-height: 44px; justify-content: center; }
    .nav-link { min-height: 44px; }
    .sidebar-foot .btn { min-height: 44px; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      transform: none !important;
    }
  }
`;

type Active = "workspaces" | "plan" | "settings";

function headerNav(active: Active, locale: Locale): string {
  const items: Array<{ id: Active; href: string; label: string }> = [
    { id: "workspaces", href: "/workspace", label: t(locale, "nav.workspaces") },
    { id: "plan", href: "/hesap/plan", label: t(locale, "nav.plan") },
    { id: "settings", href: "/hesap/ayarlar", label: t(locale, "nav.settings") },
  ];
  return items
    .map(
      (item) =>
        `<a href="${item.href}"${item.id === active ? ' aria-current="page"' : ""}>${item.label}</a>`,
    )
    .join("");
}

function sidebarNav(active: Active, locale: Locale): string {
  const items: Array<{ id: Active; href: string; label: string; glyph: string }> = [
    { id: "workspaces", href: "/workspace", label: t(locale, "nav.workspaces"), glyph: "▦" },
    { id: "plan", href: "/hesap/plan", label: t(locale, "nav.plan"), glyph: "◔" },
    { id: "settings", href: "/hesap/ayarlar", label: t(locale, "nav.settings"), glyph: "⚙" },
  ];
  return items
    .map(
      (item) =>
        `<a class="nav-link" href="${item.href}"${item.id === active ? ' aria-current="page"' : ""}><span class="nav-glyph" aria-hidden="true">${item.glyph}</span>${item.label}</a>`,
    )
    .join("");
}

export function appHeader(active: Active, locale: Locale = "tr"): string {
  return `<header class="app-header">
  <a class="brand" href="/workspace" aria-label="${t(locale, "app.homeLabel")}">
    <span class="logo" aria-hidden="true">A</span>
    <span class="brand-text">architect-studio</span>
  </a>
  <nav class="header-nav" aria-label="${t(locale, "nav.label")}">${headerNav(active, locale)}</nav>
  <div class="header-right">
    <div class="header-user">
      <span class="badge" id="header-plan">plan</span>
      <span class="user-email" id="header-email"></span>
    </div>
  </div>
</header>`;
}

export function appSidebar(active: Active, locale: Locale = "tr"): string {
  return `<aside class="sidebar" aria-label="${t(locale, "sidebar.label")}">
  <div class="sidebar-group">
    <span class="sidebar-label">${t(locale, "sidebar.group")}</span>
    <nav class="stack" style="gap:4px" aria-label="${t(locale, "sidebar.screens")}">${sidebarNav(active, locale)}</nav>
  </div>
  <div class="sidebar-foot">
    <p class="hint" id="sidebar-plan">${t(locale, "sidebar.planLoading")}</p>
    <button class="btn btn-secondary btn-sm" id="logout" type="button">${t(locale, "common.logout")}</button>
  </div>
</aside>`;
}

/** Shared browser helpers injected before each screen script. */
export const CLIENT_COMMON = `
  var APP = (function () {
    var csrf = null;
    var messages = (window.__MESSAGES__ && typeof window.__MESSAGES__ === "object") ? window.__MESSAGES__ : {};
    var locale = typeof window.__LOCALE__ === "string" ? window.__LOCALE__ : "tr";

    function t(key, vars) {
      var template = Object.prototype.hasOwnProperty.call(messages, key) ? messages[key] : key;
      if (!vars) return template;
      return String(template).replace(/\\{(\\w+)\\}/g, function (match, name) {
        return vars[name] === undefined ? match : String(vars[name]);
      });
    }

    function applyI18n() {
      var nodes = document.querySelectorAll("[data-i18n]");
      for (var i = 0; i < nodes.length; i += 1) {
        var key = nodes[i].getAttribute("data-i18n");
        if (key) nodes[i].textContent = t(key);
      }
      var labels = document.querySelectorAll("[data-i18n-label]");
      for (var j = 0; j < labels.length; j += 1) {
        var labelKey = labels[j].getAttribute("data-i18n-label");
        if (labelKey) labels[j].setAttribute("aria-label", t(labelKey));
      }
      var placeholders = document.querySelectorAll("[data-i18n-placeholder]");
      for (var k = 0; k < placeholders.length; k += 1) {
        var placeholderKey = placeholders[k].getAttribute("data-i18n-placeholder");
        if (placeholderKey) placeholders[k].setAttribute("placeholder", t(placeholderKey));
      }
    }
    var toastTimer = null;
    var pendingConfirm = null;
    var lastFocus = null;

    function byId(id) { return document.getElementById(id); }

    function setCsrf(token) { if (token) csrf = token; }

    function request(method, url, body) {
      var headers = { "Accept": "application/json" };
      if (body !== undefined) headers["Content-Type"] = "application/json";
      if (csrf) headers["X-CSRF-Token"] = csrf;
      return fetch(url, {
        method: method,
        headers: headers,
        credentials: "same-origin",
        body: body === undefined ? undefined : JSON.stringify(body)
      }).then(function (response) {
        return response.json().catch(function () { return {}; }).then(function (data) {
          var retryAfter = 0;
          try { retryAfter = parseInt(response.headers.get("retry-after") || "0", 10) || 0; } catch (error) { retryAfter = 0; }
          return { ok: response.ok, status: response.status, data: data || {}, retryAfter: retryAfter };
        });
      });
    }

    function errorCode(result) {
      var data = (result && result.data) || {};
      return data.code ? String(data.code) : "http_" + String((result && result.status) || 0);
    }

    function errorText(result) {
      var data = (result && result.data) || {};
      var code = errorCode(result);
      if (locale !== "tr") {
        if (data.error) return String(data.error);
        if (data.message) return String(data.message);
        if (result && result.status === 0) return t("common.networkError");
        return t("common.requestFailed");
      }
      var messagesByCode = {
        invalid_credentials: "E-posta veya parola yanlış.",
        email_taken: "Bu e-posta adresiyle bir hesap var. Giriş yapmayı dene.",
        invalid_email: "Geçerli bir e-posta adresi gir.",
        invalid_password: "Parola sunucunun istediği en kısa uzunluktan kısa.",
        invalid_profile: "Ad 1 ile 80 karakter arasında olmalı.",
        invalid_name: "Ad 1 ile 80 karakter arasında olmalı.",
        invalid_request: "İstek gövdesi geçersiz.",
        not_found: "Kayıt bulunamadı; sayfayı yenileyip yeniden dene.",
        forbidden: "Bu kayda erişim yetkin yok.",
        csrf_failed: "Oturum doğrulaması başarısız. Sayfayı yenileyip yeniden dene.",
        rate_limited: "Çok fazla istek yapıldı. Biraz bekleyip yeniden dene.",
        unauthorized: "Oturum gerekli. Giriş sayfasına yönlendiriliyorsun.",
        billing_disabled: "Ödeme yolu bu sunucuda kapalı. Yükseltme için destek ile iletişim.",
        checkout_unavailable: "Ödeme bağlantısı bu sunucuda tanımlı değil. Destek ile iletişim.",
        quota_exhausted: "Aylık kota doldu.",
        credits_exhausted: "Kota ve kredi bakiyesi tükendi.",
        plan_required: "Bu araç için ücretli plan gerekir.",
        device_used: "Bu cihazda deneme daha önce kullanıldı.",
        trial_unavailable: "Deneme şu an kullanılamıyor.",
        invalid_device: "Cihaz bilgisi geçersiz.",
        version_conflict: "Bu tuval başka bir sekmede değişti. Son sürümü yeniden yükle."
      };
      if (messagesByCode[code]) return messagesByCode[code];
      if (data.error) return String(data.error);
      if (data.message) return String(data.message);
      if (result && result.status === 0) return "Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.";
      return "İstek başarısız oldu.";
    }

    function showToast(message, kind) {
      var toast = byId("toast");
      if (!toast) return;
      toast.textContent = message;
      toast.className = "toast" + (kind ? " " + kind : "");
      toast.hidden = false;
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toast.hidden = true; }, 6000);
    }

    function formatDate(value, withTime) {
      if (!value) return "—";
      var date = new Date(value);
      if (isNaN(date.getTime())) return "—";
      try {
        return new Intl.DateTimeFormat(locale, withTime
          ? { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }
          : { day: "numeric", month: "long", year: "numeric" }
        ).format(date);
      } catch (error) {
        return date.toISOString().slice(0, 10);
      }
    }

    function redirect(path) {
      try { window.location.assign(path); }
      catch (error) { window.location.href = path; }
    }

    function handleUnauthorized(result) {
      if (result && result.status === 401) {
        redirect("/giris");
        return true;
      }
      return false;
    }

    function setBanner(host, text, code, kind) {
      if (!host) return;
      host.hidden = false;
      host.className = "banner" + (kind ? " " + kind : "");
      var body = host.querySelector(".banner-body");
      if (!body) return;
      var textEl = body.querySelector(".banner-text");
      var codeEl = body.querySelector(".banner-code");
      if (textEl) textEl.textContent = text;
      if (codeEl) codeEl.textContent = code || "";
    }

    function hideBanner(host) { if (host) host.hidden = true; }

    function loadMe() {
      return request("GET", "/api/me").then(function (result) {
        if (result.ok) {
          var data = result.data || {};
          if (data.csrfToken) setCsrf(data.csrfToken);
          var user = data.user || {};
          var email = byId("header-email");
          if (email) email.textContent = user.email || (user.authenticated ? "" : t("common.localUser"));
          var plan = byId("header-plan");
          if (plan && user.plan) plan.textContent = user.plan;
          var sidePlan = byId("sidebar-plan");
          if (sidePlan && user.plan) sidePlan.textContent = t("sidebar.plan", { plan: user.plan });
          var logout = byId("logout");
          if (logout && !user.authenticated) logout.hidden = true;
        }
        return result;
      });
    }

    function bindLogout() {
      var logout = byId("logout");
      if (!logout) return;
      logout.addEventListener("click", function () {
        logout.disabled = true;
        request("POST", "/api/auth/logout").then(function () {
          redirect("/giris");
        }).catch(function () {
          logout.disabled = false;
          showToast(t("common.networkError"), "error");
        });
      });
    }

    function setupConfirm() {
      var dialog = byId("confirm-dialog");
      if (!dialog) return;
      var cancel = byId("confirm-cancel");
      var ok = byId("confirm-ok");
      function close(answer) {
        dialog.hidden = true;
        var resolve = pendingConfirm;
        pendingConfirm = null;
        if (resolve) resolve(answer);
        if (lastFocus && lastFocus.focus) lastFocus.focus();
      }
      if (cancel) cancel.addEventListener("click", function () { close(false); });
      if (ok) ok.addEventListener("click", function () { close(true); });
      dialog.addEventListener("keydown", function (event) {
        if (event.key === "Escape") { event.preventDefault(); close(false); return; }
        if (event.key !== "Tab") return;
        var focusables = dialog.querySelectorAll("button:not(:disabled), [href], input:not(:disabled)");
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      });
    }

    function confirmAction(options) {
      var dialog = byId("confirm-dialog");
      if (!dialog) return Promise.resolve(true);
      var title = byId("confirm-title");
      var message = byId("confirm-message");
      var ok = byId("confirm-ok");
      var cancel = byId("confirm-cancel");
      if (title) title.textContent = options.title || t("common.confirmNeeded");
      if (message) message.textContent = options.message || "";
      if (ok) {
        ok.textContent = options.confirmLabel || t("common.confirm");
        ok.className = "btn " + (options.danger === false ? "btn-primary" : "btn-danger");
      }
      if (cancel) cancel.textContent = options.cancelLabel || t("common.cancel");
      lastFocus = document.activeElement;
      dialog.hidden = false;
      if (cancel && cancel.focus) cancel.focus();
      return new Promise(function (resolve) { pendingConfirm = resolve; });
    }

    setupConfirm();
    bindLogout();
    applyI18n();

    return {
      byId: byId,
      t: t,
      locale: locale,
      setMessages: function (next) { if (next && typeof next === "object") messages = next; },
      applyI18n: applyI18n,
      request: request,
      setCsrf: setCsrf,
      errorCode: errorCode,
      errorText: errorText,
      showToast: showToast,
      formatDate: formatDate,
      redirect: redirect,
      handleUnauthorized: handleUnauthorized,
      setBanner: setBanner,
      hideBanner: hideBanner,
      loadMe: loadMe,
      confirmAction: confirmAction
    };
  })();
`;

/**
 * Replaces static `data-i18n` text and label/placeholder attributes at render
 * time, so a page arrives in the chosen language before any script runs. The
 * same attributes let the client retranslate after a language change.
 */
export function localizeHtml(html: string, locale: Locale): string {
  let out = html;
  let cursor = 0;
  const marker = ' data-i18n="';
  while (true) {
    const markerAt = out.indexOf(marker, cursor);
    if (markerAt === -1) break;
    const tagStart = out.lastIndexOf("<", markerAt);
    const tagEnd = out.indexOf(">", markerAt);
    if (tagStart === -1 || tagEnd === -1) break;
    const openTag = out.slice(tagStart, tagEnd + 1);
    const keyStart = markerAt + marker.length;
    const keyEnd = out.indexOf('"', keyStart);
    if (keyEnd === -1 || keyEnd > tagEnd) {
      cursor = tagEnd + 1;
      continue;
    }
    let nameEnd = 1;
    while (nameEnd < openTag.length && /[a-zA-Z0-9]/.test(openTag[nameEnd])) nameEnd += 1;
    const tag = openTag.slice(1, nameEnd);
    const close = `</${tag}>`;
    const contentStart = tagEnd + 1;
    const contentEnd = tag ? out.indexOf(close, contentStart) : -1;
    if (contentEnd === -1) {
      cursor = tagEnd + 1;
      continue;
    }
    const key = out.slice(keyStart, keyEnd);
    const replacement = t(locale, key as AnyMessageKey);
    out = out.slice(0, contentStart) + replacement + out.slice(contentEnd);
    cursor = contentStart + replacement.length + close.length;
  }
  return out
    .replace(/\bdata-i18n-label="([^"]+)"/g, (_match, key: string) =>
      `data-i18n-label="${key}" aria-label="${t(locale, key as AnyMessageKey).replace(/"/g, "&quot;")}"`,
    )
    .replace(/\bdata-i18n-placeholder="([^"]+)"/g, (_match, key: string) =>
      `data-i18n-placeholder="${key}" placeholder="${t(locale, key as AnyMessageKey).replace(/"/g, "&quot;")}"`,
    );
}

const ESCAPE: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
function escapeAttr(value: string): string {
  return value.replace(/[&<>"]/g, (char) => ESCAPE[char] ?? char);
}

export function appPage(options: {
  title: string;
  active: Active;
  description: string;
  body: string;
  script: string;
  locale?: Locale;
}): string {
  const { title, active, description, body, script } = options;
  const locale = options.locale ?? "tr";
  const messages = JSON.stringify(messagesFor(locale)).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${escapeAttr(description)}">
<title>${escapeAttr(title)} — architect-studio</title>
<style>${UI_CSS}</style>
</head>
<body>
${appHeader(active, locale)}
<div class="app-shell">
${appSidebar(active, locale)}
<main class="main" id="main">
${body}
</main>
</div>
<div class="modal-backdrop" id="confirm-dialog" hidden>
  <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message">
    <h2 id="confirm-title">${t(locale, "common.confirmNeeded")}</h2>
    <p id="confirm-message"></p>
    <div class="dialog-actions">
      <button class="btn btn-secondary" id="confirm-cancel" type="button">${t(locale, "common.cancel")}</button>
      <button class="btn btn-danger" id="confirm-ok" type="button">${t(locale, "common.confirm")}</button>
    </div>
  </div>
</div>
<div class="toast" id="toast" role="status" aria-live="polite" hidden></div>
<script>
window.__LOCALE__ = ${JSON.stringify(locale)};
window.__MESSAGES__ = ${messages};
(function () {
  "use strict";
${CLIENT_COMMON}
${script}
})();
</script>
</body>
</html>`;
}
