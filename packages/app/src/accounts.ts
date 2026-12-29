/**
 * Accounts: sign up, sign in and sign out.
 *
 * The password rule and the digest live in `@architect-studio/db`, next to the
 * API-key scheme they mirror. This module owns the two decisions the routes must
 * not make themselves: an email is normalised once, and a wrong password costs a
 * throttle slot whether or not the address exists — a wrong email and a wrong
 * password answer the same way, so sign-in cannot be used to list accounts.
 */

import {
  PASSWORD_MIN_LENGTH,
  hashPassword,
  isAcceptablePassword,
  verifyPassword,
  type AccountRecord,
} from "@architect-studio/db";

import type { AuthStore } from "@architect-studio/db";
import type { IssuedSession, SessionService } from "./sessions";

export const LOGIN_MAX_FAILURES = 10;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
/** Expired-session rows are swept at most once a minute, on sign-in. */
export const SESSION_PRUNE_INTERVAL_MS = 60 * 1000;

export type RegisterFailure = "invalid_email" | "invalid_password" | "email_taken";
export type SignInFailure = "invalid_credentials" | "rate_limited";

export type RegisterResult =
  | { ok: true; account: AccountRecord; session: IssuedSession }
  | { ok: false; reason: RegisterFailure };

export type SignInResult =
  | { ok: true; account: AccountRecord; session: IssuedSession }
  | { ok: false; reason: SignInFailure };

export interface AccountService {
  register(input: { email: unknown; password: unknown }): Promise<RegisterResult>;
  /**
   * `ip` and the email are throttled separately: one address cannot cycle
   * accounts and one account cannot be sprayed from many addresses.
   */
  login(input: { email: unknown; password: unknown; ip?: string }): Promise<SignInResult>;
  logout(sessionId: string): Promise<boolean>;
}

export interface AccountServiceOptions {
  store: AuthStore;
  sessions: SessionService;
  maxFailures?: number;
  windowMs?: number;
  now?: () => number;
}

function isValidEmail(email: string): boolean {
  if (/\s/.test(email)) return false;
  const parts = email.split("@");
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || !domain) return false;
  const dot = domain.lastIndexOf(".");
  return dot > 0 && dot < domain.length - 1;
}

export function normalizeEmail(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const email = value.trim().toLowerCase();
  if (email.length < 3 || email.length > 254 || !isValidEmail(email)) return undefined;
  return email;
}

/** Failure counters per throttle key, cleared on a successful sign-in. */
interface Throttle {
  blocked(key: string): boolean;
  fail(key: string): void;
  clear(key: string): void;
}

const MAX_THROTTLE_BUCKETS = 2000;

function createThrottle(max: number, windowMs: number, now: () => number): Throttle {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  const live = (key: string) => {
    const bucket = buckets.get(key);
    if (bucket && bucket.resetAt <= now()) {
      buckets.delete(key);
      return undefined;
    }
    return bucket;
  };
  return {
    blocked(key) {
      const bucket = live(key);
      return Boolean(bucket && bucket.count >= max);
    },
    fail(key) {
      const bucket = live(key);
      if (!bucket) {
        // Bound the map: an attacker rotating addresses or emails must not grow
        // it without limit. Drop expired buckets first, then the oldest one.
        if (buckets.size >= MAX_THROTTLE_BUCKETS) {
          const time = now();
          for (const [bucketKey, entry] of buckets) {
            if (entry.resetAt <= time) buckets.delete(bucketKey);
          }
          if (buckets.size >= MAX_THROTTLE_BUCKETS) {
            const oldest = buckets.keys().next().value;
            if (oldest !== undefined) buckets.delete(oldest);
          }
        }
        buckets.set(key, { count: 1, resetAt: now() + windowMs });
        return;
      }
      bucket.count += 1;
    },
    clear(key) {
      buckets.delete(key);
    },
  };
}

export function createAccountService(options: AccountServiceOptions): AccountService {
  const { store, sessions } = options;
  const throttle = createThrottle(
    options.maxFailures ?? LOGIN_MAX_FAILURES,
    options.windowMs ?? LOGIN_WINDOW_MS,
    options.now ?? Date.now,
  );

  const keysFor = (email: string, ip?: string): string[] => [
    `email:${email}`,
    ...(ip ? [`ip:${ip}`] : []),
  ];
  const now = options.now ?? Date.now;
  let lastPrune = -Infinity;
  const pruneExpired = (): void => {
    const at = now();
    if (at - lastPrune < SESSION_PRUNE_INTERVAL_MS) return;
    lastPrune = at;
    void store.pruneSessions(new Date(at).toISOString()).catch(() => undefined);
  };

  return {
    async register(input) {
      const email = normalizeEmail(input.email);
      if (!email) return { ok: false, reason: "invalid_email" };
      if (!isAcceptablePassword(input.password)) return { ok: false, reason: "invalid_password" };

      const created = await store.createAccount({ email, passwordHash: hashPassword(input.password) });
      if (!created.ok || !created.account) return { ok: false, reason: "email_taken" };
      const session = await sessions.create(created.account.id);
      pruneExpired();
      return { ok: true, account: created.account, session };
    },

    async login(input) {
      const email = normalizeEmail(input.email);
      const password = typeof input.password === "string" ? input.password : "";
      // An address that cannot be normalised is treated as a wrong credential,
      // and it still costs the rate-limit slot of the caller's address.
      const keys = keysFor(email ?? "invalid", input.ip);
      if (keys.some((key) => throttle.blocked(key))) return { ok: false, reason: "rate_limited" };

      const account = email ? await store.getAccountByEmail(email) : undefined;
      if (!account || !verifyPassword(password, account.passwordHash)) {
        for (const key of keys) throttle.fail(key);
        return { ok: false, reason: "invalid_credentials" };
      }

      for (const key of keys) throttle.clear(key);
      const session = await sessions.create(account.id);
      pruneExpired();
      return { ok: true, account, session };
    },

    async logout(sessionId) {
      return sessions.revoke(sessionId);
    },
  };
}

export { PASSWORD_MIN_LENGTH };
