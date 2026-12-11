import { createWriteStream, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { pipeline } from "node:stream/promises";
import { parseStateReport, type ArchState } from "@architect-studio/core";
import type { PackageManager, TaskBuildOptions, TestRunner } from "@architect-studio/core";
import { isLocale, LOCALES, normalizeLocale } from "@architect-studio/core";
import type { PackageResult } from "@architect-studio/packager";
import { buildPackage } from "@architect-studio/packager";
import { repoToState, repoToStateWithRea, summarizeReverse, type ReverseResult } from "@architect-studio/reverse";
// Type/identifier-only import: the driver module (child_process, fs probes) is
// loaded with a dynamic import when a sandbox run is actually requested.
import { isSandboxType, SANDBOX_TYPES, type SandboxType } from "@architect-studio/sandbox/types";
import { isSearchProvider, WEB_SEARCH_PROVIDERS, type SearchProvider } from "./web-search";
import { runPipeline } from "./pipeline";
import { runInitCommand } from "./init";
import { runDoctorCommand } from "./doctor";
import { runProjectsCommand } from "./projects-cli";
import { APP_VERSION } from "./server";

/** Subcommands with their own option parser. */
const SUBCOMMANDS: Record<string, (argv: string[]) => number> = {
  init: runInitCommand,
  doctor: runDoctorCommand,
  projects: runProjectsCommand,
};

export async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  if (argv.includes("--help") || argv.includes("-h")) {
    printHelp(argv[0] === "--help" || argv[0] === "-h" ? undefined : argv[0]);
    return;
  }
  if (argv[0] === "--version" || argv[0] === "-v") {
    console.log(APP_VERSION);
    return;
  }
  const subcommand = argv[0] ? SUBCOMMANDS[argv[0]] : undefined;
  if (subcommand) {
    process.exitCode = subcommand(argv.slice(1));
    return;
  }

  const args = parseArgs(argv);
  if (args.reproducible) process.env.REPRODUCIBLE = "1";
  const out = args.out ?? "out/agent-package.zip";
  if (args.locale !== undefined && !isLocale(args.locale)) {
    throw new Error(`Unsupported locale: ${args.locale}. Use one of ${LOCALES.join(", ")}.`);
  }
  const locale = args.locale ? normalizeLocale(args.locale) : undefined;
  const taskOptions: TaskBuildOptions = { packageManager: args.packageManager, testRunner: args.testRunner, locale };

  let state: ArchState;
  let result: PackageResult;
  let reversed: ReverseResult | undefined;

  if (args.reverse) {
    reversed = args.useRea ? await repoToStateWithRea(args.reverse) : repoToState(args.reverse);
    state = reversed.state;
    result = await buildPackage(state, { taskOptions, locale });
    console.log(`Reverse engineering: ${summarizeReverse(reversed)}`);
    if (reversed.rea) {
      const { detection, engine, scannedArtifacts } = reversed.rea;
      console.log(
        detection.available
          ? `REA: ${detection.binary ?? engine} ${detection.version ?? ""} · ${reversed.rea.findings.length} findings · ${scannedArtifacts} artifacts`.trim()
          : `REA: not installed (${detection.reason ?? "unknown"}), built-in analyzer used · ${reversed.rea.findings.length} findings · ${scannedArtifacts} artifacts`,
      );
      for (const finding of reversed.rea.findings.slice(0, 20)) {
        console.log(`  rea/${finding.category} ${finding.title}: ${finding.detail}`);
      }
    }
    for (const finding of reversed.findings.slice(0, 40)) {
      console.log(`  ${finding.kind.padEnd(9)} ${finding.source}: ${finding.detail}`);
    }
    if (reversed.warnings.length > 0) {
      console.log(`  warnings: ${reversed.warnings.join("; ")}`);
    }
  } else if (args.json) {
    const parsed = parseStateReport(JSON.parse(readFileSync(args.json, "utf8")));
    if (!parsed.success) throw parsed.error;
    state = parsed.data;
    // Migration notes go to stderr so `--preview` JSON on stdout stays machine-readable.
    for (const warning of parsed.warnings) console.error(`State migration: ${warning}`);
    result = await buildPackage(state, { taskOptions, locale });
  } else {
    if (!args.idea) throw new Error("Provide --idea <text>, --json <path> or --reverse <dir>");
    const pipelineResult = await runPipeline(args.idea, {
      demo: args.demo,
      apiKey: args.apiKey,
      baseUrl: args.baseUrl,
      model: args.model,
      taskOptions,
      locale,
      webSearch: args.webSearch,
      searchProvider: args.searchProvider,
    });
    state = pipelineResult.state;
    result = pipelineResult;
    if (pipelineResult.research) {
      console.log(
        `Web search: ${pipelineResult.research.provider} returned ${pipelineResult.research.results.length} reference(s)`,
      );
    }
    if (pipelineResult.searchNote) console.log(`Web search note: ${pipelineResult.searchNote}`);
  }

  if (args.preview) {
    console.log(
      JSON.stringify(
        {
          state,
          ...(reversed ? { reverse: { summary: summarizeReverse(reversed), findings: reversed.findings } } : {}),
          tasks: result.packets.map((packet) => ({
            id: packet.id,
            title: packet.title,
            dependsOn: packet.dependsOn,
            wave: packet.parallelGroup,
            tokens: packet.tokenCount,
          })),
          metrics: result.metrics,
          validation: result.validation,
        },
        null,
        2,
      ),
    );
  }

  if (args.sandbox) {
    const { verifyPackage } = await import("@architect-studio/sandbox");
    const sandboxRun = await verifyPackage(result.files, {
      sandbox: args.sandbox,
      fallback: true,
      ...(args.sandboxCommand ? { command: args.sandboxCommand, args: [] } : {}),
    });
    console.log(`Sandbox: ${sandboxRun.driver} (${sandboxRun.isolation}) exit=${String(sandboxRun.exitCode)}`);
    if (sandboxRun.stdout.trim()) console.log(sandboxRun.stdout.trim());
    if (sandboxRun.stderr.trim()) console.error(sandboxRun.stderr.trim());
    if (sandboxRun.timedOut || sandboxRun.exitCode !== 0) process.exitCode = 3;
  }

  if (!args.preview || args.out !== undefined) {
    mkdirSync(dirname(out), { recursive: true });
    await pipeline(result.zip.stream(), createWriteStream(out));
    console.log(`Package written to ${out}`);
  }
  console.log(`Package SHA-256: ${result.zip.sha256}`);

  if (args.extract) {
    const root = resolve(args.extract);
    for (const [path, content] of Object.entries(result.files)) {
      const target = resolve(root, path);
      if (target !== root && !target.startsWith(root + sep)) {
        throw new Error(`Refusing to write outside --extract directory: ${path}`);
      }
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content);
    }
    console.log(`Extracted ${Object.keys(result.files).length} files to ${root}`);
  }

  const passed = result.metrics.filter((metric) => metric.pass).length;
  console.log(`Components: ${state.nodes.length}, entities: ${state.entities.length}, tasks: ${result.packets.length}`);
  console.log(`Metrics: ${passed}/${result.metrics.length} passed`);
  console.log(
    `Validation: ${result.validation.ok ? "ok" : "failed"} (${result.validation.checksRun} deterministic checks)`,
  );
  for (const metric of result.metrics.filter((item) => !item.pass)) {
    console.log(`  FAIL ${metric.name}: ${metric.value} (target ${metric.target})`);
  }
  for (const issue of result.validation.issues) {
    console.log(`  ISSUE ${issue.file}: ${issue.message}`);
  }
  if (!result.validation.ok && args.json) process.exitCode = 2;
}

interface CliArgs {
  idea?: string;
  json?: string;
  reverse?: string;
  out?: string;
  extract?: string;
  demo: boolean;
  preview: boolean;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  packageManager?: PackageManager;
  testRunner?: TestRunner;
  locale?: string;
  sandbox?: SandboxType;
  sandboxCommand?: string;
  webSearch: boolean;
  searchProvider?: SearchProvider;
  useRea: boolean;
  reproducible: boolean;
}

type FlagSpec =
  | { kind: "boolean"; apply: (args: CliArgs) => void }
  | { kind: "value"; apply: (args: CliArgs, value: string) => void };

/** One table instead of a long switch: adding a flag is one entry. */
const FLAGS: Record<string, FlagSpec> = {
  "--idea": { kind: "value", apply: (args, value) => { args.idea = value; } },
  "--json": { kind: "value", apply: (args, value) => { args.json = value; } },
  "--reverse": { kind: "value", apply: (args, value) => { args.reverse = value; } },
  "--out": { kind: "value", apply: (args, value) => { args.out = value; } },
  "--extract": { kind: "value", apply: (args, value) => { args.extract = value; } },
  "--demo": { kind: "boolean", apply: (args) => { args.demo = true; } },
  "--preview": { kind: "boolean", apply: (args) => { args.preview = true; } },
  "--api-key": { kind: "value", apply: (args, value) => { args.apiKey = value; } },
  "--base-url": { kind: "value", apply: (args, value) => { args.baseUrl = value; } },
  "--model": { kind: "value", apply: (args, value) => { args.model = value; } },
  "--package-manager": {
    kind: "value",
    apply: (args, value) => { args.packageManager = value as PackageManager; },
  },
  "--test-runner": { kind: "value", apply: (args, value) => { args.testRunner = value as TestRunner; } },
  "--locale": { kind: "value", apply: (args, value) => { args.locale = value; } },
  "--sandbox": {
    kind: "value",
    apply: (args, value) => {
      if (!isSandboxType(value)) {
        throw new Error(`Unsupported sandbox: ${value}. Use one of ${SANDBOX_TYPES.join(", ")}.`);
      }
      args.sandbox = value;
    },
  },
  "--sandbox-command": { kind: "value", apply: (args, value) => { args.sandboxCommand = value; } },
  "--web-search": { kind: "boolean", apply: (args) => { args.webSearch = true; } },
  "--use-rea": { kind: "boolean", apply: (args) => { args.useRea = true; } },
  "--reproducible": { kind: "boolean", apply: (args) => { args.reproducible = true; } },
  "--search-provider": {
    kind: "value",
    apply: (args, value) => {
      if (!isSearchProvider(value)) {
        throw new Error(`Unsupported search provider: ${value}. Use one of ${WEB_SEARCH_PROVIDERS.join(", ")}.`);
      }
      args.searchProvider = value;
    },
  },
};

function parseArgs(argv: string[]): CliArgs {
  const result: CliArgs = { demo: false, preview: false, webSearch: false, useRea: false, reproducible: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") {
      printHelp();
      process.exit(0);
    }
    const spec = FLAGS[arg];
    if (!spec) continue;
    if (spec.kind === "boolean") {
      spec.apply(result);
      continue;
    }
    spec.apply(result, argv[++index] ?? "");
  }
  return result;
}

const SUBCOMMAND_HELP: Record<string, string> = {
  init: `architect init [dir] [options]

Writes .architect/config.json, the selected client configs and an AGENTS.md block.

Options:
  --client <name>   cursor | claude | opencode | freebuff | all (default: cursor)
  --force           Overwrite files this command does not own
  --scan            Also write .architect/state.json from the target repository`,
  doctor: `architect doctor [dir] [options]

Compares the stored .architect/state.json with the repository and reports drift.

Options:
  --state <path>    Use a different state file
  --json            Machine-readable report
  --fail-on-drift   Exit 1 when the repository drifted
  --write           Refresh .architect/state.json instead of only reporting`,
  projects: `architect projects list|show|save|restore [options]

Options:
  --db <path>       SQLite file (default: $ARCHITECT_DB or .architect/architect.db)
  --name <name>     Project name for save/show
  --message <text>  Revision message for save
  --state <path>    State JSON file for save`,
  eval: `pnpm eval [options]

Replays committed model recordings, or records fresh ones with BYOK.

Options:
  --replay          Use recordings (default)
  --record          Read cases as a JSON array on stdin and print the recordings to stdout
  --dir <path>      Case directory for replay (default: examples/evals)`,
};

export function helpText(topic?: string): string {
  if (topic && SUBCOMMAND_HELP[topic]) return SUBCOMMAND_HELP[topic];
  return `AI Principal Architect

Usage:
  pnpm architect init [dir] [--client cursor|claude|opencode|freebuff|all] [--force]
  pnpm architect doctor [dir] [--state <path>] [--json] [--fail-on-drift] [--write]
  pnpm architect projects list|show|save|restore [--db <path>]
  pnpm generate -- --idea "Postgres, Redis events, React storefront" --demo
  pnpm generate -- --json architecture.json --out out/package.zip
  pnpm generate -- --reverse ../my-project --use-rea --sandbox auto
  pnpm generate -- --idea "..." --web-search --search-provider auto

Options:
  --idea <text>              Natural-language architecture idea
  --json <path>              Import an existing ArchState JSON file
  --reverse <dir>            Derive the ArchState from an existing repository
  --use-rea                  Bridge morluto/rea when installed, built-in artifact analysis otherwise
  --out <path>               Output ZIP path (default: out/agent-package.zip)
  --extract <dir>            Also write every package file into a directory
  --preview                  Print the state, tasks, metrics and validation as JSON
  --demo                     Use the deterministic demo state producer
  --api-key <key>            BYOK key (never written to disk)
  --base-url <url>           OpenAI-compatible base URL
  --model <name>             Model name
  --package-manager <name>   pnpm | npm | yarn | bun (default: pnpm)
  --test-runner <name>       vitest | jest | node (default: vitest)
  --locale <code>            ${LOCALES.join(" | ")} (default: en)
  --sandbox <type>           ${SANDBOX_TYPES.join(" | ")}
  --sandbox-command <cmd>    Run a custom command instead of the built-in package check
  --web-search               Look up current references before generating
  --search-provider <name>   ${WEB_SEARCH_PROVIDERS.join(" | ")} (default: auto)

Subcommands: init, doctor, projects — run \`pnpm architect <subcommand> --help\`.
`;
}

function printHelp(topic?: string): void {
  console.log(helpText(topic));
}

/**
 * True only when this file is the CommonJS entry (`tsx packages/app/src/cli.ts`).
 *
 * The installed CLI is an ESM bundle with no `require` and no `module`, so both
 * names must be tested before they are read. An unguarded `require.main ===
 * module` throws `module is not defined` under `npx archstudio`.
 */
function isEntryModule(): boolean {
  return typeof require !== "undefined" && typeof module !== "undefined" && require.main === module;
}

if (isEntryModule()) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : "Unexpected error");
    process.exit(1);
  });
}
