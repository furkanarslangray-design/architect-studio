// Architect Studio - arayuz ekranlari
// Figma'da calistirinca 8 ekrani 1440x1024 cerceve olarak yan yana cizer.
//
// Yerlesim, olculer ve renkler kokeki FRONTEND.md dosyasindan gelir.
// Ortak parcalar (kutu, cerceve, yazi, dugme, etiket, bant, ilerleme cubugu,
// dugum karti, baglanti) en ustte tek yerde durur. Her ekran kendi
// fonksiyonunda kurulur; tek bir ekrani degistirmek icin yalniz o fonksiyona
// dokunmak yeterlidir.

const C = {
  bg: "#0B0F14",
  panel: "#11161D",
  card: "#151B23",
  cardHover: "#1A222C",
  border: "#232B36",
  text: "#E6EDF5",
  muted: "#8A97A8",
  accent: "#6EA8FE",
  green: "#4ADE80",
  amber: "#FBBF24",
  purple: "#A78BFA",
  cyan: "#22D3EE",
  ink: "#08111C",
  grid: "#121821",
  danger: "#F87171",
  dangerBg: "#2A1416"
};

const GAP = 80;
const SCREEN_W = 1440;
const SCREEN_H = 1024;

// --- temel yardimcilar -----------------------------------------------------

function rgb(hex) {
  const h = hex.replace("#", "");
  return {
    r: Number.parseInt(h.slice(0, 2), 16) / 255,
    g: Number.parseInt(h.slice(2, 4), 16) / 255,
    b: Number.parseInt(h.slice(4, 6), 16) / 255
  };
}

function fill(hex) {
  return [{ type: "SOLID", color: rgb(hex) }];
}

/** Dikdortgen: dolgu, yuvarlak kose ve istege bagli kenarlik. */
function box(parent, x, y, w, h, color, radius, stroke) {
  const n = figma.createRectangle();
  n.x = x; n.y = y; n.resize(w, h);
  n.cornerRadius = radius === undefined ? 8 : radius;
  n.fills = fill(color);
  if (stroke) {
    n.strokes = fill(stroke);
    n.strokeWeight = 1;
    n.strokeAlign = "INSIDE";
  } else {
    n.strokes = [];
  }
  parent.appendChild(n);
  return n;
}

/** Cerceve: ekranin kendisi ve panel kirilimlari icin. */
function frame(parent, x, y, w, h, color, radius, stroke) {
  const n = figma.createFrame();
  n.x = x; n.y = y; n.resize(w, h);
  n.cornerRadius = radius === undefined ? 0 : radius;
  n.fills = color ? fill(color) : [];
  if (stroke) {
    n.strokes = fill(stroke);
    n.strokeWeight = 1;
  } else {
    n.strokes = [];
  }
  n.clipsContent = false;
  parent.appendChild(n);
  return n;
}

/** Metin. Inter disinda bir sey kullanilmaz. */
function text(parent, x, y, str, size, color, weight, width) {
  const t = figma.createText();
  t.fontName = { family: "Inter", style: weight || "Regular" };
  t.characters = str;
  t.fontSize = size;
  t.fills = fill(color || C.text);
  if (width) {
    t.textAutoResize = "HEIGHT";
    t.resize(width, t.height);
  }
  parent.appendChild(t);
  t.x = x; t.y = y;
  return t;
}

/** Kaba metin genisligi: dugme ve rozet metnini ortalamak icin yeter. */
function textWidth(str, size) {
  return str.length * size * 0.55;
}

function centerText(parent, cx, y, str, size, color, weight) {
  text(parent, cx - textWidth(str, size) / 2, y, str, size, color, weight);
}

/** Birincil (dolu) ve ikincil (kenarlikli) dugme. */
function button(parent, x, y, w, h, label, kind, size) {
  const primary = kind === "primary";
  const disabled = kind === "disabled";
  const bg = primary ? C.accent : C.cardHover;
  const fg = primary ? C.ink : disabled ? C.muted : C.text;
  const stroke = primary ? null : C.border;
  const b = box(parent, x, y, w, h, disabled ? C.card : bg, 8, stroke);
  b.name = label;
  const fontSize = size || 12;
  centerText(parent, x + w / 2, y + (h - fontSize * 1.4) / 2 + 1, label, fontSize, fg, primary ? "Semi Bold" : "Medium");
  return b;
}

/** Bolum basligi: kucuk, buyuk harf, soluk. */
function label(parent, x, y, str) {
  return text(parent, x, y, str, 11, C.muted, "Semi Bold");
}

/** Panel: koyu yuzey + kenarlik + baslik. */
function panel(parent, x, y, w, h, title) {
  const p = frame(parent, x, y, w, h, C.panel, 12, C.border);
  p.name = title || "Panel";
  if (title) label(p, 16, 16, title);
  return p;
}

/** Durum etiketi: renkli zemin + metin. Renk tek basina anlam tasimaz. */
function badge(parent, x, y, str, color) {
  const w = textWidth(str, 10) + 16;
  box(parent, x, y, w, 20, "#1B2A3D", 4);
  text(parent, x + 8, y + 5, str, 10, color, "Medium");
  return w;
}

/** Bant: info / warning / danger. */
function banner(parent, x, y, w, str, kind) {
  const color = kind === "danger" ? C.danger : kind === "warning" ? C.amber : C.accent;
  const bg = kind === "danger" ? C.dangerBg : "#241E12";
  box(parent, x, y, w, 48, bg, 8, color);
  text(parent, x + 16, y + 16, str, 12, kind === "danger" ? C.text : color, "Medium");
}

/** Izgara arka plani: tuval ekranlari icin 40 px. */
function grid(parent, w, h) {
  for (let gx = 0; gx < w; gx += 40) box(parent, gx, 0, 1, h, C.grid, 0);
  for (let gy = 0; gy < h; gy += 40) box(parent, 0, gy, w, 1, C.grid, 0);
}

/** Ust bar: 56 px. */
function topbar(root, context) {
  const bar = frame(root, 0, 0, SCREEN_W, 56, C.panel, 0, C.border);
  bar.name = "Top bar";
  box(bar, 16, 16, 24, 24, C.accent, 6);
  text(bar, 52, 18, "architect-studio", 14, C.text, "Semi Bold");
  if (context) text(bar, 190, 19, context, 12, C.muted);
  return bar;
}

/** Alt durum cubugu: 44 px. */
function statusbar(root, left, right) {
  const bar = frame(root, 0, SCREEN_H - 44, SCREEN_W, 44, C.panel, 0, C.border);
  bar.name = "Status bar";
  text(bar, 16, 14, left, 11, C.muted);
  box(bar, 1180, 20, 8, 8, C.green, 4);
  text(bar, 1194, 14, right, 11, C.muted);
  return bar;
}

/** Dugum karti: 200x96, yaricap 12. */
function nodeCard(parent, x, y, title, kind, color, lines) {
  box(parent, x, y, 200, 96, C.card, 12, C.border);
  box(parent, x + 16, y + 16, 28, 28, color, 8);
  text(parent, x + 54, y + 18, title, 13, C.text, "Semi Bold");
  text(parent, x + 54, y + 38, kind, 10, C.muted);
  lines.forEach(function (line, i) {
    text(parent, x + 16, y + 60 + i * 16, line, 10, C.muted);
  });
}

/** Ortogonal baglanti: yatay, dikey, yatay. */
function connector(parent, x1, y1, x2, y2) {
  const midX = (x1 + x2) / 2;
  const segs = [
    [x1, y1, midX, y1],
    [midX, Math.min(y1, y2), midX, Math.max(y1, y2)],
    [midX, y2, x2, y2]
  ];
  segs.forEach(function (s) {
    const x = Math.min(s[0], s[2]);
    const y = Math.min(s[1], s[3]);
    const w = Math.max(Math.abs(s[2] - s[0]), 1);
    const h = Math.max(Math.abs(s[3] - s[1]), 1);
    box(parent, x, y, w, h, C.border, 0);
  });
}

/** Ilerleme cubugu: iz + dolgu + yuzde yazisi. */
function progress(parent, x, y, w, ratio, color) {
  box(parent, x, y, w, 8, C.card, 4);
  box(parent, x, y, Math.max(w * ratio, 4), 8, color || C.accent, 4);
}

// --- ekran 1: giris / kayit -------------------------------------------------

function screenSignIn(root) {
  const card = frame(root, 510, 232, 420, 520, C.panel, 16, C.border);
  card.name = "Giris karti";

  box(card, 32, 36, 28, 28, C.accent, 8);
  text(card, 68, 40, "architect-studio", 14, C.text, "Semi Bold");

  text(card, 32, 104, "Giriş yap", 24, C.text, "Bold");
  text(card, 32, 140, "Mimariyi kur, paketi üret.", 12, C.muted);

  label(card, 32, 184, "E-posta");
  box(card, 32, 204, 356, 36, C.card, 8, C.border);
  text(card, 44, 213, "kullanici@ornek.com", 12, C.muted);

  label(card, 32, 256, "Parola");
  box(card, 32, 276, 356, 36, C.card, 8, C.border);
  text(card, 44, 285, "••••••••••", 12, C.muted);

  button(card, 32, 336, 356, 40, "Giriş yap", "primary", 13);

  text(card, 32, 396, "Hesabın yok mu? Kayıt ol", 12, C.accent, "Medium");
  text(card, 32, 432, "Yerel modda giriş yoktur; bu ekran atlanır.", 11, C.muted);

  // sag ust dil secici
  box(root, 1320, 14, 88, 28, C.cardHover, 8, C.border);
  text(root, 1334, 21, "TR", 12, C.text, "Medium");
  text(root, 1380, 21, "▾", 12, C.muted);
}

// --- ekran 2: workspace listesi --------------------------------------------

function workspaceCard(parent, x, y, name, changed, revisions) {
  const card = frame(parent, x, y, 320, 140, C.card, 12, C.border);
  card.name = "Workspace: " + name;
  text(card, 20, 20, name, 14, C.text, "Semi Bold");
  text(card, 20, 48, "Son değişiklik " + changed, 11, C.muted);
  text(card, 20, 70, revisions + " revizyon", 11, C.muted);
  const open = box(card, 20, 100, 72, 28, C.cardHover, 8, C.border);
  open.name = "Aç";
  centerText(card, 56, 107, "Aç", 12, C.text, "Medium");
  box(card, 264, 16, 8, 8, C.green, 4);
  return card;
}

function screenWorkspaces(root) {
  const bar = topbar(root, "workspace'ler");
  button(bar, 1276, 14, 148, 28, "Yeni workspace", "primary");

  box(root, 32, 88, 480, 36, C.card, 8, C.border);
  text(root, 44, 97, "Workspace ara", 12, C.muted);

  const items = [
    ["sipariş-api", "2 gün önce", 12],
    ["auth-service", "dün", 8],
    ["gen-worker", "5 dk önce", 31],
    ["postgres-kota", "1 hafta önce", 4],
    ["react-storefront", "3 saat önce", 17],
    ["redis-kuyruk", "dün", 9],
    ["mcp-istemci", "4 gün önce", 2],
    ["docs-sitesi", "2 hafta önce", 6]
  ];
  items.forEach(function (item, i) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    workspaceCard(root, 32 + col * 344, 156 + row * 164, item[0], item[1], item[2]);
  });

  // bos durum varyanti
  const empty = frame(root, 32, 520, 620, 240, C.panel, 12, C.border);
  empty.name = "Boş durum";
  label(empty, 20, 20, "Boş durum");
  text(empty, 20, 84, "Henüz proje yok", 16, C.text, "Semi Bold");
  text(empty, 20, 112, "İlk workspace'i açtığında tuval boş başlar.", 11, C.muted);
  button(empty, 20, 152, 160, 36, "Yeni workspace", "primary");

  text(root, 32, 800, "Her kart bir workspace'tir: ad, son değişiklik, revizyon sayısı ve Aç.", 11, C.muted);
}

// --- ekran 3: mimari tuvali -------------------------------------------------

/**
 * Tuval ekrani. `options.banner` doluysa tuvalin ustunde kirmizi bant cizer,
 * `options.empty` true ise dugum yerine yonlendirme metni koyar.
 */
function canvasScreen(root, options) {
  const opts = options || {};

  const bar = topbar(root, "workspace / mimari-tuval");
  ["Önizleme", "Üret"].forEach(function (name, i) {
    button(bar, i === 0 ? 1178 : 1286, 14, i === 0 ? 96 : 84, 28, name, i === 0 ? "secondary" : "primary");
  });

  // sol panel
  const left = frame(root, 0, 56, 240, 968, C.panel, 0, C.border);
  left.name = "Node palette";
  label(left, 16, 20, "Düğümler");
  const items = [
    ["Servis", C.accent],
    ["Veritabanı", C.green],
    ["Kuyruk", C.amber],
    ["Geçit", C.purple],
    ["İşçi", C.cyan],
    ["Önbellek", C.muted]
  ];
  items.forEach(function (item, i) {
    const y = 48 + i * 44;
    box(left, 12, y, 216, 36, i === 0 ? C.cardHover : C.card, 8, i === 0 ? C.accent : C.border);
    box(left, 24, y + 12, 12, 12, item[1], 3);
    text(left, 48, y + 10, item[0], 13, C.text, "Medium");
    text(left, 196, y + 11, "+", 14, C.muted);
  });
  label(left, 16, 340, "Katmanlar");
  ["api-gateway", "auth-service", "gen-worker", "postgres", "redis"].forEach(function (name, i) {
    text(left, 16, 366 + i * 26, name, 12, i === 0 ? C.text : C.muted);
  });

  // sag panel
  const right = frame(root, 1140, 56, 300, 968, C.panel, 0, C.border);
  right.name = "Inspector";
  label(right, 16, 20, "Seçili düğüm");
  text(right, 16, 40, "api-gateway", 16, C.text, "Semi Bold");
  box(right, 16, 72, 72, 20, "#1B2A3D", 4);
  text(right, 26, 77, "gateway", 10, C.accent, "Medium");

  const fields = [
    ["Tür", "HTTP"],
    ["Port", "8080"],
    ["Dil", "TypeScript"],
    ["Sağlık", "200 OK"]
  ];
  fields.forEach(function (field, i) {
    const y = 112 + i * 52;
    text(right, 16, y, field[0], 11, C.muted);
    box(right, 16, y + 18, 268, 28, C.card, 6, C.border);
    text(right, 26, y + 24, field[1], 12, C.text);
  });

  label(right, 16, 340, "Bağlantılar");
  ["auth-service  →", "gen-worker  →", "postgres  →"].forEach(function (name, i) {
    text(right, 16, 366 + i * 24, name, 12, C.text);
  });

  const save = box(right, 16, 900, 268, 36, opts.empty ? C.card : C.accent, 8, opts.empty ? C.border : null);
  save.name = "Kaydet";
  centerText(right, 150, 910, "Kaydet", 12, opts.empty ? C.muted : C.ink, "Semi Bold");

  // tuval
  const canvas = frame(root, 240, 56, 900, 968, C.bg, 0, null);
  canvas.name = "Canvas";
  grid(canvas, 900, 968);

  if (opts.banner) {
    banner(canvas, 24, 24, 852, opts.banner, "danger");
  }

  if (opts.empty) {
    centerText(canvas, 450, 440, "Mimari boş. Paletten düğüm ekle.", 16, C.muted, "Medium");
    centerText(canvas, 450, 468, "Soldaki paletten bir tür seç; kart tuvale eklenir.", 11, C.muted);
  } else {
    nodeCard(canvas, 60, 180, "API Gateway", "gateway", C.purple, [":8080", "rate limit 60/dk"]);
    nodeCard(canvas, 360, 80, "Auth Service", "service", C.accent, [":8081", "JWT + oturum"]);
    nodeCard(canvas, 360, 300, "Generation Worker", "worker", C.cyan, ["kuyruk: gen", "3 paralel"]);
    nodeCard(canvas, 660, 80, "Postgres", "database", C.green, ["architect_app", "kota + kredi"]);
    nodeCard(canvas, 660, 300, "Redis", "cache", C.amber, ["oturum", "hız sınırı"]);

    connector(canvas, 260, 228, 360, 128);
    connector(canvas, 260, 228, 360, 348);
    connector(canvas, 560, 128, 660, 128);
    connector(canvas, 560, 348, 660, 348);
  }

  statusbar(root, opts.empty ? "0 düğüm  ·  0 bağlantı" : "5 düğüm  ·  4 bağlantı", opts.empty ? "kaydedilmedi" : "kaydedildi");
}

// --- ekran 4: uretim / calistirma ------------------------------------------

function stepRow(parent, x, y, name, state, note) {
  const color = state === "done" ? C.green : state === "active" ? C.accent : C.border;
  box(parent, x, y, 20, 20, state === "pending" ? C.card : color, 10);
  if (state === "done") text(parent, x + 6, y + 3, "✓", 10, C.ink, "Bold");
  text(parent, x + 32, y + 1, name, 13, state === "pending" ? C.muted : C.text, "Medium");
  if (note) text(parent, x + 32, y + 20, note, 11, C.muted);
}

function logLine(parent, y, str, color) {
  text(parent, 20, y, str, 11, color || C.muted);
}

function screenRun(root) {
  const bar = topbar(root, "workspace / üretim");
  button(bar, 1296, 14, 128, 28, "Durdur", "secondary");

  text(root, 32, 84, "Adım 3 / 5  ·  üret", 12, C.muted);
  progress(root, 32, 108, 1376, 0.6, C.accent);
  text(root, 1220, 120, "%60", 11, C.muted);

  const steps = panel(root, 32, 152, 360, 820, "Adımlar");
  stepRow(steps, 20, 60, "doğrula", "done", "1.2 sn");
  stepRow(steps, 20, 132, "planla", "done", "0.8 sn");
  stepRow(steps, 20, 204, "üret", "active", "sürüyor…");
  stepRow(steps, 20, 276, "tip kontrolü", "pending", "bekliyor");
  stepRow(steps, 20, 348, "yaz", "pending", "bekliyor");
  text(steps, 20, 440, "3 paralel işçi · kuyruk: gen", 11, C.muted);

  const log = panel(root, 416, 152, 992, 820, "Log");
  logLine(log, 52, "$ architect generate --extract out/package", C.text);
  logLine(log, 78, "✓ state doğrulandı: 5 düğüm, 4 bağlantı", C.green);
  logLine(log, 104, "✓ plan hazır: 4 görev, 2 dalga", C.green);
  logLine(log, 130, "→ tasks/T-001.md yazıldı");
  logLine(log, 156, "→ tasks/T-002.md yazıldı");
  logLine(log, 182, "→ openapi.yaml yazıldı");
  logLine(log, 208, "! uyarı: package.json içinde \"engines\" yok", C.amber);
  logLine(log, 234, "✗ stderr: tsconfig.base.json: 2 dosya çözülemedi", C.danger);
  logLine(log, 260, "→ tsc --noEmit");
  logLine(log, 286, "…", C.muted);
  logLine(log, 760, "exitCode: bekleniyor · süre 12.4 sn", C.muted);
}

// --- ekran 5: plan ve kota --------------------------------------------------

function screenPlan(root) {
  const bar = topbar(root, "hesap / plan");
  box(bar, 1296, 16, 64, 24, "#1B2A3D", 12);
  text(bar, 1310, 20, "pro", 11, C.accent, "Medium");

  const usage = panel(root, 32, 88, 700, 200, "Bu ay kullanılan");
  text(usage, 20, 56, "420 / 1.000", 30, C.text, "Bold");
  text(usage, 200, 72, "üretim", 12, C.muted);
  progress(usage, 20, 116, 640, 0.42, C.accent);
  text(usage, 20, 136, "1 Ocak 2027 tarihinde sıfırlanır", 11, C.muted);

  const plan = panel(root, 756, 88, 652, 200, "Plan");
  text(plan, 20, 52, "Pro", 24, C.text, "Bold");
  text(plan, 20, 88, "üretim 2.000 · sohbet 1.000 · tersine 200 · sandbox 200", 11, C.muted);
  button(plan, 20, 132, 176, 36, "Planı yükselt", "primary");

  const credits = panel(root, 32, 312, 1376, 88, "Kredi");
  text(credits, 20, 42, "Kredi: 250", 16, C.text, "Semi Bold");
  text(credits, 180, 46, "Üretimde kullanılır; kota bittiğinde devreye girer.", 11, C.muted);

  const rows = panel(root, 32, 424, 1376, 200, "Kota hakları");
  ["üretim  2.000 / ay", "sohbet  1.000 / ay", "tersine  200 / ay", "sandbox  200 / ay"].forEach(function (row, i) {
    text(rows, 20, 56 + i * 32, row, 12, C.text);
    progress(rows, 320, 62 + i * 32, 300, 0.2 + i * 0.05, C.green);
  });

  banner(root, 32, 880, 1376, "Ödeme yolu bu sunucuda kapalı (BILLING_ENABLED=false). Yükseltme için destek ile iletişim.", "warning");
  text(root, 32, 940, "Kullanılan sayısı /api/me içinde yok; yalnız 402 yanıtında gelir.", 11, C.muted);
}

// --- ekran 6: ayarlar -------------------------------------------------------

function tabRow(parent, y, name, active) {
  if (active) box(parent, 12, y - 6, 216, 36, C.cardHover, 8, C.border);
  text(parent, 24, y, name, 12, active ? C.text : C.muted, active ? "Semi Bold" : "Regular");
}

function keyRow(parent, y, prefix, created, used) {
  box(parent, 20, y, 1088, 56, C.card, 8, C.border);
  text(parent, 36, y + 12, prefix, 12, C.text, "Medium");
  text(parent, 36, y + 32, "oluşturuldu " + created + " · son kullanım " + used, 11, C.muted);
  const revoke = box(parent, 1000, y + 14, 88, 28, C.cardHover, 8, C.border);
  revoke.name = "İptal et";
  centerText(parent, 1044, y + 21, "İptal et", 11, C.text, "Medium");
}

function screenSettings(root) {
  const bar = topbar(root, "hesap / ayarlar");
  box(bar, 1300, 16, 56, 24, "#1B2A3D", 12);
  text(bar, 1312, 20, "pro", 11, C.accent, "Medium");

  const tabs = frame(root, 0, 56, 240, 968, C.panel, 0, C.border);
  tabs.name = "Settings tabs";
  label(tabs, 16, 20, "Ayarlar");
  tabRow(tabs, 60, "Hesap", true);
  tabRow(tabs, 104, "Anahtarlar", false);
  tabRow(tabs, 148, "Dil", false);
  tabRow(tabs, 192, "Bildirim", false);

  const body = frame(root, 240, 56, 1200, 968, C.bg, 0, null);
  body.name = "Settings body";

  label(body, 40, 40, "Hesap");
  text(body, 40, 64, "E-posta", 11, C.muted);
  box(body, 40, 84, 420, 36, C.card, 8, C.border);
  text(body, 52, 93, "kullanici@ornek.com", 12, C.text);
  text(body, 40, 136, "Görünen ad", 11, C.muted);
  box(body, 40, 156, 420, 36, C.card, 8, C.border);
  text(body, 52, 165, "Furkan", 12, C.text);
  text(body, 40, 208, "Plan", 11, C.muted);
  box(body, 40, 228, 200, 36, C.card, 8, C.border);
  text(body, 52, 237, "pro", 12, C.text);
  button(body, 40, 292, 160, 36, "Kaydet", "primary");

  label(body, 520, 40, "API anahtarları");
  keyRow(body, 64, "arch_live_••••3f9a", "4 Aralık 2026", "2 saat önce");
  keyRow(body, 132, "arch_live_••••b271", "1 Aralık 2026", "3 gün önce");
  button(body, 520, 208, 152, 36, "Yeni anahtar", "secondary");
  text(body, 520, 260, "Anahtar bir kez gösterilir; sonra yalnız ön eki kalır.", 11, C.muted);

  label(body, 40, 420, "Dil");
  text(body, 40, 444, "Türkçe (tr) · İngilizce teknik terimler parantez içinde", 12, C.text);

  button(body, 40, 880, 140, 36, "Çıkış yap", "secondary");
}

// --- ekranlar ve yerlesim ---------------------------------------------------

const SCREENS = [
  { name: "01 Giriş / kayıt", build: screenSignIn },
  { name: "02 Workspace listesi", build: screenWorkspaces },
  { name: "03 Mimari tuvali", build: function (root) { canvasScreen(root, {}); } },
  { name: "04 Üretim / çalıştırma", build: screenRun },
  { name: "05 Plan ve kota", build: screenPlan },
  { name: "06 Ayarlar", build: screenSettings },
  {
    name: "07 Hata durumu",
    build: function (root) { canvasScreen(root, { banner: "Kaydedilemedi: 402 payment_required · Aylık üretim hakkı doldu." }); }
  },
  { name: "08 Boş tuval", build: function (root) { canvasScreen(root, { empty: true }); } }
];

async function main() {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  await figma.loadFontAsync({ family: "Inter", style: "Medium" });
  await figma.loadFontAsync({ family: "Inter", style: "Bold" });
  await figma.loadFontAsync({ family: "Inter", style: "Semi Bold" });

  const made = [];

  SCREENS.forEach(function (screen, index) {
    const artboard = frame(figma.currentPage, index * (SCREEN_W + GAP), 0, SCREEN_W, SCREEN_H, C.bg, 0, C.border);
    artboard.name = screen.name;
    artboard.clipsContent = true;
    screen.build(artboard);
    made.push(artboard);
  });

  figma.currentPage.selection = made;
  figma.viewport.scrollAndZoomIntoView([made[0]]);
  figma.notify(made.length + " ekran çizildi.");
  figma.closePlugin();
}

main().catch(function (e) {
  figma.notify("Hata: " + e.message, { error: true });
  figma.closePlugin();
});
