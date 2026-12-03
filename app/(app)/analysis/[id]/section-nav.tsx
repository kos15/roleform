"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { FilePlus2, History, type LucideIcon } from "lucide-react";
import {
  groupedSections,
  sectionFromPath,
  visibleSections,
  type SectionSlug,
} from "@/lib/domain/analysis-nav";
import { scoreDash } from "@/lib/domain/coverage";
import { SECTION_ICONS } from "./section-icons";

/**
 * The analysis's own navigation, reachable from every scroll position.
 *
 * One `<aside data-tour="tabs">` holds both forms so the tour always has a
 * visible anchor: a sticky sidebar from 1024px up (compact score with its three
 * buckets, N4, then the sections in groups) and a sticky strip of chips under
 * the site header below that. CSS picks which one shows. Both read the one
 * journey in lib/domain/analysis-nav.ts.
 */
export interface CoverageSummary {
  score: number;
  evidenced: number;
  partial: number;
  absent: number;
}

interface NavProps {
  analysisId: string;
  /** Each section's count, already phrased (sectionCountLabels). */
  labels: Record<SectionSlug, string>;
  /** F31: section slugs switched off site-wide. */
  hidden: string[];
}

const RING_RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function SectionNav({
  analysisId,
  title,
  labels,
  hidden,
  coverage,
}: NavProps & { title: string; coverage: CoverageSummary }) {
  const current = sectionFromPath(usePathname() ?? "", analysisId);
  useNavHeight();
  return (
    <aside className="section-nav" data-tour="tabs">
      <SectionSidebar
        analysisId={analysisId}
        title={title}
        labels={labels}
        hidden={hidden}
        coverage={coverage}
        current={current}
      />
      <SectionChipStrip analysisId={analysisId} labels={labels} hidden={hidden} current={current} />
    </aside>
  );
}

/** Publishes the sticky site header's height as `--nav-h`, so both navs tuck under wherever it ends. */
function useNavHeight() {
  useEffect(() => {
    const header = document.querySelector<HTMLElement>("header.nav");
    if (!header) return;
    const root = document.documentElement;
    const measure = () => root.style.setProperty("--nav-h", `${Math.round(header.getBoundingClientRect().height)}px`);
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(header);
    return () => {
      resize.disconnect();
      root.style.removeProperty("--nav-h");
    };
  }, []);
}

export function SectionSidebar({
  analysisId,
  title,
  labels,
  hidden,
  coverage,
  current,
}: NavProps & { title: string; coverage: CoverageSummary; current: SectionSlug | null }) {
  return (
    <nav aria-label="This analysis" className="section-sidebar">
      <div className="section-sidebar-score">
        <svg
          width="76"
          height="76"
          viewBox="0 0 120 120"
          className="flex-none"
          role="img"
          aria-label={`${coverage.score.toFixed(0)} percent of this posting's requirements are evidenced by your profile`}
        >
          <circle cx="60" cy="60" r={RING_RADIUS} fill="none" stroke="var(--color-bg-tint)" strokeWidth="13" />
          <circle
            cx="60"
            cy="60"
            r={RING_RADIUS}
            fill="none"
            stroke="var(--color-accent-500)"
            strokeWidth="13"
            strokeLinecap="round"
            strokeDasharray={scoreDash(coverage.score, CIRCUMFERENCE)}
            transform="rotate(-90 60 60)"
          />
          <text
            x="60"
            y="75"
            textAnchor="middle"
            fontSize="44"
            fontFamily="var(--font-heading)"
            fill="var(--color-text)"
          >
            {coverage.score.toFixed(0)}
          </text>
        </svg>
        <dl className="section-sidebar-buckets">
          <div>
            <dt>
              <span className="bucket-dot bucket-dot-strong" aria-hidden />
              Strong match
            </dt>
            <dd>{coverage.evidenced}</dd>
          </div>
          <div>
            <dt>
              <span className="bucket-dot bucket-dot-partial" aria-hidden />
              Partial evidence
            </dt>
            <dd>{coverage.partial}</dd>
          </div>
          <div>
            <dt>
              <span className="bucket-dot bucket-dot-absent" aria-hidden />
              Not evidenced
            </dt>
            <dd>{coverage.absent}</dd>
          </div>
        </dl>
      </div>
      <p className="eyebrow section-sidebar-caption">Requirement coverage</p>
      <p className="section-sidebar-title" title={title}>
        {title}
      </p>

      {groupedSections(hidden).map((group) => (
        <div key={group.key} className="section-sidebar-group">
          <p className="eyebrow">{group.label}</p>
          <ul>
            {group.sections.map((s) => (
              <li key={s.slug}>
                <Link
                  href={`/analysis/${analysisId}/${s.slug}`}
                  className="sidebar-item"
                  aria-current={current === s.slug ? "page" : undefined}
                >
                  <ItemBody icon={SECTION_ICONS[s.slug]} label={s.label} count={labels[s.slug]} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <div className="section-sidebar-foot">
        <Link href="/analyze" className="sidebar-foot-link">
          <FilePlus2 className="lucide h-4 w-4 flex-none" />
          New analysis
        </Link>
        <Link href="/history" className="sidebar-foot-link">
          <History className="lucide h-4 w-4 flex-none" />
          History
        </Link>
      </div>
    </nav>
  );
}

/** Must be a child of Link — that is where useLinkStatus reads its state from. */
function ItemBody({ icon: Icon, label, count }: { icon: LucideIcon; label: string; count: string }) {
  const { pending } = useLinkStatus();
  return (
    <span className="sidebar-item-body" data-pending={pending ? "true" : undefined}>
      <Icon className="lucide h-[18px] w-[18px] flex-none" />
      <span className="min-w-0 truncate">{label}</span>
      <span className="sidebar-count">{count}</span>
    </span>
  );
}

export function SectionChipStrip({
  analysisId,
  labels,
  hidden,
  current,
}: NavProps & { current: SectionSlug | null }) {
  const stripRef = useRef<HTMLElement>(null);

  // Keep the section you are on in view. Skipped while the strip is display:none
  // (desktop), and block:"nearest" so the page itself never jumps vertically.
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip || strip.offsetParent === null) return;
    const active = strip.querySelector<HTMLElement>('[aria-current="page"]');
    if (!active) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    active.scrollIntoView({ inline: "nearest", block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }, [current]);

  return (
    <nav aria-label="Analysis sections" className="section-strip" ref={stripRef}>
      {visibleSections(hidden).map((s) => (
        <Link
          key={s.slug}
          href={`/analysis/${analysisId}/${s.slug}`}
          className="strip-chip"
          aria-current={current === s.slug ? "page" : undefined}
        >
          <ChipBody label={s.label} count={labels[s.slug]} />
        </Link>
      ))}
    </nav>
  );
}

function ChipBody({ label, count }: { label: string; count: string }) {
  const { pending } = useLinkStatus();
  return (
    <span className="strip-chip-body" data-pending={pending ? "true" : undefined}>
      <span>{label}</span>
      <span className="strip-chip-count">{count}</span>
    </span>
  );
}
