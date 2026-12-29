import { describe, expect, it } from "vitest";

import { padNumber, slugify, uniqueIds } from "../src/ids";
import { average, eqMetric, gteMetric, lteMetric, percentile } from "../src/metrics";

describe("ids helpers", () => {
  it("slugifies Turkish characters and falls back to item", () => {
    expect(slugify("Çağrı Şeması İstanbul")).toBe("cagri-semasi-istanbul");
    expect(slugify("!!!")).toBe("item");
    expect(slugify("a".repeat(80))).toHaveLength(48);
  });

  it("pads and enumerates stable ids", () => {
    expect(padNumber(7)).toBe("007");
    expect(padNumber(12, 2)).toBe("12");
    expect(uniqueIds("svc", 2)).toEqual(["svc-001", "svc-002"]);
  });
});

describe("metric helpers", () => {
  it("rounds to three decimals and compares against the target", () => {
    expect(lteMetric("latency", 1.23456, 2)).toEqual({ name: "latency", value: 1.235, target: "<= 2", pass: true });
    expect(lteMetric("latency", 3, 2).pass).toBe(false);
    expect(gteMetric("pass", 18, 18).pass).toBe(true);
    expect(eqMetric("version", 1, 1).pass).toBe(true);
    expect(eqMetric("version", 2, 1).pass).toBe(false);
  });

  it("computes percentile and average with empty input safety", () => {
    expect(percentile([], 95)).toBe(0);
    expect(percentile([10, 20, 30, 40], 50)).toBe(20);
    expect(percentile([10, 20, 30, 40], 100)).toBe(40);
    expect(average([])).toBe(0);
    expect(average([2, 4])).toBe(3);
  });
});
