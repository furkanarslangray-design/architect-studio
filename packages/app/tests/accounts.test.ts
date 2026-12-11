import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";

import { afterAll, describe, expect, it } from "vitest";

import { createAuthStoreFromEnv } from "../src/auth-store";
import { DEFAULT_OWNER, createProjectStore } from "../src/store";
import { createSessionService } from "../src/sessions";
import { createServer } from "../src/server";

const SECRET = "test-session-secret";
const PASSWORD = "correct horse battery";
const tempDirs: string[] = [];

afterAll(async () => {
  for (const dir of tempDirs) await rm(dir, { recursive: true, force: true });
});

async function start(options: { dbPath?: string; store?: ReturnType<typeof createAuthStoreFromEnv>["store"] } = {}) {
  const server = createServer({
    rateLimitPerMinute: 0,
    ...(options.dbPath ? { dbPath: options.dbPath } : {}),
    auth: {
      sessionSecret: SECRET,
      ...(options.store ? { store: options.store } : {}),
    },
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    baseUrl,
    async stop() {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    },
  };
}

function cookieOf(response: Response): string {
  return (response.headers.getSetCookie?.() ?? [])[0]?.split(";")[0] ?? "";
}

const json = { "content-type": "application/json" };

async function register(baseUrl: string, email: string) {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: json,
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  const body = (await response.json()) as { user: { id: string; email: string }; csrfToken: string };
  return { response, body, cookie: cookieOf(response) };
}

async function login(baseUrl: string, email: string, password: string) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: json,
    body: JSON.stringify({ email, password }),
  });
  return { response, cookie: cookieOf(response) };
}

function me(baseUrl: string, cookie?: string) {
  return fetch(`${baseUrl}/api/me`, { headers: cookie ? { cookie } : {} });
}

describe("accounts and sessions", () => {
  it("registers, signs in, reads /api/me and signs out", async () => {
    const app = await start();
    try {
      const created = await register(app.baseUrl, "Ada@Example.test");
      expect(created.response.status).toBe(201);
      expect(created.body.user.email).toBe("ada@example.test");
      expect(created.cookie).toContain("architect_session=");
      // The cookie is HttpOnly and SameSite=Lax, so a script cannot read it and a
      // cross-site form does not send it on a write.
      const setCookie = created.response.headers.getSetCookie()[0];
      expect(setCookie).toContain("HttpOnly");
      expect(setCookie).toContain("SameSite=Lax");
      expect(setCookie).toContain("Max-Age=28800");

      const profile = await me(app.baseUrl, created.cookie);
      expect(profile.status).toBe(200);
      const body = (await profile.json()) as {
        user: { id: string; plan: string; email: string; authenticated: boolean };
        quotas: { generate: number };
        csrfToken: string;
      };
      expect(body.user).toMatchObject({
        id: created.body.user.id,
        plan: "free",
        email: "ada@example.test",
        authenticated: true,
      });
      expect(body.quotas.generate).toBe(50);
      // The token the browser echoes on a write is the one the session signs.
      expect(body.csrfToken).toBe(created.body.csrfToken);

      const signedIn = await login(app.baseUrl, "ada@example.test", PASSWORD);
      expect(signedIn.response.status).toBe(200);
      expect((await me(app.baseUrl, signedIn.cookie)).status).toBe(200);

      const authenticated = (await (await me(app.baseUrl, signedIn.cookie)).json()) as { csrfToken: string };
      const signedOut = await fetch(`${app.baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: { cookie: signedIn.cookie, "x-csrf-token": authenticated.csrfToken },
      });
      expect(signedOut.status).toBe(200);
      // The browser cookie is emptied; the session row is revoked below.
      expect(cookieOf(signedOut)).toBe("architect_session=");
      expect(signedOut.headers.getSetCookie()[0]).toContain("Max-Age=0");

      // The stored session is revoked, so the old cookie is refused.
      const after = await me(app.baseUrl, signedIn.cookie);
      expect(after.status).toBe(401);
      expect(await after.json()).toMatchObject({ code: "session_expired" });
    } finally {
      await app.stop();
    }
  }, 60_000);

  it("refuses an expired session with 401", async () => {
    const store = createAuthStoreFromEnv({}).store;
    const app = await start({ store });
    try {
      const account = await register(app.baseUrl, "expired@example.test");
      // A session created with a window that is already over: the same store the
      // server reads, so the lookup path is the real one.
      const past = createSessionService({ store, secret: SECRET, ttlMs: -1_000 });
      const expired = await past.create(account.body.user.id);
      const response = await me(app.baseUrl, `architect_session=${encodeURIComponent(expired.cookie.split("=")[1])}`);
      expect(response.status).toBe(401);
      expect(await response.json()).toMatchObject({ code: "session_expired" });
    } finally {
      await app.stop();
    }
  }, 60_000);

  it("answers 429 after ten wrong passwords", async () => {
    const app = await start();
    try {
      await register(app.baseUrl, "throttle@example.test");
      for (let attempt = 1; attempt <= 10; attempt += 1) {
        const wrong = await login(app.baseUrl, "throttle@example.test", "wrong-password");
        expect(wrong.response.status, `attempt ${attempt}`).toBe(401);
      }
      const blocked = await login(app.baseUrl, "throttle@example.test", PASSWORD);
      expect(blocked.response.status).toBe(429);
      expect(await blocked.response.json()).toMatchObject({ code: "rate_limited" });
      expect(blocked.response.headers.get("retry-after")).toBe("900");

      // The right password does not help while the address is blocked.
      const anonymous = await login(app.baseUrl, "other@example.test", PASSWORD);
      expect(anonymous.response.status).toBe(429);
    } finally {
      await app.stop();
    }
  }, 60_000);

  it("refuses a state-changing request without the CSRF token", async () => {
    const app = await start();
    try {
      const account = await register(app.baseUrl, "csrf@example.test");

      const missing = await fetch(`${app.baseUrl}/api/projects`, {
        method: "POST",
        headers: { ...json, cookie: account.cookie },
        body: JSON.stringify({ name: "no token" }),
      });
      expect(missing.status).toBe(403);
      expect(await missing.json()).toMatchObject({ code: "csrf_failed" });

      const wrong = await fetch(`${app.baseUrl}/api/projects`, {
        method: "POST",
        headers: { ...json, cookie: account.cookie, "x-csrf-token": "not-the-token" },
        body: JSON.stringify({ name: "wrong token" }),
      });
      expect(wrong.status).toBe(403);

      const allowed = await fetch(`${app.baseUrl}/api/projects`, {
        method: "POST",
        headers: { ...json, cookie: account.cookie, "x-csrf-token": account.body.csrfToken },
        body: JSON.stringify({ name: "with token" }),
      });
      expect(allowed.status).toBe(201);
      expect(await allowed.json()).toMatchObject({ project: { name: "with token" } });

      // A sign-out is a write too.
      const logout = await fetch(`${app.baseUrl}/api/auth/logout`, {
        method: "POST",
        headers: { cookie: account.cookie },
      });
      expect(logout.status).toBe(403);

      // A GET needs no token.
      const list = await fetch(`${app.baseUrl}/api/projects`, { headers: { cookie: account.cookie } });
      expect(list.status).toBe(200);
    } finally {
      await app.stop();
    }
  }, 60_000);

  it("answers 403 for another account's project on both the API and the panel path", async () => {
    const app = await start();
    try {
      const alice = await register(app.baseUrl, "alice@example.test");
      const bob = await register(app.baseUrl, "bob@example.test");

      const created = await fetch(`${app.baseUrl}/api/projects`, {
        method: "POST",
        headers: { ...json, cookie: alice.cookie, "x-csrf-token": alice.body.csrfToken },
        body: JSON.stringify({ name: "alice only" }),
      });
      const projectId = ((await created.json()) as { project: { id: string } }).project.id;

      // Alice can read it.
      expect((await fetch(`${app.baseUrl}/api/projects/${projectId}`, { headers: { cookie: alice.cookie } })).status).toBe(200);

      // Bob cannot, by the same route the panel reads.
      const read = await fetch(`${app.baseUrl}/api/projects/${projectId}`, { headers: { cookie: bob.cookie } });
      expect(read.status).toBe(403);
      expect(await read.json()).toMatchObject({ code: "forbidden" });

      // Nor can he write to it.
      const write = await fetch(`${app.baseUrl}/api/projects/${projectId}/revisions`, {
        method: "POST",
        headers: { ...json, cookie: bob.cookie, "x-csrf-token": bob.body.csrfToken },
        body: JSON.stringify({
          state: {
            version: 1,
            nodes: [{ id: "n1", kind: "service", name: "api", props: {} }],
            edges: [],
            decisions: [],
            entities: [],
          },
        }),
      });
      expect(write.status).toBe(403);

      // Bob's list never mentions it, and an unknown id is still 404.
      const list = (await (await fetch(`${app.baseUrl}/api/projects`, { headers: { cookie: bob.cookie } })).json()) as {
        projects: Array<{ id: string }>;
      };
      expect(list.projects).toEqual([]);
      expect(
        (await fetch(`${app.baseUrl}/api/projects/00000000-0000-4000-8000-0000000000ff`, { headers: { cookie: bob.cookie } }))
          .status,
      ).toBe(404);
    } finally {
      await app.stop();
    }
  }, 60_000);

  it("keeps rows written before accounts and gives them their owner", async () => {
    const dir = await mkdtemp(join(tmpdir(), "architect-accounts-"));
    tempDirs.push(dir);
    const dbPath = join(dir, "architect.db");
    const app = await start({ dbPath });
    let projectId = "";
    try {
      // Local mode, no session: this is the pre-account write path.
      const created = await fetch(`${app.baseUrl}/api/projects`, {
        method: "POST",
        headers: json,
        body: JSON.stringify({ name: "legacy project" }),
      });
      expect(created.status).toBe(201);
      projectId = ((await created.json()) as { project: { id: string } }).project.id;
    } finally {
      await app.stop();
    }

    // Reopen the file the way a new process would: the row is still there and it
    // has exactly one owner, the same id local mode resolves to.
    const reopened = createProjectStore({ path: dbPath });
    try {
      expect(reopened.forUser(DEFAULT_OWNER).getProject(projectId)).toMatchObject({
        id: projectId,
        name: "legacy project",
      });
      expect(reopened.forUser("00000000-0000-4000-8000-000000000042").getProject(projectId)).toBeUndefined();

      const sqlite = require("node:sqlite") as typeof import("node:sqlite");
      const db = new sqlite.DatabaseSync(dbPath);
      try {
        const row = db.prepare("SELECT user_id FROM projects WHERE id = ?").get(projectId) as { user_id?: string };
        expect(row.user_id).toBe(DEFAULT_OWNER);
      } finally {
        db.close();
      }
    } finally {
      reopened.close();
    }
  }, 60_000);
});
