import { t, type Locale } from "@architect-studio/core";

import { appPage, localizeHtml } from "./ui-shell";

const PLAN_BODY = `
<div class="sr-only" aria-hidden="true" data-design="D01 D02 D03 D04 D05 D06 D07 D08 D09 D10 D11 D12 D23 D29 D30 D38 D39 D42 D43"></div>
<div class="page-head">
  <div>
    <p class="label">Hesap</p>
    <h1 data-i18n="page.plan.title">Plan ve kota</h1>
    <p>Planını, aylık haklarını, kredi bakiyeni ve son kullanımı tek yerde gör.</p>
  </div>
  <div class="page-actions">
    <a class="btn btn-secondary focus-ring" href="/workspace">Workspace'lere dön</a>
  </div>
</div>

<div class="banner" id="plan-banner" role="alert" hidden>
  <div class="banner-body"><span class="banner-text"></span><span class="banner-code" id="plan-banner-code"></span></div>
  <button class="btn btn-secondary btn-sm ui-btn focus-ring" id="plan-retry" type="button" data-i18n="common.retry">Yeniden dene</button>
</div>

<div class="stack" id="plan-loading" aria-hidden="true">
  <div class="panel skeleton-card"><div class="skeleton"><span></span><span></span><span></span></div></div>
  <div class="grid-stats">
    <div class="card skeleton-card"><div class="skeleton"><span></span><span></span><span></span></div></div>
    <div class="card skeleton-card"><div class="skeleton"><span></span><span></span><span></span></div></div>
    <div class="card skeleton-card"><div class="skeleton"><span></span><span></span><span></span></div></div>
  </div>
</div>

<div class="stack-lg" id="plan-content" hidden>
  <section class="panel plan-hero" aria-labelledby="plan-hero-title">
    <div class="row-between u-row-start-gap-16">
      <div class="u-min-w-0">
        <p class="label" id="plan-hero-title">Plan</p>
        <div class="row u-row-gap-8-mb-4">
          <h2 id="plan-name" class="u-plan-title">—</h2>
          <span class="badge" id="plan-badge">—</span>
        </div>
        <p class="muted u-mb-4px" id="plan-period"></p>
        <p class="hint u-m-0" id="plan-resets"></p>
        <div class="usage-ring u-mt-16px" id="usage-ring" data-design="D17">
          <svg viewBox="0 0 92 92" role="img" aria-label="Aylık üretim kotası kullanım halkası">
            <circle class="ring-track" cx="46" cy="46" r="38"></circle>
            <circle class="ring-fill" id="usage-ring-fill" cx="46" cy="46" r="38" stroke-dasharray="238.76" stroke-dashoffset="238.76"></circle>
          </svg>
          <div>
            <div class="ring-value" id="usage-ring-value" aria-live="polite">—</div>
            <div class="ring-label" id="usage-ring-label">aylık üretim kotası kullanımı</div>
          </div>
        </div>
      </div>
      <div class="page-actions">
        <button class="btn btn-primary btn-lg ui-btn focus-ring" id="start-generate" type="button">Üretime başla</button>
        <button class="btn btn-secondary btn-lg ui-btn focus-ring" id="upgrade-button" type="button">Planı yükselt</button>
      </div>
    </div>
    <p class="hint u-amber-note" id="start-reason" hidden></p>
  </section>

  <div class="grid-stats">
    <section class="card" aria-labelledby="generate-title">
      <p class="stat-label" id="generate-title">Bu ay kullanılan · üretim</p>
      <p class="stat-value" id="quota-generate-value">—</p>
      <div class="progress" id="quota-generate-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Üretim kotası kullanımı"><span id="quota-generate-bar" class="u-progress-zero"></span></div>
      <p class="stat-note" id="quota-generate-note">—</p>
    </section>
    <section class="card" aria-labelledby="credits-title">
      <p class="stat-label" id="credits-title">Kredi bakiyesi</p>
      <p class="stat-value" id="credits-balance">—</p>
      <p class="stat-note">Krediler yalnız aylık kota dolunca harcanır; aylık kota ile yan yana gösterilir.</p>
    </section>
    <section class="card" aria-labelledby="daily-title">
      <p class="stat-label" id="daily-title">Son 24 saat</p>
      <p class="stat-value" id="usage-daily">—</p>
      <p class="stat-note" id="usage-daily-note">—</p>
    </section>
    <section class="card" aria-labelledby="weekly-title">
      <p class="stat-label" id="weekly-title">Son 7 gün</p>
      <p class="stat-value" id="usage-weekly">—</p>
      <p class="stat-note" id="usage-weekly-note">—</p>
    </section>
  </div>

  <section class="panel" aria-labelledby="quota-actions-title">
    <div class="row-between u-mb-space-3">
      <h2 id="quota-actions-title" class="u-m-0">Kota hakları</h2>
      <span class="hint u-m-0" id="quota-actions-note">Kalan hak sunucudan okunur; uydurulmaz.</span>
    </div>
    <div class="stack" id="quota-actions"></div>
  </section>

  <section class="panel" id="trial-card" aria-labelledby="trial-title">
    <div class="row-between u-gap-16px">
      <div>
        <p class="label" id="trial-title">Deneme</p>
        <p id="trial-text" class="u-m-0">—</p>
      </div>
      <button class="btn btn-secondary ui-btn focus-ring" id="start-trial" type="button" hidden>14 günlük denemeyi başlat</button>
    </div>
  </section>
</div>
`;

const PLAN_SCRIPT = `
  var me = null;
  var upgrading = false;
  var upgradeUnavailable = false;
  var loading = false;

  var content = APP.byId("plan-content");
  var loadingEl = APP.byId("plan-loading");
  var banner = APP.byId("plan-banner");
  var labels = { generate: "Üretim", chat: "Sohbet", reverse: "Tersine mühendislik", sandbox: "Sandbox" };

  function percent(used, limit) {
    if (!limit || limit <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round((used / limit) * 100)));
  }

  function setProgress(bar, host, ratio, used, limit) {
    var pct = Math.round(ratio * 100);
    bar.style.width = pct + "%";
    host.setAttribute("aria-valuenow", String(pct));
    host.setAttribute("aria-valuetext", used + " / " + limit);
    host.className = "progress" + (ratio >= 1 ? " bad" : ratio >= 0.8 ? " warn" : ratio > 0 ? " good" : "");
  }

  function render(data) {
    loadingEl.hidden = true;
    content.hidden = false;
    var plan = String(data.plan || "free");
    var planLabel = plan.charAt(0).toLocaleUpperCase("tr-TR") + plan.slice(1);
    APP.byId("plan-name").textContent = planLabel;
    var badge = APP.byId("plan-badge");
    badge.textContent = plan;
    badge.className = "badge" + (plan === "free" ? " neutral" : " good");
    var period = data.period || {};
    APP.byId("plan-period").textContent = "Dönem: " + APP.formatDate(period.start) + " – " + APP.formatDate(period.end);
    APP.byId("plan-resets").textContent = APP.formatDate(data.resetsAt) + " tarihinde sıfırlanır";

    var quota = data.quota || {};
    var generate = quota.generate || { limit: 0, used: 0, remaining: 0 };
    var credits = data.credits || { balance: 0 };
    APP.byId("quota-generate-value").textContent = generate.used + " / " + generate.limit;
    setProgress(
      APP.byId("quota-generate-bar"),
      APP.byId("quota-generate-progress"),
      percent(generate.used, generate.limit) / 100,
      generate.used,
      generate.limit
    );
    APP.byId("quota-generate-note").textContent = "Kalan: " + generate.remaining + " · " + APP.formatDate(data.resetsAt) + " tarihinde sıfırlanır";
    APP.byId("credits-balance").textContent = String(credits.balance);
    var usageRatio = percent(generate.used, generate.limit) / 100;
    var ringFill = APP.byId("usage-ring-fill");
    if (ringFill) {
      var circumference = 2 * Math.PI * 38;
      ringFill.setAttribute("stroke-dasharray", String(circumference));
      ringFill.style.strokeDashoffset = String(circumference * (1 - usageRatio));
    }
    var ringValue = APP.byId("usage-ring-value");
    var ringLabel = APP.byId("usage-ring-label");
    if (ringLabel) ringLabel.textContent = "aylık üretim kotası · " + generate.used + " / " + generate.limit;
    if (ringValue) {
      if (APP.prefersReducedMotion()) ringValue.textContent = Math.round(usageRatio * 100) + "%";
      else APP.countUp(ringValue, Math.round(usageRatio * 100), "%");
    }

    var usage = data.usage || {};
    var daily = usage.daily || { used: 0, since: "" };
    var weekly = usage.weekly || { used: 0, since: "" };
    APP.byId("usage-daily").textContent = String(daily.used);
    APP.byId("usage-daily-note").textContent = daily.since ? APP.formatDate(daily.since, true) + " tarihinden beri" : "son 24 saat";
    APP.byId("usage-weekly").textContent = String(weekly.used);
    APP.byId("usage-weekly-note").textContent = weekly.since ? APP.formatDate(weekly.since, true) + " tarihinden beri" : "son 7 gün";

    var actionsHost = APP.byId("quota-actions");
    actionsHost.textContent = "";
    ["generate", "chat", "reverse", "sandbox"].forEach(function (action) {
      var item = quota[action] || { limit: 0, used: 0, remaining: 0 };
      var row = document.createElement("div");
      row.className = "quota-row";
      row.setAttribute("data-action", action);
      row.style.display = "grid";
      row.style.gridTemplateColumns = "minmax(130px, 1.1fr) minmax(120px, 2fr) auto";
      row.style.gap = "14px";
      row.style.alignItems = "center";

      var name = document.createElement("div");
      var strong = document.createElement("strong");
      strong.textContent = labels[action];
      name.appendChild(strong);
      var sub = document.createElement("div");
      sub.className = "hint";
      sub.style.margin = "2px 0 0";
      sub.textContent = item.used + " / " + item.limit + " kullanıldı · " + item.remaining + " kaldı";
      name.appendChild(sub);

      var progress = document.createElement("div");
      progress.className = "progress";
      var fill = document.createElement("span");
      setProgress(fill, progress, percent(item.used, item.limit) / 100, item.used, item.limit);
      progress.appendChild(fill);

      var status = document.createElement("span");
      if (item.limit <= 0) {
        status.className = "badge warn";
        status.textContent = "plan gerekli";
      } else if (item.remaining <= 0) {
        status.className = "badge bad";
        status.textContent = "doldu";
      } else if (item.remaining <= Math.max(1, Math.ceil(item.limit * 0.1))) {
        status.className = "badge warn";
        status.textContent = "sınıra yakın";
      } else {
        status.className = "badge good";
        status.textContent = "kullanılabilir";
      }
      if (item.remaining <= 0 && item.limit > 0) {
        var why = document.createElement("span");
        why.className = "sr-only";
        why.textContent = labels[action] + " için aylık hak doldu.";
        status.appendChild(why);
      }
      row.appendChild(name);
      row.appendChild(progress);
      row.appendChild(status);
      actionsHost.appendChild(row);
    });

    var start = APP.byId("start-generate");
    var reason = APP.byId("start-reason");
    var exhausted = generate.remaining <= 0;
    var noCredits = credits.balance <= 0;
    if (exhausted && noCredits) {
      start.disabled = true;
      start.setAttribute("aria-describedby", "start-reason");
      start.setAttribute("title", "Aylık üretim hakkı ve kredi bakiyesi tükendi.");
      reason.hidden = false;
      reason.textContent = "Üretim kapalı: aylık kota doldu ve kredi bakiyesi yok. Planı yükseltmeden yeni üretim başlatılamaz.";
    } else if (exhausted) {
      start.disabled = false;
      start.removeAttribute("aria-describedby");
      start.removeAttribute("title");
      reason.hidden = false;
      reason.textContent = "Aylık kota doldu; yeni üretim kredi bakiyesinden düşülecek (" + credits.balance + " kredi).";
    } else {
      start.disabled = false;
      start.removeAttribute("aria-describedby");
      start.removeAttribute("title");
      reason.hidden = true;
      reason.textContent = "";
    }

    var trial = (me && me.trial) || { active: false, endsAt: null };
    var mobileTrial = trial.active
      ? "Deneme aktif · bitiş " + APP.formatDate(trial.endsAt)
      : plan === "free"
        ? "Ücretsiz plan. 14 günlük Pro denemesiyle daha yüksek haklar açabilirsin."
        : "Deneme yok; planın " + planLabel + ".";
    APP.byId("trial-text").textContent = mobileTrial;
    var trialButton = APP.byId("start-trial");
    trialButton.hidden = !(plan === "free" && !trial.active);
    if (upgradeUnavailable) {
      var upgrade = APP.byId("upgrade-button");
      upgrade.textContent = "Destek ile iletişim";
      upgrade.disabled = true;
    }
  }

  function load() {
    if (loading) return;
    loading = true;
    APP.hideBanner(banner);
    loadingEl.hidden = false;
    content.hidden = true;
    APP.loadMe().then(function (meResult) {
      if (APP.handleUnauthorized(meResult)) { loading = false; return null; }
      if (meResult.ok) me = meResult.data || {};
      return APP.request("GET", "/api/quota").then(function (result) {
        loading = false;
        if (APP.handleUnauthorized(result)) return;
        if (!result.ok) {
          loadingEl.hidden = true;
          APP.setBanner(banner, APP.errorText(result), APP.errorCode(result), "danger");
          return;
        }
        render(result.data || {});
      });
    }).catch(function () {
      loading = false;
      loadingEl.hidden = true;
      APP.setBanner(banner, "Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "network_error", "danger");
    });
  }

  APP.byId("plan-retry").addEventListener("click", load);
  APP.byId("start-generate").addEventListener("click", function () {
    if (this.disabled) return;
    APP.redirect("/workspace");
  });

  APP.byId("upgrade-button").addEventListener("click", function () {
    var button = this;
    if (upgrading || upgradeUnavailable) return;
    upgrading = true;
    button.disabled = true;
    button.textContent = "Yönlendiriliyor…";
    button.setAttribute("data-state", "busy");
    button.setAttribute("aria-busy", "true");
    APP.request("POST", "/api/billing/checkout", {}).then(function (result) {
      upgrading = false;
      button.setAttribute("aria-busy", "false");
      if (APP.handleUnauthorized(result)) return;
      if (result.ok && result.data && result.data.checkoutUrl) {
        button.setAttribute("data-state", "done");
        APP.redirect(result.data.checkoutUrl);
        return;
      }
      if (result.status === 503) {
        upgradeUnavailable = true;
        button.setAttribute("data-state", "error");
        button.textContent = "Destek ile iletişim";
        button.disabled = true;
        APP.setBanner(banner, APP.errorText(result), APP.errorCode(result), "warn");
        APP.showToast(APP.errorText(result), "error", APP.errorCodeFor(result));
        return;
      }
      button.disabled = false;
      button.textContent = "Planı yükselt";
      button.setAttribute("data-state", "error");
      APP.setBanner(banner, APP.errorText(result), APP.errorCode(result), "danger");
      APP.showToast(APP.errorText(result), "error", APP.errorCodeFor(result));
    }).catch(function () {
      upgrading = false;
      button.disabled = false;
      button.textContent = "Planı yükselt";
      button.setAttribute("data-state", "error");
      button.setAttribute("aria-busy", "false");
      APP.setBanner(banner, "Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "network_error", "danger");
      APP.showToast("Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "error", "E000");
    });
  });

  APP.byId("start-trial").addEventListener("click", function () {
    var button = this;
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = "Başlatılıyor…";
    button.setAttribute("data-state", "busy");
    button.setAttribute("aria-busy", "true");
    var body = {};
    if (me && me.user && me.user.email) body.email = me.user.email;
    APP.request("POST", "/api/trial", body).then(function (result) {
      button.disabled = false;
      button.setAttribute("aria-busy", "false");
      button.textContent = "14 günlük denemeyi başlat";
      if (APP.handleUnauthorized(result)) return;
      if (!result.ok) {
        button.setAttribute("data-state", "error");
        APP.setBanner(banner, APP.errorText(result), APP.errorCode(result), "danger");
        APP.showToast(APP.errorText(result), "error", APP.errorCodeFor(result));
        return;
      }
      button.setAttribute("data-state", "done");
      APP.showToast("Pro denemesi başladı.", "success");
      load();
    }).catch(function () {
      button.disabled = false;
      button.setAttribute("data-state", "error");
      button.setAttribute("aria-busy", "false");
      button.textContent = "14 günlük denemeyi başlat";
      APP.setBanner(banner, "Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "network_error", "danger");
      APP.showToast("Sunucuya ulaşılamadı. Ağı kontrol edip yeniden dene.", "error", "E000");
    });
  });

  load();
`;

export function renderPlanPage(locale: Locale = "tr"): string {
  return appPage({
    title: t(locale, "page.plan.title"),
    active: "plan",
    description: "Architect Studio plan, quota, credits and usage screen.",
    body: localizeHtml(PLAN_BODY, locale),
    script: PLAN_SCRIPT,
    locale,
    design: ["D01", "D02", "D03", "D04", "D05", "D06", "D07", "D08", "D09", "D10", "D11", "D12", "D17", "D23", "D29", "D30"],
  });
}

export const PLAN_PAGE = renderPlanPage("tr");
