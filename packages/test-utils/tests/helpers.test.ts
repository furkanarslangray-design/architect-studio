import { createServer } from "node:http";

import { describe, expect, it } from "vitest";

import { fakeClock, jsonResponse, startTestServer } from "../src/index";

describe("fakeClock", () => {
  it("starts where it is told and moves only when advanced", () => {
    const clock = fakeClock("2026-05-01T12:00:00Z");
    expect(clock.now()).toBe(Date.parse("2026-05-01T12:00:00Z"));
    expect(clock.now()).toBe(clock.now());
    expect(clock.advance(60_000)).toBe(Date.parse("2026-05-01T12:01:00Z"));
    expect(clock.set(1_000)).toBe(1_000);
    expect(clock.now()).toBe(1_000);
  });

  it("defaults to the epoch and can be read as a plain function", () => {
    const clock = fakeClock();
    const read: () => number = clock.now;
    expect(read()).toBe(0);
  });

  it("refuses a value it cannot read", () => {
    expect(() => fakeClock("not a date")).toThrow(/Not a usable time/);
    expect(() => fakeClock().advance(Number.NaN)).toThrow(/Not a usable duration/);
  });
});

describe("startTestServer", () => {
  it("listens on a loopback port and closes cleanly", async () => {
    const server = createServer((request, response) => {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ path: request.url }));
    });
    const app = await startTestServer(server);
    try {
      expect(app.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
      expect(app.port).toBeGreaterThan(0);
      const response = await fetch(`${app.url}/ping`);
      expect(await response.json()).toEqual({ path: "/ping" });
    } finally {
      await app.close();
    }
  });
});

describe("jsonResponse", () => {
  it("answers the status, the ok flag and the body", async () => {
    const ok = jsonResponse({ hello: "world" });
    expect(ok.status).toBe(200);
    expect(ok.ok).toBe(true);
    expect(ok.headers["content-type"]).toBe("application/json");
    expect(await ok.json()).toEqual({ hello: "world" });
    expect(await ok.text()).toBe('{"hello":"world"}');

    const failed = jsonResponse({ error: "nope" }, 503);
    expect(failed.status).toBe(503);
    expect(failed.ok).toBe(false);
    expect(await failed.json()).toEqual({ error: "nope" });
  });
});
