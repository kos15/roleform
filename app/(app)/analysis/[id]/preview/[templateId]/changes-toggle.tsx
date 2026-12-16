"use client";

import { useState } from "react";
import { Check } from "lucide-react";

/**
 * The only client state on the preview: "Changes highlighted". The paper is
 * rendered on the server with every mark present; this wrapper flips
 * `data-changes`, and globals.css hides the marks when it reads "off".
 */
export function ChangesToggle({
  actions,
  children,
}: {
  /** Back link and the download buttons — server-rendered, slotted in. */
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [on, setOn] = useState(true);

  return (
    <div>
      <div className="mb-[18px] flex flex-wrap items-center gap-2.5">
        {actions}
        <button
          type="button"
          data-help="diff-toggle"
          aria-pressed={on}
          onClick={() => setOn((v) => !v)}
          className="ml-auto flex min-h-10 items-center gap-2 rounded-[var(--radius-pill)] border-[1.5px] border-[var(--color-line)] bg-[var(--color-bg-raised)] py-0 pl-1.5 pr-3.5 text-sm font-bold"
        >
          <span
            className={`grid h-[30px] w-[30px] place-items-center rounded-[var(--radius-pill)] text-[var(--color-text)] ${
              on ? "bg-[var(--color-accent-500)]" : "bg-[var(--color-chip)]"
            }`}
          >
            <Check className="lucide h-[13px] w-[13px]" strokeWidth={3} />
          </span>
          Changes highlighted
        </button>
      </div>
      <div data-changes={on ? "on" : "off"}>{children}</div>
    </div>
  );
}
