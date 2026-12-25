/** Types for `scripts/modernize.mjs`, which the test suite imports directly. */

export interface DesignTokens {
  colors?: Record<string, string>;
  spacing?: Record<string, string>;
  radius?: Record<string, string>;
  shadow?: Record<string, string>;
  motion?: Record<string, string>;
  surfaces?: Record<string, string>;
  borders?: Record<string, string>;
  glass?: Record<string, string>;
  accentStates?: Record<string, string>;
  text?: Record<string, string>;
  focus?: Record<string, string>;
  transitions?: Record<string, string>;
  shadowScale?: Record<string, string>;
  themes?: { light?: Record<string, string> };
  mapping?: { colors?: Record<string, string>; spacingNote?: string };
}

export interface RuleIssue {
  rule: string;
  details: string[];
}

export interface FileIssues {
  file: string;
  issues: RuleIssue[];
}

export interface ModernizeRule {
  id: string;
  title: string;
  apply(
    text: string,
    tokens: DesignTokens,
    file?: string,
  ): { text: string; details: string[] };
}

export interface ModernizeOptions {
  tokens?: DesignTokens;
  tokensPath?: string;
  only?: string | null;
}

export declare const DEFAULT_TOKENS_PATH: string;
export declare const DEFAULT_TARGETS: readonly string[];
export declare const RULES: readonly ModernizeRule[];
export declare function loadTokens(path?: string): DesignTokens;
export declare function modernizeText(
  text: string,
  options?: ModernizeOptions & { file?: string },
): { text: string; issues: RuleIssue[] };
export declare function checkFiles(files: readonly string[], options?: ModernizeOptions): FileIssues[];
export declare function writeFiles(files: readonly string[], options?: ModernizeOptions): FileIssues[];
