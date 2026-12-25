/** Types for `scripts/design.mjs`, which the test suite imports directly. */

export type DesignKind = "token" | "bilesen" | "sayfa-ozelligi";

export interface DesignEntry {
  id: string;
  title: string;
  kind: DesignKind;
  settings: Record<string, unknown>;
  test: string;
  implemented: boolean;
}

export interface ApplyStep {
  id: string;
  title: string;
  kind: DesignKind;
  test: string;
  skeleton: boolean;
}

export interface CheckResult {
  ok: boolean;
  problems: string[];
  bound: number;
}

export declare const PAGES: readonly string[];
export declare const PAGE_FILES: Record<string, string>;
export declare const KINDS: readonly DesignKind[];
export declare function loadRegistry(dir?: string): DesignEntry[];
export declare function loadPages(dir?: string): Record<string, string[]>;
export declare function listDesign(dir?: string): DesignEntry[];
export declare function bindPage(
  dir: string,
  page: string,
  ids: readonly string[],
): { page: string; ids: string[]; added: string[] };
export declare function checkDesign(dir?: string, root?: string): CheckResult;
export declare function applyPage(dir: string, page: string): ApplyStep[];
export declare function validateRegistry(entries: readonly DesignEntry[]): string[];
