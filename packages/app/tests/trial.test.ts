import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMemoryBillingStore } from "@architect-studio/billing";
import type { MemoryBillingStore } from "@architect-studio/billing";

import { createApiKeyRegistry } from "../src/api-keys";
import { createMemoryAuthStore } from "../src/auth-store";
import { TRIAL_DAYS, createBillingFromEnv, type BillingSetup } from "../src/billing";
import { createServer } from "../src/server";

/**
 * The card-less trial, on an injected clock: 14 days of `pro`, a plan that
 * falls back to `free` when it ends, data that stays put, and one trial per
 * account and per email address.
 */
const ISSUER = "https://auth.example.test";
const DAY_MS = 24 * 60 * 60 * 1000;

describe("pro trial", () => {
  let server: Server;
  let baseUrl = "";
  let store: MemoryBillingStore;
  let billing: BillingSetup;
  let token = "";
  let clock = Date.parse("2026-05-01T12:00:00Z");
  const userId = "11111111-1111-4111-8111-111111111111";

  const auth = () => ({ authorization: `Bearer ${token}` });

  beforeAll(async () => {
    store = createMemoryBillingStore();
    store.seedUser(userId, "free");
    billing = createBillingFromEnv({}, { store, now: () => clock });
    const authStore = createMemoryAuthStore();
    await authStore.ensureUser(userId);
    token = (await createApiKeyRegistry({ store: authStore }).issue(userId, "trial")).token;

    server = createServer({ rateLimitPerMinute: 0, billing, auth: { issuerUrl: ISSUER, store: authStore } });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    await billing?.close();
  });

  it("starts a 14-day pro trial without a card and reports it on /api/me", async () => {
    const before = (await (await fetch(`${baseUrl}/api/me`, { headers: auth() })).json()) as {
      user: { plan: string };
      trial: { active: boolean; endsAt: string | null };
      quotas: { chat: number };
    };
    expect(before.user.plan).toBe("free");
    expect(before.trial).toEqual({ active: false, endsAt: null });
    expect(before.quotas.chat).toBe(25);

    const started = await fetch(`${baseUrl}/api/trial`, { method: "POST", headers: auth() });
    expect(started.status).toBe(201);
    const body = (await started.json()) as { plan: string; trial: { endsAt: string; days: number } };
    expect(body.plan).toBe("pro");
    expect(body.trial.days).toBe(TRIAL_DAYS);
    expect(Date.parse(body.trial.endsAt)).toBe(clock + TRIAL_DAYS * DAY_MS);

    const during = (await (await fetch(`${baseUrl}/api/me`, { headers: auth() })).json()) as {
      user: { plan: string };
      trial: { active: boolean; endsAt: string };
      quotas: { generate: number };
    };
    expect(during.user.plan).toBe("pro");
    expect(during.trial.active).toBe(true);
    expect(during.quotas.generate).toBe(2_000);
  });

  it("refuses a second trial on the same account", async () => {
    const again = await fetch(`${baseUrl}/api/trial`, { method: "POST", headers: auth() });
    expect(again.status).toBe(409);
    expect((await again.json()) as { reason: string }).toMatchObject({ reason: "already_used" });
  });

  it("drops to free when the clock passes the end, keeping the data", async () => {
    const project = await fetch(`${baseUrl}/api/projects`, {
      method: "POST",
      headers: { ...auth(), "content-type": "application/json" },
      body: JSON.stringify({ name: "trial-data" }),
    });
    expect(project.status).toBe(201);

    clock += (TRIAL_DAYS + 1) * DAY_MS;

    const after = (await (await fetch(`${baseUrl}/api/me`, { headers: auth() })).json()) as {
      user: { plan: string };
      trial: { active: boolean };
      quotas: { generate: number };
    };
    expect(after.user.plan).toBe("free");
    expect(after.trial.active).toBe(false);
    expect(after.quotas.generate).toBe(50);

    // Downgrade changes the plan, never the rows.
    const list = (await (await fetch(`${baseUrl}/api/projects`, { headers: auth() })).json()) as {
      projects: { name: string }[];
    };
    expect(list.projects.map((item) => item.name)).toContain("trial-data");
    expect(store.get(userId)?.plan).toBe("free");
  });

  it("refuses a trial for an email that already used one", async () => {
    const other = "22222222-2222-4222-8222-222222222222";
    store.seedUser(other, "free");
    const result = await billing.startTrial(other, "same@example.test");
    expect(result).toEqual({ ok: true, endsAt: expect.any(String) });

    const third = "33333333-3333-4333-8333-333333333333";
    store.seedUser(third, "free");
    expect(await billing.startTrial(third, "SAME@example.test")).toMatchObject({
      ok: false,
      reason: "email_used",
    });
  });
});
