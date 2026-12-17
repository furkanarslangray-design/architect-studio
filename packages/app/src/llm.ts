import type { ArchState } from "@architect-studio/core";
import { extractModelJson, parseArchStateReply, requestModelCompletion, sanitizeState } from "@architect-studio/core";
import { validateState } from "@architect-studio/core";
import { demoState } from "./demo";

export interface LlmOptions {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  demo?: boolean;
  fetchImpl?: typeof fetch;
}

const SYSTEM_PROMPT = `You are an AI principal architect. Return ONLY a JSON object, no markdown, matching this shape:
{"version":1,"nodes":[{"id":"string","kind":"service|database|queue|external|ui","name":"string","props":{}}],"edges":[{"id":"string","from":"string","to":"string","protocol":"http|grpc|event|sql"}],"decisions":[{"id":"string","title":"string","context":"string","decision":"string","alternatives":["string"]}],"entities":[{"id":"string","name":"string","description":"string","serviceId":"node id","databaseId":"node id","fields":[{"name":"string","type":"string|text|int|float|decimal|boolean|datetime|date|uuid|json","required":true,"unique":false,"primary":false}],"relations":[{"target":"entity id","field":"optional foreign key column"}]}]}
Rules: at least 2 nodes; ids are unique; every edge points to existing node ids; no cycles; add one decision for each major technology choice. Model the real domain: 1-4 entities with the fields the implementation needs, attach each entity to its owning service and its database, mark exactly one primary field per entity, and declare relations instead of duplicating foreign keys.`;

export async function ideaToState(idea: string, options: LlmOptions = {}): Promise<ArchState> {
  if (options.demo || !options.apiKey) return demoState(idea);

  let lastError = "LLM request failed";
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let content: string;
    try {
      content = await requestModelCompletion(
        {
          system: SYSTEM_PROMPT,
          user:
            attempt === 0
              ? idea
              : `${idea}\n\nReturn only valid JSON. Do not wrap it in markdown fences.`,
        },
        {
          apiKey: options.apiKey,
          baseUrl: options.baseUrl,
          model: options.model,
          fetchImpl: options.fetchImpl,
          temperature: 0.2,
          timeoutMs: 60_000,
        },
      );
    } catch (error) {
      lastError = error instanceof Error ? error.message : "LLM request failed";
      continue;
    }

    let state: ArchState;
    try {
      state = parseArchStateReply(content);
    } catch {
      lastError = "LLM returned an invalid architecture state";
      continue;
    }

    const sanitized = sanitizeState(state);
    const stateErrors = validateState(sanitized.state);
    if (stateErrors.length === 0) return sanitized.state;
    lastError = `LLM returned an invalid architecture state: ${stateErrors[0]}`;
  }

  throw new Error(lastError);
}

/** Kept for callers of the old helper; replies are parsed by core schemas. */
export function extractJson(content: string): unknown {
  return extractModelJson(content) ?? null;
}
