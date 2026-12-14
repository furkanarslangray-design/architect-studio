import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMemoryBillingStore, hashDeviceId } from "@architect-studio/billing";
import { fakeClock } from "@architect-studio/test-utils";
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
  const clock = fakeClock("2026-05-01T12:00:00Z");
  const userId = "11111111-1111-4111-8111-111111111111";

  const auth = () => ({ authorization: `Bearer ${token}` });

  beforeAll(async () => {
    store = createMemoryBillingStore();
    store.seedUser(userId, "free");
    billing = createBillingFromEnv({}, { store, now: clock.now });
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
    expect(Date.parse(body.trial.endsAt)).toBe(clock.now() + TRIAL_DAYS * DAY_MS);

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

    clock.advance((TRIAL_DAYS + 1) * DAY_MS);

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

/**
 * `deviceId` is optional: with it the trial is pinned to a salted hash of the
 * device, without it the account/email rules behave exactly as before.
 */
describe("trial device fingerprint", () => {
  let server: Server;
  let baseUrl = "";
  let store: MemoryBillingStore;
  let billing: BillingSetup;
  let authStore: ReturnType<typeof createMemoryAuthStore>;
  const clock = fakeClock("2026-06-01T12:00:00Z");

  const account = (suffix: number) => `${String(suffix).repeat(8)}-${String(suffix).repeat(4)}-4${String(suffix).repeat(3)}-8${String(suffix).repeat(3)}-${String(suffix).repeat(12)}`;

  const tokenFor = async (userId: string) => {
    store.seedUser(userId, "free");
    await authStore.ensureUser(userId);
    return (await createApiKeyRegistry({ store: authStore }).issue(userId, "device")).token;
  };

  const startTrial = (token: string, deviceId?: string) =>
    fetch(`${baseUrl}/api/trial`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(deviceId === undefined ? {} : { deviceId }),
    });

  beforeAll(async () => {
    store = createMemoryBillingStore();
    billing = createBillingFromEnv({ API_KEY_PEPPER: "test-pepper" }, { store, now: clock.now });
    authStore = createMemoryAuthStore();
    server = createServer({ rateLimitPerMinute: 0, billing, auth: { issuerUrl: ISSUER, store: authStore } });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    await billing?.close();
  });

  it("hashes deterministically, salted, and never echoes the raw id", () => {
    const first = hashDeviceId("device-abc", "pepper-one");
    expect(first).toBe(hashDeviceId("device-abc", "pepper-one"));
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(first).not.toContain("device-abc");
    expect(first).not.toBe(hashDeviceId("device-abc", "pepper-two"));
    expect(first).not.toBe(hashDeviceId("device-xyz", "pepper-one"));
  });

  it("claims one trial per device and refuses the same device again", async () => {
    const a = await tokenFor(account(1));
    expect((await startTrial(a, "machine-1")).status).toBe(201);
    const again = await startTrial(a, "machine-1");
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ code: "device_used", reason: "device_used" });
  });

  it("allows a second active trial on one device and refuses a third", async () => {
    const b = await tokenFor(account(2));
    expect((await startTrial(b, "machine-1")).status).toBe(201);

    const c = await tokenFor(account(3));
    const third = await startTrial(c, "machine-1");
    expect(third.status).toBe(409);
    expect(await third.json()).toMatchObject({ code: "device_used" });
  });

  it("keeps the old behaviour when no deviceId is sent", async () => {
    const d = await tokenFor(account(4));
    expect((await startTrial(d)).status).toBe(201);
    expect((await startTrial(d)).status).toBe(409);
  });

  it("does not reset the window when the device changes", async () => {
    const b = account(2);
    const before = await billing.trial(b);
    const changed = await startTrial(await tokenFor(b), "machine-2");
    expect(changed.status).toBe(409);
    expect(await changed.json()).toMatchObject({ reason: "already_used" });
    expect(await billing.trial(b)).toEqual(before);
  });

  it("frees the device once every trial on it expired", async () => {
    clock.advance((TRIAL_DAYS + 1) * DAY_MS);
    const e = await tokenFor(account(5));
    expect((await startTrial(e, "machine-1")).status).toBe(201);
  });
});
