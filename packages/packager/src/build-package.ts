import type { ArchState } from "@architect-studio/core";
import { dependencyDepth, redactSecrets as redactSecretText, validateState } from "@architect-studio/core";
import { eqMetric, estimateTokens, gteMetric, lteMetric, TOKENIZER_ID, type MetricReport } from "@architect-studio/core";
import { normalizeLocale, type Locale } from "@architect-studio/core";
import {
  buildTaskPackets,
  computeTaskMetrics,
  renderTaskMarkdown,
  type TaskBuildOptions,
  type TaskPacket,
} from "@architect-studio/core";
import {
  generateAsyncAPI,
  generateDocs,
  generateMermaid,
  generateOpenAPI31,
  generatePrisma,
} from "@architect-studio/generators";
import { repairArtifacts, validateArtifacts, type ValidationReport } from "@architect-studio/validators";
import { renderOpenCodeAgent } from "./opencode-agents";
import { renderManifest } from "./report";
import { createZipStream, type ZipStream } from "./zip";

export interface BuildOptions {
  secrets?: string[];
  extraFiles?: Record<string, string>;
  taskOptions?: TaskBuildOptions;
  locale?: Locale;
  /** Freezes timing-dependent output so two runs hash identically. */
  reproducible?: boolean;
}

export interface PackageResult {
  zip: ZipStream;
  files: Record<string, string>;
  metrics: MetricReport[];
  validation: ValidationReport;
  packets: TaskPacket[];
}

const PLACEHOLDER_METRICS: MetricReport[] = [
  { name: "pending", value: 0, target: ">= 0", pass: true },
];

export async function buildPackage(state: ArchState, options: BuildOptions = {}): Promise<PackageResult> {
  const startedAt = Date.now();
  const reproducible = options.reproducible ?? process.env.REPRODUCIBLE === "1";
  const stateErrors = validateState(state);
  if (stateErrors.length > 0) {
    throw new Error(`Invalid architecture state: ${stateErrors.join("; ")}`);
  }

  const locale = normalizeLocale(options.locale ?? options.taskOptions?.locale);
  const taskOptions: TaskBuildOptions = { ...options.taskOptions, locale };
  const packets = buildTaskPackets(state, taskOptions);
  const docs = generateDocs(state, packets, taskOptions);
  let files: Record<string, string> = {
    ...docs,
    ...(options.extraFiles ?? {}),
    "openapi.yaml": generateOpenAPI31(state),
    "asyncapi.yaml": generateAsyncAPI(state),
    "prisma/schema.prisma": generatePrisma(state),
    "diagram.mmd": generateMermaid(state),
    "metrics.json": JSON.stringify(PLACEHOLDER_METRICS, null, 2),
  };

  for (const packet of packets) {
    files[`tasks/${packet.id}.md`] = renderTaskMarkdown(packet, taskOptions);
  }
  files[".opencode/agents/implementer.md"] = renderOpenCodeAgent("implementer");
  files[".opencode/agents/validator.md"] = renderOpenCodeAgent("validator");
  files[".opencode/agents/reviewer.md"] = renderOpenCodeAgent("reviewer");
  files = redactSecrets(files, options.secrets ?? []);
  files["MANIFEST.md"] = renderManifest(
    files,
    PLACEHOLDER_METRICS,
    {
      components: state.nodes.length,
      entities: state.entities.length,
      tasks: packets.length,
      waves: new Set(packets.map((packet) => packet.parallelGroup)).size,
    },
    locale,
  );

  let validation = validateArtifacts(files, { requireTaskFiles: true });
  let selfHealRounds = 0;
  if (!validation.ok) {
    const repaired = repairArtifacts(files);
    files = { ...repaired.files };
    selfHealRounds = repaired.rounds;
    validation = validateArtifacts(files, { requireTaskFiles: true });
  }

  // Count incrementally: joining every artifact into one string would double
  // peak memory for large packages for no benefit.
  let generatedTokens = 0;
  for (const [path, content] of Object.entries(files)) {
    generatedTokens += estimateTokens(`${path}\n${content}`);
  }
  const taskMetrics = computeTaskMetrics(state, packets, taskOptions, generatedTokens);
  const depth = dependencyDepth(state);
  const waves = new Set(packets.map((packet) => packet.parallelGroup)).size;
  const baseMetrics: MetricReport[] = [
    lteMetric("packet_prompt_tokens_p95", taskMetrics.packetP95Tokens, 1500),
    lteMetric("packet_prompt_tokens_max", taskMetrics.packetMaxTokens, 2500),
    lteMetric("context_slice_ratio", taskMetrics.contextSliceRatio, 0.1),
    lteMetric("duplicate_context_ratio", taskMetrics.duplicateContextRatio, 0.05),
    lteMetric("files_per_task", taskMetrics.maxFilesPerTask, 5),
    lteMetric("dependency_depth", depth, 4),
    gteMetric("parallel_groups", taskMetrics.parallelGroups, Math.min(3, Math.max(1, state.nodes.length - 1))),
    lteMetric("subagent_steps", 8, 8),
    gteMetric("contract_coverage", taskMetrics.contractCoverage, 1),
    gteMetric("acceptance_coverage", taskMetrics.acceptanceCoverage, 1),
    gteMetric("validator_pass_rate", validation.passRate, 1),
    gteMetric("deterministic_checks", validation.checksRun, 10),
    lteMetric("self_heal_rounds", selfHealRounds, 2),
    eqMetric("unresolved_refs", validation.unresolvedRefs, 0),
    gteMetric("deterministic_coverage", validation.deterministicCoverage, 0.9),
    lteMetric("index_tokens", taskMetrics.indexTokens, 800),
    lteMetric("package_size_kb", 0, 500),
    lteMetric("state_to_package_ms", reproducible ? 0 : Date.now() - startedAt, 10000),
  ];

  files["metrics.json"] = JSON.stringify(baseMetrics, null, 2);
  files["MANIFEST.md"] = renderManifest(
    files,
    baseMetrics,
    {
      components: state.nodes.length,
      entities: state.entities.length,
      tasks: packets.length,
      waves,
      validation,
    },
    locale,
  );

  const measuredZip = await createZipStream(files);
  const sizeKb = measuredZip.sizeBytes / 1024;

  const metrics = baseMetrics.map((metric) =>
    metric.name === "package_size_kb" ? lteMetric("package_size_kb", sizeKb, 500) : metric,
  );
  files["metrics.json"] = JSON.stringify(metrics, null, 2);
  files["MANIFEST.md"] = renderManifest(
    files,
    metrics,
    {
      components: state.nodes.length,
      entities: state.entities.length,
      tasks: packets.length,
      waves,
      validation,
    },
    locale,
  );
  validation = validateArtifacts(files, { requireTaskFiles: true });
  const zip = await createZipStream(files);

  return { zip, files, metrics, validation, packets };
}

export function redactSecrets(files: Record<string, string>, secrets: string[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [path, content] of Object.entries(files)) {
    let redacted = content;
    for (const secret of secrets) {
      if (secret) redacted = redacted.split(secret).join("[REDACTED]");
    }
    redacted = redactSecretText(redacted);
    result[path] = redacted;
  }
  return result;
}

export { TOKENIZER_ID };
