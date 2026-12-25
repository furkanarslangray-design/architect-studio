/**
 * Technology and architecture library: the single source for the /workspace
 * library section and the canvas pattern skeletons (`/canvas?pattern=<slug>`).
 *
 * Each card has a stable `slug`, a `kind`, a one-sentence `summary`, two or
 * three `tags` and three `details` lines (when to use, plus, minus). Pattern
 * cards also carry `pattern`, the key into `PATTERN_SEEDS`.
 *
 * Pure data + small helpers; no dependencies, safe to import from the page
 * strings and from tests.
 */

export type LibraryKind = "pattern" | "technology" | "data" | "client";

export type LibraryFilter = "all" | "pattern" | "technology" | "data";

export interface LibraryCard {
  slug: string;
  kind: LibraryKind;
  name: string;
  summary: string;
  tags: string[];
  pattern?: string;
  details: string[];
}

export interface PatternNode {
  kind: "service" | "database" | "queue" | "external" | "ui";
  role?: "gateway" | "worker" | "cache";
  name: string;
  x: number;
  y: number;
}

export interface PatternEdge {
  /** Index into the seed's `nodes` list. */
  from: number;
  to: number;
  protocol: string;
}

export interface PatternSeed {
  nodes: PatternNode[];
  edges: PatternEdge[];
}

/** Filter tabs shown above the library grid on /workspace. */
export const LIBRARY_FILTERS: ReadonlyArray<{ id: LibraryFilter; label: string }> = [
  { id: "all", label: "Tümü" },
  { id: "pattern", label: "Desenler" },
  { id: "technology", label: "Teknoloji" },
  { id: "data", label: "Veri" },
];

export const KIND_LABELS: Record<LibraryKind, string> = {
  pattern: "desen",
  technology: "teknoloji",
  data: "veri",
  client: "istemci",
};

/** Single-node canvas target for non-pattern cards (`/canvas?add=<target>`). */
export const NODE_TARGETS: Record<string, string> = {
  "api-gateway": "gateway",
  postgresql: "database",
  redis: "cache",
  "message-queue": "queue",
  "background-worker": "worker",
  "web-frontend": "ui",
  "object-storage": "database",
  search: "database",
  observability: "database",
  "identity-provider": "service",
  cdn: "external",
  "container-orchestration": "service",
  "mobile-client": "ui",
  reporting: "service",
  "data-warehouse": "database",
};

/** True when a card belongs to the active filter tab. `data` also shows clients. */
export function matchesFilter(card: LibraryCard, filter: LibraryFilter): boolean {
  if (filter === "all") return true;
  if (filter === "data") return card.kind === "data" || card.kind === "client";
  return card.kind === filter;
}

/** Search across name, tags and summary (case-insensitive, Turkish locale). */
export function matchesQuery(card: LibraryCard, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase("tr-TR");
  if (!needle) return true;
  const haystack = [card.name, card.summary, ...card.tags].join(" ").toLocaleLowerCase("tr-TR");
  return haystack.includes(needle);
}

export function filterCards(
  cards: readonly LibraryCard[],
  options: { filter?: LibraryFilter; query?: string } = {},
): LibraryCard[] {
  const filter = options.filter ?? "all";
  const query = options.query ?? "";
  return cards.filter((card) => matchesFilter(card, filter) && matchesQuery(card, query));
}

export function findCard(slug: string): LibraryCard | undefined {
  return LIBRARY_CARDS.find((card) => card.slug === slug);
}

/** Canvas link for the card detail dialog: patterns seed a skeleton, others add one node. */
export function canvasLinkFor(card: LibraryCard): string {
  if (card.pattern) return `/canvas?pattern=${encodeURIComponent(card.pattern)}`;
  const target = NODE_TARGETS[card.slug] ?? "service";
  return `/canvas?add=${encodeURIComponent(target)}&name=${encodeURIComponent(card.name)}`;
}

/**
 * Canvas skeletons for every pattern key. The three legacy keys (`queue`,
 * `cache`, `worker`) stay so older links keep working.
 */
export const PATTERN_SEEDS: Record<string, PatternSeed> = {
  monolith: {
    nodes: [
      { kind: "ui", name: "Web arayüzü", x: 24, y: 40 },
      { kind: "service", name: "Tek uygulama", x: 280, y: 40 },
      { kind: "database", name: "Uygulama veritabanı", x: 536, y: 40 },
    ],
    edges: [
      { from: 0, to: 1, protocol: "http" },
      { from: 1, to: 2, protocol: "sql" },
    ],
  },
  microservices: {
    nodes: [
      { kind: "ui", name: "Web arayüzü", x: 24, y: 40 },
      { kind: "service", role: "gateway", name: "API Gateway", x: 280, y: 40 },
      { kind: "service", name: "Sipariş servisi", x: 536, y: 40 },
      { kind: "service", name: "Ödeme servisi", x: 280, y: 188 },
      { kind: "database", name: "Sipariş veritabanı", x: 536, y: 188 },
    ],
    edges: [
      { from: 0, to: 1, protocol: "http" },
      { from: 1, to: 2, protocol: "http" },
      { from: 1, to: 3, protocol: "http" },
      { from: 2, to: 4, protocol: "sql" },
    ],
  },
  "event-driven": {
    nodes: [
      { kind: "ui", name: "Web arayüzü", x: 24, y: 40 },
      { kind: "service", name: "Olay yayıncısı", x: 280, y: 40 },
      { kind: "queue", name: "Olay otobüsü", x: 536, y: 40 },
      { kind: "service", role: "worker", name: "Tüketici A", x: 280, y: 188 },
      { kind: "service", role: "worker", name: "Tüketici B", x: 536, y: 188 },
    ],
    edges: [
      { from: 0, to: 1, protocol: "http" },
      { from: 1, to: 2, protocol: "amqp" },
      { from: 2, to: 3, protocol: "amqp" },
      { from: 2, to: 4, protocol: "amqp" },
    ],
  },
  cqrs: {
    nodes: [
      { kind: "ui", name: "Web arayüzü", x: 24, y: 40 },
      { kind: "service", name: "Komut servisi", x: 280, y: 40 },
      { kind: "service", name: "Sorgu servisi", x: 536, y: 40 },
      { kind: "database", name: "Yazma veritabanı", x: 280, y: 188 },
      { kind: "database", role: "cache", name: "Okuma modeli", x: 536, y: 188 },
      { kind: "queue", name: "Komut kuyruğu", x: 24, y: 188 },
    ],
    edges: [
      { from: 0, to: 1, protocol: "http" },
      { from: 0, to: 2, protocol: "http" },
      { from: 1, to: 3, protocol: "sql" },
      { from: 1, to: 5, protocol: "amqp" },
      { from: 5, to: 2, protocol: "amqp" },
      { from: 2, to: 4, protocol: "sql" },
    ],
  },
  serverless: {
    nodes: [
      { kind: "ui", name: "Web arayüzü", x: 24, y: 40 },
      { kind: "service", role: "gateway", name: "API fonksiyonu", x: 280, y: 40 },
      { kind: "queue", name: "Olay tetikleyici", x: 536, y: 40 },
      { kind: "service", role: "worker", name: "Arka plan fonksiyonu", x: 536, y: 188 },
      { kind: "database", name: "Yönetilen veritabanı", x: 280, y: 188 },
      { kind: "external", name: "Harici servis", x: 24, y: 188 },
    ],
    edges: [
      { from: 0, to: 1, protocol: "http" },
      { from: 1, to: 2, protocol: "amqp" },
      { from: 2, to: 3, protocol: "amqp" },
      { from: 1, to: 4, protocol: "sql" },
      { from: 1, to: 5, protocol: "https" },
    ],
  },
  "modular-monolith": {
    nodes: [
      { kind: "ui", name: "Web arayüzü", x: 24, y: 40 },
      { kind: "service", name: "Sipariş modülü", x: 280, y: 40 },
      { kind: "service", name: "Ödeme modülü", x: 536, y: 40 },
      { kind: "database", name: "Tek veritabanı", x: 536, y: 188 },
    ],
    edges: [
      { from: 0, to: 1, protocol: "http" },
      { from: 1, to: 2, protocol: "in-process" },
      { from: 2, to: 3, protocol: "sql" },
    ],
  },
  layered: {
    nodes: [
      { kind: "ui", name: "Web arayüzü", x: 24, y: 40 },
      { kind: "service", name: "Sunum katmanı", x: 280, y: 40 },
      { kind: "service", name: "İş katmanı", x: 536, y: 40 },
      { kind: "service", name: "Veri erişim katmanı", x: 536, y: 188 },
      { kind: "database", name: "Veritabanı", x: 280, y: 188 },
    ],
    edges: [
      { from: 0, to: 1, protocol: "http" },
      { from: 1, to: 2, protocol: "in-process" },
      { from: 2, to: 3, protocol: "in-process" },
      { from: 3, to: 4, protocol: "sql" },
    ],
  },
  hexagonal: {
    nodes: [
      { kind: "ui", name: "İstemci", x: 24, y: 40 },
      { kind: "service", role: "gateway", name: "Giriş portu (HTTP)", x: 280, y: 40 },
      { kind: "service", name: "Uygulama çekirdeği", x: 536, y: 40 },
      { kind: "database", name: "PostgreSQL adaptörü", x: 536, y: 188 },
      { kind: "queue", name: "Kuyruk adaptörü", x: 280, y: 188 },
    ],
    edges: [
      { from: 0, to: 1, protocol: "http" },
      { from: 1, to: 2, protocol: "in-process" },
      { from: 2, to: 3, protocol: "port" },
      { from: 2, to: 4, protocol: "port" },
    ],
  },
  "event-sourcing": {
    nodes: [
      { kind: "ui", name: "Web arayüzü", x: 24, y: 40 },
      { kind: "service", name: "Komut işleyici", x: 280, y: 40 },
      { kind: "database", name: "Olay deposu", x: 536, y: 40 },
      { kind: "service", role: "worker", name: "Projeksiyon", x: 536, y: 188 },
      { kind: "database", role: "cache", name: "Okuma modeli", x: 280, y: 188 },
    ],
    edges: [
      { from: 0, to: 1, protocol: "http" },
      { from: 1, to: 2, protocol: "append" },
      { from: 2, to: 3, protocol: "stream" },
      { from: 3, to: 4, protocol: "project" },
    ],
  },
  saga: {
    nodes: [
      { kind: "ui", name: "Web arayüzü", x: 24, y: 40 },
      { kind: "service", role: "gateway", name: "Saga orkestratörü", x: 280, y: 40 },
      { kind: "service", name: "Sipariş adımı", x: 536, y: 40 },
      { kind: "service", name: "Ödeme adımı", x: 280, y: 188 },
      { kind: "service", name: "Stok adımı", x: 536, y: 188 },
      { kind: "queue", name: "Telafi kuyruğu", x: 24, y: 188 },
    ],
    edges: [
      { from: 0, to: 1, protocol: "http" },
      { from: 1, to: 2, protocol: "http" },
      { from: 2, to: 3, protocol: "http" },
      { from: 3, to: 4, protocol: "http" },
      { from: 1, to: 5, protocol: "amqp" },
    ],
  },
  bff: {
    nodes: [
      { kind: "ui", name: "Web istemcisi", x: 24, y: 40 },
      { kind: "ui", name: "Mobil istemci", x: 24, y: 188 },
      { kind: "service", role: "gateway", name: "Web BFF", x: 280, y: 40 },
      { kind: "service", role: "gateway", name: "Mobil BFF", x: 280, y: 188 },
      { kind: "service", name: "Sipariş servisi", x: 536, y: 40 },
      { kind: "service", name: "Kullanıcı servisi", x: 536, y: 188 },
    ],
    edges: [
      { from: 0, to: 2, protocol: "http" },
      { from: 1, to: 3, protocol: "http" },
      { from: 2, to: 4, protocol: "http" },
      { from: 2, to: 5, protocol: "http" },
      { from: 3, to: 4, protocol: "http" },
    ],
  },
  // Legacy keys kept for /canvas?pattern=queue|cache|worker links.
  queue: {
    nodes: [
      { kind: "service", role: "gateway", name: "Gateway", x: 24, y: 40 },
      { kind: "service", name: "Sipariş servisi", x: 280, y: 40 },
      { kind: "queue", name: "Kuyruk", x: 536, y: 40 },
      { kind: "service", role: "worker", name: "Bildirim çalışanı", x: 280, y: 188 },
    ],
    edges: [
      { from: 0, to: 1, protocol: "http" },
      { from: 1, to: 2, protocol: "amqp" },
      { from: 2, to: 3, protocol: "amqp" },
    ],
  },
  cache: {
    nodes: [
      { kind: "service", name: "Okuma servisi", x: 24, y: 40 },
      { kind: "database", role: "cache", name: "Önbellek", x: 280, y: 40 },
      { kind: "database", name: "Veritabanı", x: 280, y: 188 },
    ],
    edges: [
      { from: 0, to: 1, protocol: "tcp" },
      { from: 0, to: 2, protocol: "sql" },
    ],
  },
  worker: {
    nodes: [
      { kind: "service", name: "Yayıncı", x: 24, y: 40 },
      { kind: "queue", name: "Kuyruk", x: 280, y: 40 },
      { kind: "service", role: "worker", name: "Çalışan A", x: 536, y: 40 },
      { kind: "service", role: "worker", name: "Çalışan B", x: 536, y: 188 },
    ],
    edges: [
      { from: 0, to: 1, protocol: "amqp" },
      { from: 1, to: 2, protocol: "amqp" },
      { from: 1, to: 3, protocol: "amqp" },
    ],
  },
};

export const LIBRARY_CARDS: readonly LibraryCard[] = [
  // --- Architecture patterns (11) ---
  {
    slug: "monolith",
    kind: "pattern",
    name: "Monolit",
    pattern: "monolith",
    summary: "Tek kod tabanı, tek dağıtım ve tek veritabanıyla başlamanın en sade yolu.",
    tags: ["başlangıç", "tek dağıtım"],
    details: [
      "Ne zaman: küçük ekip, belirsiz sınırlar veya hızlı ilk sürüm.",
      "Artı: tek dağıtım, kolay yerel kurulum, düşük işletim yükü.",
      "Eksi: büyüdükçe bağımlılıklar sıkılaşır, seçmeli ölçekleme zorlaşır.",
    ],
  },
  {
    slug: "microservices",
    kind: "pattern",
    name: "Mikroservisler",
    pattern: "microservices",
    summary: "Bağımsız dağıtılan, kendi verisini tutan küçük servislerden oluşan mimari.",
    tags: ["servisler", "ölçekleme"],
    details: [
      "Ne zaman: farklı ekipler bağımsız sürüm çıkarmalı ya da bileşenler ayrı ölçeklenmeli.",
      "Artı: bağımsız dağıtım ve ölçekleme, teknoloji seçiminde esneklik.",
      "Eksi: ağ hatası, dağıtık izleme ve veri tutarlılığı maliyeti artar.",
    ],
  },
  {
    slug: "event-driven",
    kind: "pattern",
    name: "Event-driven mimari",
    pattern: "event-driven",
    summary: "Servisler birbirini doğrudan çağırmak yerine olay yayınlayıp tüketir.",
    tags: ["olay", "kuyruk"],
    details: [
      "Ne zaman: yan etkilerin geç çalışması yeterliyse veya çok tüketici aynı olayı dinliyorsa.",
      "Artı: gevşek bağ, yeni tüketici eklemek kolay.",
      "Eksi: olay akışını ve sırasını izlemek, hata ayıklamak daha zordur.",
    ],
  },
  {
    slug: "cqrs",
    kind: "pattern",
    name: "CQRS",
    pattern: "cqrs",
    summary: "Yazma ve okuma yollarını ayrı modeller ve ayrı depolar üzerinden yürütür.",
    tags: ["okuma-yazma", "olay"],
    details: [
      "Ne zaman: okuma ve yazma yükleri çok farklı ya da okuma görünümleri çeşitliyse.",
      "Artı: her yolu ayrı ölçeklemek ve sadeleştirmek mümkün.",
      "Eksi: okuma modeli gecikmeli güncellenir; iki modeli senkron tutmak gerekir.",
    ],
  },
  {
    slug: "serverless",
    kind: "pattern",
    name: "Sunucusuz",
    pattern: "serverless",
    summary: "Sunucu yönetmeden olay başına çalışan fonksiyonlarla uygulama kurar.",
    tags: ["fonksiyon", "olay"],
    details: [
      "Ne zaman: yük düzensiz veya arka plan işleri seyrek tetikleniyorsa.",
      "Artı: boşta maliyet yok, altyapı ölçeklemeyi sağlayıcı yürütür.",
      "Eksi: soğuk başlama, süre sınırı ve sağlayıcıya bağlılık görülür.",
    ],
  },
  {
    slug: "modular-monolith",
    kind: "pattern",
    name: "Modüler monolit",
    pattern: "modular-monolith",
    summary: "Tek dağıtım içinde sınırları net modüllerden oluşan dengeli bir yapı.",
    tags: ["başlangıç", "modül"],
    details: [
      "Ne zaman: tek dağıtımın sadeliğini isterken modül sınırlarını korumak gerekiyorsa.",
      "Artı: basit dağıtım ve sonradan servislere ayırma kolaylığı.",
      "Eksi: modül sınırları disiplinle korunmazsa tekrar monolite döner.",
    ],
  },
  {
    slug: "layered",
    kind: "pattern",
    name: "Katmanlı mimari",
    pattern: "layered",
    summary: "Sunum, iş ve veri erişim katmanlarını yukarıdan aşağıya sıralayan klasik düzen.",
    tags: ["katman", "düzen"],
    details: [
      "Ne zaman: ekip klasik katman ayrımına alışkınsa ve sade kurallar gerekiyorsa.",
      "Artı: anlaşılır sorumluluklar, test edilmesi kolay katmanlar.",
      "Eksi: katmanlar arası sızıntı ve gereksiz geçiş maliyeti oluşabilir.",
    ],
  },
  {
    slug: "hexagonal",
    kind: "pattern",
    name: "Hexagonal (port-adaptör)",
    pattern: "hexagonal",
    summary: "İş mantığını dış dünyadan port ve adaptörlerle ayırır.",
    tags: ["port-adaptör", "test"],
    details: [
      "Ne zaman: aynı çekirdeği farklı veritabanı, kuyruk veya arayüzlerle kullanmak gerekiyorsa.",
      "Artı: çekirdek bağımlılıksız ve hızlı test edilir; altyapı değiştirilebilir.",
      "Eksi: küçük projede soyutlama ve dosya sayısı gereksiz artabilir.",
    ],
  },
  {
    slug: "event-sourcing",
    kind: "pattern",
    name: "Event sourcing",
    pattern: "event-sourcing",
    summary: "Durumu son hâl olarak değil, değişmez olay dizisi olarak saklar.",
    tags: ["olay", "denetim"],
    details: [
      "Ne zaman: tam denetim izi veya geçmişe dönük durum yeniden kurma gerekiyorsa.",
      "Artı: eksiksiz geçmiş, güçlü denetim ve zaman yolculuğu.",
      "Eksi: şema göçü, projeksiyonlar ve depolama maliyeti artar.",
    ],
  },
  {
    slug: "saga",
    kind: "pattern",
    name: "Saga",
    pattern: "saga",
    summary: "Çok adımlı dağıtık işlemi, her adım için telafi eylemiyle yönetir.",
    tags: ["dağıtık işlem", "telafi"],
    details: [
      "Ne zaman: birden çok servis tek işlemde tutarlı olmalı ve iki fazlı kilit istenmiyorsa.",
      "Artı: uzun süren işlerde kilit tutmadan tutarlılık sağlar.",
      "Eksi: telafi adımları ve ara durumlar dikkatli tasarlanmalıdır.",
    ],
  },
  {
    slug: "bff",
    kind: "pattern",
    name: "BFF (Backend for Frontend)",
    pattern: "bff",
    summary: "Her istemci türü için ayrı, istemciye özel bir arka uç katmanı sunar.",
    tags: ["istemci", "arayüz"],
    details: [
      "Ne zaman: web ve mobil farklı yanıt biçimleri ya da farklı çağrı sayıları istiyorsa.",
      "Artı: istemci başına sade yanıt, gereksiz veri taşımadan kurtarır.",
      "Eksi: her istemci için ayrı katman bakım maliyeti doğurur.",
    ],
  },

  // --- Technologies (12) ---
  {
    slug: "api-gateway",
    kind: "technology",
    name: "API Gateway",
    summary: "Dış istekleri karşılar; kimlik doğrulama, hız sınırı ve yönlendirmeyi tek noktada toplar.",
    tags: ["giriş", "yönlendirme"],
    details: [
      "Ne zaman: birden çok servis tek giriş noktasından sunulacaksa.",
      "Artı: ortak kimlik doğrulama, oran sınırı ve yönlendirme tek yerde.",
      "Eksi: tek hata noktası olabilir; yanlış kurulumda darboğaz yaratır.",
    ],
  },
  {
    slug: "postgresql",
    kind: "technology",
    name: "PostgreSQL",
    summary: "İlişkisel birincil veri deposu; işlem, kısıt ve şema geçişlerini güvenle yürütür.",
    tags: ["veritabanı", "kalıcı"],
    details: [
      "Ne zaman: güçlü tutarlılık, ilişkisel sorgular ve olgun araç zinciri gerekiyorsa.",
      "Artı: ACID işlemler, zengin SQL ve geniş eklenti desteği.",
      "Eksi: yatay ölçekleme ve şema değişiklikleri dikkat ister.",
    ],
  },
  {
    slug: "redis",
    kind: "technology",
    name: "Redis",
    summary: "Bellek içi önbellek ve kısa ömürlü durum deposu; okuma yükünü hızlıca azaltır.",
    tags: ["önbellek", "hızlı"],
    details: [
      "Ne zaman: sık okunan veri, oturum veya kısa süreli sayaç tutulacaksa.",
      "Artı: düşük gecikme ve basit anahtar-değer erişimi.",
      "Eksi: bellek sınırlıdır ve kalıcılık ana veritabanı kadar güçlü değildir.",
    ],
  },
  {
    slug: "message-queue",
    kind: "technology",
    name: "Mesaj kuyruğu",
    summary: "Servisler arası işleri eşzamansız taşır; yeniden deneme ve tamponlama sağlar.",
    tags: ["kuyruk", "olay"],
    details: [
      "Ne zaman: üretici ve tüketici farklı hızlarda çalışacaksa.",
      "Artı: yük dalgalanmasını emer, hata sonrası yeniden denemeyi kolaylaştırır.",
      "Eksi: tekrarlı teslim ve sıra garantisi konusunda tasarım gerekir.",
    ],
  },
  {
    slug: "background-worker",
    kind: "technology",
    name: "Arka plan çalışanı",
    summary: "Kuyruktan iş çeken, rapor ve bildirim gibi ağır işleri istek yolundan ayıran servis.",
    tags: ["servis", "iş"],
    details: [
      "Ne zaman: yavaş işler kullanıcı yanıtını bekletmemeliyse.",
      "Artı: yanıt süresini kısaltır, işleri ayrı ölçeklemeyi sağlar.",
      "Eksi: iş sonucu gecikmeli gelir; hata izleme ayrı kurulmalıdır.",
    ],
  },
  {
    slug: "web-frontend",
    kind: "technology",
    name: "Web önyüzü",
    summary: "Kullanıcıya açılan tarayıcı istemcisi; API sözleşmesine bağlanır.",
    tags: ["istemci", "arayüz"],
    details: [
      "Ne zaman: kullanıcılar tarayıcıdan doğrudan uygulamaya erişecekse.",
      "Artı: güncelleme dağıtımı hızlı, erişim geniş.",
      "Eksi: tarayıcı uyumluluğu, paket boyutu ve istemci durumu yönetimi gerekir.",
    ],
  },
  {
    slug: "object-storage",
    kind: "technology",
    name: "Nesne deposu",
    summary: "Dosya, görsel ve paket gibi büyük ikili verileri ölçeklenebilir biçimde saklar.",
    tags: ["depolama", "dosya"],
    details: [
      "Ne zaman: dosya yükleme veya büyük çıktı saklama gerekiyorsa.",
      "Artı: ucuz ve neredeyse sınırsız ölçek, imzalı erişim desteği.",
      "Eksi: güçlü arama ve işlem yetenekleri yoktur; ayrı yaşam döngüsü ister.",
    ],
  },
  {
    slug: "search",
    kind: "technology",
    name: "Arama motoru",
    summary: "Tam metin arama, sıralama ve filtrelemeyi ana veritabanından ayırır.",
    tags: ["arama", "dizin"],
    details: [
      "Ne zaman: büyük metin kümelerinde hızlı ve alakalı arama gerekiyorsa.",
      "Artı: esnek sorgu, eşleştirme ve sıralama yetenekleri.",
      "Eksi: ikinci bir veri kopyası ve dizin güncelleme akışı gerekir.",
    ],
  },
  {
    slug: "observability",
    kind: "technology",
    name: "Gözlemlenebilirlik",
    summary: "Metrik, log ve izleri tek yerde toplayarak sistemin iç durumunu görünür kılar.",
    tags: ["log", "izleme"],
    details: [
      "Ne zaman: üretimde hata ayıklama ve gecikme analizi yapılacaksa.",
      "Artı: kök nedeni bulmayı hızlandırır, uyarılar için temel sağlar.",
      "Eksi: veri hacmi ve saklama maliyeti bütçe ister.",
    ],
  },
  {
    slug: "identity-provider",
    kind: "technology",
    name: "Kimlik sağlayıcı",
    summary: "Oturum, parola ve erişim belirtecini merkezî olarak yönetir.",
    tags: ["kimlik", "güvenlik"],
    details: [
      "Ne zaman: tek oturum açma veya dış sağlayıcıyla giriş gerekiyorsa.",
      "Artı: güvenlik yükünü merkezde toplar, standart protokolleri kullanır.",
      "Eksi: dış bağımlılık ve yönlendirme tabanlı hata ayıklama zorluğu getirir.",
    ],
  },
  {
    slug: "cdn",
    kind: "technology",
    name: "CDN",
    summary: "Statik varlıkları kullanıcıya yakın uç noktalardan önbellekten sunar.",
    tags: ["önbellek", "dağıtım"],
    details: [
      "Ne zaman: statik varlıklar veya önbelleklenebilir yanıtlar dünya geneline sunulacaksa.",
      "Artı: düşük gecikme, kaynak sunucu yükünü azaltma.",
      "Eksi: önbellek geçersizleştirme ve sürümleme düzeni gerektirir.",
    ],
  },
  {
    slug: "container-orchestration",
    kind: "technology",
    name: "Konteyner orkestrasyonu",
    summary: "Konteynerleri dağıtır, ölçekler ve sağlık durumuna göre yeniden başlatır.",
    tags: ["dağıtım", "ölçekleme"],
    details: [
      "Ne zaman: birden çok servis tutarlı biçimde dağıtılıp ölçeklenecekse.",
      "Artı: tekrarlanabilir dağıtım, kendini onarma ve yapılandırma düzeni.",
      "Eksi: küme işletme bilgisi ve altyapı maliyeti yüksektir.",
    ],
  },

  // --- Data and client (3) ---
  {
    slug: "mobile-client",
    kind: "client",
    name: "Mobil istemci",
    summary: "Telefonlarda çalışan istemci; dar bant ve kesintili ağ için tasarlanır.",
    tags: ["istemci", "mobil"],
    details: [
      "Ne zaman: kullanıcılar hareket hâlinde telefon uygulaması kullanacaksa.",
      "Artı: çevrim dışı destek ve cihaz yeteneklerine erişim mümkün.",
      "Eksi: mağaza onay süreci, sürüm dağılımı ve cihaz çeşitliliği yükü var.",
    ],
  },
  {
    slug: "reporting",
    kind: "data",
    name: "Raporlama",
    summary: "İşlemsel veriden dönemsel özet ve göstergeler üretir.",
    tags: ["rapor", "özet"],
    details: [
      "Ne zaman: ekip düzenli olarak kullanım veya satış özeti görecekse.",
      "Artı: karar için sade göstergeler sunar, işlemsel yükü azaltır.",
      "Eksi: tanım tutarlılığı ve taze veri gecikmesi yönetilmelidir.",
    ],
  },
  {
    slug: "data-warehouse",
    kind: "data",
    name: "Veri ambarı",
    summary: "Analitik sorgular için kaynaklardan toplanmış tarihsel veriyi sütunlu düzende tutar.",
    tags: ["analitik", "depo"],
    details: [
      "Ne zaman: büyük hacimli geçmiş veri üzerinde analitik sorgu çalışılacaksa.",
      "Artı: işlemsel veritabanını rapor yükünden ayırır, hızlı toplu sorgu sunar.",
      "Eksi: ETL akışı, şema tasarımı ve ek depolama maliyeti getirir.",
    ],
  },
];
