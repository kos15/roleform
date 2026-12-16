/**
 * Prep and Learning are drawn the first time their tab opens, not during the
 * run. This is the pure half: what state a stage is in, read from the
 * markers on `analyses` and the claim (`runningAt`).
 */

export const LAZY_STAGES = ["prep", "learning"] as const;
export type LazyStage = (typeof LAZY_STAGES)[number];
export type LazyStageState = "generated" | "failed" | "running" | "not_started";

export interface LazyStageMarkers {
  status: string;
  runningAt: Date | null;
  prepGeneratedAt: Date | null;
  prepFailedAt: Date | null;
  learningGeneratedAt: Date | null;
  learningFailedAt: Date | null;
}

/** Exact "prep" | "learning"; anything else is not a stage. */
export function parseLazyStage(raw: string | null): LazyStage | null {
  return raw === "prep" || raw === "learning" ? raw : null;
}

/**
 * Precedence: generated > failed > running > not_started. `running` means a
 * `ready` analysis with a live claim — the same rule as `backgroundRunning`.
 */
export function lazyStageState(row: LazyStageMarkers, stage: LazyStage, now: number, staleMs: number): LazyStageState {
  const generated = stage === "prep" ? row.prepGeneratedAt : row.learningGeneratedAt;
  const failed = stage === "prep" ? row.prepFailedAt : row.learningFailedAt;
  if (generated !== null) return "generated";
  if (failed !== null) return "failed";
  if (row.status === "ready" && row.runningAt !== null && row.runningAt.getTime() > now - staleMs) return "running";
  return "not_started";
}

/** Generated or failed — nothing more will be drawn without a retry. */
export function stageSettled(row: LazyStageMarkers, stage: LazyStage): boolean {
  return stage === "prep"
    ? row.prepGeneratedAt !== null || row.prepFailedAt !== null
    : row.learningGeneratedAt !== null || row.learningFailedAt !== null;
}

export function stagesSettled(row: LazyStageMarkers): boolean {
  return stageSettled(row, "prep") && stageSettled(row, "learning");
}

export function lazyStageUrl(analysisId: string, stage: LazyStage, retry: boolean): string {
  return `/api/analyze/${analysisId}?stage=${stage}${retry ? "&retry=1" : ""}`;
}

/**
 * The client's fire-once decision. `fired` guards StrictMode's double effect
 * (the state is unchanged between the two runs); any other state re-arms it, so
 * a claim that is released back to not_started fires again.
 */
export function nextFire(state: LazyStageState, fired: boolean): { fire: boolean; fired: boolean } {
  if (state !== "not_started") return { fire: false, fired: false };
  return fired ? { fire: false, fired: true } : { fire: true, fired: true };
}
