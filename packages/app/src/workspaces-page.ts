import { t, type Locale } from "@architect-studio/core";

import { appPage, localizeHtml } from "./ui-shell";

const WORKSPACES_BODY = `
<div class="page-head">
  <div>
    <p class="label">Çalışma alanı</p>
    <h1 data-i18n="page.workspaces.title">Workspace'ler</h1>
    <p>Projelerini kartlarda gör, yeni bir mimari aç, adını değiştir ya da sil.</p>
  </div>
  <div class="page-actions">
    <a class="btn btn-secondary" href="/hesap/plan">Plan ve kota</a>
    <button class="btn btn-primary" id="new-workspace" type="button">Yeni workspace</button>
  </div>
</div>

<div class="banner" id="workspace-banner" role="alert" hidden>
  <div class="banner-body"><span class="banner-text"></span><span class="banner-code" id="workspace-banner-code"></span></div>
  <button class="btn btn-secondary btn-sm" id="workspace-retry" type="button" data-i18n="common.retry">Yeniden dene</button>
</div>
<div class="banner warn" id="mode-banner" role="status" hidden>
  <div class="banner-body"><span class="banner-text">Bu sunucuda geçmiş kalıcı değil (mode: memory). Kayıt yine de revizyon olarak gönderilir.</span></div>
</div>

<div class="row-between" style="margin-bottom:16px">
  <div class="field" style="margin:0;flex:1 1 240px;max-width:420px">
    <label for="workspace-search">Workspace ara</label>
    <input class="input" id="workspace-search" type="search" placeholder="Ad ile ara…" autocomplete="off">
  </div>
  <span class="muted" id="workspace-count" aria-live="polite">yükleniyor…</span>
</div>

<div class="grid-cards" id="workspace-loading" aria-hidden="true">
  <div class="card skeleton-card"><div class="skeleton"><span></span><span></span><span></span></div></div>
  <div class="card skeleton-card"><div class="skeleton"><span></span><span></span><span></span></div></div>
  <div class="card skeleton-card"><div class="skeleton"><span></span><span></span><span></span></div></div>
</div>

<div class="grid-cards" id="workspace-grid" hidden></div>

<section class="empty-state" id="workspace-empty" hidden>
  <span class="badge neutral">Boş hesap</span>
  <h2>Henüz proje yok</h2>
  <p>İlk workspace'ini oluştur; tuval boş başlar ve ilk düğümü paletten eklersin.</p>
  <button class="btn btn-primary" id="empty-new-workspace" type="button">Yeni workspace</button>
</section>

<section class="empty-state" id="workspace-no-results" hidden>
  <h2>Eşleşen workspace yok</h2>
  <p>Arama sözcüğünü değiştir ya da tüm projeleri görmek için aramayı temizle.</p>
  <button class="btn btn-secondary" id="clear-search" type="button">Aramayı temizle</button>
</section>

<div class="modal-backdrop" id="workspace-dialog" hidden>
  <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="workspace-dialog-title">
    <h2 id="workspace-dialog-title">Yeni workspace</h2>
    <p id="workspace-dialog-text">Projeye kısa ve anlaşılır bir ad ver.</p>
    <form id="workspace-form" novalidate>
      <div class="field">
        <label for="workspace-name">Workspace adı</label>
        <input class="input" id="workspace-name" type="text" maxlength="80" autocomplete="off" aria-describedby="workspace-form-error workspace-name-hint" required>
        <p class="hint" id="workspace-name-hint">1 ile 80 karakter arasında.</p>
      </div>
      <p class="form-error" id="workspace-form-error" role="alert" hidden></p>
      <div class="dialog-actions">
        <button class="btn btn-secondary" id="workspace-cancel" type="button">Vazgeç</button>
        <button class="btn btn-primary" id="workspace-submit" type="submit">Oluştur</button>
      </div>
    </form>
  </div>
</div>
`;

const WORKSPACES_SCRIPT = `
  var workspaces = [];
  var editingId = null;
  var saving = false;
  var loading = false;

  var grid = APP.byId("workspace-grid");
  var loadingEl = APP.byId("workspace-loading");
  var emptyEl = APP.byId("workspace-empty");
  var noResultsEl = APP.byId("workspace-no-results");
  var banner = APP.byId("workspace-banner");
  var modeBanner = APP.byId("mode-banner");
  var countEl = APP.byId("workspace-count");
  var search = APP.byId("workspace-search");
  var dialog = APP.byId("workspace-dialog");
  var form = APP.byId("workspace-form");
  var nameInput = APP.byId("workspace-name");
  var formError = APP.byId("workspace-form-error");
  var submit = APP.byId("workspace-submit");
  var dialogTitle = APP.byId("workspace-dialog-title");
  var dialogText = APP.byId("workspace-dialog-text");

  function showSkeleton() {
    loadingEl.hidden = false;
    grid.hidden = true;
    emptyEl.hidden = true;
    noResultsEl.hidden = true;
  }

  function render() {
    loadingEl.hidden = true;
    var term = search.value.trim().toLocaleLowerCase("tr-TR");
    var visible = workspaces.filter(function (item) {
      return !term || String(item.name || "").toLocaleLowerCase("tr-TR").indexOf(term) !== -1;
    });
    countEl.textContent = term
      ? visible.length + " / " + workspaces.length + " workspace"
      : workspaces.length + " workspace";
    grid.textContent = "";
    if (workspaces.length === 0) {
      grid.hidden = true;
      noResultsEl.hidden = true;
      emptyEl.hidden = false;
      return;
    }
    emptyEl.hidden = true;
    if (visible.length === 0) {
      grid.hidden = true;
      noResultsEl.hidden = false;
      return;
    }
    noResultsEl.hidden = true;
    grid.hidden = false;
    visible.forEach(function (item) {
      var card = document.createElement("article");
      card.className = "card card-interactive workspace-card";
      card.setAttribute("data-workspace-id", item.id);

      var top = document.createElement("div");
      top.className = "row-between";
      top.style.marginBottom = "10px";
      var headingWrap = document.createElement("div");
      headingWrap.style.display = "flex";
      headingWrap.style.alignItems = "center";
      headingWrap.style.gap = "8px";
      headingWrap.style.minWidth = "0";
      var dot = document.createElement("span");
      dot.className = "dot good";
      dot.setAttribute("aria-hidden", "true");
      var h3 = document.createElement("h3");
      h3.className = "workspace-name";
      h3.style.margin = "0";
      h3.style.overflow = "hidden";
      h3.style.textOverflow = "ellipsis";
      h3.style.whiteSpace = "nowrap";
      h3.textContent = item.name;
      headingWrap.appendChild(dot);
      headingWrap.appendChild(h3);
      var badge = document.createElement("span");
      badge.className = "badge neutral";
      badge.textContent = item.revisionCount + " revizyon";
      top.appendChild(headingWrap);
      top.appendChild(badge);

      var meta = document.createElement("p");
      meta.className = "muted workspace-meta";
      meta.style.margin = "0 0 16px";
      meta.style.fontSize = "11px";
      meta.textContent = "Oluşturuldu " + APP.formatDate(item.createdAt);

      var actions = document.createElement("div");
      actions.className = "row";
      var open = document.createElement("a");
      open.className = "btn btn-primary btn-sm";
      open.href = "/workspace/" + encodeURIComponent(item.id);
      open.textContent = "Aç";
      var rename = document.createElement("button");
      rename.type = "button";
      rename.className = "btn btn-secondary btn-sm rename-workspace";
      rename.setAttribute("data-id", item.id);
      rename.textContent = "Yeniden adlandır";
      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "btn btn-danger btn-sm delete-workspace";
      remove.setAttribute("data-id", item.id);
      remove.textContent = "Sil";
      actions.appendChild(open);
      actions.appendChild(rename);
      actions.appendChild(remove);

      card.appendChild(top);
      card.appendChild(meta);
      card.appendChild(actions);
      grid.appendChild(card);
    });
  }

  function load() {
    if (loading) return;
    loading = true;
    APP.hideBanner(banner);
    showSkeleton();
    countEl.textContent = "yükleniyor…";
    APP.loadMe().then(function (me) {
      if (APP.handleUnauthorized(me)) { loading = false; return null; }
      return APP.request("GET", "/api/workspaces").then(function (result) {
        loading = false;
        if (APP.handleUnauthorized(result)) return;
        if (!result.ok) {
          loadingEl.hidden = true;
          APP.setBanner(banner, APP.errorText(result), APP.errorCode(result), "danger");
          countEl.textContent = "—";
          return;
        }
        var data = result.data || {};
        workspaces = Array.isArray(data.workspaces) ? data.workspaces : [];
        if (data.mode === "memory") modeBanner.hidden = false;
        else modeBanner.hidden = true;
        render();
      });
    }).catch(function () {
      loading = false;
      loadingEl.hidden = true;
      countEl.textContent = "—";
      APP.setBanner(banner, "Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "network_error", "danger");
    });
  }

  function openDialog(item) {
    editingId = item ? item.id : null;
    form.reset();
    formError.hidden = true;
    nameInput.removeAttribute("aria-invalid");
    dialogTitle.textContent = item ? "Workspace'i yeniden adlandır" : "Yeni workspace";
    dialogText.textContent = item
      ? "Yeni ad 1 ile 80 karakter arasında olmalı."
      : "Projeye kısa ve anlaşılır bir ad ver.";
    submit.textContent = item ? "Kaydet" : "Oluştur";
    nameInput.value = item ? item.name : "";
    dialog.hidden = false;
    nameInput.focus();
  }

  function closeDialog() {
    if (saving) return;
    dialog.hidden = true;
    editingId = null;
  }

  function submitForm() {
    if (saving) return;
    var name = nameInput.value.trim();
    formError.hidden = true;
    nameInput.removeAttribute("aria-invalid");
    if (name.length === 0 || name.length > 80) {
      formError.hidden = false;
      formError.textContent = "Ad 1 ile 80 karakter arasında olmalı.";
      nameInput.setAttribute("aria-invalid", "true");
      nameInput.focus();
      return;
    }
    saving = true;
    submit.disabled = true;
    submit.textContent = editingId ? "Kaydediliyor…" : "Oluşturuluyor…";
    var method = editingId ? "PATCH" : "POST";
    var url = editingId ? "/api/workspaces/" + encodeURIComponent(editingId) : "/api/workspaces";
    APP.request(method, url, { name: name }).then(function (result) {
      saving = false;
      submit.disabled = false;
      submit.textContent = editingId ? "Kaydet" : "Oluştur";
      if (APP.handleUnauthorized(result)) return;
      if (!result.ok) {
        formError.hidden = false;
        formError.textContent = APP.errorText(result);
        nameInput.setAttribute("aria-invalid", "true");
        return;
      }
      var wasEdit = !!editingId;
      dialog.hidden = true;
      editingId = null;
      APP.showToast(wasEdit ? "Workspace adı güncellendi." : "Workspace oluşturuldu.", "success");
      load();
    }).catch(function () {
      saving = false;
      submit.disabled = false;
      submit.textContent = editingId ? "Kaydet" : "Oluştur";
      formError.hidden = false;
      formError.textContent = "Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.";
    });
  }

  function deleteWorkspace(id) {
    var item = null;
    for (var i = 0; i < workspaces.length; i += 1) if (workspaces[i].id === id) item = workspaces[i];
    if (!item) return;
    APP.confirmAction({
      title: "Workspace silinsin mi?",
      message: '"' + item.name + '" ve tüm revizyonları silinecek. Bu işlem geri alınamaz.',
      confirmLabel: "Sil"
    }).then(function (confirmed) {
      if (!confirmed) return;
      APP.request("DELETE", "/api/workspaces/" + encodeURIComponent(id)).then(function (result) {
        if (APP.handleUnauthorized(result)) return;
        if (!result.ok) {
          APP.showToast(APP.errorText(result), "error");
          return;
        }
        APP.showToast("Workspace silindi.", "success");
        load();
      }).catch(function () {
        APP.showToast("Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "error");
      });
    });
  }

  APP.byId("new-workspace").addEventListener("click", function () { openDialog(null); });
  APP.byId("empty-new-workspace").addEventListener("click", function () { openDialog(null); });
  APP.byId("workspace-cancel").addEventListener("click", closeDialog);
  APP.byId("workspace-retry").addEventListener("click", load);
  APP.byId("clear-search").addEventListener("click", function () {
    search.value = "";
    render();
    search.focus();
  });
  search.addEventListener("input", render);
  form.addEventListener("submit", function (event) { event.preventDefault(); submitForm(); });
  dialog.addEventListener("keydown", function (event) {
    if (event.key === "Escape") { event.preventDefault(); closeDialog(); }
  });
  grid.addEventListener("click", function (event) {
    var rename = event.target.closest ? event.target.closest(".rename-workspace") : null;
    if (rename) {
      var id = rename.getAttribute("data-id");
      for (var i = 0; i < workspaces.length; i += 1) if (workspaces[i].id === id) openDialog(workspaces[i]);
      return;
    }
    var remove = event.target.closest ? event.target.closest(".delete-workspace") : null;
    if (remove) deleteWorkspace(remove.getAttribute("data-id"));
  });

  load();
`;

export function renderWorkspacesPage(locale: Locale = "tr"): string {
  return appPage({
    title: t(locale, "page.workspaces.title"),
    active: "workspaces",
    description: "Architect Studio workspace list.",
    body: localizeHtml(WORKSPACES_BODY, locale),
    script: WORKSPACES_SCRIPT,
    locale,
  });
}

export const WORKSPACES_PAGE = renderWorkspacesPage("tr");
