import { afterEach, describe, expect, it, vi } from "vitest";
import { billingEnabled } from "@architect-studio/billing";

import { createAuthStoreFromEnv } from "../src/auth-store";
import { createBillingFromEnv } from "../src/billing";
import {
  BILLING_REQUIRED_ENV,
  allowsEphemeralState,
  assertProductionConfig,
  PRODUCTION_REQUIRED_ENV,
} from "../src/config";
import { createServer } from "../src/server";

const COMPLETE_ENV: Record<string, string> = {
  DATABASE_URL: "postgres://user:pass@127.0.0.1:5432/architect",
  APP_DATABASE_URL: "postgres://architect_app:pass@127.0.0.1:5432/architect",
  OAUTH_ISSUER_URL: "https://architect.example.test",
  GITHUB_CLIENT_ID: "gh-client",
  GITHUB_CLIENT_SECRET: "gh-secret",
  S3_BUCKET: "architect-packages",
  S3_ACCESS_KEY_ID: "access-key",
  S3_SECRET_ACCESS_KEY: "secret-key",
  POLAR_ACCESS_TOKEN: "polar-token",
  SESSION_SECRET: "session-secret",
  LLM_ALLOWED_HOSTS: "api.openai.com,api.anthropic.com",
};

afterEach(() => {
  vi.unstubAllEnvs();
});

/** Production with every required variable blanked out, regardless of the host. */
function stubBareProduction(extra: Record<string, string> = {}) {
  vi.stubEnv("NODE_ENV", "production");
  for (const name of PRODUCTION_REQUIRED_ENV) vi.stubEnv(name, "");
  for (const [name, value] of Object.entries(extra)) vi.stubEnv(name, value);
}

describe("production configuration guard", () => {
  it("collects every missing variable in one decision", () => {
    expect(assertProductionConfig({ NODE_ENV: "production" })).toEqual([...PRODUCTION_REQUIRED_ENV]);
  });

  it("is satisfied by a complete production environment", () => {
    expect(assertProductionConfig({ NODE_ENV: "production", ...COMPLETE_ENV })).toEqual([]);
  });

  it("treats blank values as missing", () => {
    expect(
      assertProductionConfig({
        NODE_ENV: "production",
        BILLING_ENABLED: "true",
        ...COMPLETE_ENV,
        POLAR_ACCESS_TOKEN: "   ",
      }),
    ).toEqual(["POLAR_ACCESS_TOKEN"]);
  });

  it("keeps the durable-state variables optional only with an explicit ephemeral opt-in", () => {
    const ephemeralOnly = {
      NODE_ENV: "production",
      ARCHITECT_ALLOW_EPHEMERAL_STATE: "1",
      OAUTH_ISSUER_URL: COMPLETE_ENV.OAUTH_ISSUER_URL,
      GITHUB_CLIENT_ID: COMPLETE_ENV.GITHUB_CLIENT_ID,
      GITHUB_CLIENT_SECRET: COMPLETE_ENV.GITHUB_CLIENT_SECRET,
      POLAR_ACCESS_TOKEN: COMPLETE_ENV.POLAR_ACCESS_TOKEN,
      SESSION_SECRET: COMPLETE_ENV.SESSION_SECRET,
      LLM_ALLOWED_HOSTS: COMPLETE_ENV.LLM_ALLOWED_HOSTS,
    };
    expect(allowsEphemeralState(ephemeralOnly)).toBe(true);
    expect(assertProductionConfig(ephemeralOnly)).toEqual([]);
    // The flag does not waive identity or billing.
    expect(assertProductionConfig({ ...ephemeralOnly, OAUTH_ISSUER_URL: "" })).toEqual([
      "OAUTH_ISSUER_URL",
    ]);
  });

  it("does not require a provider token while the payment path is off", () => {
    const { POLAR_ACCESS_TOKEN: _omit, ...withoutPolar } = COMPLETE_ENV;
    // Unset and explicit `false` are the same decision: no provider is needed.
    expect(assertProductionConfig({ NODE_ENV: "production", ...withoutPolar })).toEqual([]);
    expect(
      assertProductionConfig({ NODE_ENV: "production", ...withoutPolar, BILLING_ENABLED: "false" }),
    ).toEqual([]);
  });

  it("requires the provider token again once the payment path is on", () => {
    const { POLAR_ACCESS_TOKEN: _omit, ...withoutPolar } = COMPLETE_ENV;
    expect(
      assertProductionConfig({ NODE_ENV: "production", ...withoutPolar, BILLING_ENABLED: "true" }),
    ).toEqual([...BILLING_REQUIRED_ENV]);
  });

  it("reads only an explicit opt-in as on", () => {
    expect(billingEnabled({})).toBe(false);
    expect(billingEnabled({ BILLING_ENABLED: "" })).toBe(false);
    expect(billingEnabled({ BILLING_ENABLED: "ture" })).toBe(false);
    expect(billingEnabled({ BILLING_ENABLED: "false" })).toBe(false);
    expect(billingEnabled({ BILLING_ENABLED: "true" })).toBe(true);
    expect(billingEnabled({ BILLING_ENABLED: " TRUE " })).toBe(true);
    expect(billingEnabled({ BILLING_ENABLED: "1" })).toBe(true);
  });

  it("leaves local and test behaviour exactly as it was", () => {
    expect(assertProductionConfig({ NODE_ENV: "test" })).toEqual([]);
    expect(assertProductionConfig({ NODE_ENV: "development" })).toEqual([]);
    expect(assertProductionConfig({})).toEqual([]);
  });

  it("refuses to build a server in production, naming every missing variable", () => {
    stubBareProduction();
    let message = "";
    try {
      createServer({ rateLimitPerMinute: 0 });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toMatch(/NODE_ENV=production/);
    for (const name of PRODUCTION_REQUIRED_ENV) expect(message).toContain(name);
  });

  it("boots a production server without a provider while billing is off", () => {
    stubBareProduction({
      ARCHITECT_ALLOW_EPHEMERAL_STATE: "1",
      OAUTH_ISSUER_URL: COMPLETE_ENV.OAUTH_ISSUER_URL,
      GITHUB_CLIENT_ID: COMPLETE_ENV.GITHUB_CLIENT_ID,
      GITHUB_CLIENT_SECRET: COMPLETE_ENV.GITHUB_CLIENT_SECRET,
      SESSION_SECRET: COMPLETE_ENV.SESSION_SECRET,
      LLM_ALLOWED_HOSTS: COMPLETE_ENV.LLM_ALLOWED_HOSTS,
    });
    // No POLAR_* variable at all: the switch defaults to off, so the app starts.
    expect(() => createServer({ rateLimitPerMinute: 0 })).not.toThrow();
  });

  it("refuses the same server once billing is on and the token is missing", () => {
    stubBareProduction({
      ARCHITECT_ALLOW_EPHEMERAL_STATE: "1",
      BILLING_ENABLED: "true",
      OAUTH_ISSUER_URL: COMPLETE_ENV.OAUTH_ISSUER_URL,
      GITHUB_CLIENT_ID: COMPLETE_ENV.GITHUB_CLIENT_ID,
      GITHUB_CLIENT_SECRET: COMPLETE_ENV.GITHUB_CLIENT_SECRET,
      SESSION_SECRET: COMPLETE_ENV.SESSION_SECRET,
      LLM_ALLOWED_HOSTS: COMPLETE_ENV.LLM_ALLOWED_HOSTS,
    });
    expect(() => createServer({ rateLimitPerMinute: 0 })).toThrow(/POLAR_ACCESS_TOKEN/);
  });

  it("refuses the in-memory auth and billing stores in production", () => {
    stubBareProduction();
    expect(() => createAuthStoreFromEnv()).toThrow(/APP_DATABASE_URL/);
    expect(() => createBillingFromEnv()).toThrow(/APP_DATABASE_URL/);
  });

  it("allows the memory stores with ARCHITECT_ALLOW_EPHEMERAL_STATE=1", () => {
    stubBareProduction({ ARCHITECT_ALLOW_EPHEMERAL_STATE: "1" });
    expect(createAuthStoreFromEnv().kind).toBe("memory");
    expect(typeof createBillingFromEnv().authorize).toBe("function");
  });
});
