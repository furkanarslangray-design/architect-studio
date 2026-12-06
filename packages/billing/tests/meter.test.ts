import { describe, expect, it, vi } from "vitest";

import { createMeter, type MeterEvent } from "../src/meter";

const USER = "8a1c0f1e-6a2b-4c3d-9e4f-123456789abc";

function event(name = "architect.generate") {
  return { name, userId: USER, meta: { durationMs: 5 } };
}

describe("usage meter", () => {
  it("flushes on size", async () => {
    const batches: MeterEvent[][] = [];
    const meter = createMeter({ ingest: async (events) => void batches.push(events), maxBatch: 2 });
    meter.record(event());
    meter.record(event());
    await vi.waitFor(() => expect(batches).toHaveLength(1));
    expect(batches[0]).toHaveLength(2);
    expect(batches[0][0].externalCustomerId).toBe(USER);
    await meter.close();
  });

  it("flushes on the timer", async () => {
    const batches: MeterEvent[][] = [];
    const meter = createMeter({ ingest: async (events) => void batches.push(events), maxBatch: 100, flushIntervalMs: 20 });
    meter.record(event());
    expect(meter.pending).toBe(1);
    await vi.waitFor(() => expect(batches).toHaveLength(1));
    expect(meter.pending).toBe(0);
    await meter.close();
  });

  it("swallows a vendor failure and reports it once per window", async () => {
    const onError = vi.fn();
    const meter = createMeter({
      ingest: async () => {
        throw new Error("polar is down");
      },
      maxBatch: 100,
      onError,
    });
    meter.record(event());
    await expect(meter.flush()).resolves.toBeUndefined();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(String(onError.mock.calls[0][0])).toContain("polar is down");
    // Still usable afterwards: the failure did not poison the queue.
    meter.record(event());
    await meter.flush();
    expect(meter.pending).toBe(0);
    await meter.close();
  });

  it("drops the oldest events while a flush is stuck", async () => {
    const pending: Array<(value: void) => void> = [];
    const meter = createMeter({
      ingest: () => new Promise<void>((resolve) => pending.push(resolve)),
      maxBatch: 2,
    });
    meter.record(event());
    meter.record(event()); // starts a flush that never finishes
    for (let index = 0; index < 9; index += 1) meter.record(event());
    // Overflow keeps at most maxBatch * 4 events queued.
    expect(meter.dropped).toBeGreaterThan(0);
    expect(meter.pending).toBeLessThanOrEqual(8);
    pending.forEach((resolve) => resolve());
    await meter.close();
  });

  it("is a no-op queue without an ingest function", async () => {
    const meter = createMeter({ maxBatch: 2 });
    meter.record(event());
    meter.record(event());
    expect(meter.pending).toBe(0);
    await expect(meter.close()).resolves.toBeUndefined();
  });
});
