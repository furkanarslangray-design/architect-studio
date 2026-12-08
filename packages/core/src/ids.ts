import { trimDashes } from "./text";

export function slugify(value: string): string {
  const map: Record<string, string> = {
    ç: "c",
    ğ: "g",
    ı: "i",
    ö: "o",
    ş: "s",
    ü: "u",
    Ç: "c",
    Ğ: "g",
    İ: "i",
    Ö: "o",
    Ş: "s",
    Ü: "u",
  };
  const normalized = value
    .split("")
    .map((char) => map[char] ?? char)
    .join("")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  return trimDashes(normalized).slice(0, 48) || "item";
}

export function padNumber(value: number, width = 3): string {
  return String(value).padStart(width, "0");
}

export function uniqueIds(prefix: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => `${prefix}-${padNumber(index + 1)}`);
}
