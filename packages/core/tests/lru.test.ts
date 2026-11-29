import { describe, expect, it } from "vitest";
import { LruCache } from "../src/lru";

describe("LruCache", () => {
  it("evicts the least recently used entry at capacity", () => {
    const cache = new LruCache<number, string>({ maxEntries: 3 });
    cache.set(1, "a");
    cache.set(2, "b");
    cache.set(3, "c");
    // Touch 1 so 2 becomes the oldest.
    expect(cache.get(1)).toBe("a");
    cache.set(4, "d");
    expect(cache.get(2)).toBeUndefined();
    expect(cache.get(1)).toBe("a");
    expect(cache.get(3)).toBe("c");
    expect(cache.get(4)).toBe("d");
    expect(cache.size).toBe(3);
  });

  it("expires entries after the TTL and prunes them", () => {
    let now = 1_000;
    const cache = new LruCache<string, number>({ maxEntries: 10, ttlMs: 500, now: () => now });
    cache.set("a", 1);
    now += 400;
    expect(cache.get("a")).toBe(1);
    now += 200;
    expect(cache.get("a")).toBeUndefined();
    expect(cache.size).toBe(0);

    cache.set("b", 2);
    now += 1_000;
    expect(cache.prune()).toBe(1);
  });

  it("stays bounded under many distinct keys", () => {
    const cache = new LruCache<number, number>({ maxEntries: 50 });
    for (let index = 0; index < 5_000; index += 1) cache.set(index, index);
    expect(cache.size).toBe(50);
    expect(cache.get(0)).toBeUndefined();
    expect(cache.get(4_999)).toBe(4_999);
  });
});
