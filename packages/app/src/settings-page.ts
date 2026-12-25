import { localeNames, t, type Locale } from "@architect-studio/core";

import { appPage, localizeHtml } from "./ui-shell";

const SETTINGS_BODY = `
<div class="sr-only" aria-hidden="true" data-design="D01 D02 D03 D04 D05 D06 D07 D08 D09 D10 D11 D12 D14 D23 D29 D30"></div>
<div class="page-head">
  <div>
    <p class="label" data-i18n="page.settings.account">Hesap</p>
    <h1 data-i18n="page.settings.title">Ayarlar</h1>
    <p>Profilini, API anahtarlarını ve açık oturumlarını yönet. Tehlikeli işlemler onay ister.</p>
  </div>
  <div class="page-actions">
    <a class="btn btn-secondary focus-ring" href="/hesap/plan">Plan ve kota</a>
  </div>
</div>

<div class="banner" id="settings-banner" role="alert" hidden>
  <div class="banner-body"><span class="banner-text"></span><span class="banner-code" id="settings-banner-code"></span></div>
  <button class="btn btn-secondary btn-sm ui-btn focus-ring" id="settings-retry" type="button" data-i18n="common.retry">Yeniden dene</button>
</div>

<div class="stack-lg">
  <section class="panel" id="language-section" aria-labelledby="language-title">
    <div class="row-between" style="margin-bottom:var(--space-3)">
      <div>
        <h2 id="language-title" style="margin:0" data-i18n="settings.language">Dil</h2>
        <p class="hint" style="margin:var(--space-0) 0 0" data-i18n="settings.languageHint">Arayüz, sayfa başlıkları ve üretilen belgeler bu dili kullanır.</p>
      </div>
    </div>
    <div class="field" style="margin:0;max-width:320px">
      <label for="language-select" data-i18n="settings.languageLabel">Arayüz dili</label>
      <select class="input focus-ring" id="language-select">__LANGUAGE_OPTIONS__</select>
    </div>
    <p class="hint" id="language-note" role="status" aria-live="polite"></p>
  </section>

  <section class="panel" id="profile-section" aria-labelledby="profile-title">
    <div class="row-between" style="margin-bottom:var(--space-3)">
      <div>
        <h2 id="profile-title" style="margin:0" data-i18n="page.settings.profile">Profil</h2>
        <p class="hint" style="margin:var(--space-0) 0 0">Girişte ve bildirimlerde kullanılan ad ve e-posta.</p>
      </div>
      <span class="badge" id="profile-plan">plan</span>
    </div>
    <div class="skeleton" id="profile-loading" aria-hidden="true"><span></span><span></span><span></span></div>
    <form id="profile-form" hidden novalidate>
      <p class="form-error" id="profile-error" role="alert" hidden></p>
      <div class="grid-form" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:var(--space-3)">
        <div class="field">
          <label for="profile-name">Görünen ad</label>
          <input class="input ui-input focus-ring" id="profile-name" name="name" type="text" maxlength="80" autocomplete="name" aria-describedby="profile-error">
        </div>
        <div class="field">
          <label for="profile-email">E-posta</label>
          <input class="input ui-input focus-ring" id="profile-email" name="email" type="email" autocomplete="email" aria-describedby="profile-error">
        </div>
      </div>
      <div class="row-between" style="margin-top:4px">
        <p class="hint" style="margin:0">E-posta küçük harfe çevrilir; başka hesapta kullanılıyorsa kayıt reddedilir.</p>
        <button class="btn btn-primary ui-btn focus-ring" id="profile-save" type="submit">Kaydet</button>
      </div>
    </form>
  </section>

  <section class="panel" id="keys-section" aria-labelledby="keys-title">
    <div class="row-between" style="margin-bottom:var(--space-3)">
      <div>
        <h2 id="keys-title" style="margin:0" data-i18n="page.settings.keys">API anahtarları</h2>
        <p class="hint" style="margin:var(--space-0) 0 0">Düz anahtar yalnız oluşturma anında bir kez gösterilir; sunucu yalnızca ön eki saklar.</p>
      </div>
    </div>
    <form id="key-form" class="row" style="align-items:flex-end;margin-bottom:var(--space-3)" novalidate>
      <div class="field" style="margin:0;flex:1 1 220px">
        <label for="key-name">Anahtar adı</label>
        <input class="input ui-input focus-ring" id="key-name" type="text" maxlength="80" placeholder="örn. CI token" autocomplete="off">
      </div>
      <button class="btn btn-primary ui-btn focus-ring" id="key-create" type="submit">Anahtar oluştur</button>
    </form>
    <p class="form-error" id="key-form-error" role="alert" hidden></p>
    <div class="skeleton" id="keys-loading" aria-hidden="true"><span></span><span></span><span></span></div>
    <div class="empty-state" id="keys-empty" hidden>
      <h2>Anahtar yok</h2>
      <p>İlk API anahtarını oluştur; düz token yalnızca bir kez gösterilir.</p>
      <button class="btn btn-secondary ui-btn focus-ring" id="empty-key-create" type="button">Anahtar oluştur</button>
    </div>
    <div class="stack" id="keys-list" hidden></div>
  </section>

  <section class="panel" id="sessions-section" aria-labelledby="sessions-title">
    <div class="row-between" style="margin-bottom:var(--space-3)">
      <div>
        <h2 id="sessions-title" style="margin:0" data-i18n="page.settings.sessions">Oturumlar</h2>
        <p class="hint" style="margin:var(--space-0) 0 0">Bu cihazda açık oturumları gör; tek oturumu ya da diğer tüm oturumları sonlandır.</p>
      </div>
      <button class="btn btn-danger ui-btn focus-ring" id="revoke-others" type="button">Diğer oturumları sonlandır</button>
    </div>
    <p class="hint" id="revoke-others-reason" hidden style="margin:-6px 0 12px">Başka etkin oturum yok.</p>
    <div class="skeleton" id="sessions-loading" aria-hidden="true"><span></span><span></span><span></span></div>
    <div class="empty-state" id="sessions-empty" hidden>
      <h2>Oturum bilgisi yok</h2>
      <p>Bu hesap için listelenecek oturum bulunamadı.</p>
    </div>
    <div class="stack" id="sessions-list" hidden></div>
  </section>
</div>

<div class="modal-backdrop" id="token-dialog" hidden>
  <div class="dialog wide" role="dialog" aria-modal="true" aria-labelledby="token-title" aria-describedby="token-warning">
    <h2 id="token-title">Yeni API anahtarı</h2>
    <p id="token-warning">Bu anahtarı şimdi kopyala. Bir daha gösterilmez; listede yalnızca ön eki kalır.</p>
    <div class="token-box">
      <span class="badge good">Oluşturuldu</span>
      <div class="token-value" id="token-value" aria-label="API anahtarı"></div>
    </div>
    <div class="dialog-actions">
      <button class="btn btn-secondary ui-btn focus-ring" id="token-done" type="button">Kopyaladım, kapat</button>
      <button class="btn btn-primary ui-btn focus-ring" id="copy-token" type="button">Kopyala</button>
    </div>
  </div>
</div>
`;

const SETTINGS_SCRIPT = `
  var token = null;
  var languageSelect = APP.byId("language-select");
  var languageNote = APP.byId("language-note");

  function renderLanguage(locale) {
    if (!languageSelect || !locale) return;
    for (var i = 0; i < languageSelect.options.length; i += 1) {
      if (languageSelect.options[i].value === locale) languageSelect.selectedIndex = i;
    }
  }

  if (languageSelect) {
    languageSelect.addEventListener("change", function () {
      var next = languageSelect.value;
      languageSelect.disabled = true;
      APP.request("PATCH", "/api/settings/profile", { locale: next }).then(function (result) {
        languageSelect.disabled = false;
        if (APP.handleUnauthorized(result)) return;
        if (!result.ok) {
          APP.setBanner(banner, APP.errorText(result), APP.errorCode(result), "danger");
          return;
        }
        var saved = (result.data && result.data.profile && result.data.profile.locale) || next;
        document.documentElement.lang = saved;
        if (languageNote) languageNote.textContent = APP.t("settings.languageSaved");
        APP.request("GET", "/api/i18n?locale=" + encodeURIComponent(saved)).then(function (catalog) {
          if (catalog.ok && catalog.data && catalog.data.messages && window.__MESSAGES__) {
            window.__MESSAGES__ = catalog.data.messages;
            APP.setMessages(catalog.data.messages);
            APP.applyI18n();
            if (languageNote) languageNote.textContent = APP.t("settings.languageSaved");
          }
        }).catch(function () { return null; });
      }).catch(function () {
        languageSelect.disabled = false;
        APP.setBanner(banner, APP.t("common.networkError"), "network_error", "danger");
      });
    });
  }

  var banner = APP.byId("settings-banner");
  var profileLoading = APP.byId("profile-loading");
  var profileForm = APP.byId("profile-form");
  var profileName = APP.byId("profile-name");
  var profileEmail = APP.byId("profile-email");
  var profilePlan = APP.byId("profile-plan");
  var profileError = APP.byId("profile-error");
  var profileSave = APP.byId("profile-save");

  var keyForm = APP.byId("key-form");
  var keyName = APP.byId("key-name");
  var keyCreate = APP.byId("key-create");
  var keyFormError = APP.byId("key-form-error");
  var keysLoading = APP.byId("keys-loading");
  var keysEmpty = APP.byId("keys-empty");
  var keysList = APP.byId("keys-list");

  var sessionsLoading = APP.byId("sessions-loading");
  var sessionsEmpty = APP.byId("sessions-empty");
  var sessionsList = APP.byId("sessions-list");
  var revokeOthers = APP.byId("revoke-others");
  var revokeOthersReason = APP.byId("revoke-others-reason");

  var tokenDialog = APP.byId("token-dialog");
  var tokenValue = APP.byId("token-value");
  var tokenDone = APP.byId("token-done");
  var copyToken = APP.byId("copy-token");

  function showProfileError(message, code) {
    profileError.hidden = false;
    profileError.textContent = message + (code ? " · " + code : "");
  }

  function renderProfile(result) {
    profileLoading.hidden = true;
    profileForm.hidden = false;
    if (!result.ok) {
      showProfileError(APP.errorText(result), APP.errorCode(result));
      return;
    }
    var profile = (result.data && result.data.profile) || {};
    profileName.value = profile.name || "";
    profileEmail.value = profile.email || "";
    profilePlan.textContent = profile.plan || "—";
    renderLanguage(profile.locale || APP.locale);
  }

  function renderKeys(result) {
    keysLoading.hidden = true;
    if (!result.ok) {
      keysEmpty.hidden = true;
      keysList.hidden = true;
      APP.setBanner(banner, APP.errorText(result), APP.errorCode(result), "danger");
      return;
    }
    var keys = (result.data && result.data.keys) || [];
    keysList.textContent = "";
    if (keys.length === 0) {
      keysEmpty.hidden = false;
      keysList.hidden = true;
      return;
    }
    keysEmpty.hidden = true;
    keysList.hidden = false;
    keys.forEach(function (item) {
      var row = document.createElement("div");
      row.className = "card key-row";
      row.setAttribute("data-key-id", item.id);
      row.style.padding = "12px 14px";
      row.style.display = "flex";
      row.style.alignItems = "center";
      row.style.justifyContent = "space-between";
      row.style.gap = "12px";
      row.style.flexWrap = "wrap";

      var info = document.createElement("div");
      info.style.minWidth = "0";
      var top = document.createElement("div");
      top.className = "row";
      top.style.gap = "8px";
      var name = document.createElement("strong");
      name.className = "key-name";
      name.textContent = item.name || "Adsız anahtar";
      var prefix = document.createElement("span");
      prefix.className = "badge neutral mono key-prefix";
      var shown = String(item.prefix || "");
      prefix.textContent = /…$|\\.\\.\\.$/.test(shown) ? shown : shown + "…";
      top.appendChild(name);
      top.appendChild(prefix);
      if (item.revokedAt) {
        var revoked = document.createElement("span");
        revoked.className = "badge bad key-revoked";
        revoked.textContent = "İptal edildi";
        top.appendChild(revoked);
      }
      var meta = document.createElement("p");
      meta.className = "hint key-meta";
      meta.style.margin = "4px 0 0";
      meta.textContent = "Oluşturuldu " + APP.formatDate(item.createdAt) + " · son kullanım " + (item.lastUsedAt ? APP.formatDate(item.lastUsedAt, true) : "hiç kullanılmadı");
      info.appendChild(top);
      info.appendChild(meta);
      row.appendChild(info);

      if (!item.revokedAt) {
        var revoke = document.createElement("button");
        revoke.type = "button";
        revoke.className = "btn btn-danger btn-sm revoke-key";
        revoke.setAttribute("data-id", item.id);
        revoke.textContent = "İptal et";
        row.appendChild(revoke);
      }
      keysList.appendChild(row);
    });
  }

  function renderSessions(result) {
    sessionsLoading.hidden = true;
    if (!result.ok) {
      sessionsEmpty.hidden = true;
      sessionsList.hidden = true;
      revokeOthers.disabled = true;
      revokeOthersReason.hidden = false;
      revokeOthersReason.textContent = "Oturumlar yüklenemedi.";
      APP.setBanner(banner, APP.errorText(result), APP.errorCode(result), "danger");
      return;
    }
    var sessions = (result.data && result.data.sessions) || [];
    sessionsList.textContent = "";
    if (sessions.length === 0) {
      sessionsEmpty.hidden = false;
      sessionsList.hidden = true;
      revokeOthers.disabled = true;
      revokeOthersReason.hidden = false;
      revokeOthersReason.textContent = "Başka etkin oturum yok.";
      return;
    }
    sessionsEmpty.hidden = true;
    sessionsList.hidden = false;
    var now = Date.now();
    var activeOthers = 0;
    sessions.forEach(function (item) {
      var expired = item.expiresAt ? Date.parse(item.expiresAt) <= now : false;
      var active = !item.revokedAt && !expired;
      if (active && !item.current) activeOthers += 1;

      var row = document.createElement("div");
      row.className = "card session-row";
      row.setAttribute("data-session-id", item.id);
      row.setAttribute("data-current", item.current ? "true" : "false");
      row.style.padding = "12px 14px";
      row.style.display = "flex";
      row.style.alignItems = "center";
      row.style.justifyContent = "space-between";
      row.style.gap = "12px";
      row.style.flexWrap = "wrap";

      var info = document.createElement("div");
      info.style.minWidth = "0";
      var top = document.createElement("div");
      top.className = "row";
      top.style.gap = "8px";
      var name = document.createElement("strong");
      name.className = "session-name";
      name.textContent = item.current ? "Bu cihaz" : "Oturum " + String(item.id).slice(0, 8);
      top.appendChild(name);
      if (item.current) {
        var currentBadge = document.createElement("span");
        currentBadge.className = "badge";
        currentBadge.textContent = "Geçerli oturum";
        top.appendChild(currentBadge);
      }
      var status = document.createElement("span");
      if (item.revokedAt) {
        status.className = "badge bad session-status";
        status.textContent = "Sonlandırıldı";
      } else if (expired) {
        status.className = "badge warn session-status";
        status.textContent = "Süresi doldu";
      } else {
        status.className = "badge good session-status";
        status.textContent = "Etkin";
      }
      top.appendChild(status);

      var meta = document.createElement("p");
      meta.className = "hint";
      meta.style.margin = "4px 0 0";
      meta.textContent = "Oluşturuldu " + APP.formatDate(item.createdAt, true) + " · bitiş " + APP.formatDate(item.expiresAt, true);
      info.appendChild(top);
      info.appendChild(meta);
      row.appendChild(info);

      if (active) {
        var button = document.createElement("button");
        button.type = "button";
        button.className = "btn btn-danger btn-sm revoke-session";
        button.setAttribute("data-id", item.id);
        button.setAttribute("data-current", item.current ? "true" : "false");
        button.textContent = item.current ? "Bu oturumu kapat" : "Sonlandır";
        row.appendChild(button);
      }
      sessionsList.appendChild(row);
    });
    revokeOthers.disabled = activeOthers === 0;
    revokeOthersReason.hidden = activeOthers !== 0;
    revokeOthersReason.textContent = activeOthers === 0 ? "Başka etkin oturum yok." : "";
  }

  function load() {
    APP.hideBanner(banner);
    profileLoading.hidden = false;
    profileForm.hidden = true;
    profileError.hidden = true;
    keysLoading.hidden = false;
    keysEmpty.hidden = true;
    keysList.hidden = true;
    sessionsLoading.hidden = false;
    sessionsEmpty.hidden = true;
    sessionsList.hidden = true;
    APP.loadMe().then(function (me) {
      if (APP.handleUnauthorized(me)) return null;
      return Promise.all([
        APP.request("GET", "/api/settings/profile"),
        APP.request("GET", "/api/keys"),
        APP.request("GET", "/api/settings/sessions")
      ]).then(function (results) {
        if (results.some(function (result) { return APP.handleUnauthorized(result); })) return;
        renderProfile(results[0]);
        renderKeys(results[1]);
        renderSessions(results[2]);
      });
    }).catch(function () {
      profileLoading.hidden = true;
      keysLoading.hidden = true;
      sessionsLoading.hidden = true;
      APP.setBanner(banner, "Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "network_error", "danger");
    });
  }

  function loadKeys() {
    return APP.request("GET", "/api/keys").then(function (result) {
      if (APP.handleUnauthorized(result)) return;
      renderKeys(result);
    });
  }

  function loadSessions() {
    return APP.request("GET", "/api/settings/sessions").then(function (result) {
      if (APP.handleUnauthorized(result)) return;
      renderSessions(result);
    });
  }

  function closeTokenDialog() {
    tokenDialog.hidden = true;
    tokenValue.textContent = "";
    token = null;
    keyName.focus();
  }

  function copyCurrentToken() {
    if (!token) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(token).then(function () {
        APP.showToast("Kopyalandı.", "success");
      }).catch(function () {
        APP.showToast("Kopyalanamadı; anahtarı elle seçip kopyala.", "error");
      });
      return;
    }
    APP.showToast("Panoya erişim yok; anahtarı elle seçip kopyala.", "error");
  }

  profileForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (profileSave.disabled) return;
    profileError.hidden = true;
    profileName.removeAttribute("aria-invalid");
    profileEmail.removeAttribute("aria-invalid");
    var name = profileName.value.trim();
    var email = profileEmail.value.trim();
    if (name.length > 80) {
      profileName.setAttribute("aria-invalid", "true");
      showProfileError("Ad 1 ile 80 karakter arasında olmalı.", "invalid_profile");
      profileName.focus();
      return;
    }
    if (!email) {
      profileEmail.setAttribute("aria-invalid", "true");
      showProfileError("Geçerli bir e-posta adresi gir.", "invalid_email");
      profileEmail.focus();
      return;
    }
    profileSave.disabled = true;
    profileSave.textContent = "Kaydediliyor…";
    APP.request("PATCH", "/api/settings/profile", { name: name ? name : null, email: email }).then(function (result) {
      profileSave.disabled = false;
      profileSave.textContent = "Kaydet";
      if (APP.handleUnauthorized(result)) return;
      if (!result.ok) {
        if (result.status === 409 || APP.errorCode(result) === "invalid_email") profileEmail.setAttribute("aria-invalid", "true");
        showProfileError(APP.errorText(result), APP.errorCode(result));
        return;
      }
      var profile = (result.data && result.data.profile) || {};
      profileName.value = profile.name || "";
      profileEmail.value = profile.email || "";
      profilePlan.textContent = profile.plan || profilePlan.textContent;
      APP.showToast("Profil güncellendi.", "success");
    }).catch(function () {
      profileSave.disabled = false;
      profileSave.textContent = "Kaydet";
      showProfileError("Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "network_error");
    });
  });

  keyForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (keyCreate.disabled) return;
    keyFormError.hidden = true;
    var name = keyName.value.trim();
    if (name.length > 80) {
      keyFormError.hidden = false;
      keyFormError.textContent = "Anahtar adı en fazla 80 karakter olabilir.";
      keyName.focus();
      return;
    }
    keyCreate.disabled = true;
    keyCreate.textContent = "Oluşturuluyor…";
    APP.request("POST", "/api/keys", { name: name }).then(function (result) {
      keyCreate.disabled = false;
      keyCreate.textContent = "Anahtar oluştur";
      if (APP.handleUnauthorized(result)) return;
      if (!result.ok) {
        keyFormError.hidden = false;
        keyFormError.textContent = APP.errorText(result) + " · " + APP.errorCode(result);
        return;
      }
      token = result.data && result.data.token ? String(result.data.token) : "";
      tokenValue.textContent = token;
      tokenDialog.hidden = false;
      keyName.value = "";
      if (copyToken.focus) copyToken.focus();
      APP.showToast("API anahtarı oluşturuldu.", "success");
      loadKeys();
    }).catch(function () {
      keyCreate.disabled = false;
      keyCreate.textContent = "Anahtar oluştur";
      keyFormError.hidden = false;
      keyFormError.textContent = "Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.";
    });
  });

  APP.byId("empty-key-create").addEventListener("click", function () { keyName.focus(); });
  copyToken.addEventListener("click", copyCurrentToken);
  tokenDone.addEventListener("click", closeTokenDialog);
  tokenDialog.addEventListener("keydown", function (event) {
    if (event.key === "Escape") { event.preventDefault(); closeTokenDialog(); }
  });

  keysList.addEventListener("click", function (event) {
    var button = event.target.closest ? event.target.closest(".revoke-key") : null;
    if (!button) return;
    var id = button.getAttribute("data-id");
    var name = "";
    var row = button.closest(".key-row");
    var nameEl = row ? row.querySelector(".key-name") : null;
    if (nameEl) name = nameEl.textContent || "";
    APP.confirmAction({
      title: "API anahtarı iptal edilsin mi?",
      message: '"' + (name || "API anahtarı") + '" artık isteklerde çalışmayacak. Bu işlem geri alınamaz.',
      confirmLabel: "İptal et"
    }).then(function (confirmed) {
      if (!confirmed) return;
      button.disabled = true;
      APP.request("DELETE", "/api/keys/" + encodeURIComponent(id)).then(function (result) {
        if (APP.handleUnauthorized(result)) return;
        if (!result.ok) {
          button.disabled = false;
          APP.showToast(APP.errorText(result), "error");
          return;
        }
        APP.showToast("API anahtarı iptal edildi.", "success");
        loadKeys();
      }).catch(function () {
        button.disabled = false;
        APP.showToast("Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "error");
      });
    });
  });

  sessionsList.addEventListener("click", function (event) {
    var button = event.target.closest ? event.target.closest(".revoke-session") : null;
    if (!button) return;
    var id = button.getAttribute("data-id");
    var isCurrent = button.getAttribute("data-current") === "true";
    APP.confirmAction({
      title: isCurrent ? "Bu oturum kapatılsın mı?" : "Oturum sonlandırılsın mı?",
      message: isCurrent
        ? "Bu cihazdaki oturum kapanacak ve giriş sayfasına dönülecek."
        : "Bu oturum kapatılacak; cihaz bir sonraki istekte yeniden giriş yapmalı.",
      confirmLabel: "Sonlandır"
    }).then(function (confirmed) {
      if (!confirmed) return;
      button.disabled = true;
      APP.request("DELETE", "/api/settings/sessions/" + encodeURIComponent(id)).then(function (result) {
        if (APP.handleUnauthorized(result)) return;
        if (!result.ok) {
          button.disabled = false;
          APP.showToast(APP.errorText(result), "error");
          return;
        }
        if (isCurrent) {
          APP.redirect("/giris");
          return;
        }
        APP.showToast("Oturum sonlandırıldı.", "success");
        loadSessions();
      }).catch(function () {
        button.disabled = false;
        APP.showToast("Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "error");
      });
    });
  });

  revokeOthers.addEventListener("click", function () {
    if (revokeOthers.disabled) return;
    APP.confirmAction({
      title: "Diğer oturumlar sonlandırılsın mı?",
      message: "Bu cihaz dışındaki tüm etkin oturumlar kapanacak. Bu işlem geri alınamaz.",
      confirmLabel: "Hepsini sonlandır"
    }).then(function (confirmed) {
      if (!confirmed) return;
      revokeOthers.disabled = true;
      APP.request("POST", "/api/settings/sessions/revoke-others", {}).then(function (result) {
        if (APP.handleUnauthorized(result)) return;
        if (!result.ok) {
          revokeOthers.disabled = false;
          APP.setBanner(banner, APP.errorText(result), APP.errorCode(result), "danger");
          return;
        }
        var count = result.data && typeof result.data.revoked === "number" ? result.data.revoked : 0;
        APP.showToast(count + " oturum sonlandırıldı.", "success");
        loadSessions();
      }).catch(function () {
        revokeOthers.disabled = false;
        APP.setBanner(banner, "Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "network_error", "danger");
      });
    });
  });

  APP.byId("settings-retry").addEventListener("click", load);
  load();
`;

function languageOptions(locale: Locale): string {
  return localeNames()
    .map(
      (item) =>
        `<option value="${item.id}"${item.id === locale ? " selected" : ""}>${item.label}</option>`,
    )
    .join("");
}

export function renderSettingsPage(locale: Locale = "tr"): string {
  const body = localizeHtml(SETTINGS_BODY.replace("__LANGUAGE_OPTIONS__", languageOptions(locale)), locale);
  return appPage({
    title: t(locale, "page.settings.title"),
    active: "settings",
    description: "Architect Studio profile, API keys and sessions.",
    body,
    script: SETTINGS_SCRIPT,
    locale,
    design: ["D01", "D02", "D03", "D04", "D05", "D06", "D07", "D08", "D09", "D10", "D11", "D12", "D14", "D23", "D29", "D30"],
  });
}

export const SETTINGS_PAGE = renderSettingsPage("tr");
