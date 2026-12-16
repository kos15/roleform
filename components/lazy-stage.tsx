"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, EmptyState } from "@/components/ui";
import { SectionPending } from "@/components/background-pending";
import { lazyStageUrl, nextFire, type LazyStage as Stage, type LazyStageState } from "@/lib/domain/lazy-stages";

/**
 * The one place that starts Prep or Learning. It is a client effect on purpose:
 * a server component would also run on Link prefetch, and a prefetch must never
 * bill the member. Only the Prep and Learning tabs render it
 * (tests/structure/lazy-stage.test.ts).
 *
 * The route answers at once and does the work under `after()`; once the claim
 * (`running_at`) is live the layout's `BackgroundRefresh` polls, so this
 * component only refreshes once and then follows along.
 */
export interface LazyStageCopy {
  pendingTitle: string;
  pending: string;
  failedTitle: string;
  failed: string;
  retryLabel: string;
}

export function LazyStage({
  analysisId,
  stage,
  state,
  copy,
}: {
  analysisId: string;
  stage: Stage;
  state: Exclude<LazyStageState, "generated">;
  copy: LazyStageCopy;
}) {
  const router = useRouter();
  const fired = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start(retry: boolean) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(lazyStageUrl(analysisId, stage, retry), { method: "POST" });
      if (response.status === 402) {
        const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
        setError(body.error?.message ?? "Your limit is used up for now.");
        return;
      }
      if (!response.ok) {
        setError("We couldn’t start this. Try again in a moment.");
        return;
      }
      router.refresh();
    } catch {
      setError("We couldn’t reach Roleform. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  // The ref guards StrictMode's double effect: one open, one request.
  useEffect(() => {
    const next = nextFire(state, fired.current);
    fired.current = next.fired;
    if (next.fire) void start(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  if (state === "failed" || error) {
    return (
      <div>
        <EmptyState title={error ? "Couldn’t draw this" : copy.failedTitle}>{error ?? copy.failed}</EmptyState>
        <div className="mt-5 flex justify-center">
          <Button onClick={() => start(state === "failed")} busy={busy} disabled={busy}>
            {copy.retryLabel}
          </Button>
        </div>
      </div>
    );
  }
  return <SectionPending title={copy.pendingTitle}>{copy.pending}</SectionPending>;
}
