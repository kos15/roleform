import { describe, it } from "vitest";
/**
 * The preview paper renders on the server; only the toggle is a client island.
 * The "changes off" state is pure CSS, which is sound only because hiding the
 * `removed` ops of diffWords reproduces the rewritten text exactly.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PreviewSurface } from "@/app/(app)/analysis/[id]/preview/[templateId]/preview-surface";
import { diffWords } from "@/lib/domain/diff";
import { TEMPLATES } from "@/lib/render/templates";
import type { RenderModel } from "@/lib/render/model";

(globalThis as { React?: typeof React }).React = React;

const dir = "app/(app)/analysis/[id]/preview/[templateId]";
const read = (p: string) => readFileSync(p, "utf8");

const model: RenderModel = {
  name: "Ada Lovelace",
  headline: "Engineer",
  contactLine: "ada@example.com",
  contactParts: ["ada@example.com"],
  summary: "",
  roles: [
    {
      employer: "Acme",
      position: "Dev",
      location: "",
      dates: "2020 - 2022",
      bullets: ["Built fast APIs serving 2M users"],
    },
  ],
  projects: [],
  education: [],
  skills: [],
  certifications: [],
};

describe("preview server split", () => {
  it("preview-surface is a server component", () => {
    const src = read(`${dir}/preview-surface.tsx`);
    assert.ok(!/^\s*["']use client["']/m.test(src));
    assert.ok(!src.includes("useState"));
  });

  it("changes-toggle is the client island", () => {
    assert.ok(read(`${dir}/changes-toggle.tsx`).trimStart().startsWith('"use client"'));
  });

  it("renders marks and the toggle wrapper", () => {
    const template = TEMPLATES.find((t) => t.layout === "classic")!;
    const html = renderToStaticMarkup(
      createElement(PreviewSurface, {
        model,
        template,
        pairs: [
          {
            original: "Made APIs for users",
            rewritten: "Built fast APIs serving 2M users",
            transform: "rephrase",
          },
        ],
      }),
    );
    assert.ok(html.includes('data-changes="on"'));
    assert.ok(html.includes("rf-change-add"));
    assert.ok(html.includes("rf-change-del"));
  });

  it("same + added ops reproduce the after text", () => {
    const cases: Array<[string, string]> = [
      ["Built APIs", "Built fast APIs"],
      ["Built fast APIs", "Built APIs"],
      ["Led a team of five", "Managed a squad of five"],
      ["Cut cost, saved time.", "Cut cost; saved time!"],
      ["the the cat sat", "the cat sat sat"],
      ["", "Brand new"],
      ["Gone entirely", ""],
    ];
    for (const [a, b] of cases) {
      const visible = diffWords(a, b)
        .filter((o) => o.kind !== "removed")
        .map((o) => o.text)
        .join("");
      assert.equal(visible, b, `${a} -> ${b}`);
    }
  });

  it("globals.css hides the marks when changes are off", () => {
    const css = read("app/globals.css");
    assert.ok(css.includes('[data-changes="off"] .rf-change-add'));
    assert.ok(css.includes('[data-changes="off"] .rf-change-del'));
    assert.ok(css.includes('[data-changes="off"] .rf-change-sr'));
    const rule = (sel: string) => {
      const m = css.match(new RegExp(`${sel.replace(/[[\]".]/g, "\\$&")}[^{]*\\{([^}]*)\\}`));
      assert.ok(m, `no rule for ${sel}`);
      return m[1];
    };
    assert.match(rule('[data-changes="off"] .rf-change-add'), /background:\s*transparent\s*!important/);
    assert.match(rule('[data-changes="off"] .rf-change-del, [data-changes="off"] .rf-change-tag'), /display:\s*none/);
    assert.match(rule('[data-changes="off"] .rf-change-sr'), /display:\s*none/);
  });

  it("changes-toggle keeps the Check icon on the text token", () => {
    assert.ok(read(`${dir}/changes-toggle.tsx`).includes("text-[var(--color-text)]"));
  });
});
