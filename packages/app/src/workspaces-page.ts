import { t, type Locale } from "@architect-studio/core";

import { KIND_LABELS, LIBRARY_CARDS, LIBRARY_FILTERS, NODE_TARGETS } from "./library";
import { appPage, localizeHtml } from "./ui-shell";

function escapeLibraryHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const LIBRARY_GLYPHS: Record<string, string> = { pattern: "◈", technology: "⬡", data: "▤", client: "◍" };

/** Builds the /workspace library from LIBRARY_CARDS (design D25). */
function renderLibrarySection(): string {
  const cards = LIBRARY_CARDS.map((card) => {
    const pattern = card.pattern ? ` data-pattern="${escapeLibraryHtml(card.pattern)}"` : "";
    const add = card.pattern ? "" : ` data-add="${escapeLibraryHtml(NODE_TARGETS[card.slug] ?? "service")}"`;
    const tags = card.tags.map((tag) => `<span class="badge neutral">${escapeLibraryHtml(tag)}</span>`).join("");
    return `<article class="card library-card" data-slug="${escapeLibraryHtml(card.slug)}" data-kind="${card.kind}"${pattern}${add}>
      <div class="row-between">
        <span class="card-glyph" aria-hidden="true">${LIBRARY_GLYPHS[card.kind] ?? "◈"}</span>
        <span class="badge neutral">${KIND_LABELS[card.kind]}</span>
      </div>
      <h3 class="card-title">${escapeLibraryHtml(card.name)}</h3>
      <p>${escapeLibraryHtml(card.summary)}</p>
      <div class="card-tags">${tags}</div>
      <button class="btn btn-secondary btn-sm library-open ui-btn focus-ring" type="button" data-slug="${escapeLibraryHtml(card.slug)}" aria-label="${escapeLibraryHtml(card.name)} — Detayı aç" data-design="D26">Detayı aç</button>
    </article>`;
  }).join("\n    ");
  const tabs = LIBRARY_FILTERS.map(
    (item, index) =>
      `<button class="tab ui-btn focus-ring" type="button" data-library-filter="${item.id}" aria-pressed="${index === 0 ? "true" : "false"}">${item.label}</button>`,
  ).join("");
  return `<section class="library" id="library" aria-labelledby="library-title" data-design="D25">
  <div class="section-title">
    <h2 id="library-title">Teknoloji ve mimari kütüphanesi</h2>
    <span class="hint">Kartı incele, tek tuşla tuvale ekle.</span>
  </div>
  <div class="library-filter">
    <div class="tabs library-tabs" id="library-tabs" role="group" aria-label="Kütüphane türü">${tabs}</div>
    <label class="sr-only" for="library-filter">Kütüphanede ara</label>
    <input class="input ui-input focus-ring" id="library-filter" type="search" placeholder="Ad, etiket veya özet ara…" autocomplete="off">
    <span class="badge neutral" id="library-count" aria-live="polite">${LIBRARY_CARDS.length} kart</span>
  </div>
  <div class="library-grid" id="library-grid">
    ${cards}
  </div>
  <div class="empty-state" id="library-empty" hidden>
    <span class="badge neutral">Sonuç yok</span>
    <h2>Eşleşen kart yok</h2>
    <p>Arama sözcüğünü değiştir ya da filtreyi Tümü'ne al.</p>
    <button class="btn btn-secondary ui-btn focus-ring" id="library-clear" type="button">Aramayı temizle</button>
  </div>
</section>`;
}


const WORKSPACES_BODY = `
<div class="sr-only" aria-hidden="true" data-design="D01 D02 D03 D04 D05 D06 D07 D08 D09 D10 D11 D12 D13 D14 D23 D29 D30 D38 D39 D42 D43"></div>
<div class="sr-only" aria-hidden="true" data-design="D01 D02 D03 D04 D05 D06 D07 D08 D09 D10 D11 D12 D13 D14 D23 D29 D30 D38 D39 D42 D43"></div>
<div class="page-head">
  <div>
    <p class="label">Çalışma alanı</p>
    <h1 data-i18n="page.workspaces.title">Workspace'ler</h1>
    <p>Projelerini kartlarda gör, yeni bir mimari aç, adını değiştir ya da sil.</p>
  </div>
  <div class="page-actions">
    <a class="btn btn-secondary focus-ring" href="/hesap/plan">Plan ve kota</a>
    <button class="btn btn-primary ui-btn focus-ring" id="new-workspace" type="button">Yeni workspace</button>
  </div>
</div>

<div class="tour-card" id="tour-card" data-design="D15" hidden>
  <div>
    <strong>İlk giriş turu</strong>
    <p>Üç adım: bir workspace aç, şablondan başla ya da kütüphaneden bir kartı tuvale ekle. Ctrl+K komut paletini açar.</p>
  </div>
  <button class="btn btn-secondary btn-sm ui-btn focus-ring" id="tour-close" type="button">Anladım</button>
</div>

<div class="banner" id="workspace-banner" role="alert" hidden>
  <div class="banner-body"><span class="banner-text"></span><span class="banner-code" id="workspace-banner-code"></span></div>
  <button class="btn btn-secondary btn-sm ui-btn focus-ring" id="workspace-retry" type="button" data-i18n="common.retry">Yeniden dene</button>
</div>
<div class="banner warn" id="mode-banner" role="status" hidden>
  <div class="banner-body"><span class="banner-text">Bu sunucuda geçmiş kalıcı değil (mode: memory). Kayıt yine de revizyon olarak gönderilir.</span></div>
</div>

<div class="row-between u-mb-16px">
  <div class="field u-m-0 u-flex-1-240 u-max-w-420">
    <label for="workspace-search">Workspace ara</label>
    <input class="input ui-input focus-ring" id="workspace-search" type="search" placeholder="Ad ile ara…" autocomplete="off">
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
  <button class="btn btn-primary ui-btn focus-ring" id="empty-new-workspace" type="button">Yeni workspace</button>
</section>

<section class="empty-state" id="workspace-no-results" hidden>
  <h2>Eşleşen workspace yok</h2>
  <p>Arama sözcüğünü değiştir ya da tüm projeleri görmek için aramayı temizle.</p>
  <button class="btn btn-secondary ui-btn focus-ring" id="clear-search" type="button">Aramayı temizle</button>
</section>

<section class="template-gallery" id="template-gallery" aria-labelledby="template-title" data-design="D16">
  <div class="section-title">
    <h2 id="template-title">Şablon galerisi</h2>
    <span class="hint">Seç, tuval iskeletiyle aç.</span>
  </div>
  <div class="grid-cards">
    <article class="card template-card">
      <span class="card-glyph" aria-hidden="true">◈</span>
      <span class="badge">Servis mimarisi</span>
      <h3 class="card-title">Sipariş akışı</h3>
      <p>Gateway, sipariş servisi, kuyruk ve bildirim çalışanı. Hazır bağlantılarla gelir.</p>
      <div class="page-actions">
        <button class="btn btn-secondary btn-sm ui-btn focus-ring" type="button" data-template-name="Sipariş akışı">Şablonla aç</button>
        <a class="btn btn-primary btn-sm btn-shine focus-ring" href="/canvas?pattern=queue" data-design="D28">Tuvalde aç</a>
      </div>
    </article>
    <article class="card template-card">
      <span class="card-glyph" aria-hidden="true">◇</span>
      <span class="badge">Veri katmanı</span>
      <h3 class="card-title">Önbellek ve depolama</h3>
      <p>Okuma yolu önbellekten, yazma yolu veritabanından geçen iki düğümlü iskelet.</p>
      <div class="page-actions">
        <button class="btn btn-secondary btn-sm ui-btn focus-ring" type="button" data-template-name="Önbellek ve depolama">Şablonla aç</button>
        <a class="btn btn-primary btn-sm btn-shine focus-ring" href="/canvas?pattern=cache" data-design="D28">Tuvalde aç</a>
      </div>
    </article>
    <article class="card template-card">
      <span class="card-glyph" aria-hidden="true">◉</span>
      <span class="badge">Olay akışı</span>
      <h3 class="card-title">Kuyruk ve çalışanlar</h3>
      <p>Yayıncı, kuyruk ve iki çalışan düğümü; veri akışı parçacıkları canlı görünür.</p>
      <div class="page-actions">
        <button class="btn btn-secondary btn-sm ui-btn focus-ring" type="button" data-template-name="Kuyruk ve çalışanlar">Şablonla aç</button>
        <a class="btn btn-primary btn-sm btn-shine focus-ring" href="/canvas?pattern=worker" data-design="D28">Tuvalde aç</a>
      </div>
    </article>
  </div>
</section>

__LIBRARY_SECTION__

<div class="modal-backdrop" id="library-dialog" hidden>
  <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="library-dialog-title" data-design="D26">
    <span class="badge" id="library-dialog-kind">kütüphane</span>
    <h2 id="library-dialog-title" class="u-mt-space-2">Kart</h2>
    <p id="library-dialog-text"></p>
    <ul class="detail-steps" id="library-dialog-details"></ul>
    <div class="dialog-actions">
      <button class="btn btn-secondary ui-btn focus-ring" id="library-close" type="button">Kapat</button>
      <a class="btn btn-primary btn-shine focus-ring" id="library-add" href="/canvas?add=service" data-design="D27">Tuvale ekle</a>
    </div>
  </div>
</div>

<div class="modal-backdrop" id="workspace-dialog" hidden>
  <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="workspace-dialog-title">
    <h2 id="workspace-dialog-title">Yeni workspace</h2>
    <p id="workspace-dialog-text">Projeye kısa ve anlaşılır bir ad ver.</p>
    <form id="workspace-form" novalidate>
      <div class="field">
        <label for="workspace-name">Workspace adı</label>
        <input class="input ui-input focus-ring" id="workspace-name" type="text" maxlength="80" autocomplete="off" aria-describedby="workspace-form-error workspace-name-hint" required>
        <p class="hint" id="workspace-name-hint">1 ile 80 karakter arasında.</p>
      </div>
      <p class="form-error" id="workspace-form-error" role="alert" hidden></p>
      <div class="dialog-actions">
        <button class="btn btn-secondary ui-btn focus-ring" id="workspace-cancel" type="button">Vazgeç</button>
        <button class="btn btn-primary ui-btn focus-ring" id="workspace-submit" type="submit">Oluştur</button>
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
      var h2 = document.createElement("h2");
      h2.className = "workspace-name";
      h2.style.margin = "0";
      h2.style.overflow = "hidden";
      h2.style.textOverflow = "ellipsis";
      h2.style.whiteSpace = "nowrap";
      h2.textContent = item.name;
      headingWrap.appendChild(dot);
      headingWrap.appendChild(h2);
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
    submit.setAttribute("data-state", "busy");
    submit.setAttribute("aria-busy", "true");
    var method = editingId ? "PATCH" : "POST";
    var url = editingId ? "/api/workspaces/" + encodeURIComponent(editingId) : "/api/workspaces";
    APP.request(method, url, { name: name }).then(function (result) {
      saving = false;
      submit.disabled = false;
      submit.textContent = editingId ? "Kaydet" : "Oluştur";
      submit.setAttribute("aria-busy", "false");
      if (APP.handleUnauthorized(result)) return;
      if (!result.ok) {
        submit.setAttribute("data-state", "error");
        formError.hidden = false;
        formError.textContent = APP.errorText(result);
        nameInput.setAttribute("aria-invalid", "true");
        APP.showToast(APP.errorText(result), "error", APP.errorCodeFor(result));
        return;
      }
      submit.setAttribute("data-state", "done");
      var wasEdit = !!editingId;
      dialog.hidden = true;
      editingId = null;
      APP.showToast(wasEdit ? "Workspace adı güncellendi." : "Workspace oluşturuldu.", "success");
      load();
    }).catch(function () {
      saving = false;
      submit.disabled = false;
      submit.textContent = editingId ? "Kaydet" : "Oluştur";
      submit.setAttribute("data-state", "error");
      submit.setAttribute("aria-busy", "false");
      formError.hidden = false;
      formError.textContent = "Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.";
      APP.showToast("Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "error", "E000");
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
          APP.showToast(APP.errorText(result), "error", APP.errorCodeFor(result));
          return;
        }
        APP.showToast("Workspace silindi.", "success");
        load();
      }).catch(function () {
        APP.showToast("Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "error", "E000");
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

  // İlk giriş turu (D15): bir kez gösterilir, kapatılınca hatırlanır.
  var tour = APP.byId("tour-card");
  if (tour) {
    var tourSeen = false;
    try { tourSeen = window.localStorage.getItem("architect-tour") === "1"; } catch (error) { tourSeen = false; }
    tour.hidden = tourSeen;
    var tourClose = APP.byId("tour-close");
    if (tourClose) tourClose.addEventListener("click", function () {
      tour.hidden = true;
      try { window.localStorage.setItem("architect-tour", "1"); } catch (error) { /* private mode */ }
    });
  }

  // Şablon galerisi (D16): şablon adıyla yeni workspace açar.
  function createFromTemplate(name) {
    APP.request("POST", "/api/workspaces", { name: name }).then(function (result) {
      if (APP.handleUnauthorized(result)) return;
      if (!result.ok) { APP.showToast(APP.errorText(result), "error", APP.errorCodeFor(result)); return; }
      APP.showToast("Şablondan workspace oluşturuldu.", "success");
      APP.redirect("/canvas");
    }).catch(function () { APP.showToast("Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "error", "E000"); });
  }
  Array.prototype.forEach.call(document.querySelectorAll("[data-template-name]"), function (button) {
    button.addEventListener("click", function () {
      button.disabled = true;
      createFromTemplate(button.getAttribute("data-template-name"));
    });
  });

  // Teknoloji ve mimari kütüphanesi (D25), kart detayı (D26), tuvale ekleme (D27).
  var LIBRARY = __LIBRARY_DATA__;
  var libraryDialog = APP.byId("library-dialog");
  var libraryGrid = APP.byId("library-grid");
  var libraryEmpty = APP.byId("library-empty");
  var libraryCount = APP.byId("library-count");
  var librarySearch = APP.byId("library-filter");
  var libraryTabs = APP.byId("library-tabs");
  var libraryFilter = "all";

  function libraryMatchesFilter(kind, filter) {
    return filter === "all" || kind === filter || (filter === "data" && kind === "client");
  }

  function applyLibraryView() {
    if (!libraryGrid) return;
    var query = librarySearch ? librarySearch.value.trim().toLocaleLowerCase("tr-TR") : "";
    var shown = 0;
    Array.prototype.forEach.call(libraryGrid.querySelectorAll(".library-card"), function (card) {
      var kind = card.getAttribute("data-kind") || "";
      var haystack = (card.textContent || "").toLocaleLowerCase("tr-TR");
      var visible = libraryMatchesFilter(kind, libraryFilter) && (query === "" || haystack.indexOf(query) !== -1);
      card.hidden = !visible;
      if (visible) shown += 1;
    });
    if (libraryCount) libraryCount.textContent = shown + " kart";
    if (libraryEmpty) libraryEmpty.hidden = shown !== 0;
    libraryGrid.hidden = shown === 0;
  }

  if (libraryTabs) {
    libraryTabs.addEventListener("click", function (event) {
      var button = event.target.closest ? event.target.closest("[data-library-filter]") : null;
      if (!button) return;
      libraryFilter = button.getAttribute("data-library-filter") || "all";
      Array.prototype.forEach.call(libraryTabs.querySelectorAll("[data-library-filter]"), function (item) {
        item.setAttribute("aria-pressed", item === button ? "true" : "false");
      });
      applyLibraryView();
    });
  }
  if (librarySearch) librarySearch.addEventListener("input", applyLibraryView);
  var libraryClear = APP.byId("library-clear");
  if (libraryClear) {
    libraryClear.addEventListener("click", function () {
      if (librarySearch) librarySearch.value = "";
      libraryFilter = "all";
      if (libraryTabs) {
        Array.prototype.forEach.call(libraryTabs.querySelectorAll("[data-library-filter]"), function (item) {
          item.setAttribute("aria-pressed", item.getAttribute("data-library-filter") === "all" ? "true" : "false");
        });
      }
      applyLibraryView();
      if (librarySearch) librarySearch.focus();
    });
  }

  function closeLibrary() { if (libraryDialog) libraryDialog.hidden = true; }
  function libraryCardData(slug) {
    for (var i = 0; i < LIBRARY.length; i += 1) if (LIBRARY[i].slug === slug) return LIBRARY[i];
    return null;
  }
  if (libraryDialog) {
    libraryDialog.addEventListener("click", function (event) { if (event.target === libraryDialog) closeLibrary(); });
    libraryDialog.addEventListener("keydown", function (event) { if (event.key === "Escape") closeLibrary(); });
    var libraryClose = APP.byId("library-close");
    if (libraryClose) libraryClose.addEventListener("click", closeLibrary);
    Array.prototype.forEach.call(document.querySelectorAll(".library-open"), function (button) {
      button.addEventListener("click", function () {
        var slug = button.getAttribute("data-slug") || "";
        var card = libraryCardData(slug);
        var cardEl = button.closest ? button.closest(".library-card") : null;
        if (!card || !cardEl) return;
        var kindLabels = { pattern: "desen", technology: "teknoloji", data: "veri", client: "istemci" };
        var kindBadge = APP.byId("library-dialog-kind");
        if (kindBadge) kindBadge.textContent = kindLabels[card.kind] || "kütüphane";
        APP.byId("library-dialog-title").textContent = card.name;
        APP.byId("library-dialog-text").textContent = card.summary;
        var details = APP.byId("library-dialog-details");
        if (details) {
          details.textContent = "";
          (card.details || []).forEach(function (line) {
            var li = document.createElement("li");
            li.textContent = line;
            details.appendChild(li);
          });
        }
        var add = APP.byId("library-add");
        if (add) {
          var pattern = cardEl.getAttribute("data-pattern");
          if (pattern) add.setAttribute("href", "/canvas?pattern=" + encodeURIComponent(pattern));
          else add.setAttribute("href", "/canvas?add=" + encodeURIComponent(cardEl.getAttribute("data-add") || "service") + "&name=" + encodeURIComponent(card.name));
        }
        libraryDialog.hidden = false;
        if (libraryClose) libraryClose.focus();
      });
    });
  }
  applyLibraryView();

  load();
`;

export function renderWorkspacesPage(locale: Locale = "tr"): string {
  return appPage({
    title: t(locale, "page.workspaces.title"),
    active: "workspaces",
    description: "Architect Studio workspace list.",
    body: localizeHtml(WORKSPACES_BODY.replace("__LIBRARY_SECTION__", renderLibrarySection()), locale),
    script: WORKSPACES_SCRIPT.replace("__LIBRARY_DATA__", JSON.stringify(LIBRARY_CARDS).replace(/</g, "\\u003c")),
    locale,
    design: [
      "D01", "D02", "D03", "D04", "D05", "D06", "D07", "D08", "D09", "D10", "D11", "D12",
      "D13", "D14", "D15", "D16", "D23", "D25", "D26", "D27", "D28", "D29", "D30",
    ],
  });
}

export const WORKSPACES_PAGE = renderWorkspacesPage("tr");
