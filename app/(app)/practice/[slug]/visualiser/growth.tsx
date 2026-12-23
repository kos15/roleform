"use client";

import Link from "next/link";
import { useState } from "react";
import { lessonFor } from "@/lib/content/complexity/by-class";
import { growthLabel, growthName, type GrowthClass } from "@/lib/domain/complexity";
import { growthPerStep } from "@/lib/domain/trace-view";
import { GrowthChart } from "./growth-chart";
import type { Measured } from "./tracing";

/** F36 — how the code grows on larger inputs. A trend on the sizes tried, said that way, never a proof. */
export function GrowthView({ measured: m, code, onMark }: { measured: Measured; code: string; onMark: (line: number | null) => void }) {
  const [of, setOf] = useState<"time" | "space">("time");
  const lines = code.split("\n");
  const cls = m[of];
  const points = m.points.map((p) => ({ n: p.n, y: of === "time" ? p.steps : p.peak }));
  const what = of === "time" ? "Steps" : "Memory";
  const most = Math.max(1, ...m.lines.map((l) => l.steps));
  const largest = points[points.length - 1];

  return (
    <div className="viz-body">
      <div className="seg" role="group" aria-label="What to measure">
        <button type="button" aria-pressed={of === "time"} onClick={() => setOf("time")}>
          Time
        </button>
        <button type="button" aria-pressed={of === "space"} onClick={() => setOf("space")}>
          Space
        </button>
      </div>

      <h3 className="viz-verdict">{verdict(what, cls, m)}</h3>
      <p className="viz-quiet">
        {cls ? (
          <>
            {inWords(what, cls, points)} <Link href={`/practice/complexity/${lessonFor(cls)}`}>Learn about {growthName(cls)} growth</Link>.
          </>
        ) : m.unknown.length > 0 ? (
          "The steps we can count are below, but a call we can't price could be the biggest part."
        ) : null}{" "}
        Here n counts {m.size}.
      </p>
      {m.stopped ? <p className="note">{m.stopped}</p> : null}

      {points.length > 0 ? <GrowthChart points={points} cls={cls} unit={of === "time" ? "steps" : "cells at most"} /> : null}

      {of === "time" && m.lines.length > 0 ? (
        <section>
          <h3>Where the steps go, at n = {largest.n}</h3>
          <div className="table-scroll" tabIndex={0} role="group" aria-label="Steps by line">
            <table className="table viz-lines">
              <thead>
                <tr>
                  <th scope="col">Line</th>
                  <th scope="col">Code</th>
                  <th scope="col">Steps</th>
                  <th scope="col">Grew like</th>
                </tr>
              </thead>
              <tbody>
                {m.lines.map((l) => (
                  <tr key={l.line} data-most={l.steps === most || undefined} onPointerEnter={() => onMark(l.line)}>
                    <td>
                      <button type="button" onClick={() => onMark(l.line)} aria-label={`Show line ${l.line} in the editor`}>
                        {l.line}
                      </button>
                    </td>
                    <td>
                      <code>{lines[l.line - 1]?.trim()}</code>
                    </td>
                    <td>
                      {l.steps.toLocaleString("en")}
                      {l.steps === most ? <small> most</small> : null}
                    </td>
                    <td>{l.cls ? growthLabel(l.cls) : "couldn't tell"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <details className="viz-details">
        <summary>The numbers, and how they are counted</summary>
        <p>
          One step is one statement run. A loop&apos;s header is a step each time it is checked. A built-in that walks or copies k items
          costs k more, and a sort costs k log k.
        </p>
        <p>
          Memory counts cells: one for each open call, each variable and each value held. The input itself isn&apos;t counted, but what you
          return is.
        </p>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">n</th>
              <th scope="col">Steps</th>
              <th scope="col">Cells at most</th>
            </tr>
          </thead>
          <tbody>
            {m.points.map((p) => (
              <tr key={p.n}>
                <td>{p.n.toLocaleString("en")}</td>
                <td>{p.steps.toLocaleString("en")}</td>
                <td>{p.peak.toLocaleString("en")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function verdict(what: string, cls: GrowthClass | null, m: Measured): string {
  if (m.unknown.length > 0) return `We don't know what ${list(m.unknown)} ${m.unknown.length === 1 ? "costs" : "cost"}, so we can't name a growth`;
  if (m.points.length < 4) return "We couldn't tell how it grows: it takes four sizes to see a trend";
  const range = `on these inputs, n = ${m.points[0].n} to ${m.points[m.points.length - 1].n}`;
  if (cls === "1") return `${what} stayed about the same, O(1), ${range}`;
  if (cls === "2^n") return `${what} grew exponentially ${range}`;
  return cls ? `${what} grew like ${growthLabel(cls)} ${range}` : `We couldn't tell how ${what.toLowerCase()} grew ${range}`;
}

const list = (names: string[]) => (names.length > 3 ? [...names.slice(0, 3), `${names.length - 3} more`] : names).join(", ").replace(/, ([^,]*)$/, " and $1");

function inWords(what: string, cls: GrowthClass, points: { n: number; y: number }[]): string {
  const [a, b] = points.slice(-2);
  if (cls === "2^n") return `${what} multiplied by about ${growthPerStep(points)} each time n went up by one.`;
  return `From n = ${a.n} to ${b.n}, ${what.toLowerCase()} went from ${a.y.toLocaleString("en")} to ${b.y.toLocaleString("en")}.`;
}
