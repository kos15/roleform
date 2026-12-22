/**
 * The AI audit register (docs/product/ai-audit.md) cannot drift from the code:
 * every agent has one row naming every field it returns, and no system prompt
 * outgrows its budget.
 */
import { describe, expect, it } from "vitest";
import { AGENTS } from "@/lib/ai/agents/roster";
import { auditRows } from "../../scripts/ops/ai-audit-rows";
import { sourceOf } from "./files";

/** Characters. Raise one only on purpose, with its register row. */
const BUDGET: Record<string, number> = {
  extract_profile: 1400,
  transcribe_document: 550,
  analyze_jd: 950,
  tailor_bullet: 2100,
  tailor_summary: 1700,
  interview_questions: 4300,
  question_answer: 1900,
  answer_grade: 2500,
  synthesise_learning_plan: 2100,
  revision_cards: 2250,
  quiz_round: 2100,
  coding_challenge: 1550,
  code_review: 1350,
};

/** Register rows: a table line whose first cell is an agent name in backticks. */
const registerRows = () =>
  [...sourceOf("docs/product/ai-audit.md").matchAll(/^\|\s*`([a-z_]+)`\s*\|.*$/gm)].map((m) => ({
    agent: m[1],
    line: m[0],
  }));

describe("AI audit register", () => {
  it.each(Object.keys(AGENTS))("%s has exactly one register row", (agent) => {
    expect(registerRows().filter((r) => r.agent === agent)).toHaveLength(1);
  });

  it("every top-level output field is named in its agent's row", async () => {
    const register = registerRows();
    const unnamed = (await auditRows()).flatMap((row) => {
      const line = register.find((r) => r.agent === row.agent)?.line ?? "";
      return row.fields.filter((f) => !line.includes(`\`${f}\``)).map((f) => `${row.agent}.${f}`);
    });
    expect(unnamed).toEqual([]);
  });

  it("no system prompt exceeds its budget", async () => {
    const over = (await auditRows())
      .filter((r) => r.system.length > BUDGET[r.agent])
      .map((r) => `${r.agent}: ${r.system.length} > ${BUDGET[r.agent]}`);
    expect(over).toEqual([]);
  });

  it("every agent has a budget", () => {
    expect(Object.keys(AGENTS).filter((a) => !(a in BUDGET))).toEqual([]);
  });
});
