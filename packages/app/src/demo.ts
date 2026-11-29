import type { ArchEdge, ArchNode, ArchState, Decision, Entity } from "@architect-studio/core";

/**
 * Deterministic demo producer.
 *
 * Demo mode has no model call, so the idea's keywords select architecture
 * building blocks from this table. Adding a technology is one entry; node ids
 * stay stable so the same idea always yields the same package hash.
 */

interface TechRule {
  id: string;
  /** Matches the idea text (English + Turkish). */
  match: RegExp;
  node?: Omit<ArchNode, "id">;
  protocol?: ArchEdge["protocol"];
  decision?: Omit<Decision, "id">;
}

const TECH_RULES: TechRule[] = [
  {
    id: "db-main",
    match: /postgres|postgresql|\bsql\b|mysql|mongo|database|veritaban|\bdb\b/,
    node: { kind: "database", name: "Primary DB", props: { engine: "postgres" } },
    protocol: "sql",
    decision: {
      title: "Use PostgreSQL",
      context: "The system needs transactional storage.",
      decision: "Use managed PostgreSQL as the primary datastore.",
      alternatives: ["SQLite", "MongoDB"],
    },
  },
  {
    id: "cache-main",
    match: /cache|önbellek|onbellek/,
    node: { kind: "database", name: "Redis Cache", props: { engine: "redis", role: "cache" } },
    protocol: "http",
    decision: {
      title: "Add a read-through cache",
      context: "Hot reads would otherwise hit the primary database on every request.",
      decision: "Use Redis as a read-through cache with explicit invalidation on writes.",
      alternatives: ["In-process LRU", "CDN edge cache"],
    },
  },
  {
    id: "queue-events",
    match: /redis|queue|event|kafka|rabbit|mesaj|stream/,
    node: { kind: "queue", name: "Domain Events", props: { engine: "redis" } },
    protocol: "event",
    decision: {
      title: "Use Redis Streams",
      context: "Services need asynchronous domain events.",
      decision: "Use Redis Streams for event delivery.",
      alternatives: ["Kafka", "SQS"],
    },
  },
  {
    id: "ext-identity",
    match: /auth|login|sso|identity|kimlik|oauth|clerk|keycloak/,
    node: { kind: "external", name: "Identity Provider", props: { tech: "auth" } },
    protocol: "http",
    decision: {
      title: "Delegate authentication",
      context: "Building and operating an identity service is not core to the product.",
      decision: "Use a managed OIDC identity provider and keep only user ids locally.",
      alternatives: ["Self-hosted Keycloak", "Roll our own sessions"],
    },
  },
  {
    id: "ext-payments",
    match: /stripe|payment|ödeme|odeme|billing|fatura/,
    node: { kind: "external", name: "Stripe", props: { tech: "payments" } },
    protocol: "http",
    decision: {
      title: "Use Stripe for payments",
      context: "Card data must never touch our own services (PCI scope).",
      decision: "Use Stripe Checkout and webhooks; store only provider ids and status.",
      alternatives: ["Adyen", "Paddle"],
    },
  },
  {
    id: "ext-notify",
    match: /notification|bildirim|email|e-?posta|smtp|sms/,
    node: { kind: "external", name: "Notification Service", props: { tech: "email" } },
    protocol: "event",
    decision: {
      title: "Send notifications asynchronously",
      context: "Provider latency must not block user requests.",
      decision: "Publish notification events and let a worker call the email/push provider.",
      alternatives: ["Synchronous SMTP", "In-app only"],
    },
  },
];

const UI_RULE = /react|next\.?js|frontend|web|ui|aray[üu]z|mobil|mobile|site|storefront|dashboard/;
const DB_RULE = TECH_RULES[0].match;

interface EntityRule {
  id: string;
  match: RegExp;
  entity: Omit<Entity, "id" | "fields"> & { fields: Entity["fields"] };
}

const ENTITY_RULES: EntityRule[] = [
  {
    id: "ent-user",
    match: /user|kullanıcı|kullanici|auth|login|account|hesap|profil|profile|üye|uye/,
    entity: {
      name: "User",
      description: "A person who signs in to the system.",
      fields: [
        { name: "id", type: "uuid", required: true, unique: false, primary: true },
        { name: "email", type: "string", required: true, unique: true, primary: false },
        { name: "name", type: "string", required: true, unique: false, primary: false },
        { name: "createdAt", type: "datetime", required: true, unique: false, primary: false },
      ],
      relations: [],
    },
  },
  {
    id: "ent-product",
    match: /product|ürün|urun|catalog|katalog|inventory|stok|shop|mağaza|magaza|store/,
    entity: {
      name: "Product",
      description: "A sellable catalog item.",
      fields: [
        { name: "id", type: "uuid", required: true, unique: false, primary: true },
        { name: "name", type: "string", required: true, unique: false, primary: false },
        { name: "price", type: "decimal", required: true, unique: false, primary: false },
        { name: "stock", type: "int", required: true, unique: false, primary: false },
        { name: "createdAt", type: "datetime", required: true, unique: false, primary: false },
      ],
      relations: [],
    },
  },
  {
    id: "ent-order",
    match: /order|sipariş|siparis|cart|sepet|checkout|e-?ticaret|ecommerce/,
    entity: {
      name: "Order",
      description: "A customer purchase.",
      fields: [
        { name: "id", type: "uuid", required: true, unique: false, primary: true },
        { name: "total", type: "decimal", required: true, unique: false, primary: false },
        { name: "status", type: "string", required: true, unique: false, primary: false },
        { name: "createdAt", type: "datetime", required: true, unique: false, primary: false },
      ],
      relations: [],
    },
  },
  {
    id: "ent-payment",
    match: /payment|ödeme|odeme|stripe|billing|invoice|fatura/,
    entity: {
      name: "Payment",
      description: "A payment attempt against an order or subscription.",
      fields: [
        { name: "id", type: "uuid", required: true, unique: false, primary: true },
        { name: "providerRef", type: "string", required: true, unique: true, primary: false },
        { name: "amount", type: "decimal", required: true, unique: false, primary: false },
        { name: "status", type: "string", required: true, unique: false, primary: false },
        { name: "createdAt", type: "datetime", required: true, unique: false, primary: false },
      ],
      relations: [],
    },
  },
  {
    id: "ent-subscription",
    match: /subscription|abonelik|tenant|kiracı|kiraci|plan|tier/,
    entity: {
      name: "Subscription",
      description: "A tenant's recurring plan.",
      fields: [
        { name: "id", type: "uuid", required: true, unique: false, primary: true },
        { name: "plan", type: "string", required: true, unique: false, primary: false },
        { name: "status", type: "string", required: true, unique: false, primary: false },
        { name: "renewsAt", type: "datetime", required: true, unique: false, primary: false },
      ],
      relations: [],
    },
  },
  {
    id: "ent-notification",
    match: /notification|bildirim|email|e-?posta/,
    entity: {
      name: "Notification",
      description: "A queued message to a user.",
      fields: [
        { name: "id", type: "uuid", required: true, unique: false, primary: true },
        { name: "channel", type: "string", required: true, unique: false, primary: false },
        { name: "payload", type: "json", required: true, unique: false, primary: false },
        { name: "sentAt", type: "datetime", required: false, unique: false, primary: false },
      ],
      relations: [],
    },
  },
];

export function demoState(idea: string): ArchState {
  const text = idea.toLowerCase();
  const nodes: ArchNode[] = [{ id: "svc-core", kind: "service", name: "Core API", props: { runtime: "node" } }];
  const edges: ArchEdge[] = [];
  const decisions: Decision[] = [];

  for (const rule of TECH_RULES) {
    if (!rule.match.test(text)) continue;
    // A cache or queue is only interesting when the idea names one; the bare
    // "api" fallback below still adds a database.
    if (!rule.node) continue;
    nodes.push({ id: rule.id, ...rule.node });
    edges.push({ id: `edge-core-${rule.id}`, from: "svc-core", to: rule.id, protocol: rule.protocol ?? "http" });
    if (rule.decision) {
      decisions.push({ id: `adr-${String(decisions.length + 1).padStart(3, "0")}`, ...rule.decision });
    }
  }

  if (UI_RULE.test(text)) {
    nodes.push({ id: "ui-web", kind: "ui", name: "Web App", props: { framework: "react" } });
    edges.push({ id: "edge-ui-core", from: "ui-web", to: "svc-core", protocol: "http" });
  }

  // Every architecture needs a store: fall back to Postgres when the idea names
  // no datastore at all.
  if (!nodes.some((node) => node.kind === "database")) {
    const db = TECH_RULES[0];
    nodes.push({ id: db.id, ...db.node! });
    edges.push({ id: `edge-core-${db.id}`, from: "svc-core", to: db.id, protocol: "sql" });
    if (db.decision) {
      decisions.push({ id: `adr-${String(decisions.length + 1).padStart(3, "0")}`, ...db.decision });
    }
  }

  const hasDatabase = nodes.some((node) => node.kind === "database" && node.id === "db-main");
  return {
    version: 1,
    nodes,
    edges,
    decisions,
    entities: demoEntities(text, hasDatabase ? "db-main" : nodes.find((node) => node.kind === "database")?.id),
  };
}

function demoEntities(text: string, databaseId: string | undefined): Entity[] {
  const entities: Entity[] = [];
  for (const rule of ENTITY_RULES) {
    if (!rule.match.test(text)) continue;
    entities.push({
      id: rule.id,
      ...rule.entity,
      serviceId: "svc-core",
      databaseId,
      fields: rule.entity.fields.map((field) => ({ ...field })),
    });
  }

  const byId = new Map(entities.map((entity) => [entity.id, entity]));
  if (byId.has("ent-order") && byId.has("ent-user")) {
    byId.get("ent-order")!.relations = [{ target: "ent-user", field: "userId" }];
  }
  if (byId.has("ent-payment") && byId.has("ent-order")) {
    byId.get("ent-payment")!.relations = [{ target: "ent-order", field: "orderId" }];
  }
  if (byId.has("ent-subscription") && byId.has("ent-user")) {
    byId.get("ent-subscription")!.relations = [{ target: "ent-user", field: "userId" }];
  }

  if (entities.length === 0) {
    entities.push({
      id: "ent-resource",
      name: "Resource",
      description: "Default domain object for the first service.",
      serviceId: "svc-core",
      databaseId,
      fields: [
        { name: "id", type: "uuid", required: true, unique: false, primary: true },
        { name: "name", type: "string", required: true, unique: false, primary: false },
        { name: "createdAt", type: "datetime", required: true, unique: false, primary: false },
      ],
      relations: [],
    });
  }

  return entities;
}
