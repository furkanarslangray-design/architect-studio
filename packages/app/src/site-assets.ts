/**
 * Public site assets and the tags that point to them: the icon, the web app
 * manifest, `robots.txt` and `sitemap.xml`.
 *
 * They live in code with the pages so the release bundle stays one file and no
 * build step is needed. The icon is a small inline SVG (emerald tile, mint
 * mark), reused as a data URI in the manifest so there is one source of truth.
 */

export const PUBLIC_ORIGIN = "https://architect-studio.onrender.com";

/** 64x64 emerald tile with the mint "A" mark used in the app header. */
export const SITE_ICON_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">' +
  '<rect width="64" height="64" rx="14" fill="#06120F"/>' +
  '<rect x="4" y="4" width="56" height="56" rx="11" fill="#10231D" stroke="#1E3D34"/>' +
  '<path d="M19 46 L32 16 L45 46 M24.5 36 H39.5" fill="none" stroke="#5EEAD4" stroke-width="5" ' +
  'stroke-linecap="round" stroke-linejoin="round"/>' +
  "</svg>";

export const SITE_ICON_DATA_URI = `data:image/svg+xml;base64,${Buffer.from(SITE_ICON_SVG, "utf8").toString("base64")}`;

export const SITE_THEME_COLOR = "#06120F";

/** Shared `<head>` tags: icon, manifest and theme colour. */
export const SITE_HEAD_TAGS =
  `<meta name="theme-color" content="${SITE_THEME_COLOR}">\n` +
  `<link rel="icon" type="image/svg+xml" href="${SITE_ICON_DATA_URI}">\n` +
  `<link rel="manifest" href="/manifest.webmanifest">\n`;

/** Served at `/manifest.webmanifest`. `scope` is `/`; the start page is sign-in. */
export const MANIFEST_WEBMANIFEST = `${JSON.stringify(
  {
    name: "Architect Studio",
    short_name: "Architect",
    description: "Architecture canvas, generated packages and API docs.",
    start_url: "/giris",
    scope: "/",
    display: "standalone",
    background_color: SITE_THEME_COLOR,
    theme_color: SITE_THEME_COLOR,
    icons: [{ src: SITE_ICON_DATA_URI, sizes: "any", type: "image/svg+xml" }],
  },
  null,
  2,
)}\n`;

/**
 * Served at `/robots.txt`. Private areas (`/workspace`, `/canvas`, `/hesap/`,
 * `/api/`, `/mcp`) stay out; the bare `/` redirects to sign-in, so the
 * sitemap lists `/giris` and `/api/docs` only.
 */
export const ROBOTS_TXT = [
  "User-agent: *",
  "Allow: /api/docs",
  "Disallow: /workspace",
  "Disallow: /canvas",
  "Disallow: /hesap/",
  "Disallow: /api/",
  "Disallow: /mcp",
  "",
  `Sitemap: ${PUBLIC_ORIGIN}/sitemap.xml`,
  "",
].join("\n");

/** Served at `/sitemap.xml`. Public pages only; `/` and private areas are left out. */
export const SITEMAP_XML =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  `  <url><loc>${PUBLIC_ORIGIN}/giris</loc></url>\n` +
  `  <url><loc>${PUBLIC_ORIGIN}/api/docs</loc></url>\n` +
  "</urlset>\n";
