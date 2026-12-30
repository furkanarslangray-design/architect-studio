import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import { JSDOM, VirtualConsole } from "jsdom";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { AUTH_PAGE } from "../src/auth-page";
import { PLAN_PAGE } from "../src/plan-page";
import { SETTINGS_PAGE } from "../src/settings-page";
import { WORKSPACES_PAGE } from "../src/workspaces-page";
import { createMemoryAuthStore } from "../src/auth-store";
import { createServer } from "../src/server";

interface FakeCall {
  method: string;
  url: string;
  body: unknown;
  headers: Record<string, string>;
}

interface FakeResponse {
  ok: boolean;
  status: number;
  headers: { get: (name: string) => string | null };
  json: () => Promise<unknown>;
}

type Handler = (call: FakeCall) => FakeResponse | Promise<FakeResponse>;

function response(status: number, body: unknown, headers: Record<string, string> = {}): FakeResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => headers[name.toLowerCase()] ?? null },
    json: () => Promise.resolve(body),
  };
}

function render(
  html: string,
  options: { path: string; routes: Record<string, Handler>; copied?: string[] },
) {
  const calls: FakeCall[] = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", () => undefined);
  const dom = new JSDOM(html, {
    url: `http://127.0.0.1${options.path}`,
    runScripts: "dangerously",
    virtualConsole,
    beforeParse(window) {
      (window as unknown as { fetch: unknown }).fetch = (url: string, init?: RequestInit) => {
        const method = (init?.method ?? "GET").toUpperCase();
        const rawHeaders = (init?.headers ?? {}) as Record<string, string>;
        const headers: Record<string, string> = {};
        for (const key of Object.keys(rawHeaders)) headers[key.toLowerCase()] = rawHeaders[key];
        const call: FakeCall = {
          method,
          url: String(url),
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          headers,
        };
        calls.push(call);
        const handler = options.routes[`${method} ${call.url}`];
        const answer = handler ? handler(call) : response(404, { error: "Unknown", code: "not_found" });
        return Promise.resolve(answer);
      };
      const clipboard = {
        writeText: (value: string) => {
          if (options.copied) options.copied.push(value);
          return Promise.resolve();
        },
      };
      Object.defineProperty(window.navigator, "clipboard", { value: clipboard, configurable: true });
    },
  });
  return { dom, calls };
}

const wait = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));

describe("screen routes", () => {
  let server: Server;
  let baseUrl = "";

  beforeAll(async () => {
    server = createServer({ rateLimitPerMinute: 0 });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  });

  it("serves the four new screens as HTML with the shared tokens and viewport", async () => {
    const expectations: Array<[string, string[]]> = [
      ["/giris", ['id="auth-form"', 'id="auth-email"', 'id="auth-password"', 'role="tablist"', 'id="auth-submit"']],
      ["/workspace", ['id="workspace-grid"', 'id="workspace-empty"', 'id="new-workspace"', 'id="workspace-search"', 'aria-label="Yan menü"']],
      ["/hesap/plan", ['id="plan-content"', 'id="quota-actions"', 'id="credits-balance"', 'id="upgrade-button"', 'id="start-generate"']],
      ["/hesap/ayarlar", ['id="profile-form"', 'id="keys-list"', 'id="sessions-list"', 'id="token-dialog"', 'id="revoke-others"']],
    ];
    for (const [path, markers] of expectations) {
      const res = await fetch(`${baseUrl}${path}`);
      expect(res.status, path).toBe(200);
      expect(res.headers.get("content-type"), path).toBe("text/html; charset=utf-8");
      const html = await res.text();
      expect(html, path).toContain('name="viewport"');
      expect(html, path).toContain('lang="tr"');
      for (const token of ["#0A0D0C", "#111615", "#141A18", "#222A27", "#E2E8E5", "#98A59F", "#5EEAD4"]) {
        expect(html, `${path} ${token}`).toContain(token);
      }
      for (const marker of markers) expect(html, `${path} ${marker}`).toContain(marker);
    }

    const workspace = await (await fetch(`${baseUrl}/workspace`)).text();
    expect(workspace).toContain('aria-current="page"');
    expect(workspace).toContain('href="/hesap/plan"');
    expect(workspace).toContain('href="/hesap/ayarlar"');
    expect(workspace).toContain('id="logout"');
    expect(workspace).toContain('id="confirm-dialog"');
    expect(workspace).toContain('id="toast"');
    expect(workspace).toContain('role="status"');
    expect(workspace).toContain("prefers-reduced-motion");
  });

  it("adds navigation links to the existing canvas page", async () => {
    const html = await (await fetch(`${baseUrl}/workspace/demo`)).text();
    expect(html).toContain('class="topnav"');
    expect(html).toContain('href="/workspace"');
    expect(html).toContain('href="/hesap/plan"');
    expect(html).toContain('href="/hesap/ayarlar"');
    expect(html).toContain('id="palette"');
  });

  it("returns 404 for an unknown screen path", async () => {
    expect((await fetch(`${baseUrl}/hesap/bilinmeyen`)).status).toBe(404);
  });

  it("covers the HTTP statuses the screens depend on (200/400/401/403/404)", async () => {
    // Local mode: 200/400/404 on workspaces and profile.
    expect((await fetch(`${baseUrl}/api/workspaces`)).status).toBe(200);
    expect(
      (
        await fetch(`${baseUrl}/api/workspaces`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: "   " }),
        })
      ).status,
    ).toBe(400);
    expect((await fetch(`${baseUrl}/api/workspaces/yok-boyle-workspace`)).status).toBe(404);

    // Hosted mode: 401 without a session, 403 without CSRF, 200 with both.
    const hosted = createServer({
      rateLimitPerMinute: 0,
      auth: {
        issuerUrl: "https://auth.example.test",
        store: createMemoryAuthStore(),
        sessionSecret: "screens-test-secret",
      },
    });
    await new Promise<void>((resolve) => hosted.listen(0, "127.0.0.1", () => resolve()));
    const hostedUrl = `http://127.0.0.1:${(hosted.address() as AddressInfo).port}`;
    try {
      expect((await fetch(`${hostedUrl}/api/settings/profile`)).status).toBe(401);
      expect((await fetch(`${hostedUrl}/api/keys`)).status).toBe(401);
      expect((await fetch(`${hostedUrl}/api/settings/sessions`)).status).toBe(401);
      expect((await fetch(`${hostedUrl}/api/quota`)).status).toBe(401);

      const registered = await fetch(`${hostedUrl}/api/auth/register`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "screen@example.test", password: "correct horse battery" }),
      });
      expect(registered.status).toBe(201);
      const cookie = (registered.headers.getSetCookie?.() ?? [])[0]?.split(";")[0] ?? "";
      const body = (await registered.json()) as { csrfToken: string };

      const noCsrf = await fetch(`${hostedUrl}/api/workspaces`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ name: "No token" }),
      });
      expect(noCsrf.status).toBe(403);

      const created = await fetch(`${hostedUrl}/api/workspaces`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie, "x-csrf-token": body.csrfToken },
        body: JSON.stringify({ name: "Screen project" }),
      });
      expect(created.status).toBe(201);
      const workspaceId = ((await created.json()) as { workspace: { id: string } }).workspace.id;
      expect((await fetch(`${hostedUrl}/api/workspaces/${workspaceId}`, { headers: { cookie } })).status).toBe(200);
      expect((await fetch(`${hostedUrl}/api/workspaces/${workspaceId}`, { headers: { cookie }, method: "DELETE" })).status).toBe(403);
      expect((await fetch(`${hostedUrl}/api/workspaces/${workspaceId}`, {
        headers: { cookie, "x-csrf-token": body.csrfToken },
        method: "DELETE",
      })).status).toBe(200);
      expect((await fetch(`${hostedUrl}/api/workspaces/${workspaceId}`, { headers: { cookie } })).status).toBe(404);
    } finally {
      await new Promise<void>((resolve, reject) => hosted.close((error) => (error ? reject(error) : resolve())));
    }
  });
});

describe("sign-in and registration screen", () => {
  it("shows the loading state and an error for a wrong password", async () => {
    let release: (value: FakeResponse) => void = () => undefined;
    const pending = new Promise<FakeResponse>((resolve) => {
      release = resolve;
    });
    const { dom, calls } = render(AUTH_PAGE, {
      path: "/giris",
      routes: {
        "GET /api/me": () => response(401, { error: "Unauthorized", code: "unauthorized" }),
        "POST /api/auth/login": () => pending,
      },
    });
    const { window } = dom;
    await wait();
    const email = window.document.getElementById("auth-email") as HTMLInputElement;
    const password = window.document.getElementById("auth-password") as HTMLInputElement;
    const submit = window.document.getElementById("auth-submit") as HTMLButtonElement;
    email.value = "ada@example.test";
    password.value = "wrong-password";
    submit.click();

    expect(submit.disabled).toBe(true);
    expect(submit.textContent).toBe("Giriş yapılıyor…");
    expect(submit.getAttribute("data-state")).toBe("busy");
    const posted = calls.find((call) => call.method === "POST" && call.url === "/api/auth/login");
    expect(posted?.body).toEqual({ email: "ada@example.test", password: "wrong-password" });

    release(response(401, { error: "Wrong email or password.", code: "invalid_credentials" }));
    await wait();
    expect(submit.disabled).toBe(false);
    expect(submit.textContent).toBe("Giriş yap");
    const error = window.document.getElementById("auth-error");
    expect(error?.hidden).toBe(false);
    expect(error?.textContent).toContain("E-posta veya parola yanlış.");
    expect(window.document.getElementById("auth-error-code")?.textContent).toBe("invalid_credentials");
    expect(password.getAttribute("aria-invalid")).toBe("true");
    expect(submit.getAttribute("data-state")).toBe("error");
    const notice = window.document.getElementById("toast") as HTMLElement;
    expect(notice.hidden).toBe(false);
    expect(notice.textContent).toMatch(/^E401 · /);
    expect(window.document.querySelectorAll("#toast")).toHaveLength(1);
    dom.window.close();
  });

  it("registers a new account and handles email_taken and 429", async () => {
    const { dom, calls } = render(AUTH_PAGE, {
      path: "/giris",
      routes: {
        "GET /api/me": () => response(401, { error: "Unauthorized", code: "unauthorized" }),
        "POST /api/auth/register": () => response(409, { error: "This email address already has an account.", code: "email_taken" }),
      },
    });
    const { window } = dom;
    await wait();
    (window.document.getElementById("auth-mode-register") as HTMLButtonElement).click();
    expect(window.document.getElementById("auth-title")?.textContent).toBe("Hesap aç");
    (window.document.getElementById("auth-email") as HTMLInputElement).value = "ada@example.test";
    (window.document.getElementById("auth-password") as HTMLInputElement).value = "correct horse battery";
    (window.document.getElementById("auth-submit") as HTMLButtonElement).click();
    await wait();
    expect(calls.some((call) => call.url === "/api/auth/register")).toBe(true);
    expect(window.document.getElementById("auth-error")?.textContent).toContain("hesap var");
    expect(window.document.getElementById("auth-error-code")?.textContent).toBe("email_taken");
    dom.window.close();

    const limited = render(AUTH_PAGE, {
      path: "/giris",
      routes: {
        "GET /api/me": () => response(401, { error: "Unauthorized", code: "unauthorized" }),
        "POST /api/auth/login": () =>
          response(429, { error: "Too many sign-in attempts.", code: "rate_limited" }, { "retry-after": "120" }),
      },
    });
    await wait();
    (limited.dom.window.document.getElementById("auth-email") as HTMLInputElement).value = "ada@example.test";
    (limited.dom.window.document.getElementById("auth-password") as HTMLInputElement).value = "correct horse battery";
    (limited.dom.window.document.getElementById("auth-submit") as HTMLButtonElement).click();
    await wait();
    const button = limited.dom.window.document.getElementById("auth-submit") as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain("Tekrar dene:");
    expect(limited.dom.window.document.getElementById("auth-error-code")?.textContent).toBe("rate_limited");
    limited.dom.window.close();
  });
});

describe("workspace list screen", () => {
  function workspaceRoutes(initial: Array<{ id: string; name: string; createdAt: string; revisionCount: number }>) {
    let projects = initial.slice();
    const routes: Record<string, Handler> = {
      "GET /api/me": () =>
        response(200, {
          user: { id: "local", plan: "pro", email: null, authenticated: false },
          trial: { endsAt: null, active: false },
          quotas: {},
        }),
      "GET /api/workspaces": () =>
        response(200, { workspaces: projects, count: projects.length, empty: projects.length === 0, mode: "memory" }),
      "POST /api/workspaces": (call) => {
        const name = String((call.body as { name?: string }).name ?? "");
        const workspace = { id: "w-" + (projects.length + 1), name, createdAt: "2026-12-18T00:00:00.000Z", revisionCount: 0 };
        projects = projects.concat([workspace]);
        return response(201, { workspace });
      },
      "PATCH /api/workspaces/w1": (call) => {
        const name = String((call.body as { name?: string }).name ?? "");
        projects = projects.map((item) => (item.id === "w1" ? { ...item, name } : item));
        return response(200, { workspace: projects.find((item) => item.id === "w1") });
      },
      "DELETE /api/workspaces/w1": () => {
        projects = projects.filter((item) => item.id !== "w1");
        return response(200, { deleted: true, workspaceId: "w1" });
      },
    };
    return { routes, getProjects: () => projects };
  }

  it("renders cards, filters them, creates, renames and deletes with confirmation", async () => {
    const state = workspaceRoutes([
      { id: "w1", name: "Auth service", createdAt: "2026-12-14T00:00:00.000Z", revisionCount: 4 },
      { id: "w2", name: "Billing API", createdAt: "2026-12-15T00:00:00.000Z", revisionCount: 2 },
    ]);
    const { dom, calls } = render(WORKSPACES_PAGE, { path: "/workspace", routes: state.routes });
    const { window } = dom;
    await wait();

    expect(window.document.getElementById("workspace-loading")?.hidden).toBe(true);
    expect(window.document.getElementById("mode-banner")?.hidden).toBe(false);
    expect(window.document.getElementById("header-email")?.textContent).toBe("yerel kullanıcı");
    expect(window.document.querySelectorAll(".workspace-card")).toHaveLength(2);
    expect(window.document.getElementById("workspace-count")?.textContent).toBe("2 workspace");
    const first = window.document.querySelector<HTMLElement>(".workspace-card");
    expect(first?.textContent).toContain("Auth service");
    expect(first?.textContent).toContain("4 revizyon");
    expect(first?.querySelector<HTMLAnchorElement>("a")?.getAttribute("href")).toBe("/workspace/w1");

    const search = window.document.getElementById("workspace-search") as HTMLInputElement;
    search.value = "auth";
    search.dispatchEvent(new window.Event("input", { bubbles: true }));
    expect(window.document.querySelectorAll(".workspace-card")).toHaveLength(1);
    expect(window.document.getElementById("workspace-count")?.textContent).toBe("1 / 2 workspace");
    search.value = "";
    search.dispatchEvent(new window.Event("input", { bubbles: true }));

    // Create: validation first, then POST /api/workspaces.
    (window.document.getElementById("new-workspace") as HTMLButtonElement).click();
    expect(window.document.getElementById("workspace-dialog")?.hidden).toBe(false);
    (window.document.getElementById("workspace-name") as HTMLInputElement).value = "   ";
    (window.document.getElementById("workspace-submit") as HTMLButtonElement).click();
    expect(window.document.getElementById("workspace-form-error")?.textContent).toContain("1 ile 80");
    expect(calls.some((call) => call.method === "POST" && call.url === "/api/workspaces")).toBe(false);

    (window.document.getElementById("workspace-name") as HTMLInputElement).value = "Orders";
    await wait(5);
    (window.document.getElementById("workspace-form-error") as HTMLElement).hidden = true;
    (window.document.getElementById("workspace-name") as HTMLInputElement).value = "Orders";
    (window.document.getElementById("workspace-submit") as HTMLButtonElement).click();
    await wait(80);
    const created = calls.find((call) => call.method === "POST" && call.url === "/api/workspaces");
    expect(created?.body).toEqual({ name: "Orders" });
    expect(window.document.querySelectorAll(".workspace-card")).toHaveLength(3);
    expect(state.getProjects().map((item) => item.name)).toContain("Orders");
    expect(window.document.getElementById("toast")?.textContent).toContain("oluşturuldu");

    // Rename.
    const rename = window.document.querySelector<HTMLButtonElement>('.rename-workspace[data-id="w1"]');
    rename!.click();
    expect(window.document.getElementById("workspace-dialog-title")?.textContent).toContain("yeniden adlandır");
    const nameInput = window.document.getElementById("workspace-name") as HTMLInputElement;
    expect(nameInput.value).toBe("Auth service");
    nameInput.value = "Identity";
    (window.document.getElementById("workspace-submit") as HTMLButtonElement).click();
    await wait(80);
    const patched = calls.find((call) => call.method === "PATCH");
    expect(patched?.url).toBe("/api/workspaces/w1");
    expect(patched?.body).toEqual({ name: "Identity" });
    expect(window.document.querySelector(".workspace-card")?.textContent).toContain("Identity");

    // Delete: cancel sends nothing, confirm sends DELETE.
    const remove = window.document.querySelector<HTMLButtonElement>('.delete-workspace[data-id="w1"]');
    remove!.click();
    expect(window.document.getElementById("confirm-dialog")?.hidden).toBe(false);
    expect(window.document.getElementById("confirm-message")?.textContent).toContain("geri alınamaz");
    (window.document.getElementById("confirm-cancel") as HTMLButtonElement).click();
    await wait();
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);

    remove!.click();
    (window.document.getElementById("confirm-ok") as HTMLButtonElement).click();
    await wait(80);
    const deleted = calls.find((call) => call.method === "DELETE");
    expect(deleted?.url).toBe("/api/workspaces/w1");
    expect(window.document.querySelectorAll(".workspace-card")).toHaveLength(2);
    expect(state.getProjects().map((item) => item.id)).not.toContain("w1");
    dom.window.close();
  });

  it("shows a meaningful empty state and an error banner with retry", async () => {
    let fail = true;
    const { dom, calls } = render(WORKSPACES_PAGE, {
      path: "/workspace",
      routes: {
        "GET /api/me": () =>
          response(200, { user: { id: "u1", plan: "free", email: "a@example.test", authenticated: true }, csrfToken: "csrf-1" }),
        "GET /api/workspaces": () =>
          fail
            ? response(500, { error: "Server exploded", code: "internal_error" })
            : response(200, { workspaces: [], count: 0, empty: true, mode: "file" }),
      },
    });
    const { window } = dom;
    await wait();
    expect(window.document.getElementById("workspace-banner")?.hidden).toBe(false);
    expect(window.document.getElementById("workspace-banner")?.textContent).toContain("Server exploded");
    fail = false;
    (window.document.getElementById("workspace-retry") as HTMLButtonElement).click();
    await wait(80);
    expect(window.document.getElementById("workspace-banner")?.hidden).toBe(true);
    expect(window.document.getElementById("workspace-empty")?.hidden).toBe(false);
    expect(window.document.getElementById("workspace-empty")?.textContent).toContain("Henüz proje yok");
    expect(window.document.getElementById("workspace-count")?.textContent).toBe("0 workspace");
    expect(calls.filter((call) => call.url === "/api/workspaces")).toHaveLength(2);
    dom.window.close();
  });
});

describe("plan and quota screen", () => {
  const quotaBody = {
    plan: "pro",
    period: { start: "2026-12-01T00:00:00.000Z", end: "2027-01-01T00:00:00.000Z" },
    resetsAt: "2027-01-01T00:00:00.000Z",
    quota: {
      generate: { limit: 100, used: 40, remaining: 60 },
      chat: { limit: 50, used: 10, remaining: 40 },
      reverse: { limit: 10, used: 0, remaining: 10 },
      sandbox: { limit: 20, used: 19, remaining: 1 },
    },
    credits: { balance: 7 },
    usage: {
      daily: { used: 3, since: "2026-12-17T15:00:00.000Z" },
      weekly: { used: 11, since: "2026-12-11T15:00:00.000Z" },
    },
  };

  it("shows plan, monthly quota, credits, reset date, usage and action rows", async () => {
    const { dom } = render(PLAN_PAGE, {
      path: "/hesap/plan",
      routes: {
        "GET /api/me": () =>
          response(200, {
            user: { id: "u1", plan: "pro", email: "ada@example.test", authenticated: true },
            trial: { endsAt: "2026-12-31T00:00:00.000Z", active: true },
            quotas: {},
            csrfToken: "csrf-p",
          }),
        "GET /api/quota": () => response(200, quotaBody),
      },
    });
    const { window } = dom;
    await wait();
    expect(window.document.getElementById("plan-loading")?.hidden).toBe(true);
    expect(window.document.getElementById("plan-content")?.hidden).toBe(false);
    expect(window.document.getElementById("plan-name")?.textContent).toBe("Pro");
    expect(window.document.getElementById("quota-generate-value")?.textContent).toBe("40 / 100");
    expect(window.document.getElementById("quota-generate-progress")?.getAttribute("aria-valuenow")).toBe("40");
    expect(window.document.getElementById("credits-balance")?.textContent).toBe("7");
    expect(window.document.getElementById("usage-daily")?.textContent).toBe("3");
    expect(window.document.getElementById("usage-weekly")?.textContent).toBe("11");
    expect(window.document.getElementById("plan-resets")?.textContent).toContain("tarihinde sıfırlanır");
    expect(window.document.querySelectorAll(".quota-row")).toHaveLength(4);
    expect(window.document.querySelector('.quota-row[data-action="sandbox"]')?.textContent).toContain("1 kaldı");
    expect(window.document.getElementById("header-email")?.textContent).toBe("ada@example.test");
    expect(window.document.getElementById("start-generate") as HTMLButtonElement).toMatchObject({ disabled: false });
    expect(window.document.getElementById("start-reason")?.hidden).toBe(true);
    expect(window.document.getElementById("trial-text")?.textContent).toContain("Deneme aktif");
    expect(window.document.getElementById("start-trial")?.hidden).toBe(true);
    dom.window.close();
  });

  it("disables the action with a visible reason when quota and credits are exhausted, and handles billing_disabled", async () => {
    const { dom, calls } = render(PLAN_PAGE, {
      path: "/hesap/plan",
      routes: {
        "GET /api/me": () =>
          response(200, {
            user: { id: "u1", plan: "free", email: "ada@example.test", authenticated: true },
            trial: { endsAt: null, active: false },
            quotas: {},
            csrfToken: "csrf-free",
          }),
        "GET /api/quota": () =>
          response(200, {
            ...quotaBody,
            plan: "free",
            quota: {
              generate: { limit: 50, used: 50, remaining: 0 },
              chat: { limit: 25, used: 0, remaining: 25 },
              reverse: { limit: 5, used: 0, remaining: 5 },
              sandbox: { limit: 5, used: 0, remaining: 5 },
            },
            credits: { balance: 0 },
          }),
        "POST /api/billing/checkout": () =>
          response(503, { message: "billing_disabled", code: "billing_disabled" }),
      },
    });
    const { window } = dom;
    await wait();
    const start = window.document.getElementById("start-generate") as HTMLButtonElement;
    expect(start.disabled).toBe(true);
    expect(start.getAttribute("aria-describedby")).toBe("start-reason");
    const reason = window.document.getElementById("start-reason");
    expect(reason?.hidden).toBe(false);
    expect(reason?.textContent).toContain("aylık kota doldu");
    expect(reason?.textContent).toContain("kredi bakiyesi yok");
    expect(window.document.querySelector('.quota-row[data-action="generate"]')?.textContent).toContain("doldu");
    expect(window.document.getElementById("start-trial")?.hidden).toBe(false);

    const upgrade = window.document.getElementById("upgrade-button") as HTMLButtonElement;
    upgrade.click();
    await wait();
    expect(calls.filter((call) => call.method === "POST" && call.url === "/api/billing/checkout")).toHaveLength(1);
    expect(upgrade.textContent).toBe("Destek ile iletişim");
    expect(upgrade.disabled).toBe(true);
    expect(window.document.getElementById("plan-banner")?.hidden).toBe(false);
    expect(window.document.getElementById("plan-banner-code")?.textContent).toBe("billing_disabled");
    upgrade.click();
    await wait();
    expect(calls.filter((call) => call.method === "POST" && call.url === "/api/billing/checkout")).toHaveLength(1);
    dom.window.close();
  });

  it("shows a retryable error banner when /api/quota fails", async () => {
    const { dom } = render(PLAN_PAGE, {
      path: "/hesap/plan",
      routes: {
        "GET /api/me": () => response(200, { user: { id: "u1", plan: "pro" }, trial: { active: false }, quotas: {} }),
        "GET /api/quota": () => response(500, { error: "Quota store down", code: "internal_error" }),
      },
    });
    const { window } = dom;
    await wait();
    expect(window.document.getElementById("plan-banner")?.hidden).toBe(false);
    expect(window.document.getElementById("plan-banner")?.textContent).toContain("Quota store down");
    expect(window.document.getElementById("plan-content")?.hidden).toBe(true);
    dom.window.close();
  });
});

describe("settings screen", () => {
  function settingsRoutes() {
    let keys: Array<{ id: string; name: string; prefix: string; createdAt: string; lastUsedAt: string | null; revokedAt: string | null }> = [
      { id: "k1", name: "CI token", prefix: "arch_live_abc", createdAt: "2026-12-01T00:00:00.000Z", lastUsedAt: null, revokedAt: null },
      { id: "k2", name: "Old key", prefix: "arch_live_def", createdAt: "2026-11-01T00:00:00.000Z", lastUsedAt: "2026-11-02T00:00:00.000Z", revokedAt: "2026-11-03T00:00:00.000Z" },
    ];
    // Dates are relative to now: the screen hides the revoke button of an
    // expired session, so a fixed date would make this test expire one day.
    const hour = 60 * 60 * 1000;
    const at = (offsetHours: number) => new Date(Date.now() + offsetHours * hour).toISOString();
    let sessions: Array<{ id: string; createdAt: string; expiresAt: string; revokedAt: string | null; current: boolean }> = [
      { id: "s1-current", createdAt: at(-24), expiresAt: at(24), revokedAt: null, current: true },
      { id: "s2-other", createdAt: at(-48), expiresAt: at(24), revokedAt: null, current: false },
      { id: "s3-old", createdAt: at(-240), expiresAt: at(-216), revokedAt: null, current: false },
    ];
    const profile = { id: "u1", name: "Furkan", email: "ada@example.test", plan: "pro" };
    let profilePatchResult: FakeResponse | null = null;
    const routes: Record<string, Handler> = {
      "GET /api/me": () =>
        response(200, {
          user: { id: "u1", plan: "pro", email: "ada@example.test", authenticated: true },
          trial: { endsAt: null, active: false },
          quotas: {},
          csrfToken: "csrf-s",
        }),
      "GET /api/settings/profile": () => response(200, { profile }),
      "PATCH /api/settings/profile": (call) => {
        if (profilePatchResult) return profilePatchResult;
        const body = call.body as { name?: string | null; email?: string };
        return response(200, { profile: { ...profile, name: body.name ?? profile.name, email: body.email ?? profile.email } });
      },
      "GET /api/keys": () => response(200, { keys }),
      "POST /api/keys": (call) => {
        const name = String((call.body as { name?: string }).name ?? "");
        const created = { id: "k3", name, prefix: "arch_live_new", createdAt: "2026-12-18T12:00:00.000Z", lastUsedAt: null, revokedAt: null };
        keys = keys.concat([created]);
        return response(201, { token: "arch_live_new_SOOPERSECRET", key: created });
      },
      "DELETE /api/keys/k1": () => {
        keys = keys.map((key) => (key.id === "k1" ? { ...key, revokedAt: "2026-12-18T12:30:00.000Z" } : key));
        return response(200, { revoked: true });
      },
      "GET /api/settings/sessions": () => response(200, { sessions }),
      "DELETE /api/settings/sessions/s2-other": () => {
        sessions = sessions.map((session) => (session.id === "s2-other" ? { ...session, revokedAt: "2026-12-18T12:40:00.000Z" } : session));
        return response(200, { revoked: true, sessionId: "s2-other" });
      },
      "POST /api/settings/sessions/revoke-others": () => {
        sessions = sessions.map((session) => (session.current ? session : { ...session, revokedAt: "2026-12-18T12:50:00.000Z" }));
        return response(200, { revoked: 1 });
      },
    };
    return {
      routes,
      setProfilePatchResult: (value: FakeResponse | null) => { profilePatchResult = value; },
      getKeys: () => keys,
      getSessions: () => sessions,
    };
  }

  it("loads and updates the profile, showing server errors with codes", async () => {
    const state = settingsRoutes();
    state.setProfilePatchResult(response(409, { error: "This email address already has an account.", code: "email_taken" }));
    const { dom, calls } = render(SETTINGS_PAGE, { path: "/hesap/ayarlar", routes: state.routes });
    const { window } = dom;
    await wait();

    expect(window.document.getElementById("profile-loading")?.hidden).toBe(true);
    expect(window.document.getElementById("profile-form")?.hidden).toBe(false);
    expect((window.document.getElementById("profile-name") as HTMLInputElement).value).toBe("Furkan");
    expect((window.document.getElementById("profile-email") as HTMLInputElement).value).toBe("ada@example.test");
    expect(window.document.getElementById("profile-plan")?.textContent).toBe("pro");

    (window.document.getElementById("profile-name") as HTMLInputElement).value = "  Yeni Ad  ";
    (window.document.getElementById("profile-email") as HTMLInputElement).value = "new@example.test";
    (window.document.getElementById("profile-save") as HTMLButtonElement).click();
    await wait();
    const patched = calls.find((call) => call.method === "PATCH" && call.url === "/api/settings/profile");
    expect(patched?.body).toEqual({ name: "Yeni Ad", email: "new@example.test" });
    expect(patched?.headers["x-csrf-token"]).toBe("csrf-s");
    const error = window.document.getElementById("profile-error");
    expect(error?.hidden).toBe(false);
    expect(error?.textContent).toContain("hesap var");
    expect(error?.textContent).toContain("email_taken");
    expect(window.document.getElementById("profile-email")?.getAttribute("aria-invalid")).toBe("true");

    // Local validation rejects an empty email before sending.
    state.setProfilePatchResult(null);
    const before = calls.filter((call) => call.method === "PATCH").length;
    (window.document.getElementById("profile-email") as HTMLInputElement).value = "   ";
    (window.document.getElementById("profile-save") as HTMLButtonElement).click();
    await wait();
    expect(calls.filter((call) => call.method === "PATCH")).toHaveLength(before);
    expect(window.document.getElementById("profile-error")?.textContent).toContain("Geçerli bir e-posta");
    dom.window.close();
  });

  it("creates a key, shows the plain token once, masks the list and confirms revocation", async () => {
    const state = settingsRoutes();
    const copied: string[] = [];
    const { dom, calls } = render(SETTINGS_PAGE, { path: "/hesap/ayarlar", routes: state.routes, copied });
    const { window } = dom;
    await wait();

    expect(window.document.querySelectorAll(".key-row")).toHaveLength(2);
    expect(window.document.querySelector(".key-prefix")?.textContent).toBe("arch_live_abc…");
    expect(window.document.querySelector(".key-revoked")?.textContent).toBe("İptal edildi");
    expect(window.document.querySelectorAll(".revoke-key")).toHaveLength(1);
    expect(window.document.getElementById("keys-list")?.textContent).not.toContain("SOOPERSECRET");

    (window.document.getElementById("key-name") as HTMLInputElement).value = "Deploy token";
    (window.document.getElementById("key-create") as HTMLButtonElement).click();
    await wait(80);
    const created = calls.find((call) => call.method === "POST" && call.url === "/api/keys");
    expect(created?.body).toEqual({ name: "Deploy token" });
    expect(created?.headers["x-csrf-token"]).toBe("csrf-s");
    expect(window.document.getElementById("token-dialog")?.hidden).toBe(false);
    expect(window.document.getElementById("token-value")?.textContent).toBe("arch_live_new_SOOPERSECRET");
    expect(window.document.querySelectorAll(".key-row")).toHaveLength(3);
    expect(window.document.getElementById("keys-list")?.textContent).not.toContain("SOOPERSECRET");
    expect(window.document.getElementById("keys-list")?.textContent).toContain("Deploy token");

    (window.document.getElementById("copy-token") as HTMLButtonElement).click();
    await wait();
    expect(copied).toEqual(["arch_live_new_SOOPERSECRET"]);
    (window.document.getElementById("token-done") as HTMLButtonElement).click();
    expect(window.document.getElementById("token-dialog")?.hidden).toBe(true);
    expect(window.document.getElementById("token-value")?.textContent).toBe("");

    // Revocation needs confirmation; cancel sends nothing.
    const revoke = window.document.querySelector<HTMLButtonElement>('.revoke-key[data-id="k1"]');
    revoke!.click();
    expect(window.document.getElementById("confirm-dialog")?.hidden).toBe(false);
    expect(window.document.getElementById("confirm-message")?.textContent).toContain("CI token");
    (window.document.getElementById("confirm-cancel") as HTMLButtonElement).click();
    await wait();
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);

    revoke!.click();
    (window.document.getElementById("confirm-ok") as HTMLButtonElement).click();
    await wait(80);
    const deleted = calls.find((call) => call.method === "DELETE");
    expect(deleted?.url).toBe("/api/keys/k1");
    expect(deleted?.headers["x-csrf-token"]).toBe("csrf-s");
    expect(window.document.querySelector('.key-row[data-key-id="k1"]')?.textContent).toContain("İptal edildi");
    expect(window.document.querySelectorAll(".revoke-key")).toHaveLength(1);
    expect(window.document.querySelector('.revoke-key')?.getAttribute("data-id")).toBe("k3");
    expect(state.getKeys().find((key) => key.id === "k1")?.revokedAt).toBeTruthy();
    expect(window.document.getElementById("toast")?.textContent).toContain("iptal edildi");
    dom.window.close();
  });

  it("lists sessions, revokes one other session and revokes the rest after confirmation", async () => {
    const state = settingsRoutes();
    const { dom, calls } = render(SETTINGS_PAGE, { path: "/hesap/ayarlar", routes: state.routes });
    const { window } = dom;
    await wait();

    expect(window.document.querySelectorAll(".session-row")).toHaveLength(3);
    expect(window.document.querySelector('.session-row[data-session-id="s1-current"]')?.textContent).toContain("Bu cihaz");
    expect(window.document.querySelector('.session-row[data-session-id="s3-old"]')?.textContent).toContain("Süresi doldu");
    expect(window.document.querySelectorAll(".revoke-session")).toHaveLength(2);
    const revokeOthers = window.document.getElementById("revoke-others") as HTMLButtonElement;
    expect(revokeOthers.disabled).toBe(false);
    expect(window.document.getElementById("revoke-others-reason")?.hidden).toBe(true);

    const other = window.document.querySelector<HTMLButtonElement>('.revoke-session[data-id="s2-other"]');
    other!.click();
    (window.document.getElementById("confirm-ok") as HTMLButtonElement).click();
    await wait(80);
    const deleted = calls.find((call) => call.method === "DELETE");
    expect(deleted?.url).toBe("/api/settings/sessions/s2-other");
    expect(deleted?.headers["x-csrf-token"]).toBe("csrf-s");
    expect(window.document.querySelector('.session-row[data-session-id="s2-other"]')?.textContent).toContain("Sonlandırıldı");
    expect(revokeOthers.disabled).toBe(true);
    expect(window.document.getElementById("revoke-others-reason")?.hidden).toBe(false);

    // Make another session active again so revoke-others has work to do.
    state.getSessions()[1].revokedAt = null;
    (window.document.getElementById("settings-retry") as HTMLButtonElement).click();
    await wait(80);
    const retryRevokeOthers = window.document.getElementById("revoke-others") as HTMLButtonElement;
    expect(retryRevokeOthers.disabled).toBe(false);
    retryRevokeOthers.click();
    expect(window.document.getElementById("confirm-dialog")?.hidden).toBe(false);
    expect(window.document.getElementById("confirm-message")?.textContent).toContain("Bu cihaz dışındaki");
    (window.document.getElementById("confirm-ok") as HTMLButtonElement).click();
    await wait(80);
    const revokeCall = calls.find((call) => call.method === "POST" && call.url === "/api/settings/sessions/revoke-others");
    expect(revokeCall?.body).toEqual({});
    expect(window.document.getElementById("toast")?.textContent).toContain("1 oturum sonlandırıldı");
    dom.window.close();
  });

  it("changes and saves the interface language from the settings screen", async () => {
    const state = settingsRoutes();
    state.routes["GET /api/settings/profile"] = () =>
      response(200, { profile: { id: "u1", name: "Furkan", email: "ada@example.test", plan: "pro", locale: "tr" } });
    state.routes["PATCH /api/settings/profile"] = (call) => {
      const body = call.body as { locale?: string };
      return response(200, { profile: { id: "u1", name: "Furkan", email: "ada@example.test", plan: "pro", locale: body.locale } });
    };
    state.routes["GET /api/i18n?locale=fr"] = () =>
      response(200, {
        locale: "fr",
        defaultLocale: "en",
        locales: [],
        messages: { "settings.language": "Langue", "settings.languageSaved": "Langue enregistrée." },
      });
    const { dom, calls } = render(SETTINGS_PAGE, { path: "/hesap/ayarlar", routes: state.routes });
    const { window } = dom;
    await wait();

    const select = window.document.getElementById("language-select") as HTMLSelectElement;
    expect(select.options).toHaveLength(8);
    expect(select.value).toBe("tr");
    select.value = "fr";
    select.dispatchEvent(new window.Event("change", { bubbles: true }));
    await wait(80);

    const patched = calls.find((call) => call.method === "PATCH" && call.url === "/api/settings/profile");
    expect(patched?.body).toEqual({ locale: "fr" });
    expect(patched?.headers["x-csrf-token"]).toBe("csrf-s");
    expect(window.document.documentElement.lang).toBe("fr");
    expect(window.document.getElementById("language-title")?.textContent).toBe("Langue");
    dom.window.close();
  });
});

describe("language selection over HTTP", () => {
  it("serves pages and /api/i18n in the saved profile language", async () => {
    const hosted = createServer({
      rateLimitPerMinute: 0,
      auth: {
        issuerUrl: "https://auth.example.test",
        store: createMemoryAuthStore(),
        sessionSecret: "screens-locale-secret",
      },
    });
    await new Promise<void>((resolve) => hosted.listen(0, "127.0.0.1", () => resolve()));
    const hostedUrl = `http://127.0.0.1:${(hosted.address() as AddressInfo).port}`;
    try {
      const plain = await (await fetch(`${hostedUrl}/workspace`)).text();
      expect(plain).toContain('<html lang="tr">');
      expect(plain).toContain("Workspace'ler");

      const registered = await fetch(`${hostedUrl}/api/auth/register`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "locale@example.test", password: "correct horse battery" }),
      });
      expect(registered.status).toBe(201);
      const cookie = (registered.headers.getSetCookie?.() ?? [])[0]?.split(";")[0] ?? "";
      const body = (await registered.json()) as { csrfToken: string };

      const saved = await fetch(`${hostedUrl}/api/settings/profile`, {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie, "x-csrf-token": body.csrfToken },
        body: JSON.stringify({ locale: "de" }),
      });
      expect(saved.status).toBe(200);
      const savedBody = (await saved.json()) as { profile: { locale: string } };
      expect(savedBody.profile.locale).toBe("de");

      const catalog = (await (await fetch(`${hostedUrl}/api/i18n`, { headers: { cookie } })).json()) as {
        locale: string;
        messages: Record<string, string>;
      };
      expect(catalog.locale).toBe("de");
      expect(catalog.messages["canvas.title"]).toBe("Architektur-Canvas");
      expect(catalog.messages["nav.settings"]).toBe("Einstellungen");

      const germanPage = await (await fetch(`${hostedUrl}/hesap/ayarlar`, { headers: { cookie } })).text();
      expect(germanPage).toContain('<html lang="de">');
      expect(germanPage).toContain("Einstellungen");
      expect(germanPage).toContain("Sprache");
      expect(germanPage).toContain('<option value="de" selected>');

      const canvasPage = await (await fetch(`${hostedUrl}/workspace/demo`, { headers: { cookie } })).text();
      expect(canvasPage).toContain('<html lang="de">');
      expect(canvasPage).toContain("Architektur-Canvas");

      const explicit = (await (await fetch(`${hostedUrl}/api/i18n?locale=fr`)).json()) as { locale: string };
      expect(explicit.locale).toBe("fr");
    } finally {
      await new Promise<void>((resolve, reject) => hosted.close((error) => (error ? reject(error) : resolve())));
    }
  });

  it("keeps a local-mode language choice through the locale cookie", async () => {
    const local = createServer({ rateLimitPerMinute: 0 });
    await new Promise<void>((resolve) => local.listen(0, "127.0.0.1", () => resolve()));
    const localUrl = `http://127.0.0.1:${(local.address() as AddressInfo).port}`;
    try {
      const response = await fetch(`${localUrl}/api/settings/profile`, {
        method: "PATCH",
        headers: { "content-type": "application/json", "x-csrf-token": "local" },
        body: JSON.stringify({ locale: "es" }),
      });
      expect(response.status).toBe(200);
      const payload = (await response.json()) as { profile: { locale: string } };
      expect(payload.profile.locale).toBe("es");
      const setCookie = response.headers.getSetCookie?.() ?? [];
      expect(setCookie.join(";")).toContain("arch_locale=es");

      const cookie = "arch_locale=es";
      const page = await (await fetch(`${localUrl}/workspace`, { headers: { cookie } })).text();
      expect(page).toContain('<html lang="es">');
      expect(page).toContain("Espacios de trabajo");

      const catalog = (await (await fetch(`${localUrl}/api/i18n`, { headers: { cookie } })).json()) as {
        locale: string;
        messages: Record<string, string>;
      };
      expect(catalog.locale).toBe("es");
      expect(catalog.messages["canvas.title"]).toBe("Lienzo de arquitectura");
    } finally {
      await new Promise<void>((resolve, reject) => local.close((error) => (error ? reject(error) : resolve())));
    }
  });
});

describe("CAD command palette and notices", () => {
  function routes(extra: Record<string, Handler> = {}) {
    return {
      "GET /api/me": () =>
        response(200, {
          user: { id: "local", plan: "pro", email: null, authenticated: false },
          trial: { endsAt: null, active: false },
          quotas: {},
        }),
      "GET /api/workspaces": () => response(200, { workspaces: [], count: 0, empty: true, mode: "memory" }),
      ...extra,
    };
  }

  it("filters the page palette with typing and runs the selected command with Enter", async () => {
    const { dom } = render(WORKSPACES_PAGE, { path: "/workspace", routes: routes() });
    await wait();
    const { window } = dom;
    const doc = window.document;
    doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }));
    const palette = doc.getElementById("command-palette") as HTMLElement;
    expect(palette.hidden).toBe(false);
    const input = doc.getElementById("command-input") as HTMLInputElement;
    input.value = "tema";
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
    const visible = Array.from(palette.querySelectorAll("a")).filter((link) => !(link.parentNode as HTMLElement).hidden);
    expect(visible).toHaveLength(1);
    expect(visible[0].textContent).toContain("Temayı değiştir");
    expect(visible[0].getAttribute("aria-selected")).toBe("true");
    const before = doc.documentElement.getAttribute("data-theme");
    input.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect(doc.documentElement.getAttribute("data-theme")).not.toBe(before);
    expect(palette.hidden).toBe(true);
    dom.window.close();
  });

  it("shows a workspace error as one technical-coded notice and marks the button error", async () => {
    const { dom } = render(WORKSPACES_PAGE, {
      path: "/workspace",
      routes: routes({ "POST /api/workspaces": () => response(422, { error: "Invalid name", code: "invalid_name" }) }),
    });
    await wait();
    const { window } = dom;
    const doc = window.document;
    (doc.getElementById("new-workspace") as HTMLButtonElement).click();
    (doc.getElementById("workspace-name") as HTMLInputElement).value = "Orders";
    const submit = doc.getElementById("workspace-submit") as HTMLButtonElement;
    submit.click();
    await wait();
    expect(submit.getAttribute("data-state")).toBe("error");
    const notice = doc.getElementById("toast") as HTMLElement;
    expect(notice.hidden).toBe(false);
    expect(notice.textContent).toMatch(/^E400 · /);
    expect(doc.querySelectorAll("#toast")).toHaveLength(1);
    dom.window.close();
  });
});
