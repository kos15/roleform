"use client";

import { useState } from "react";
import type { DomainCoverageItem, DomainRequirement } from "@/lib/domain/types";

/** Card and pill paint per bucket: outline, the spark, graphite. Pill text is always the text token. */
const BUCKET_TONE = {
  evidenced: { card: "bg-[var(--color-bg-raised)]", pill: "border-[var(--color-text)] bg-transparent text-[var(--color-text)]" },
  partial: { card: "bg-[var(--color-accent-100)]", pill: "border-transparent bg-[var(--color-accent-500)] text-[var(--color-text)]" },
  absent: { card: "bg-[var(--color-sage-200)]", pill: "border-transparent bg-[var(--color-sage-300)] text-[var(--color-text)]" },
} as const;

export function Bucket({
  title,
  tone,
  requirements,
  coverage,
  bulletTexts,
  defaultOpenId = null,
}: {
  title: string;
  tone: keyof typeof BUCKET_TONE;
  requirements: DomainRequirement[];
  coverage: Record<string, DomainCoverageItem>;
  bulletTexts: Record<string, string>;
  /** Which requirement starts expanded; the header leaves it closed. */
  defaultOpenId?: string | null;
}) {
  const [openId, setOpenId] = useState<string | null>(defaultOpenId);
  const paint = BUCKET_TONE[tone];
  const open = requirements.find((r) => r.id === openId);
  const item = open ? coverage[open.id] : undefined;
  const evidence = (item?.evidenceBulletIds ?? []).map((id) => bulletTexts[id]).filter(Boolean);

  return (
    // min-w-0: a grid item defaults to min-width:auto, so without this a long
    // requirement widens the whole track instead of wrapping inside the card.
    <div className={`min-w-0 rounded-[var(--radius-lg)] px-4 pb-5 pt-4 sm:px-[22px] sm:pb-6 sm:pt-[22px] ${paint.card}`}>
      <div className="mb-4 flex items-center gap-2.5">
        <h3 className="text-[19px]">{title}</h3>
        <span className="grid h-7 min-w-7 place-items-center rounded-[var(--radius-pill)] bg-[var(--color-text)] px-2 text-[13px] font-extrabold text-[var(--color-accent-500)]">
          {requirements.length}
        </span>
      </div>

      {requirements.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">Nothing in this bucket.</p>
      ) : (
        <ul className="bucket-list flex flex-wrap gap-2">
          {requirements.map((r) => {
            const selected = openId === r.id;
            return (
              <li key={r.id} className="min-w-0 max-w-full">
                {/* A requirement without a catalog skill falls back to the
                    posting's own sentence, so the pill has to wrap (N9 —
                    .tag-long is the DS variant, not a local override). */}
                <button
                  type="button"
                  aria-expanded={selected}
                  onClick={() => setOpenId(selected ? null : r.id)}
                  className={`tag min-h-[34px] px-3.5 text-left text-sm ${
                    r.skillName ? "" : "tag-long"
                  } ${
                    selected
                      ? "border-[var(--color-text)] bg-[var(--color-text)] text-[var(--color-accent-500)]"
                      : paint.pill
                  }`}
                >
                  {r.skillName ?? r.text}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {open ? (
        <div className="rise-in mt-3.5 break-words rounded-[var(--radius-md)] bg-[rgb(255_255_255/0.7)] px-4 py-3.5 text-sm leading-[1.55]">
          <p className="mb-2">{open.text}</p>
          <p className="mb-2 text-[var(--color-text-muted)]">
            {item?.rationale ?? "Nothing in your profile evidences this yet."}
          </p>
          {evidence.length > 0 ? (
            <>
              <p className="mb-1 font-extrabold">From your profile:</p>
              <ul className="mb-2 list-disc space-y-1 pl-4">
                {evidence.map((text, i) => (
                  <li key={i}>{text}</li>
                ))}
              </ul>
            </>
          ) : null}
          <p className="text-xs text-[var(--color-text-muted)]">
            The posting says: &ldquo;{open.evidenceQuote}&rdquo;
          </p>
        </div>
      ) : null}
    </div>
  );
}
