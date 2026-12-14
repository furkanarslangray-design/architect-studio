// Architect Studio - Canvas ekrani
// Figma'da calistirinca 1440x1024 bir cerceve cizer.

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
  cyan: "#22D3EE"
};

function rgb(hex) {
  const h = hex.replace("#", "");
  return {
    r: parseInt(h.slice(0, 2), 16) / 255,
    g: parseInt(h.slice(2, 4), 16) / 255,
    b: parseInt(h.slice(4, 6), 16) / 255
  };
}

function fill(hex) {
  return [{ type: "SOLID", color: rgb(hex) }];
}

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

function text(parent, x, y, str, size, color, weight, width) {
  const t = figma.createText();
  t.fontName = { family: "Inter", style: weight || "Regular" };
  t.characters = str;
  t.fontSize = size;
  t.fills = fill(color || C.text);
  if (width) {
    t.resize(width, t.height);
    t.textAutoResize = "HEIGHT";
  }
  parent.appendChild(t);
  t.x = x; t.y = y;
  return t;
}

function connector(parent, x1, y1, x2, y2) {
  // ortogonal: yatay, dikey, yatay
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

async function main() {
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  await figma.loadFontAsync({ family: "Inter", style: "Medium" });
  await figma.loadFontAsync({ family: "Inter", style: "Bold" });
  await figma.loadFontAsync({ family: "Inter", style: "Semi Bold" });

  const root = frame(figma.currentPage, 0, 0, 1440, 1024, C.bg, 0, C.border);
  root.name = "Canvas - 1440x1024";
  root.clipsContent = true;

  // ust bar
  const top = frame(root, 0, 0, 1440, 56, C.panel, 0, C.border);
  top.name = "Top bar";
  box(top, 16, 16, 24, 24, C.accent, 6);
  text(top, 52, 18, "architect-studio", 14, C.text, "Semi Bold");
  text(top, 190, 19, "workspace / mimari-tuval", 12, C.muted);
  ["Onizleme", "Uret"].forEach(function (label, i) {
    const w = i === 0 ? 96 : 84;
    const x = i === 0 ? 1178 : 1286;
    const b = box(top, x, 14, w, 28, i === 0 ? C.cardHover : C.accent, 6, i === 0 ? C.border : null);
    b.name = label;
    text(top, x + (i === 0 ? 20 : 30), 21, label, 12, i === 0 ? C.text : "#08111C", "Medium");
  });

  // sol panel
  const left = frame(root, 0, 56, 240, 968, C.panel, 0, C.border);
  left.name = "Node palette";
  text(left, 16, 20, "Dugumler", 11, C.muted, "Semi Bold");
  const items = [
    ["Servis", C.accent],
    ["Veritabani", C.green],
    ["Kuyruk", C.amber],
    ["Gecit", C.purple],
    ["Isci", C.cyan],
    ["Onbellek", C.muted]
  ];
  items.forEach(function (it, i) {
    const y = 48 + i * 44;
    box(left, 12, y, 216, 36, i === 0 ? C.cardHover : C.card, 8, i === 0 ? C.accent : C.border);
    box(left, 24, y + 12, 12, 12, it[1], 3);
    text(left, 48, y + 10, it[0], 13, C.text, "Medium");
    text(left, 196, y + 11, "+", 14, C.muted);
  });
  text(left, 16, 340, "Katmanlar", 11, C.muted, "Semi Bold");
  ["api-gateway", "auth-service", "gen-worker", "postgres", "redis"].forEach(function (n, i) {
    text(left, 16, 366 + i * 26, n, 12, i === 0 ? C.text : C.muted);
  });

  // sag panel
  const right = frame(root, 1140, 56, 300, 968, C.panel, 0, C.border);
  right.name = "Inspector";
  text(right, 16, 20, "Secili dugum", 11, C.muted, "Semi Bold");
  text(right, 16, 40, "api-gateway", 16, C.text, "Semi Bold");
  box(right, 16, 72, 72, 20, "#1B2A3D", 4);
  text(right, 26, 77, "gateway", 10, C.accent, "Medium");

  const fields = [
    ["Tür", "HTTP"],
    ["Port", "8080"],
    ["Dil", "TypeScript"],
    ["Saglik", "200 OK"]
  ];
  fields.forEach(function (f, i) {
    const y = 112 + i * 52;
    text(right, 16, y, f[0], 11, C.muted);
    box(right, 16, y + 18, 268, 28, C.card, 6, C.border);
    text(right, 26, y + 24, f[1], 12, C.text);
  });

  text(right, 16, 340, "Baglantilar", 11, C.muted, "Semi Bold");
  ["auth-service  →", "gen-worker  →", "postgres  →"].forEach(function (n, i) {
    text(right, 16, 366 + i * 24, n, 12, C.text);
  });

  const save = box(right, 16, 900, 268, 36, C.accent, 8);
  save.name = "Kaydet";
  text(right, 122, 910, "Kaydet", 12, "#08111C", "Semi Bold");

  // tuval
  const canvas = frame(root, 240, 56, 900, 968, C.bg, 0, null);
  canvas.name = "Canvas";

  // izgara
  for (let gx = 0; gx < 900; gx += 40) {
    box(canvas, gx, 0, 1, 968, "#121821", 0);
  }
  for (let gy = 0; gy < 968; gy += 40) {
    box(canvas, 0, gy, 900, 1, "#121821", 0);
  }

  function node(x, y, title, kind, color, lines) {
    box(canvas, x, y, 200, 96, C.card, 12, C.border);
    box(canvas, x + 16, y + 16, 28, 28, color, 8);
    text(canvas, x + 54, y + 18, title, 13, C.text, "Semi Bold");
    text(canvas, x + 54, y + 38, kind, 10, C.muted);
    lines.forEach(function (l, i) {
      text(canvas, x + 16, y + 60 + i * 16, l, 10, C.muted);
    });
  }

  node(60, 180, "API Gateway", "gateway", C.purple, [":8080", "rate limit 60/dk"]);
  node(360, 80, "Auth Service", "service", C.accent, [":8081", "JWT + oturum"]);
  node(360, 300, "Generation Worker", "worker", C.cyan, ["kuyruk: gen", "3 paralel"]);
  node(660, 80, "Postgres", "database", C.green, ["architect_app", "kota + kredi"]);
  node(660, 300, "Redis", "cache", C.amber, ["oturum", "hiz siniri"]);

  connector(canvas, 260, 228, 360, 128);
  connector(canvas, 260, 228, 360, 348);
  connector(canvas, 560, 128, 660, 128);
  connector(canvas, 560, 348, 660, 348);

  // alt durum cubugu
  const status = frame(root, 0, 980, 1440, 44, C.panel, 0, C.border);
  status.name = "Status bar";
  text(status, 16, 14, "5 dugum  ·  4 baglanti", 11, C.muted);
  box(status, 1180, 20, 8, 8, C.green, 4);
  text(status, 1194, 14, "kaydedildi", 11, C.muted);

  figma.currentPage.selection = [root];
  figma.viewport.scrollAndZoomIntoView([root]);
  figma.notify("Architect Studio canvas olusturuldu.");
  figma.closePlugin();
}

main().catch(function (e) {
  figma.notify("Hata: " + e.message, { error: true });
  figma.closePlugin();
});
