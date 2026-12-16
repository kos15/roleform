"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Card } from "@/components/ui";

/**
 * Prep and Learning are drawn when their tab first opens
 * (lib/services/pipeline/lazy-stages.ts, started by components/lazy-stage.tsx).
 * While one is, the analysis layout mounts this poller once: a server refresh
 * every few seconds re-reads the rows, so the tab counts and any tab showing
 * `SectionPending` fill in on their own and the poller unmounts itself once
 * `backgroundRunning` turns false.
 *
 * `router.refresh()` keeps client state — an open preview, a half-typed
 * answer — so polling under the reader costs nothing they can see.
 */
const POLL_MS = 3_000;

export function BackgroundRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}

/**
 * A tab whose rows are still being written. One quiet spinner — the analysis
 * already played its one animation — and a sentence saying what is coming.
 */
export function SectionPending({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <Card flat className="flex items-start gap-4" role="status" aria-live="polite">
      <Loader2 className="lucide mt-1 h-5 w-5 shrink-0 animate-spin" aria-hidden />
      <div>
        <h3 className="mb-1.5">{title}</h3>
        {children ? <p className="text-[var(--color-text-muted)]">{children}</p> : null}
      </div>
    </Card>
  );
}
