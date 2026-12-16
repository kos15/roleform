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

/**
 * Rows an older deploy may have written without setting a marker: a run of the
 * old code that finished after the backfill leaves its rows but no timestamp.
 */
export interface LazyStageRows {
  questions: boolean;
  learningPlan: boolean;
}

/** Generated — by marker or by rows an older deploy wrote. A failure is not generated. */
export function stageGenerated(row: LazyStageMarkers, stage: LazyStage, rows: LazyStageRows): boolean {
  return stage === "prep" ? row.prepGeneratedAt !== null || rows.questions : row.learningGeneratedAt !== null || rows.learningPlan;
}

/** Generated or failed, or its rows already exist — nothing more will be drawn without a retry. */
export function stageSettled(row: LazyStageMarkers, stage: LazyStage, rows?: LazyStageRows): boolean {
  if (stage === "prep") return row.prepGeneratedAt !== null || row.prepFailedAt !== null || rows?.questions === true;
  return row.learningGeneratedAt !== null || row.learningFailedAt !== null || rows?.learningPlan === true;
}

export function stagesSettled(row: LazyStageMarkers, rows?: LazyStageRows): boolean {
  return stageSettled(row, "prep", rows) && stageSettled(row, "learning", rows);
}

/** A retry inside this window of the last failure is refused, so a held button cannot loop the model. */
export const RETRY_COOLDOWN_MS = 10_000;

export function retryTooSoon(row: LazyStageMarkers, stage: LazyStage, now: number): boolean {
  const failedAt = stage === "prep" ? row.prepFailedAt : row.learningFailedAt;
  return failedAt !== null && now - failedAt.getTime() < RETRY_COOLDOWN_MS;
}

/**
 * What the member reads when the stage route refuses or fails to start: the
 * route's own message for a 402 (the wall) and a 429 (the cooldown), plain words otherwise.
 */
export function startFailureMessage(status: number, body: { error?: string | { message?: string } }): string {
  if (status === 402) {
    return (typeof body.error === "object" ? body.error?.message : undefined) ?? "Your limit is used up for now.";
  }
  if (status === 429) {
    return (typeof body.error === "string" ? body.error : undefined) ?? "Give it a moment before trying again.";
  }
  return "We couldn’t start this. Try again in a moment.";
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
