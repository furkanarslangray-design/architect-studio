import { describe, expect, it } from "vitest";

import {
  LOCALES,
  UI_KEYS,
  messagesFor,
  t,
  uiCatalogs,
} from "../src/i18n";

function placeholders(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

describe("interface message catalog", () => {
  it("ships every UI key in all eight locales with the same placeholders", () => {
    for (const locale of LOCALES) {
      const catalog = uiCatalogs[locale];
      expect(Object.keys(catalog).sort(), `${locale} ui key parity`).toEqual([...UI_KEYS].sort());
      for (const key of UI_KEYS) {
        const value = catalog[key];
        expect(value.trim(), `${locale}.${key} is empty`).not.toBe("");
        expect(placeholders(value), `${locale}.${key} placeholders`).toEqual(
          placeholders(uiCatalogs.en[key]),
        );
      }
    }
  });

  it("exposes UI messages through t() and messagesFor()", () => {
    expect(t("tr", "canvas.empty")).toBe("Mimari boş. Paletten bir düğüm ekle.");
    expect(t("en", "canvas.counts", { nodes: 2, edges: 1 })).toBe("2 nodes · 1 connections");
    expect(t("de", "settings.language")).toBe("Sprache");
    for (const locale of LOCALES) {
      const merged = messagesFor(locale);
      expect(merged["canvas.save"]).toBe(uiCatalogs[locale]["canvas.save"]);
      expect(merged["ui.preview"]).toBeTruthy();
    }
  });
});
