/** Shared REA bridge types. */
export type ReaCategory =
  | "runtime"
  | "framework"
  | "datastore"
  | "messaging"
  | "integration"
  | "artifact"
  | "package"
  | "secret"
  | "architecture";

export interface ReaEvidence {
  /** Where the evidence came from, for example `package.json` or `app.asar`. */
  source: string;
  path?: string;
  line?: number;
  snippet?: string;
}

export interface ReaFinding {
  id: string;
  category: ReaCategory;
  title: string;
  detail: string;
  confidence: number;
  evidence: ReaEvidence[];
}

export interface ReaDetection {
  available: boolean;
  engine: "rea" | "rea-agents" | "static";
  binary?: string;
  version?: string;
  reason?: string;
  /** Analysis modes the installed CLI advertises, best effort. */
  modes: string[];
}

export interface ReaOptions {
  maxFiles?: number;
  maxDepth?: number;
  ignore?: string[];
  /** Skip the CLI entirely and use the built-in analyzer. */
  staticOnly?: boolean;
  /** Maximum bytes read from any single artifact (default 256 KiB). */
  maxArtifactBytes?: number;
  timeoutMs?: number;
}

export interface ReaAnalysis {
  root: string;
  engine: ReaDetection["engine"];
  detection: ReaDetection;
  findings: ReaFinding[];
  warnings: string[];
  scannedArtifacts: number;
}

