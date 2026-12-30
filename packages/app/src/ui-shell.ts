import { messagesFor, t, type AnyMessageKey, type Locale } from "@architect-studio/core";

import { BRAND } from "./brand";
import { SITE_HEAD_TAGS } from "./site-assets";
import { TOKENS_CSS } from "./tokens";
import { UTILITY_CSS } from "./layout-utilities";

/**
 * Shared HTML shell, design tokens and browser helpers for the app screens
 * (`/giris`, `/workspace`, `/hesap/plan`, `/hesap/ayarlar`).
 *
 * The canvas page keeps its own compact stylesheet for the canvas grid and
 * nodes; the screens use these tokens and components so every surface has the
 * same header, side menu, spacing, focus ring and motion language.
 */

export const UI_CSS = `
${TOKENS_CSS}
${UTILITY_CSS}

    * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  html { min-height: 100%; }
  body {
    margin: 0;
    min-height: 100vh;
    background:
      radial-gradient(900px 420px at 80% -10%, rgb(94 234 212 / 0.08), transparent 70%),
      radial-gradient(700px 360px at 0% 100%, rgb(45 212 191 / 0.05), transparent 70%),
      var(--bg);
    color: var(--fg);
    font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
    font-size: 13px;
    line-height: 1.5;
  }
  a { color: var(--accent); }
  h1, h2, h3, p { margin-top: 0; }
  h1 { font-size: 22px; line-height: 1.25; letter-spacing: -0.01em; margin-bottom: var(--space-1); }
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
    padding: 0 var(--space-4);
    background: rgb(11 29 24 / 0.94);
    backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--border);
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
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
    padding: var(--space-1) var(--space-2);
    border-radius: 6px;
    transition: color var(--micro) var(--ease), background var(--micro) var(--ease);
  }
  .header-nav a:hover, .header-nav a[aria-current="page"] { color: var(--fg); background: var(--card-hover); }
  .header-right { margin-left: auto; display: flex; align-items: center; gap: var(--space-2); min-width: 0; }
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
    background: rgb(11 29 24 / 0.55);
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
    padding: 0 var(--space-2) var(--space-1);
  }
  .nav-link {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: 36px;
    padding: 0 var(--space-2);
    border-radius: var(--radius);
    color: var(--muted);
    text-decoration: none;
    font-weight: 500;
    border: 1px solid transparent;
    transition: background var(--micro) var(--ease), color var(--micro) var(--ease), border-color var(--micro) var(--ease);
  }
  .nav-link:hover { background: var(--card-hover); color: var(--fg); }
  .nav-link[aria-current="page"] {
    background: rgb(94 234 212 / 0.1);
    color: var(--fg);
    border-color: rgb(94 234 212 / 0.35);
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
    padding: var(--space-3) var(--space-2) 0;
    border-top: 1px solid var(--border);
    display: grid;
    gap: var(--space-2);
  }
  .main {
    min-width: 0;
    padding: 32px var(--space-6) var(--space-7);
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
    gap: var(--space-1);
    height: 34px;
    padding: 0 var(--space-3);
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
  .btn:hover:not(:disabled) { border-color: var(--accent); background: var(--color-card-hover); }
  .btn:active:not(:disabled) { transform: translateY(1px); }
  .btn:disabled { opacity: 0.55; cursor: not-allowed; }
  .btn-sm { height: 28px; padding: 0 var(--space-2); font-size: 11px; }
  .btn-lg { height: 40px; padding: 0 var(--space-4); font-size: 13px; }
  .btn-primary {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--ink);
    font-weight: 600;
  }
  .btn-primary:hover:not(:disabled) { background: var(--accent-hover); border-color: var(--accent-hover); }
  .btn-primary:disabled { background: var(--card); color: var(--muted); border-color: var(--border); }
  .btn-danger { background: var(--danger-bg); border-color: rgb(248 113 113 / 0.5); color: var(--danger); }
  .btn-danger:hover:not(:disabled) { border-color: var(--danger); background: var(--color-danger-bg-hover); }
  .btn-ghost { background: transparent; border-color: transparent; color: var(--muted); }
  .btn-ghost:hover:not(:disabled) { background: var(--card-hover); color: var(--fg); border-color: var(--border); }

  .panel, .card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
  }
  .panel { padding: var(--space-4); background: var(--panel); }
  .card { padding: var(--space-4); transition: border-color var(--panel-motion) var(--ease), background var(--panel-motion) var(--ease), transform var(--panel-motion) var(--ease); }
  .card-interactive:hover { border-color: rgb(94 234 212 / 0.55); background: var(--card-hover); }
  .stack { display: grid; gap: 16px; }
  .stack-lg { display: grid; gap: 24px; }
  .row { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
  .row-between { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  .grid-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 16px; }
  .grid-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 16px; }
  .quota-row { display: grid; grid-template-columns: minmax(130px, 1.1fr) minmax(120px, 2fr) auto; gap: var(--space-3); align-items: center; }
  .stat-value { font-size: 26px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.15; margin-top: 4px; }
  .stat-label { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
  .stat-note { color: var(--muted); font-size: 11px; margin: var(--space-1) 0 0; }

  .badge {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: 22px;
    padding: var(--space-0) var(--space-2);
    border-radius: 999px;
    background: rgb(94 234 212 / 0.12);
    color: var(--accent);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }
  .badge.good { background: rgb(52 211 153 / 0.12); color: var(--green); }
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
    padding: 12px var(--space-3);
    border-radius: var(--radius);
    border: 1px solid var(--accent);
    background: rgb(94 234 212 / 0.08);
    color: var(--fg);
    font-size: 12px;
  }
  .banner.warn { border-color: var(--amber); background: var(--color-warning-bg); }
  .banner.danger { border-color: var(--danger); background: var(--danger-bg); }
  .banner-body { min-width: 0; }
  .banner-code { display: block; margin-top: 4px; color: var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; }
  .banner .btn { flex: none; }

  .field { display: grid; gap: var(--space-1); margin-bottom: var(--space-3); }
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
  .input:hover { border-color: var(--border-strong); }
  .input:focus { border-color: var(--accent); outline: none; }
  .input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .input[aria-invalid="true"] { border-color: var(--danger); }
  .field-error { color: var(--danger); font-size: 11px; margin: 0; }
  .hint { color: var(--muted); font-size: 11px; margin: var(--space-1) 0 0; }
  .form-error {
    border: 1px solid var(--danger);
    background: var(--danger-bg);
    color: var(--fg);
    border-radius: var(--radius);
    padding: var(--space-2) 12px;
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

  .skeleton { display: grid; gap: var(--space-2); }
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
  .skeleton-card { min-height: 150px; display: grid; gap: var(--space-2); align-content: start; }
  @keyframes skeleton-pulse { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }

  .empty-state {
    padding: var(--space-6) 24px;
    border: 1px dashed var(--border);
    border-radius: var(--radius-card);
    background: rgb(11 29 24 / 0.55);
    text-align: center;
    display: grid;
    justify-items: center;
    gap: 8px;
  }
  .empty-state h2 { font-size: 16px; margin: 0; }
  .empty-state p { color: var(--muted); max-width: 46ch; margin: 0 0 var(--space-2); }

  .toast {
    position: fixed;
    right: 20px;
    bottom: 20px;
    z-index: 60;
    max-width: min(380px, calc(100vw - 32px));
    padding: 12px var(--space-3);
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
    padding: var(--space-4);
  }
  .dialog {
    width: min(440px, 100%);
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    padding: var(--space-5);
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.45);
  }
  .dialog.wide { width: min(560px, 100%); }
  .dialog h2 { font-size: 17px; margin: 0 0 8px; }
  .dialog p { color: var(--muted); margin: 0 0 16px; }
  .dialog-actions { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; margin-top: var(--space-4); }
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
    background: var(--color-warning-bg);
    border-radius: var(--radius);
    padding: var(--space-2) 12px;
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
    .main { padding: 24px 16px var(--space-6); }
    .app-header { padding: 0 var(--space-3); gap: 8px; }
    .user-email { max-width: 140px; }
    .brand-text { display: none; }
  }
  @media (max-width: 520px) {
    .header-nav a { padding: var(--space-1) var(--space-1); font-size: 11px; }
    .header-right { gap: var(--space-1); }
    .user-email { display: none; }
    .page-head { gap: var(--space-2); }
    .grid-stats { grid-template-columns: 1fr; }
    .dialog-actions .btn { flex: 1 1 auto; }
  }
  @media (max-width: 600px) {
    /* A quota row keeps its number, bar and badge on one line only when the
       viewport has room for all three; on a phone the bar takes its own row. */
    .quota-row { grid-template-columns: minmax(0, 1fr) auto; gap: var(--space-2) 12px; }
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
  /* ===== v3 design layer: emerald glass, mint pill buttons, floating controls =====
     Magic UI (MIT) bileşenlerinden uyarlanan dört parça, kod repoda ve bağımlılık yok:
       1) ShinyButton  → .btn-shine (parıldayan hap buton)
       2) GlassCard    → .panel / .card (cam kart)
       3) NumberTicker → APP.countUp (sayı sayacı, JS)
       4) GridPattern  → .bg-fx (ızgara + parçacık arka plan)
     Motion paketi kullanılmadı: bu depoda React yok; animasyonlar CSS ve küçük
     yardımcı JS ile yapılır, hepsi prefers-reduced-motion altında durur. */
  html { color-scheme: dark; }
  html[data-theme="light"] { color-scheme: light; }
  @keyframes page-enter { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
  @keyframes skeleton-pulse { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
  @keyframes shine-sweep { 0%, 55% { transform: translateX(-130%); } 100% { transform: translateX(130%); } }
  @keyframes float-orb { from { transform: translate3d(0, 0, 0) scale(1); } to { transform: translate3d(24px, -18px, 0) scale(1.08); } }
  @keyframes drift { from { transform: translateY(10px); opacity: 0; } 20% { opacity: 0.7; } to { transform: translateY(-90px); opacity: 0; } }
  @keyframes pulse-dot { 0%, 100% { box-shadow: 0 0 0 0 rgb(94 234 212 / 0.45); } 50% { box-shadow: 0 0 0 6px rgb(94 234 212 / 0); } }

  body {
    font-family: "Inter", "Geist", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    font-size: 14px;
    line-height: 1.55;
    letter-spacing: -0.005em;
    background:
      radial-gradient(1100px 560px at 82% -12%, rgb(94 234 212 / 0.13), transparent 62%),
      radial-gradient(760px 460px at -8% 108%, rgb(45 212 191 / 0.08), transparent 64%),
      var(--bg);
    background-attachment: fixed;
  }
  html[data-theme="light"] body {
    background:
      radial-gradient(1100px 560px at 82% -12%, rgb(15 118 110 / 0.10), transparent 62%),
      radial-gradient(760px 460px at -8% 108%, rgb(15 118 110 / 0.06), transparent 64%),
      var(--bg);
  }
  h1 { font-size: clamp(26px, 3vw, 34px); font-weight: 650; letter-spacing: -0.03em; line-height: 1.08; margin-bottom: 8px; }
  h2 { font-size: 15px; font-weight: 620; letter-spacing: -0.015em; margin: 0 0 var(--space-3); }
  .label { font-size: 10px; letter-spacing: 0.16em; color: var(--accent); margin-bottom: var(--space-2); }
  .muted, .hint { color: var(--text-secondary); }
  .hint { font-size: 12px; }
  a { color: var(--accent-hover); text-underline-offset: 3px; }
  ::selection { background: var(--accent-soft-strong); color: var(--text-primary); }

  /* GridPattern + parçacıklar (Magic UI GridPattern uyarlaması, MIT). */
  .bg-fx { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
  .bg-fx::before {
    content: ""; position: absolute; inset: 0;
    background-image:
      linear-gradient(var(--border-subtle) 1px, transparent 1px),
      linear-gradient(90deg, var(--border-subtle) 1px, transparent 1px);
    background-size: 56px 56px;
    opacity: 0.4;
    -webkit-mask-image: radial-gradient(ellipse 85% 60% at 50% 0%, #000 25%, transparent 78%);
    mask-image: radial-gradient(ellipse 85% 60% at 50% 0%, #000 25%, transparent 78%);
  }
  .bg-fx .orb { position: absolute; border-radius: 50%; filter: blur(64px); opacity: 0.55; animation: float-orb 18s ease-in-out infinite alternate; }
  .bg-fx .orb-a { width: 340px; height: 340px; right: -80px; top: -120px; background: rgb(94 234 212 / 0.22); }
  .bg-fx .orb-b { width: 280px; height: 280px; left: -90px; bottom: -110px; background: rgb(45 212 191 / 0.16); animation-delay: -6s; }
  .bg-fx .spark { position: absolute; width: 4px; height: 4px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 14px var(--accent); opacity: 0; animation: drift 12s linear infinite; }
  .bg-fx .spark:nth-child(3) { left: 14%; bottom: 18%; animation-delay: -2s; }
  .bg-fx .spark:nth-child(4) { left: 38%; bottom: 8%; animation-delay: -6s; }
  .bg-fx .spark:nth-child(5) { left: 66%; bottom: 22%; animation-delay: -9s; }
  .bg-fx .spark:nth-child(6) { left: 86%; bottom: 12%; animation-delay: -4s; }
  .app-shell, .auth-top, .auth-layout { position: relative; z-index: 1; }

  .app-header {
    height: 60px; padding: 0 24px; gap: 16px;
    background: var(--glass-background);
    -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.35);
    backdrop-filter: blur(var(--glass-blur)) saturate(1.35);
    border-bottom: 1px solid var(--border-subtle);
    box-shadow: var(--shadow-xs);
  }
  .brand { font-weight: 650; letter-spacing: -0.025em; }
  .logo {
    width: 28px; height: 28px; border-radius: 9px;
    background: linear-gradient(145deg, var(--accent-hover), var(--accent-strong));
    color: var(--ink);
    box-shadow: 0 0 22px rgb(94 234 212 / 0.35), inset 0 1px 0 rgb(255 255 255 / 0.35);
  }
  .header-nav a { border-radius: 999px; padding: 8px var(--space-3); }
  .header-nav a:hover, .header-nav a[aria-current="page"] {
    color: var(--accent-hover); background: var(--accent-soft);
    box-shadow: inset 0 0 0 1px var(--border-glass);
  }
  .icon-btn {
    width: 36px; height: 36px; border-radius: 999px; display: inline-grid; place-items: center;
    border: 1px solid var(--border-subtle); background: var(--glass-background); color: var(--text-secondary);
    cursor: pointer; font-size: 13px; font-weight: 600;
    transition: color var(--duration-fast) var(--ease), border-color var(--duration-fast) var(--ease), background var(--duration-fast) var(--ease);
  }
  .icon-btn:hover { color: var(--text-primary); border-color: var(--border-glass); background: var(--color-card-hover); }

  .sidebar {
    background: linear-gradient(180deg, rgb(11 29 24 / 0.55), rgb(4 17 13 / 0.35));
    border-right: 1px solid var(--border-subtle);
    padding: 24px var(--space-3);
    -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  }
  .nav-link { height: 40px; padding: 0 var(--space-3); border-radius: 999px; gap: 12px; font-size: 13px; }
  .nav-link:hover { background: var(--accent-soft); color: var(--text-primary); }
  .nav-link[aria-current="page"] {
    background: var(--accent-soft); color: var(--accent-hover);
    border-color: var(--border-glass); box-shadow: var(--shadow-glow);
  }
  .sidebar-foot { border-top-color: var(--border-subtle); }

  .main { padding: var(--space-6) var(--space-6) 64px; max-width: 1280px; animation: page-enter var(--page-motion) var(--ease) both; }
  .page-head { margin-bottom: 32px; align-items: flex-end; }
  .page-head p { color: var(--text-secondary); font-size: 14px; }
  .page-actions { gap: var(--space-2); }

  /* Hap butonlar: birincil mint, ikincil cam, sessiz. */
  .btn {
    height: 36px; padding: 0 16px; border-radius: 999px;
    border: 1px solid var(--border-strong);
    background: var(--glass-background);
    -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
    color: var(--text-primary);
    font-size: 13px; font-weight: 550; letter-spacing: -0.005em;
    box-shadow: var(--shadow-xs), inset 0 1px 0 var(--glass-highlight);
    transition: border-color var(--duration-fast) var(--ease), background var(--duration-fast) var(--ease), color var(--duration-fast) var(--ease), transform var(--duration-fast) var(--ease), box-shadow var(--duration-fast) var(--ease);
  }
  .btn:hover:not(:disabled) { border-color: var(--border-glass); background: var(--color-card-hover); transform: translateY(-1px); box-shadow: var(--shadow-sm); }
  .btn:active:not(:disabled) { transform: translateY(0); }
  .btn-sm { height: 30px; padding: 0 12px; font-size: 12px; }
  .btn-lg { height: 44px; padding: 0 var(--space-5); font-size: 14px; }
  .btn-primary {
    background: linear-gradient(180deg, var(--accent-hover), var(--accent));
    border-color: transparent; color: var(--ink); font-weight: 650;
    box-shadow: 0 8px 24px rgb(94 234 212 / 0.22), inset 0 1px 0 rgb(255 255 255 / 0.4);
  }
  .btn-primary:hover:not(:disabled) {
    background: linear-gradient(180deg, var(--accent-hover), var(--accent-hover));
    border-color: transparent; filter: brightness(1.04);
    box-shadow: 0 12px 32px rgb(94 234 212 / 0.3), inset 0 1px 0 rgb(255 255 255 / 0.45);
  }
  .btn-secondary { background: var(--glass-background); border-color: var(--border-strong); color: var(--text-primary); }
  .btn-ghost { background: transparent; border-color: transparent; box-shadow: none; color: var(--text-secondary); }
  .btn-ghost:hover:not(:disabled) { background: var(--accent-soft); border-color: transparent; color: var(--accent-hover); }
  .btn-danger { background: var(--danger-bg); border-color: rgb(248 113 113 / 0.45); color: var(--danger); box-shadow: none; }
  .btn-danger:hover:not(:disabled) { border-color: var(--danger); background: var(--color-danger-bg-hover); }
  .btn:disabled { opacity: 0.5; box-shadow: none; }
  html[data-theme="light"] .btn-primary { box-shadow: 0 8px 20px rgb(15 118 110 / 0.22), inset 0 1px 0 rgb(255 255 255 / 0.25); }
  .btn-shine { position: relative; overflow: hidden; isolation: isolate; }
  .btn-shine::after {
    content: ""; position: absolute; inset: 0; pointer-events: none;
    background: linear-gradient(110deg, transparent 32%, rgb(255 255 255 / 0.42) 50%, transparent 68%);
    transform: translateX(-130%);
    animation: shine-sweep 4.8s var(--ease) infinite;
  }
  .icon-btn { border-radius: 999px; }

  /* Cam paneller (Magic UI GlassCard uyarlaması, MIT). */
  .panel, .card {
    background: var(--surface-panel);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-lg);
    -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.2);
    backdrop-filter: blur(var(--glass-blur)) saturate(1.2);
    box-shadow: var(--shadow-sm), inset 0 1px 0 var(--glass-highlight);
  }
  .panel { padding: 24px; }
  .card { padding: var(--space-4); transition: border-color var(--duration-base) var(--ease), background var(--duration-base) var(--ease), transform var(--duration-base) var(--ease), box-shadow var(--duration-base) var(--ease); }
  .card-interactive:hover { border-color: var(--border-glass); background: var(--color-card-hover); transform: translateY(-2px); box-shadow: var(--shadow-md), var(--shadow-glow); }
  .plan-hero { background: linear-gradient(135deg, rgb(94 234 212 / 0.14), transparent 55%), var(--surface-panel); overflow: hidden; }

  .badge {
    min-height: 24px; padding: var(--space-0) var(--space-2); border-radius: 999px;
    border: 1px solid var(--border-glass);
    background: var(--accent-soft); color: var(--accent-hover);
    font-size: 11px; font-weight: 600; letter-spacing: 0.02em;
  }
  .badge.good { background: rgb(52 211 153 / 0.14); border-color: rgb(52 211 153 / 0.32); color: var(--green); }
  .badge.warn { background: rgb(251 191 36 / 0.14); border-color: rgb(251 191 36 / 0.32); color: var(--amber); }
  .badge.bad { background: var(--danger-bg); border-color: rgb(248 113 113 / 0.4); color: var(--danger); }
  .badge.neutral { background: var(--color-card-hover); border-color: var(--border-subtle); color: var(--text-secondary); }
  .dot.good { animation: pulse-dot 2.4s ease-in-out infinite; }

  /* Sekme şeridi (hazır görünümler, giriş modu, ayarlar). */
  .tabs { display: inline-flex; gap: 4px; padding: 4px; border-radius: 999px; border: 1px solid var(--border-subtle); background: var(--glass-background); box-shadow: var(--shadow-xs); }
  .tab {
    display: inline-flex; align-items: center; gap: var(--space-1); height: 32px; padding: 0 16px;
    border: 1px solid transparent; border-radius: 999px; background: transparent;
    color: var(--text-secondary); font-size: 12px; font-weight: 550; cursor: pointer;
    transition: background var(--duration-fast) var(--ease), color var(--duration-fast) var(--ease), border-color var(--duration-fast) var(--ease);
  }
  .tab:hover { color: var(--text-primary); }
  .tab[aria-selected="true"], .tab[aria-current="true"] {
    background: linear-gradient(180deg, var(--accent-hover), var(--accent));
    color: var(--ink); font-weight: 650; box-shadow: 0 4px 14px rgb(94 234 212 / 0.2);
  }

  .banner { border-radius: var(--radius-lg); border-color: var(--border-glass); background: var(--accent-soft); padding: var(--space-3) 16px; }
  .banner.warn { border-color: rgb(251 191 36 / 0.4); background: var(--color-warning-bg); }
  .banner.danger { border-color: rgb(248 113 113 / 0.45); background: var(--danger-bg); }
  .callout { background: var(--color-warning-bg); border-radius: var(--radius-lg); }

  .input, select.input, textarea {
    border-radius: var(--radius-md); border-color: var(--border-subtle);
    background: var(--surface-sunken); color: var(--text-primary);
    box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.25);
  }
  .input { height: 40px; padding: 0 var(--space-3); }
  .input::placeholder { color: var(--text-tertiary); }
  .input:hover { border-color: var(--border-strong); }
  .input:focus { border-color: var(--accent); outline: none; box-shadow: 0 0 0 3px var(--accent-soft); }
  .field label { color: var(--text-secondary); font-size: 12px; }
  .focus-ring:focus-visible, button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, [tabindex]:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring);
    outline-offset: var(--focus-ring-offset);
    border-radius: var(--radius-sm);
  }

  .empty-state {
    border-radius: var(--radius-lg); border: 1px dashed var(--border-strong);
    background: var(--surface-panel); padding: 48px 24px;
    -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  }
  .empty-state h2 { font-size: 18px; }
  .toast {
    border-radius: 999px; padding: 12px var(--space-4);
    background: var(--surface-raised); border-color: var(--border-glass);
    box-shadow: var(--shadow-md); font-size: 13px;
  }
  .modal-backdrop { background: rgb(2 10 8 / 0.72); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
  .dialog {
    background: var(--surface-raised); border: 1px solid var(--border-strong);
    border-radius: var(--radius-lg); padding: 24px;
    box-shadow: var(--shadow-lg), inset 0 1px 0 var(--glass-highlight);
    animation: page-enter var(--duration-base) var(--ease) both;
  }
  .dialog h2 { font-size: 18px; }
  .skeleton span { border-radius: 999px; }
  .stat-value { font-size: 30px; font-weight: 650; letter-spacing: -0.03em; }
  .stat-label { color: var(--text-tertiary); letter-spacing: 0.1em; }
  .progress { height: 8px; background: var(--surface-sunken); border-color: var(--border-subtle); }
  .progress > span { background: linear-gradient(90deg, var(--accent-strong), var(--accent-hover)); box-shadow: 0 0 12px rgb(94 234 212 / 0.45); }
  .token-box { background: var(--surface-sunken); border-radius: var(--radius-md); border-color: var(--border-subtle); }
  .grid-cards { grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: var(--space-4); }
  .grid-stats { gap: var(--space-4); }

  /* Komut paleti (D13). */
  .palette-dialog { width: min(540px, 100%); align-self: start; margin-top: 12vh; padding: 16px; }
  .palette-dialog .input { width: 100%; margin-bottom: var(--space-2); }
  .palette-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
  .palette-list a {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    padding: var(--space-2) var(--space-3); border-radius: 999px; color: var(--text-primary); text-decoration: none;
    font-size: 13px; border: 1px solid transparent;
  }
  .palette-list a:hover, .palette-list a:focus-visible { background: var(--accent-soft); border-color: var(--border-glass); color: var(--accent-hover); }
  .palette-list kbd { font-family: ui-monospace, Menlo, monospace; font-size: 11px; color: var(--text-tertiary); }

  /* İlk giriş turu (D15) ve şablon/kütüphane kartları. */
  .tour-card {
    display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap;
    padding: 16px var(--space-4); margin-bottom: 24px; border-radius: var(--radius-lg);
    border: 1px solid var(--border-glass);
    background: linear-gradient(100deg, var(--accent-soft), transparent 70%), var(--surface-panel);
    box-shadow: var(--shadow-sm);
  }
  .tour-card strong { display: block; font-size: 14px; margin-bottom: var(--space-0); }
  .tour-card p { margin: 0; color: var(--text-secondary); font-size: 12px; }
  .section-title { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 32px 0 var(--space-3); }
  .section-title h2 { margin: 0; }
  .template-card, .library-card { display: flex; flex-direction: column; gap: var(--space-2); text-align: left; position: relative; overflow: hidden; }
  .template-card > .badge { align-self: flex-start; width: fit-content; flex: none; }
  .template-card::before, .library-card::before {
    content: ""; position: absolute; inset: 0 0 auto 0; height: 72px;
    background: radial-gradient(220px 90px at 20% 0%, var(--accent-soft-strong), transparent 70%);
    pointer-events: none;
  }
  .card-glyph { font-size: 22px; line-height: 1; color: var(--accent); }
  .card-tags { display: flex; flex-wrap: wrap; gap: var(--space-1); }
  .template-card .card-title, .library-card .card-title { font-size: 15px; font-weight: 620; letter-spacing: -0.015em; }
  .template-card p, .library-card p { margin: 0; color: var(--text-secondary); font-size: 12px; }
  .library-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: var(--space-3); }
  .library-filter { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: var(--space-3); }
  .library-filter .input { max-width: 280px; height: 36px; }
  .library-tabs { max-width: 100%; overflow-x: auto; scrollbar-width: none; }
  .library-tabs::-webkit-scrollbar { display: none; }
  .detail-steps { margin: 12px 0 0; padding-left: var(--space-4); color: var(--text-secondary); font-size: 12px; display: grid; gap: 4px; }

  /* Kullanım halkası (D17). */
  .usage-ring { display: flex; align-items: center; gap: 16px; }
  .usage-ring svg { width: 92px; height: 92px; flex: none; transform: rotate(-90deg); }
  .usage-ring .ring-track { fill: none; stroke: var(--surface-sunken); stroke-width: 8; }
  .usage-ring .ring-fill { fill: none; stroke: var(--accent); stroke-width: 8; stroke-linecap: round; transition: stroke-dashoffset 600ms var(--ease); filter: drop-shadow(0 0 8px rgb(94 234 212 / 0.5)); }
  .usage-ring .ring-value { font-size: 22px; font-weight: 650; letter-spacing: -0.02em; }
  .usage-ring .ring-label { font-size: 12px; color: var(--text-secondary); }

  .template-tabs { margin-bottom: 16px; }

  @media (max-width: 900px) {
    .main { padding: 24px 16px 48px; }
    .app-header { padding: 0 var(--space-3); height: 56px; }
    .sidebar { padding: var(--space-4) 12px; }
  }
  @media (max-width: 760px) {
    .btn, .btn-sm, .btn-lg { min-height: 44px; min-width: 44px; }
    .tab { min-height: 44px; }
    .input, .library-filter .input { height: 44px; }
    .library-filter { gap: var(--space-2); }
    .icon-btn { width: 44px; height: 44px; }
    .app-header { gap: var(--space-1); }
    .header-nav { gap: 0; margin-left: 0; overflow-x: auto; scrollbar-width: none; }
    .header-nav::-webkit-scrollbar { display: none; }
    .header-nav a { min-height: 44px; padding: 8px var(--space-2); font-size: 11px; white-space: nowrap; }
    .page-head { align-items: flex-start; }
    .usage-ring svg { width: 76px; height: 76px; }
  }
  @media (max-width: 520px) {
    .header-user { display: none; }
    .header-nav a { padding: 8px 8px; font-size: 11px; }
    .main { padding: var(--space-4) var(--space-3) var(--space-7); }
    h1 { font-size: 26px; }
    .page-head { margin-bottom: 24px; }
    .section-title { flex-direction: column; gap: 8px; }
    .tabs { width: 100%; overflow-x: auto; }
    .tab { flex: 1 0 auto; justify-content: center; }
  }
  @media (prefers-reduced-motion: reduce) {
    .bg-fx .orb, .bg-fx .spark, .btn-shine::after, .main, .dialog { animation: none !important; }
    .btn-shine::after { display: none; }
    *, *::before, *::after { scroll-behavior: auto !important; }
  }

  /* ===== CAD v4 layer: mat yüzeyler, 1px kenarlıklar, 0.1s geçiş, mint yalnız aktif öğe ve durum çubuğu ===== */
  *, *::before, *::after { animation: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }
  html { color-scheme: dark; }
  body {
    font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
    font-size: 13px; line-height: 1.45; letter-spacing: 0;
    background: var(--bg);
  }
  html[data-theme="light"] body { background: var(--bg); }
  .bg-fx { display: none !important; }
  a { color: var(--fg); text-decoration: underline; text-decoration-color: var(--border-strong); text-underline-offset: 2px; }
  a:hover { text-decoration-color: var(--accent); }
  a.btn { text-decoration: none; }
  h1 { font-size: 18px; font-weight: 600; letter-spacing: 0; line-height: 1.2; margin-bottom: var(--space-0); }
  h2 { font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); margin: 0 0 8px; }
  h3 { font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); margin: 12px 0 var(--space-1); }
  .label { font-size: 10px; letter-spacing: 0.1em; color: var(--muted); margin-bottom: 4px; }
  .mono, .stat-value, .stat-note, .user-email, .token-value, .banner-code, kbd, code {
    font-family: ui-monospace, SFMono-Regular, Menlo, "Cascadia Mono", monospace;
    font-variant-numeric: tabular-nums;
  }
  .app-header { height: 38px; padding: 0 var(--space-2); gap: 8px; background: var(--panel); border-bottom: 1px solid var(--border); box-shadow: none; }
  .logo { width: 22px; height: 22px; border-radius: var(--radius-sm); background: var(--card); border: 1px solid var(--border-strong); color: var(--fg); box-shadow: none; font-size: 11px; }
  .brand { font-weight: 600; font-size: 13px; letter-spacing: 0; gap: var(--space-1); }
  .header-nav a { border-radius: var(--radius-sm); padding: var(--space-0) 8px; font-size: 12px; color: var(--muted); }
  .header-nav a:hover { color: var(--fg); background: var(--card-hover); box-shadow: none; }
  .header-nav a[aria-current="page"] { color: var(--accent); background: transparent; box-shadow: inset 0 -1px 0 var(--accent); border-radius: 0; }
  .icon-btn { width: 26px; height: 26px; border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--card); color: var(--muted); font-size: 12px; }
  .icon-btn:hover { border-color: var(--border-strong); background: var(--card-hover); color: var(--fg); }
  .user-email { font-size: 11px; color: var(--muted); }
  .app-shell { grid-template-columns: 196px minmax(0, 1fr); min-height: calc(100vh - 38px); }
  .sidebar { background: var(--surface); border-right: 1px solid var(--border); padding: var(--space-2) 8px; gap: 12px; }
  .sidebar-label { font-size: 10px; letter-spacing: 0.1em; color: var(--muted); padding: 0 var(--space-1) var(--space-0); }
  .sidebar-group { gap: var(--space-0); }
  .nav-link { height: 28px; padding: 0 8px; gap: 8px; border-radius: var(--radius-sm); font-size: 12px; font-weight: 500; color: var(--muted); border: 1px solid transparent; transition: background 100ms linear, color 100ms linear, border-color 100ms linear; }
  .nav-link:hover { background: var(--card-hover); color: var(--fg); }
  .nav-link[aria-current="page"] { background: var(--card); color: var(--accent); border-color: var(--border); box-shadow: none; }
  .nav-glyph { color: inherit; width: 14px; height: 14px; font-size: 11px; }
  .sidebar-foot { border-top: 1px solid var(--border); padding: 8px var(--space-1) 0; gap: var(--space-1); }
  .main { padding: 16px var(--space-4) 32px; max-width: 1320px; animation: none; }
  .page-head { margin-bottom: var(--space-3); gap: 8px; align-items: flex-end; }
  .page-head p { font-size: 12px; color: var(--muted); }
  .page-actions { gap: var(--space-1); }
  .btn { height: 28px; padding: 0 var(--space-2); border-radius: var(--radius-md); border: 1px solid var(--border-strong); background: var(--card); color: var(--fg); font-size: 12px; font-weight: 500; letter-spacing: 0; box-shadow: none; transition: background 100ms linear, border-color 100ms linear, color 100ms linear; }
  .btn:hover:not(:disabled) { border-color: var(--border-strong); background: var(--card-hover); color: var(--fg); transform: none; box-shadow: none; filter: none; }
  .btn:active:not(:disabled) { transform: none; }
  .btn-sm { height: 24px; padding: 0 8px; font-size: 11px; }
  .btn-lg { height: 34px; padding: 0 var(--space-3); font-size: 13px; }
  .btn-primary { background: var(--fg); border-color: var(--fg); color: var(--ink); font-weight: 600; box-shadow: none; }
  .btn-primary:hover:not(:disabled) { background: var(--fg); border-color: var(--fg); color: var(--ink); filter: none; box-shadow: none; opacity: 0.92; }
  .btn-primary:disabled { background: var(--card); border-color: var(--border); color: var(--muted); }
  .btn-secondary { background: var(--card); border-color: var(--border-strong); color: var(--fg); }
  .btn-ghost { background: transparent; border-color: transparent; color: var(--muted); }
  .btn-ghost:hover:not(:disabled) { background: var(--card-hover); color: var(--fg); border-color: transparent; }
  .btn-danger { background: var(--danger-bg); border-color: var(--danger); color: var(--danger); }
  .btn-shine::after { display: none !important; animation: none !important; }
  .btn[data-state="busy"] { opacity: 0.8; }
  .btn[data-state="busy"]::before, .btn[data-state="done"]::before, .btn[data-state="error"]::before {
    content: ""; display: inline-block; width: 6px; height: 6px; border-radius: 1px; flex: none; background: var(--warning);
  }
  .btn[data-state="done"]::before { background: var(--success); }
  .btn[data-state="error"]::before { background: var(--danger); }
  .btn[data-state="error"] { border-color: var(--danger); }
  .panel, .card { background: var(--card); border: 1px solid var(--border); border-radius: var(--radius-lg); box-shadow: none; }
  .panel { padding: 12px; background: var(--panel); }
  .card { padding: 12px; transition: background 100ms linear, border-color 100ms linear; }
  .card-interactive:hover { border-color: var(--border-strong); background: var(--card-hover); transform: none; box-shadow: none; }
  .plan-hero { background: var(--panel); }
  .stack { gap: var(--space-2); }
  .stack-lg { gap: var(--space-3); }
  .grid-cards { gap: var(--space-2); grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
  .grid-stats { gap: var(--space-2); }
  .stat-value { font-size: 22px; font-weight: 600; letter-spacing: 0; }
  .stat-label { font-size: 10px; letter-spacing: 0.1em; color: var(--muted); }
  .badge {
    border-radius: var(--radius-sm); border: 1px solid var(--border); background: var(--card-hover); color: var(--muted);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums;
    min-height: 20px; padding: 0 var(--space-1); font-size: 10px; font-weight: 600; letter-spacing: 0.02em;
  }
  .badge.good { background: var(--card-hover); border-color: var(--border); color: var(--success); }
  .badge.warn { background: var(--card-hover); border-color: var(--border); color: var(--warning); }
  .badge.bad { background: var(--danger-bg); border-color: var(--danger); color: var(--danger); }
  .badge.neutral { background: var(--card-hover); border-color: var(--border); color: var(--muted); }
  .dot { width: 6px; height: 6px; border-radius: 1px; }
  .dot.good { animation: none; }
  .banner { border-radius: var(--radius-md); border: 1px solid var(--border-strong); background: var(--surface); padding: 8px var(--space-2); font-size: 12px; }
  .banner.warn { border-color: var(--warning); background: var(--color-warning-bg); }
  .banner.danger { border-color: var(--danger); background: var(--danger-bg); }
  .banner-code { font-size: 10px; }
  .input, select.input, textarea {
    border-radius: var(--radius-md); border: 1px solid var(--border); background: var(--surface-sunken); color: var(--fg);
    height: 30px; padding: 0 8px; font-size: 12px; box-shadow: none;
  }
  textarea { height: auto; padding: var(--space-1) 8px; }
  .input:hover { border-color: var(--border-strong); }
  .input:focus { border-color: var(--accent); outline: none; box-shadow: none; }
  .input::placeholder { color: var(--muted); }
  .field { gap: var(--space-1); margin-bottom: var(--space-2); }
  .field label { font-size: 11px; color: var(--muted); }
  .focus-ring:focus-visible, button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, [tabindex]:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring);
    outline-offset: var(--focus-ring-offset);
    border-radius: var(--radius-sm);
  }
  .empty-state { border-radius: var(--radius-lg); border: 1px dashed var(--border-strong); background: var(--surface); padding: 24px 16px; }
  .empty-state h2 { font-size: 14px; letter-spacing: 0; text-transform: none; color: var(--fg); }
  .toast {
    right: 12px; bottom: 12px; max-width: min(360px, calc(100vw - 24px)); padding: var(--space-2) var(--space-2);
    border-radius: var(--radius-md); border: 1px solid var(--border-strong); background: var(--surface-raised); color: var(--fg);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; font-size: 12px; box-shadow: none; transition: none;
  }
  .toast.success { border-color: var(--border-strong); }
  .toast.error { border-color: var(--danger); }
  .modal-backdrop { background: rgb(0 0 0 / 0.7); }
  .dialog { background: var(--surface-raised); border: 1px solid var(--border-strong); border-radius: var(--radius-lg); padding: 16px; box-shadow: none; animation: none; }
  .dialog h2 { font-size: 14px; letter-spacing: 0; text-transform: none; color: var(--fg); }
  .dialog-actions { gap: var(--space-1); margin-top: 12px; }
  .tabs { border-radius: var(--radius-sm); padding: var(--space-0); gap: var(--space-0); background: var(--surface); border: 1px solid var(--border); box-shadow: none; }
  .tab { height: 26px; padding: 0 var(--space-2); border-radius: var(--radius-sm); font-size: 12px; }
  .tab[aria-selected="true"], .tab[aria-current="true"] { background: var(--card-active); color: var(--accent); font-weight: 600; box-shadow: none; }
  .progress { height: 4px; border-radius: 1px; background: var(--surface-sunken); border-color: var(--border); }
  .progress > span { border-radius: 0; background: var(--accent); box-shadow: none; transition: width 100ms linear; }
  .skeleton span { border-radius: 2px; background: var(--card-hover); animation: none; }
  .token-box { background: var(--surface-sunken); border-radius: var(--radius-md); }
  .palette-dialog { width: min(520px, 100%); margin-top: 10vh; padding: var(--space-2); border-radius: var(--radius-lg); background: var(--surface-raised); }
  .palette-dialog .input { width: 100%; margin-bottom: var(--space-1); }
  .palette-list { gap: var(--space-0); max-height: 50vh; overflow-y: auto; }
  .palette-list a { padding: var(--space-1) 8px; border-radius: var(--radius-sm); color: var(--fg); font-size: 12px; border: 1px solid transparent; }
  .palette-list a:hover, .palette-list a[aria-selected="true"] { background: var(--card-active); border-color: var(--border-strong); color: var(--accent); }
  .palette-list a[aria-selected="true"] { border-left: 2px solid var(--accent); }
  .palette-list kbd { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; color: var(--muted); }
  .tour-card { border-radius: var(--radius-lg); border: 1px solid var(--border); background: var(--surface); box-shadow: none; }
  .template-card::before, .library-card::before { display: none; }
  .card-glyph { color: var(--muted); font-size: 16px; }
  .usage-ring .ring-fill { filter: none; transition: stroke-dashoffset 100ms linear; }
  .usage-ring .ring-value { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
  .callout, .form-error { border-radius: var(--radius-md); }
  @media (max-width: 900px) {
    .app-header { height: auto; min-height: 38px; padding: 4px 8px; }
    .main { padding: 12px var(--space-2) 24px; }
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
        `<a href="${item.href}"${item.id === active ? ' aria-current="page"' : ""} class="focus-ring">${item.label}</a>`,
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
        `<a class="nav-link focus-ring" href="${item.href}"${item.id === active ? ' aria-current="page"' : ""}><span class="nav-glyph" aria-hidden="true">${item.glyph}</span>${item.label}</a>`,
    )
    .join("");
}

export function appHeader(active: Active, locale: Locale = "tr"): string {
  return `<header class="app-header">
  <a class="brand focus-ring" href="/workspace">
    <span class="logo" aria-hidden="true">${BRAND.logo.mark}</span>
    <span class="brand-text">${escapeAttr(BRAND.name)}</span>
  </a>
  <nav class="header-nav" aria-label="${t(locale, "nav.label")}">${headerNav(active, locale)}</nav>
  <div class="header-right">
    <div class="header-user">
      <span class="badge" id="header-plan">plan</span>
      <span class="user-email" id="header-email"></span>
    </div>
    <button class="icon-btn ui-btn focus-ring" id="command-open" type="button" aria-label="${locale === "tr" ? "Komut paleti (Ctrl+K) ⌘K" : "Command palette (Ctrl+K) ⌘K"}" title="${locale === "tr" ? "Komut paleti (Ctrl+K)" : "Command palette (Ctrl+K)"}"><span aria-hidden="true">⌘K</span></button>
    <button class="icon-btn ui-btn focus-ring" id="theme-toggle" type="button" aria-label="${locale === "tr" ? "Temayı değiştir" : "Toggle theme"}" aria-pressed="false" title="${locale === "tr" ? "Tema" : "Theme"}"><span aria-hidden="true">◐</span></button>
  </div>
</header>`;
}

export function appSidebar(active: Active, locale: Locale = "tr"): string {
  return `<aside class="sidebar" aria-label="${t(locale, "sidebar.label")}">
  <div class="sidebar-group">
    <span class="sidebar-label">${t(locale, "sidebar.group")}</span>
    <nav class="stack u-gap-4px" aria-label="${t(locale, "sidebar.screens")}">${sidebarNav(active, locale)}</nav>
  </div>
  <div class="sidebar-foot">
    <p class="hint" id="sidebar-plan">${t(locale, "sidebar.planLoading")}</p>
    <button class="btn btn-secondary btn-sm ui-btn focus-ring" id="logout" type="button">${t(locale, "common.logout")}</button>
  </div>
</aside>`;
}

/**
 * The one theme initialiser shared by every page: `localStorage` first, then
 * `prefers-color-scheme`, then `data-theme` on `<html>`. The toggle button is
 * wired when it exists; `/api/docs` and `/giris` have none and still get the
 * matching palette.
 */
export const THEME_BOOT_SCRIPT = `
  (function () {
    var KEY = "architect-theme";
    function stored() {
      try { return window.localStorage.getItem(KEY); } catch (error) { return null; }
    }
    function systemTheme() {
      try {
        return window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
      } catch (error) {
        return "dark";
      }
    }
    function current() {
      return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
    }
    function apply(theme) {
      var light = theme === "light";
      document.documentElement.setAttribute("data-theme", light ? "light" : "dark");
      var toggle = document.getElementById("theme-toggle");
      if (toggle) toggle.setAttribute("aria-pressed", light ? "true" : "false");
    }
    function init() {
      var saved = stored();
      apply(saved === "light" || saved === "dark" ? saved : systemTheme());
    }
    function toggle() {
      var next = current() === "light" ? "dark" : "light";
      apply(next);
      try { window.localStorage.setItem(KEY, next); } catch (error) { /* private mode */ }
    }
    function bind() {
      var button = document.getElementById("theme-toggle");
      if (!button || button.__themeBound) return;
      button.__themeBound = true;
      button.addEventListener("click", toggle);
    }
    window.__themeInit = init;
    window.__themeApply = apply;
    window.__themeToggle = toggle;
    window.__themeSetup = function () { init(); bind(); };
    init();
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
    else bind();
  })();
`;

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

    /* Tek bildirim (yığın yok): hata sağ altta teknik kodla görünür, ör. "E402 · doğrulama başarısız". */
    function errorCodeFor(result) {
      var data = (result && result.data) || {};
      var code = data.code ? String(data.code) : "";
      var byCode = {
        invalid_credentials: "E401", unauthorized: "E401", email_taken: "E409",
        invalid_email: "E422", invalid_password: "E422", invalid_profile: "E422", invalid_name: "E400",
        invalid_request: "E400", not_found: "E404", forbidden: "E403", csrf_failed: "E403",
        origin_mismatch: "E403", rate_limited: "E429", quota_exhausted: "E402", credits_exhausted: "E402",
        plan_required: "E402", payment_required: "E402", version_conflict: "E409",
        payload_too_large: "E413", validation_failed: "E422", network_error: "E000"
      };
      if (byCode[code]) return byCode[code];
      var status = result && result.status;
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

    function prefersReducedMotion() {
      try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
      catch (error) { return false; }
    }

    /* NumberTicker (Magic UI uyarlaması, MIT): sayıyı hedefe doğru sayar. */
    function countUp(el, target, suffix) {
      if (!el) return;
      var end = Number(target) || 0;
      var tail = suffix || "";
      if (prefersReducedMotion() || !window.requestAnimationFrame) {
        el.textContent = String(Math.round(end)) + tail;
        return;
      }
      var start = null;
      var from = 0;
      var duration = 600;
      function frame(now) {
        if (start === null) start = now;
        var progress = Math.min(1, (now - start) / duration);
        var eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = String(Math.round(from + (end - from) * eased)) + tail;
        if (progress < 1) window.requestAnimationFrame(frame);
      }
      window.requestAnimationFrame(frame);
    }

    function setupTheme() {
      if (window.__themeSetup) window.__themeSetup();
    }

    /* Komut paleti (D13/D39): Ctrl/Cmd+K açar; ok tuşları gezinir, Enter çalıştırır, Esc kapatır. */
    function setupPalette() {
      var modal = byId("command-palette");
      if (!modal) return;
      var input = byId("command-input");
      var list = byId("command-list");
      var links = list ? Array.prototype.slice.call(list.querySelectorAll("a")) : [];
      var selected = 0;
      var lastFocus = null;
      function visibleLinks() {
        return links.filter(function (link) { return link.parentNode && !link.parentNode.hidden; });
      }
      function markSelection() {
        var shown = visibleLinks();
        if (selected >= shown.length) selected = Math.max(0, shown.length - 1);
        links.forEach(function (link) { link.setAttribute("aria-selected", "false"); });
        var current = shown[selected];
        if (current) {
          current.setAttribute("aria-selected", "true");
          if (current.scrollIntoView) current.scrollIntoView({ block: "nearest" });
        }
      }
      function filter(query) {
        var needle = String(query || "").toLocaleLowerCase("tr-TR");
        links.forEach(function (link) {
          var item = link.parentNode;
          var haystack = (link.textContent + " " + (link.getAttribute("href") || "")).toLocaleLowerCase("tr-TR");
          if (item) item.hidden = needle !== "" && haystack.indexOf(needle) < 0;
        });
        selected = 0;
        markSelection();
      }
      function run(link) {
        if (!link) return;
        var action = link.getAttribute("data-command");
        close();
        if (action === "theme") {
          if (window.__themeToggle) window.__themeToggle();
          return;
        }
        window.location.assign(link.getAttribute("href"));
      }
      function open() {
        lastFocus = document.activeElement;
        modal.hidden = false;
        if (input) { input.value = ""; filter(""); input.focus(); }
      }
      function close() {
        modal.hidden = true;
        if (lastFocus && lastFocus.focus) lastFocus.focus();
      }
      function toggle() { if (modal.hidden) open(); else close(); }
      document.addEventListener("keydown", function (event) {
        if ((event.ctrlKey || event.metaKey) && String(event.key).toLowerCase() === "k") { event.preventDefault(); toggle(); return; }
        if (event.key === "Escape" && !modal.hidden) { event.preventDefault(); close(); }
      });
      var openBtn = byId("command-open");
      if (openBtn) openBtn.addEventListener("click", toggle);
      if (input) {
        input.addEventListener("input", function () { filter(input.value); });
        input.addEventListener("keydown", function (event) {
          var shown = visibleLinks();
          if (event.key === "ArrowDown") { event.preventDefault(); if (shown.length) { selected = (selected + 1) % shown.length; markSelection(); } return; }
          if (event.key === "ArrowUp") { event.preventDefault(); if (shown.length) { selected = (selected - 1 + shown.length) % shown.length; markSelection(); } return; }
          if (event.key === "Enter") { event.preventDefault(); run(shown[selected]); return; }
          if (event.key === "Escape") { event.preventDefault(); close(); return; }
        });
      }
      modal.addEventListener("click", function (event) {
        if (event.target === modal) { close(); return; }
        var link = event.target.closest ? event.target.closest("a") : null;
        if (link) { event.preventDefault(); run(link); }
      });
      markSelection();
    }

    setupConfirm();
    bindLogout();
    applyI18n();
    setupTheme();
    setupPalette();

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
      errorCodeFor: errorCodeFor,
      formatDate: formatDate,
      redirect: redirect,
      handleUnauthorized: handleUnauthorized,
      setBanner: setBanner,
      hideBanner: hideBanner,
      loadMe: loadMe,
      confirmAction: confirmAction,
      countUp: countUp,
      prefersReducedMotion: prefersReducedMotion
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
  /** Design numbers this screen applies (`design/registry.json`); rendered on `<body data-design="…">`. */
  design?: string[];
}): string {
  const { title, active, description, body, script } = options;
  const locale = options.locale ?? "tr";
  const design = (options.design ?? []).join(" ");
  const messages = JSON.stringify(messagesFor(locale)).replace(/</g, "\\u003c");
  const trLabel = locale === "tr";
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${escapeAttr(description)}">
${SITE_HEAD_TAGS}<title>${escapeAttr(title)} — ${escapeAttr(BRAND.pageTitle)}</title>
<style>${UI_CSS}</style>
</head>
<body${design ? ` data-design="${design}"` : ""}>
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
      <button class="btn btn-secondary ui-btn focus-ring" id="confirm-cancel" type="button">${t(locale, "common.cancel")}</button>
      <button class="btn btn-danger ui-btn focus-ring" id="confirm-ok" type="button">${t(locale, "common.confirm")}</button>
    </div>
  </div>
</div>
<div class="modal-backdrop" id="command-palette" hidden>
  <div class="dialog palette-dialog" role="dialog" aria-modal="true" aria-label="${locale === "tr" ? "Komut paleti" : "Command palette"}">
    <label class="sr-only" for="command-input">${locale === "tr" ? "Komut ara" : "Search commands"}</label>
    <input class="input ui-input focus-ring" id="command-input" type="search" placeholder="${locale === "tr" ? "Sayfa veya eylem ara…" : "Search pages or actions…"}" autocomplete="off">
    <ul class="palette-list" id="command-list">
      <li><a href="/workspace" class="focus-ring">${trLabel ? "Workspace'ler" : "Workspaces"} <kbd>/workspace</kbd></a></li>
      <li><a href="/canvas" class="focus-ring">${trLabel ? "Tuval" : "Canvas"} <kbd>/canvas</kbd></a></li>
      <li><a href="/hesap/plan" class="focus-ring">${trLabel ? "Plan ve kota" : "Plan and quota"} <kbd>/hesap/plan</kbd></a></li>
      <li><a href="/hesap/ayarlar" class="focus-ring">${trLabel ? "Ayarlar" : "Settings"} <kbd>/hesap/ayarlar</kbd></a></li>
      <li><a href="/api/docs" class="focus-ring">${trLabel ? "API belgeleri" : "API docs"} <kbd>/api/docs</kbd></a></li>
      <li><a href="#" data-command="theme" class="focus-ring">${trLabel ? "Temayı değiştir" : "Toggle theme"} <kbd>T</kbd></a></li>
    </ul>
  </div>
</div>
<div class="toast" id="toast" role="status" aria-live="polite" hidden></div>
<script>
${THEME_BOOT_SCRIPT}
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
