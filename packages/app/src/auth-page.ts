import { t, type Locale } from "@architect-studio/core";

import { BRAND } from "./brand";
import { SITE_HEAD_TAGS } from "./site-assets";
import { THEME_BOOT_SCRIPT, UI_CSS } from "./ui-shell";

const AUTH_CSS = `
  /* /giris: zümrüt zemin, cam kart, hap sekmeler ve parıldayan birincil buton. */
  body { display: grid; grid-template-rows: 60px 1fr; }
  .auth-top {
    display: flex; align-items: center; gap: 12px; padding: 0 24px;
    border-bottom: 1px solid var(--border-subtle);
    background: var(--glass-background);
    -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.35);
    backdrop-filter: blur(var(--glass-blur)) saturate(1.35);
  }
  .auth-top .badge { margin-left: auto; }
  .auth-top .brand { text-decoration: none; color: var(--text-primary); }
  .auth-top .brand .logo {
    width: 10px; height: 10px; border-radius: 50%;
    background: var(--accent); color: transparent; overflow: hidden;
    box-shadow: none;
  }
  .auth-layout { display: grid; place-items: center; padding: 48px var(--space-4); }
  .auth-card {
    position: relative;
    width: min(460px, 100%); padding: var(--space-6);
    background: var(--surface-panel);
    border: 1px solid var(--border-subtle);
    border-radius: 24px;
    -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
    backdrop-filter: blur(var(--glass-blur)) saturate(1.25);
    box-shadow: var(--shadow-lg), var(--shadow-glow), inset 0 1px 0 var(--glass-highlight);
    animation: page-enter var(--page-motion) var(--ease) both;
  }
  .auth-card::before {
    content: ""; position: absolute; inset: -1px; border-radius: inherit; pointer-events: none;
    background: linear-gradient(140deg, var(--border-glass), transparent 38%, transparent 70%, var(--accent-soft-strong));
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    -webkit-mask-composite: xor; mask-composite: exclude; padding: var(--space-0);
  }
  .auth-brand { display: flex; align-items: center; gap: var(--space-2); margin-bottom: var(--space-5); font-weight: 650; letter-spacing: -0.02em; }
  .auth-tabs {
    display: grid; grid-template-columns: 1fr 1fr; gap: 4px;
    padding: 4px; margin-bottom: 24px; border-radius: 999px;
    border: 1px solid var(--border-subtle); background: var(--surface-sunken);
  }
  .auth-tab {
    height: 34px; border: 1px solid transparent; border-radius: 999px; background: transparent;
    color: var(--text-secondary); font-size: 12px; font-weight: 550; cursor: pointer;
    transition: background var(--duration-fast) var(--ease), color var(--duration-fast) var(--ease);
  }
  .auth-tab:hover { color: var(--text-primary); }
  .auth-tab[aria-selected="true"] {
    background: linear-gradient(180deg, var(--accent-hover), var(--accent));
    color: var(--ink); font-weight: 650; box-shadow: 0 4px 14px rgb(94 234 212 / 0.24);
  }
  .auth-card h1 { font-size: 28px; margin-bottom: 8px; }
  .auth-card .subtitle { color: var(--text-secondary); margin-bottom: 24px; font-size: 13px; }
  .auth-card .field { margin-bottom: 16px; }
  .auth-card .input { height: 44px; }
  .auth-submit { width: 100%; height: 46px; margin-top: 8px; font-size: 14px; border-radius: 999px; }
  .auth-switch { margin: var(--space-4) 0 0; color: var(--text-secondary); font-size: 12px; text-align: center; }
  .auth-switch button {
    border: 0; background: none; color: var(--accent-hover); font-weight: 650;
    cursor: pointer; padding: var(--space-0) 4px; border-radius: 999px;
  }
  .auth-switch button:hover { text-decoration: underline; }
  .auth-note {
    margin: 24px 0 0; padding-top: 16px; border-top: 1px solid var(--border-subtle);
    color: var(--text-tertiary); font-size: 11px;
  }
  @media (max-width: 760px) {
    /* Touch targets: tabs, inputs and switches are at least 44px tall on a phone. */
    .auth-tab { height: 44px; min-height: 44px; }
    .auth-card .input { height: 44px; min-height: 44px; }
    .auth-submit { height: 48px; min-height: 48px; }
    .auth-switch button { display: inline-flex; align-items: center; min-height: 44px; padding: 0 var(--space-2); }
    .auth-top .brand { min-width: 44px; min-height: 44px; }
    .auth-top { padding: 0 var(--space-3); height: 56px; }
  }
  @media (max-width: 520px) {
    .auth-card { padding: var(--space-5) var(--space-4); border-radius: 20px; }
    .auth-layout { padding: 24px var(--space-3); }
    .auth-card h1 { font-size: 24px; }
  }

`;

const AUTH_SCRIPT = `
  var mode = "login";
  var csrf = null;
  var busy = false;
  var countdownTimer = null;
  var cooldownUntil = 0;

  var form = APP.byId("auth-form");
  var email = APP.byId("auth-email");
  var password = APP.byId("auth-password");
  var submit = APP.byId("auth-submit");
  var errorBox = APP.byId("auth-error");
  var errorCode = APP.byId("auth-error-code");
  var title = APP.byId("auth-title");
  var subtitle = APP.byId("auth-subtitle");
  var tabLogin = APP.byId("auth-mode-login");
  var tabRegister = APP.byId("auth-mode-register");
  var switchButton = APP.byId("auth-switch-button");
  var switchText = APP.byId("auth-switch-text");

  function setMode(next) {
    mode = next;
    var isLogin = mode === "login";
    tabLogin.setAttribute("aria-selected", isLogin ? "true" : "false");
    tabRegister.setAttribute("aria-selected", isLogin ? "false" : "true");
    title.textContent = isLogin ? "Giriş yap" : "Hesap aç";
    subtitle.textContent = isLogin
      ? "Mimariyi kur, paketi üret. Oturumun çerezle açılır."
      : "E-posta ve parolayla hesabını oluştur; planın ücretsiz başlar.";
    submit.textContent = isLogin ? "Giriş yap" : "Kayıt ol";
    switchText.textContent = isLogin ? "Hesabın yok mu?" : "Zaten hesabın var mı?";
    switchButton.textContent = isLogin ? "Kayıt ol" : "Giriş yap";
    password.setAttribute("autocomplete", isLogin ? "current-password" : "new-password");
    hideError();
  }

  var errorDetail = APP.byId("auth-error-detail");

  function hideError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
    if (errorDetail) errorDetail.hidden = true;
    if (errorCode) errorCode.textContent = "";
    email.removeAttribute("aria-invalid");
    password.removeAttribute("aria-invalid");
  }

  function showError(message, code, result) {
    errorBox.hidden = false;
    errorBox.textContent = message;
    if (errorCode) errorCode.textContent = code || "";
    if (errorDetail) errorDetail.hidden = !code;
    if (result && result.status === 401) password.setAttribute("aria-invalid", "true");
    if (result && result.data && (result.data.code === "invalid_email" || result.data.code === "email_taken")) {
      email.setAttribute("aria-invalid", "true");
    }
    var techCodes = { invalid_credentials: "E401", email_taken: "E409", invalid_email: "E422", invalid_password: "E422", rate_limited: "E429", csrf_failed: "E403", network_error: "E000" };
    var tech = techCodes[code] || (result && result.status ? (result.status >= 500 ? "E500" : "E" + result.status) : "E422");
    submit.setAttribute("data-state", "error");
    var notice = document.getElementById("toast");
    if (notice) {
      notice.textContent = tech + " · " + message;
      notice.className = "toast error";
      notice.hidden = false;
      if (window.__toastTimer) clearTimeout(window.__toastTimer);
      window.__toastTimer = setTimeout(function () { notice.hidden = true; }, 6000);
    }
  }

  function startCountdown(seconds) {
    if (countdownTimer) clearInterval(countdownTimer);
    cooldownUntil = Date.now() + seconds * 1000;
    function tick() {
      var left = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      if (left <= 0) {
        clearInterval(countdownTimer);
        countdownTimer = null;
        submit.disabled = busy;
        submit.textContent = mode === "login" ? "Giriş yap" : "Kayıt ol";
        return;
      }
      submit.disabled = true;
      submit.textContent = "Tekrar dene: " + left + " sn";
    }
    tick();
    countdownTimer = setInterval(tick, 1000);
  }

  function setBusy(next) {
    busy = next;
    var waiting = cooldownUntil > Date.now();
    submit.disabled = busy || waiting;
    submit.textContent = busy
      ? (mode === "login" ? "Giriş yapılıyor…" : "Hesap açılıyor…")
      : (mode === "login" ? "Giriş yap" : "Kayıt ol");
    submit.setAttribute("data-state", busy ? "busy" : "idle");
    submit.setAttribute("aria-busy", busy ? "true" : "false");
  }

  function post(path) {
    var body = { email: email.value.trim(), password: password.value };
    setBusy(true);
    fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(body)
    }).then(function (response) {
      return response.json().catch(function () { return {}; }).then(function (data) {
        return { ok: response.ok, status: response.status, data: data || {}, retryAfter: 0 };
      });
    }).then(function (result) {
      setBusy(false);
      if (!result.ok) {
        var code = result.data && result.data.code ? String(result.data.code) : "http_" + result.status;
        var messages = {
          invalid_credentials: "E-posta veya parola yanlış.",
          email_taken: "Bu e-posta adresiyle bir hesap var. Giriş yapmayı dene.",
          invalid_email: "Geçerli bir e-posta adresi gir.",
          invalid_password: "Parola en az 8 karakter olmalı.",
          rate_limited: "Çok fazla deneme yapıldı. Geri sayımı bekle.",
          csrf_failed: "Oturum doğrulaması başarısız. Sayfayı yenileyip yeniden dene."
        };
        var text = messages[code] || (result.data && (result.data.error || result.data.message)) || "İstek başarısız oldu.";
        showError(text, code, result);
        if (result.status === 429) startCountdown(result.retryAfter || 900);
        return;
      }
      hideError();
      submit.setAttribute("data-state", "done");
      csrf = result.data.csrfToken || null;
      APP.redirect("/workspace");
    }).catch(function () {
      setBusy(false);
      showError("Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "network_error");
    });
  }

  tabLogin.addEventListener("click", function () { setMode("login"); });
  tabRegister.addEventListener("click", function () { setMode("register"); });
  switchButton.addEventListener("click", function () {
    setMode(mode === "login" ? "register" : "login");
    email.focus();
  });
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (busy || cooldownUntil > Date.now()) return;
    hideError();
    if (!email.value.trim()) { showError("E-posta adresini gir.", "invalid_email"); email.focus(); return; }
    if (!password.value) { showError("Parolanı gir.", "invalid_password"); password.focus(); return; }
    post(mode === "login" ? "/api/auth/login" : "/api/auth/register");
  });

  setMode("login");

  // Local mode has no sign-in screen: go straight to the workspace list.
  fetch("/api/me", { headers: { "Accept": "application/json" }, credentials: "same-origin" })
    .then(function (response) { return response.json().catch(function () { return {}; }).then(function (data) { return { ok: response.ok, status: response.status, data: data || {} }; }); })
    .then(function (result) {
      if (result.ok && result.data && result.data.user) {
        if (result.data.csrfToken) csrf = result.data.csrfToken;
        APP.redirect("/workspace");
      }
    })
    .catch(function () { return null; });
`;

function renderAuth(locale: Locale): string {
  const loginTitle = t(locale, "page.login.title");
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${BRAND.name} sign in and registration.">
${SITE_HEAD_TAGS}<title>${loginTitle} — ${BRAND.pageTitle}</title>
<style>${UI_CSS}${AUTH_CSS}@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
</style>
<script>${THEME_BOOT_SCRIPT}</script>
</head>
<body data-design="D01 D02 D03 D04 D05 D06 D07 D08 D09 D10 D12 D23 D29 D30 D38 D42 D43">
<div class="bg-fx" aria-hidden="true"><span class="orb orb-a"></span><span class="orb orb-b"></span><span class="spark"></span><span class="spark"></span><span class="spark"></span><span class="spark"></span></div>
<header class="auth-top" data-design="D07">
  <a class="brand focus-ring" href="/giris" aria-label="${BRAND.name}">
    <span class="logo" aria-hidden="true">${BRAND.logo.mark}</span>
    <span>${BRAND.name}</span>
  </a>
  <span class="badge">${locale.toUpperCase()}</span>
</header>
<main class="auth-layout">
  <section class="auth-card" aria-labelledby="auth-title" data-design="D08 D03">
    <div class="auth-brand"><span class="logo" aria-hidden="true">${BRAND.logo.mark}</span><span>${BRAND.name}</span></div>
    <div class="auth-tabs" role="tablist" aria-label="Giriş veya kayıt" data-design="D09">
      <button class="auth-tab ui-btn focus-ring" id="auth-mode-login" role="tab" type="button" aria-selected="true">${loginTitle}</button>
      <button class="auth-tab ui-btn focus-ring" id="auth-mode-register" role="tab" type="button" aria-selected="false">${t(locale, "page.login.register")}</button>
    </div>
    <h1 id="auth-title">${loginTitle}</h1>
    <p class="subtitle" id="auth-subtitle">Mimariyi kur, paketi üret. Oturumun çerezle açılır.</p>
    <div class="form-error" id="auth-error" role="alert" hidden></div>
    <form id="auth-form" novalidate>
      <div class="field">
        <label for="auth-email">E-posta</label>
        <input class="input ui-input focus-ring" id="auth-email" data-design="D09" name="email" type="email" autocomplete="email" inputmode="email" placeholder="ornek@site.com" aria-describedby="auth-error auth-email-hint" required>
        <p class="hint" id="auth-email-hint">Hesabına bağlı e-posta adresi.</p>
      </div>
      <div class="field">
        <label for="auth-password">Parola</label>
        <input class="input ui-input focus-ring" id="auth-password" data-design="D09" name="password" type="password" autocomplete="current-password" minlength="8" aria-describedby="auth-error auth-password-hint" required>
        <p class="hint" id="auth-password-hint">Kayıtta en az 8 karakter kullan.</p>
      </div>
      <div class="form-error" id="auth-error-detail" hidden>
        <span class="sr-only">Hata kodu: </span><span class="mono" id="auth-error-code"></span>
      </div>
      <button class="btn btn-primary btn-shine auth-submit ui-btn focus-ring" id="auth-submit" type="submit" data-design="D07">${loginTitle}</button>
    </form>
    <p class="auth-switch"><span id="auth-switch-text">Hesabın yok mu?</span> <button id="auth-switch-button" type="button" class="ui-btn focus-ring">Kayıt ol</button></p>
    <p class="auth-note">Yerel modda giriş yoktur; bu ekran atlanır ve doğrudan workspace listesi açılır. Oturum çerezi HttpOnly ve SameSite=Lax ile ayarlanır.</p>
  </section>
</main>
<div class="toast" id="toast" role="status" aria-live="polite" hidden></div>
<script>
(function () {
  "use strict";
  var APP = {
    byId: function (id) { return document.getElementById(id); },
    redirect: function (path) { try { window.location.assign(path); } catch (error) { window.location.href = path; } }
  };
${AUTH_SCRIPT}
})();
</script>
</body>
</html>`;
}

export function renderAuthPage(locale: Locale = "tr"): string {
  return renderAuth(locale);
}

export const AUTH_PAGE = renderAuthPage("tr");
