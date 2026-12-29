import type { ReaCategory, ReaEvidence, ReaFinding } from "./rea-types";

let findingSeq = 0;

export function finding(
  category: ReaCategory,
  title: string,
  detail: string,
  confidence: number,
  evidence: ReaEvidence[],
): ReaFinding {
  findingSeq += 1;
  return {
    id: `rea-${category}-${findingSeq}`,
    category,
    title,
    detail,
    confidence: Math.max(0, Math.min(1, confidence)),
    evidence,
  };
}


/** Resets the finding id counter (tests install a fresh REA shim). */
export function resetFindingSequence(): void {
  findingSeq = 0;
}
