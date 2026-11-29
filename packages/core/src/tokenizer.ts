import { countTokens } from "gpt-tokenizer";
import { LruCache } from "./lru";

export const TOKENIZER_ID = "gpt-tokenizer/cl100k_base";

/**
 * Token counts repeat heavily across a run (the same task body is measured for
 * metrics, manifests and the ZIP summary). A bounded TTL cache keeps the BPE
 * call out of the hot path without letting arbitrary prompts grow the heap.
 */
const TOKEN_MEMO_MAX_CHARS = 32 * 1024;
const tokenMemo = new LruCache<string, number>({ maxEntries: 2_000, ttlMs: 30 * 60_000 });

/**
 * Real BPE token count instead of the previous characters/4 estimate.
 * The encoding is deterministic, so metrics stay reproducible across runs.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  if (text.length > TOKEN_MEMO_MAX_CHARS) return countTokens(text);
  const cached = tokenMemo.get(text);
  if (cached !== undefined) return cached;
  const tokens = countTokens(text);
  tokenMemo.set(text, tokens);
  return tokens;
}

export function tokenCacheSize(): number {
  return tokenMemo.size;
}

export interface TokenBreakdown {
  tokens: number;
  characters: number;
  tokensPerCharacter: number;
}

export function describeTokens(text: string): TokenBreakdown {
  const tokens = estimateTokens(text);
  return {
    tokens,
    characters: text.length,
    tokensPerCharacter: text.length === 0 ? 0 : Math.round((tokens / text.length) * 1000) / 1000,
  };
}
