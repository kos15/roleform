"use client";

import { useState } from "react";
import { GROWTH_CLASSES, growthAt, growthLabel, type GrowthClass } from "@/lib/domain/complexity";
import { growthPerStep } from "@/lib/domain/trace-view";

const W = 560;
const HIGH = 260;
const PAD = { left: 52, right: 16, top: 14, bottom: 34 };
const short = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/**
 * F36 — what was measured, as dots on a line, with the growth it fits and the
 * classes either side. Every curve is drawn through the largest size, so the
 * dots show which one they follow. Curves are told apart by their dashes and
 * the key's words, never by colour alone.
 */
export function GrowthChart({ points, cls, unit }: { points: { n: number; y: number }[]; cls: GrowthClass | null; unit: string }) {
  const [over, setOver] = useState<number | null>(null);
  const sorted = [...points].sort((a, b) => a.n - b.n);
  const [first, last] = [sorted[0], sorted[sorted.length - 1]];
  const curves = cls === null ? [] : [cls, ...around(cls)].map((c, i) => ({ cls: c, f: through(c, last, sorted), dash: i }));
  const xs = Array.from({ length: 49 }, (_, i) => first.n + ((last.n - first.n) * i) / 48);
  const top = Math.max(1, ...sorted.map((p) => p.y), ...curves.flatMap((c) => [c.f(first.n), c.f(last.n)]).filter((v) => v <= last.y * 1.6));
  const x = (n: number) => PAD.left + ((n - first.n) / Math.max(1, last.n - first.n)) * (W - PAD.left - PAD.right);
  const y = (v: number) => HIGH - PAD.bottom - (Math.min(v, top) / top) * (HIGH - PAD.top - PAD.bottom);
  const draw = (at: { n: number; y: number }[]) => at.map((p, i) => `${i ? "L" : "M"}${x(p.n).toFixed(1)} ${y(p.y).toFixed(1)}`).join("");
  // Small sizes crowd together on an even scale, so a label is left out where it would touch the last one.
  const ticks = sorted.reduceRight<typeof sorted>((kept, p) => (kept.length === 0 || x(kept[0].n) - x(p.n) > 30 ? [p, ...kept] : kept), []);
  const shown = over === null ? last : sorted[over];

  return (
    <div className="viz-chart">
      <p className="viz-readout" aria-live="polite">
        n = {shown.n.toLocaleString("en")}: <b>{shown.y.toLocaleString("en")}</b> {unit}
      </p>
      <svg viewBox={`0 0 ${W} ${HIGH}`} role="img" aria-label={`${unit} for n = ${first.n} to ${last.n}: ${sorted.map((p) => p.y.toLocaleString("en")).join(", ")}`}>
        {[0, 0.5, 1].map((k) => (
          <g key={k}>
            <line className="viz-gridline" x1={PAD.left} x2={W - PAD.right} y1={y(top * k)} y2={y(top * k)} />
            <text x={PAD.left - 8} y={y(top * k) + 4} textAnchor="end">
              {short.format(Math.round(top * k))}
            </text>
          </g>
        ))}
        {ticks.map((p) => (
          <text key={p.n} x={x(p.n)} y={HIGH - 14} textAnchor="middle">
            {p.n}
          </text>
        ))}
        {curves.map((c) => (
          <path key={c.cls} className="viz-curve" data-dash={c.dash} d={draw(xs.map((n) => ({ n, y: Math.max(0, c.f(n)) })))} />
        ))}
        <path className="viz-measured" d={draw(sorted)} />
        {sorted.map((p, i) => (
          <g key={p.n} onPointerEnter={() => setOver(i)} onPointerLeave={() => setOver(null)}>
            <circle className="viz-hit" cx={x(p.n)} cy={y(p.y)} r={16} />
            <circle className="viz-dot" data-on={p === shown || undefined} cx={x(p.n)} cy={y(p.y)} r={p === shown ? 6 : 4.5} />
          </g>
        ))}
      </svg>
      <ul className="viz-key">
        <li>
          <svg width="26" height="10" aria-hidden="true">
            <line className="viz-measured" x1="0" x2="26" y1="5" y2="5" />
          </svg>
          your code
        </li>
        {curves.map((c) => (
          <li key={c.cls}>
            <svg width="26" height="10" aria-hidden="true">
              <line className="viz-curve" data-dash={c.dash} x1="0" x2="26" y1="5" y2="5" />
            </svg>
            {c.dash === 0 ? `${growthLabel(c.cls)}, the closest` : growthLabel(c.cls)}
          </li>
        ))}
      </ul>
    </div>
  );
}

const COMMON = GROWTH_CLASSES.filter((c) => c !== "sqrt n" && c !== "n^2 log n");
/** The commonly met class on each side. */
function around(cls: GrowthClass): GrowthClass[] {
  const at = GROWTH_CLASSES.indexOf(cls);
  const slower = COMMON.filter((c) => GROWTH_CLASSES.indexOf(c) < at).at(-1);
  const faster = COMMON.find((c) => GROWTH_CLASSES.indexOf(c) > at);
  return [slower, faster].flatMap((c) => c ?? []);
}

/** The class as a curve that ends where the measuring did. An exponential takes its base from the measurements. */
function through(cls: GrowthClass, last: { n: number; y: number }, points: { n: number; y: number }[]): (n: number) => number {
  if (cls === "2^n") {
    const base = Math.max(1.1, growthPerStep(points) ?? 2);
    return (n) => last.y * base ** (n - last.n);
  }
  const size = growthAt(cls, last.n) || 1;
  if (cls !== "n!") return (n) => (last.y * growthAt(cls, n)) / size;
  // Between whole numbers a factorial is a step, so the curve goes through them in straight log lines.
  return (n) => {
    const [lo, hi] = [Math.floor(n), Math.ceil(n)];
    return (last.y / size) * growthAt(cls, lo) ** (1 - (n - lo)) * growthAt(cls, hi) ** (n - lo);
  };
}
