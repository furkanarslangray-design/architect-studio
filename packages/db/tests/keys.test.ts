import { describe, expect, it } from "vitest";
import { fakeClock } from "@architect-studio/test-utils";

import {
  API_KEY_PATTERN,
  API_KEY_PREFIX,
  apiKeyPrefix,
  createLastUsedTracker,
  hashApiKey,
  isApiKeyFormat,
  issueApiKey,
  redactApiKey,
  verifyApiKey,
} from "../src/keys";

describe("api keys", () => {
  it("issues arch_live_ tokens with 32 bytes of entropy", () => {
    const issued = issueApiKey();
    expect(issued.token.startsWith(API_KEY_PREFIX)).toBe(true);
    expect(issued.token).toMatch(API_KEY_PATTERN);
    expect(issued.token).toHaveLength(API_KEY_PREFIX.length + 43);
    expect(issued.prefix).toBe(issued.token.slice(0, 12));
    expect(issued.tokenHash).toBe(hashApiKey(issued.token));
    expect(issued.tokenHash).toMatch(/^scrypt\$8192\$8\$1\$[0-9a-f]{64}\$[0-9a-f]{64}$/);
  });

  it("never repeats a token", () => {
    const tokens = new Set(Array.from({ length: 20 }, () => issueApiKey().token));
    expect(tokens.size).toBe(20);
  });

  it("hashes deterministically and does not leak the token", () => {
    const token = issueApiKey().token;
    expect(hashApiKey(token)).toBe(hashApiKey(token));
    expect(hashApiKey(token)).not.toContain(token.slice(API_KEY_PREFIX.length));
  });

  it("verifies the matching token and rejects everything else", () => {
    const issued = issueApiKey();
    expect(verifyApiKey(issued.token, issued.tokenHash)).toBe(true);
    expect(verifyApiKey(issueApiKey().token, issued.tokenHash)).toBe(false);
    expect(verifyApiKey(`${issued.token}x`, issued.tokenHash)).toBe(false);
    expect(verifyApiKey("not-a-key", issued.tokenHash)).toBe(false);
    expect(verifyApiKey(issued.token, "")).toBe(false);
    expect(verifyApiKey(issued.token, "zzzz")).toBe(false);
    expect(verifyApiKey(issued.token, "scrypt$8192$8$1$" + "0".repeat(64) + "$" + "0".repeat(64))).toBe(false);
    expect(verifyApiKey(issued.token, issued.tokenHash.slice(0, 32))).toBe(false);
  });

  it("recognises only the documented shape", () => {
    expect(isApiKeyFormat(issueApiKey().token)).toBe(true);
    expect(isApiKeyFormat("arch_live_")).toBe(false);
    expect(isApiKeyFormat("arch_test_" + "a".repeat(43))).toBe(false);
    expect(isApiKeyFormat("arch_live_" + "a".repeat(42))).toBe(false);
    expect(isApiKeyFormat("arch_live_" + "!".repeat(43))).toBe(false);
  });

  it("redacts for logs while staying identifiable", () => {
    const issued = issueApiKey();
    const redacted = redactApiKey(issued.token);
    expect(redacted.startsWith(issued.prefix)).toBe(true);
    expect(redacted).not.toBe(issued.token);
    expect(redacted).not.toContain(issued.token.slice(12, -4));
    expect(apiKeyPrefix(issued.token)).toBe(issued.prefix);
  });

  it("throttles last_used_at writes to once per minute", () => {
    const clock = fakeClock(1_000);
    const tracker = createLastUsedTracker({ now: clock.now, ttlMs: 60_000 });
    expect(tracker.shouldWrite("key-1")).toBe(true);
    expect(tracker.shouldWrite("key-1")).toBe(false);
    clock.advance(59_999);
    expect(tracker.shouldWrite("key-1")).toBe(false);
    clock.advance(1);
    expect(tracker.shouldWrite("key-1")).toBe(true);
    expect(tracker.shouldWrite("key-2")).toBe(true);
    tracker.forget("key-1");
    expect(tracker.shouldWrite("key-1")).toBe(true);
    expect(tracker.size).toBe(2);
  });

  it("caps the tracker so a key-id flood cannot grow it", () => {
    const tracker = createLastUsedTracker({ max: 2 });
    tracker.shouldWrite("a");
    tracker.shouldWrite("b");
    tracker.shouldWrite("c");
    expect(tracker.size).toBe(2);
    expect(tracker.shouldWrite("c")).toBe(false);
  });
});
