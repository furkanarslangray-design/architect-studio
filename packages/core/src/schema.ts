import { z } from "zod";
import { ArchStateSchema } from "./state";

/**
 * Schemas for every answer a model is allowed to produce.
 *
 * Zod object schemas strip unknown keys, so an over-eager model cannot smuggle
 * extra fields into application state. Missing required fields fail with a
 * readable `ModelReplyError` instead of falling back to free text.
 */

export const ModelFindingSchema = z.object({
  kind: z.enum(["entity", "decision", "workspace", "service", "database", "queue", "external", "ui"]),
  source: z.string().min(1),
  detail: z.string().min(1),
});

export const ReverseModelReplySchema = z.object({
  summary: z.string().min(1),
  findings: z.array(ModelFindingSchema).default([]),
});
export type ReverseModelReply = z.infer<typeof ReverseModelReplySchema>;

export const ChatModelReplySchema = z.object({
  reply: z.string(),
  state: ArchStateSchema,
});
export type ChatModelReply = z.infer<typeof ChatModelReplySchema>;

/**
 * Returns the body of the first fenced block, or undefined when no closing
 * fence exists. Linear scan only: a regex with nested quantifiers can
 * backtrack quadratically on a model reply full of backticks and spaces.
 */
function fencedBlock(content: string): string | undefined {
  const open = content.indexOf("```");
  if (open === -1) return undefined;
  let cursor = open + 3;
  if (content.slice(cursor, cursor + 4).toLowerCase() === "json") cursor += 4;
  while (cursor < content.length) {
    const char = content[cursor];
    if (char === " " || char === "\t" || char === "\r" || char === "\n") cursor += 1;
    else break;
  }
  const close = content.indexOf("```", cursor);
  if (close === -1) return undefined;
  return content.slice(cursor, close);
}

/** Parse a JSON payload given as text; fenced JSON is tolerated, prose is not. */
export function extractModelJson(content: string): unknown {
  const trimmed = content.trim();
  const candidate = fencedBlock(trimmed) ?? trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return undefined;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as unknown;
  } catch {
    return undefined;
  }
}

export interface ModelIssue {
  path: string;
  message: string;
}

export class ModelReplyError extends Error {
  readonly issues: ModelIssue[];

  constructor(label: string, issues: ModelIssue[]) {
    super(
      `Invalid ${label} reply: ${issues
        .map((issue) => `${issue.path || "(root)"}: ${issue.message}`)
        .join("; ")}`,
    );
    this.name = "ModelReplyError";
    this.issues = issues;
  }
}

export function parseModelReply<T extends z.ZodType>(
  schema: T,
  content: string,
  label = "model",
): z.infer<T> {
  const value = extractModelJson(content);
  if (value === undefined) {
    throw new ModelReplyError(label, [
      { path: "", message: "expected a JSON object, got free text" },
    ]);
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
    throw new ModelReplyError(label, issues);
  }
  return parsed.data as z.infer<T>;
}

/** A valid architecture state from a model, with unknown fields stripped. */
export function parseArchStateReply(content: string, label = "architecture state") {
  return parseModelReply(ArchStateSchema, content, label);
}
