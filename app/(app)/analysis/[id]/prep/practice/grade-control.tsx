"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { CapWallDialog } from "@/components/cap-wall";
import type { GradingState } from "./types";

/** Grade me (F34): hidden when the switch is off; a note and a way to plans when the cap is 0. */
export function GradeControl({
  grading,
  disabled,
  pending,
  hint,
  onGrade,
}: {
  grading: GradingState;
  disabled: boolean;
  pending: boolean;
  /** Shown beside the button while it is disabled, so the reason is never silent. */
  hint?: string;
  onGrade: () => void;
}) {
  const [open, setOpen] = useState(false);
  if (grading.kind === "off") return null;
  if (grading.kind === "on") {
    return (
      <>
        <Button type="button" busy={pending} disabled={disabled || pending} onClick={onGrade}>
          Grade me
        </Button>
        {disabled && hint ? <span className="text-sm text-[var(--color-text-muted)]">{hint}</span> : null}
      </>
    );
  }
  return (
    <div className="note">
      <span>{grading.message}</span>
      {grading.capWall ? (
        <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
          See plans
        </Button>
      ) : null}
      {open && grading.capWall ? <CapWallDialog wall={grading.capWall} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}
