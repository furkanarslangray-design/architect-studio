import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { estimateTokens, parseState, type ArchState } from "@architect-studio/core";
import { demoState } from "./demo";
import { ideaToState, type LlmOptions } from "./llm";

export interface EvalExpectation {
  minNodes?: number;
  minEntities?: number;
  minDecisions?: number;
}

export interface EvalCase {
  id: string;
  idea: string;
  expect?: EvalExpectation;
}

export interface EvalCaseResult {
  id: string;
  passed: boolean;
  failures: string[];
  tokens: number;
  /** True when the recorded state is exactly what the deterministic engine returns. */
  fallback: boolean;
}

export interface EvalRecording {
  id: string;
  state: ArchState;
}

export interface EvalReport {
  total: number;
  passed: number;
  failed: number;
  validRate: number;
  fallbackRate: number;
  averageTokens: number;
  cases: EvalCaseResult[];
  /** Present in record mode: the model answers the caller must persist itself. */
  recordings?: EvalRecording[];
}

export type EvalMode = "replay" | "record";

export interface RunEvalsOptions {
  /** Directory holding `<case>.json` files and the `recordings/` folder (replay only). */
  dir?: string;
  mode?: EvalMode;
  /**
   * Cases to record, required in record mode. The CLI reads them from stdin, so
   * the recorder never reads a case file and sends it to a model in one run.
   */
  cases?: EvalCase[];
  /** Model call used in record mode; defaults to `ideaToState`. */
  generate?: (idea: string, options: LlmOptions) => Promise<ArchState>;
  llm?: LlmOptions;
}

export const DEFAULT_EVAL_DIR = "examples/evals";

export function loadEvalCases(dir = DEFAULT_EVAL_DIR): EvalCase[] {
  const files = readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .sort();
  if (files.length === 0) throw new Error(`No eval cases found in ${dir}`);
  return files.map((file) => {
    const parsed = JSON.parse(readFileSync(join(dir, file), "utf8")) as Partial<EvalCase>;
    if (typeof parsed?.id !== "string" || typeof parsed?.idea !== "string") {
      throw new Error(`Invalid eval case ${file}: "id" and "idea" are required`);
    }
    return { id: parsed.id, idea: parsed.idea, expect: parsed.expect };
  });
}

/** Case ids become file names, so they are restricted to a flat, safe shape. */
const RECORDING_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

function recordingPath(dir: string, id: string): string {
  if (!RECORDING_ID.test(id)) {
    throw new Error(`Invalid eval case id "${id}": use letters, digits, ".", "_" or "-" (max 64).`);
  }
  return join(dir, "recordings", `${id}.json`);
}

function readRecording(dir: string, id: string): ArchState {
  const path = recordingPath(dir, id);
  if (!existsSync(path)) {
    throw new Error(`Missing eval recording for "${id}" at ${path}; run pnpm eval --record first.`);
  }
  return parseState(JSON.parse(readFileSync(path, "utf8")));
}

function checkExpectations(testCase: EvalCase, state: ArchState): string[] {
  const expect = testCase.expect ?? {};
  const failures: string[] = [];
  if (state.nodes.length < (expect.minNodes ?? 0)) {
    failures.push(`nodes ${state.nodes.length} < ${expect.minNodes}`);
  }
  if (state.entities.length < (expect.minEntities ?? 0)) {
    failures.push(`entities ${state.entities.length} < ${expect.minEntities}`);
  }
  if (state.decisions.length < (expect.minDecisions ?? 0)) {
    failures.push(`decisions ${state.decisions.length} < ${expect.minDecisions}`);
  }
  return failures;
}

function evaluateCase(testCase: EvalCase, state: ArchState, fallback: boolean): EvalCaseResult {
  const failures = checkExpectations(testCase, state);
  return {
    id: testCase.id,
    passed: failures.length === 0,
    failures,
    tokens: estimateTokens(JSON.stringify(state)),
    fallback,
  };
}

function summarize(results: EvalCaseResult[], recordings?: EvalRecording[]): EvalReport {
  const passed = results.filter((result) => result.passed).length;
  const total = results.length;
  return {
    total,
    passed,
    failed: total - passed,
    validRate: total === 0 ? 0 : Math.round((passed / total) * 1000) / 1000,
    fallbackRate: total === 0 ? 0 : Math.round((results.filter((result) => result.fallback).length / total) * 1000) / 1000,
    averageTokens: total === 0 ? 0 : Math.round(results.reduce((sum, result) => sum + result.tokens, 0) / total),
    cases: results,
    ...(recordings ? { recordings } : {}),
  };
}

/**
 * Replay runs keyless in CI from committed recordings. Record mode calls the
 * configured model with the cases it is given and returns the answers; it never
 * reads a case file and never writes a recording, so the recorder cannot
 * forward local files to a model or store a model answer behind the operator's
 * back. `pnpm eval --record` reads the cases from stdin and prints the
 * recordings to stdout, and the operator decides where they land.
 */
export async function runEvals(options: RunEvalsOptions = {}): Promise<EvalReport> {
  const mode = options.mode ?? "replay";
  const generate = options.generate ?? ideaToState;

  if (mode === "record") {
    const cases = options.cases ?? [];
    if (cases.length === 0) {
      throw new Error("Record mode needs at least one eval case; pass them as a JSON array on stdin.");
    }
    const recordings: EvalRecording[] = [];
    const results: EvalCaseResult[] = [];
    for (const testCase of cases) {
      const state = await generate(testCase.idea, options.llm ?? {});
      recordings.push({ id: testCase.id, state });
      results.push(evaluateCase(testCase, state, false));
    }
    return summarize(results, recordings);
  }

  const dir = options.dir ?? DEFAULT_EVAL_DIR;
  const cases = loadEvalCases(dir);
  const results = cases.map((testCase) => {
    const state = readRecording(dir, testCase.id);
    const fallback = JSON.stringify(demoState(testCase.idea)) === JSON.stringify(state);
    return evaluateCase(testCase, state, fallback);
  });
  return summarize(results);
}

export function formatEvalReport(report: EvalReport): string {
  const lines = [
    "id                          result  tokens  fallback  notes",
    ...report.cases.map((result) => {
      const status = result.passed ? "pass" : "fail";
      const notes = result.failures.join("; ");
      return `${result.id.padEnd(27)} ${status.padEnd(6)} ${String(result.tokens).padStart(6)}  ${
        result.fallback ? "yes     " : "no      "
      }  ${notes}`;
    }),
    "",
    `cases ${report.passed}/${report.total} passed · valid ${report.validRate} · fallback ${report.fallbackRate} · avg tokens ${report.averageTokens}`,
  ];
  return lines.join("\n");
}

export function parseEvalArgs(argv: string[]): { dir: string; mode: EvalMode } {
  let dir = DEFAULT_EVAL_DIR;
  let mode: EvalMode = "replay";
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--record") mode = "record";
    else if (arg === "--replay") mode = "replay";
    else if (arg === "--dir") {
      const value = argv[index + 1];
      if (!value) throw new Error("--dir needs a path");
      dir = value;
      index += 1;
    }
  }
  return { dir, mode };
}

async function readStandardInput(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** Strict reader for the case array `pnpm eval --record` takes on stdin. */
export function parseEvalCaseInput(raw: string): EvalCase[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("--record expects a JSON array of eval cases on stdin");
  }
  if (!Array.isArray(parsed)) throw new Error("--record expects a JSON array of eval cases on stdin");
  return parsed.map((item, index) => {
    const record = item as Partial<EvalCase> | undefined;
    if (typeof record?.id !== "string" || typeof record?.idea !== "string") {
      throw new Error(`Invalid eval case at index ${index}: "id" and "idea" are required`);
    }
    return { id: record.id, idea: record.idea, expect: record.expect };
  });
}

export async function runEvalCli(
  argv: string[],
  io: Pick<Console, "log"> = console,
  readInput: () => Promise<string> = readStandardInput,
): Promise<number> {
  const { dir, mode } = parseEvalArgs(argv);
  if (mode === "record") {
    const report = await runEvals({ mode, cases: parseEvalCaseInput(await readInput()) });
    for (const recording of report.recordings ?? []) io.log(JSON.stringify(recording));
    return report.failed === 0 ? 0 : 1;
  }
  const report = await runEvals({ dir, mode });
  io.log(formatEvalReport(report));
  return report.failed === 0 ? 0 : 1;
}
