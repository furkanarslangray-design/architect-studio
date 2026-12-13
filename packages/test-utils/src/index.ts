/**
 * Shared test helpers.
 *
 * Three small things every suite was writing by hand: a clock a test can move,
 * a server that listens on a free port and closes cleanly, and a fake HTTP
 * response for code that takes a `fetch`-shaped function.
 *
 * Nothing here reaches outside the process and nothing here imports a library,
 * so a suite can use it without changing its own setup.
 */

import type { Server } from "node:http";

/** A clock the test moves; `now` matches `Date.now`'s signature on purpose. */
export interface FakeClock {
  /** Milliseconds since the epoch, as the code under test reads it. */
  now(): number;
  /** Move the clock forward; returns the new time. */
  advance(ms: number): number;
  /** Jump to an absolute time, as a number or an ISO string. */
  set(value: number | string): number;
}

function toMillis(value: number | string): number {
  const ms = typeof value === "string" ? Date.parse(value) : value;
  if (!Number.isFinite(ms)) throw new Error(`Not a usable time: ${String(value)}`);
  return ms;
}

/**
 * A hand-held clock:
 *
 * ```ts
 * const clock = fakeClock("2026-05-01T12:00:00Z");
 * const billing = createBillingFromEnv({}, { store, now: clock.now });
 * clock.advance(14 * 24 * 60 * 60 * 1000);
 * ```
 *
 * `clock.now` is a plain function, so the existing `now: () => fixed` pattern
 * still works; only the name changed.
 */
export function fakeClock(start: number | string = 0): FakeClock {
  let current = toMillis(start);
  return {
    now: () => current,
    advance: (ms) => {
      if (!Number.isFinite(ms)) throw new Error(`Not a usable duration: ${String(ms)}`);
      current += ms;
      return current;
    },
    set: (value) => {
      current = toMillis(value);
      return current;
    },
  };
}

/** What `startTestServer` hands back: where to send requests, and how to stop. */
export interface TestServer {
  /** `http://127.0.0.1:<port>`, ready for `fetch`. */
  url: string;
  port: number;
  /** Resolves once the listening socket is closed. */
  close(): Promise<void>;
}

/**
 * Listen on a free loopback port.
 *
 * The port is chosen by the kernel, so suites can run in parallel without a
 * fixed-port collision, and `close` is the promise form, so a test never leaves
 * a handle open by forgetting to wrap the callback.
 */
export async function startTestServer(app: Server): Promise<TestServer> {
  await new Promise<void>((resolve, reject) => {
    const onError = (error: Error) => reject(error);
    app.once("error", onError);
    app.listen(0, "127.0.0.1", () => {
      app.off("error", onError);
      resolve();
    });
  });

  const address = app.address();
  if (!address || typeof address === "string") {
    throw new Error("The test server has no port; was it already listening?");
  }

  return {
    port: address.port,
    url: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        app.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

/** The part of `Response` a fake reply has to satisfy. */
export interface FakeResponse {
  ok: boolean;
  status: number;
  headers: Record<string, string>;
  json(): Promise<unknown>;
  text(): Promise<string>;
}

/**
 * A fake HTTP reply for code that takes a `fetch`-shaped dependency.
 *
 * `ok` follows the HTTP rule the real `Response` uses (200–299), so the caller
 * under test takes the same branch it would take against a real server.
 */
export function jsonResponse(body: unknown, status = 200): FakeResponse {
  const text = JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { "content-type": "application/json" },
    json: async () => JSON.parse(text) as unknown,
    text: async () => text,
  };
}
