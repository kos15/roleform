import { describe, it } from "vitest";
/** The results header renders on the server; only the bucket pills are a client island. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ResultsHeader } from "@/app/(app)/analysis/[id]/results-header";
import { Bucket } from "@/app/(app)/analysis/[id]/coverage-bucket";
import type { DomainRequirement } from "@/lib/domain/types";

(globalThis as { React?: typeof React }).React = React;

const dir = "app/(app)/analysis/[id]";
const read = (f: string) => readFileSync(`${dir}/${f}`, "utf8");

const req = (id: string, skillName: string): DomainRequirement =>
  ({
    id,
    text: `Needs ${skillName}`,
    skillName,
    importance: "required",
    evidenceQuote: `We need ${skillName}`,
  }) as unknown as DomainRequirement;

describe("results header server split", () => {
  it("results-header is a server component", () => {
    const src = read("results-header.tsx");
    assert.ok(!/^\s*["']use client["']/m.test(src));
    assert.ok(!src.includes("useState"));
  });

  it("coverage-bucket is the client island", () => {
    assert.ok(read("coverage-bucket.tsx").trimStart().startsWith('"use client"'));
  });

  it("renders the buckets and the score", () => {
    const html = renderToStaticMarkup(
      createElement(ResultsHeader, {
        analysis: {
          jdSource: "paste",
          jdFilename: null,
          company: "Acme",
          title: "Engineer",
          location: null,
          seniority: null,
          employmentType: null,
          score: 87,
          scoreVerdict: "Strong on delivery",
          scoreNote: "Thin on infra",
          truncated: false,
          protectedNotice: null,
          fromSavedJob: false,
        },
        requirements: [req("r1", "Go"), req("r2", "Rust")],
        coverage: [
          { requirementId: "r1", status: "evidenced", evidenceBulletIds: ["b1"], rationale: "x" },
          { requirementId: "r2", status: "absent", evidenceBulletIds: [], rationale: "y" },
        ],
        bulletTexts: { b1: "Wrote Go services" },
      }),
    );
    for (const s of ["Strong match", "Partial evidence", "Not evidenced", "87", "Go", "Rust"]) {
      assert.ok(html.includes(s), `missing ${s}`);
    }
  });

  it("results-header passes the buckets a plain Record, never a Map", () => {
    assert.ok(!read("results-header.tsx").includes("new Map("));
  });

  it("Bucket takes a plain Record, not a Map", () => {
    const html = renderToStaticMarkup(
      createElement(Bucket, {
        title: "Strong match",
        tone: "evidenced",
        requirements: [req("r1", "Go")],
        coverage: {
          r1: { requirementId: "r1", status: "evidenced", evidenceBulletIds: [], rationale: "x" },
        },
        bulletTexts: {},
      }),
    );
    assert.ok(html.includes("Go"));
  });

  it("Bucket reads coverage by plain key when a requirement is open", () => {
    const html = renderToStaticMarkup(
      createElement(Bucket, {
        title: "Strong match",
        tone: "evidenced",
        requirements: [req("r1", "Go")],
        coverage: {
          r1: { requirementId: "r1", status: "evidenced", evidenceBulletIds: ["b1"], rationale: "Shipped Go" },
        },
        bulletTexts: { b1: "Wrote Go services" },
        defaultOpenId: "r1",
      }),
    );
    assert.ok(html.includes("Shipped Go"), "rationale from coverage[r1] not rendered");
    assert.ok(html.includes("Wrote Go services"), "evidence bullet not rendered");
  });
});
