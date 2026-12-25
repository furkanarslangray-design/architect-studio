/** Types for `scripts/render-tokens.mjs`, which the test suite imports directly. */

import type { DesignTokens } from "./modernize.mjs";

export declare function renderTokensCss(tokens: DesignTokens): string;
export declare function renderTokensModule(tokens: DesignTokens): string;
export declare function loadTokens(path?: string): DesignTokens;
