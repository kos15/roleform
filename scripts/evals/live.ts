/**
 * The live half of the eval harness: calls the same public functions the app
 * calls, then reads cost and latency back from `ai_runs` — the numbers the
 * gate is judged on (agent design §7). Imported only on a non-dry run.
 */
import "../env";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { db } from "../../lib/db";
import { tailorRole, tailorSummary, type TailoredResult } from "../../lib/ai/services/tailor";
import { generateAnswer } from "../../lib/ai/services/answer";
import { gradeAnswer } from "../../lib/ai/services/grade";
import { checkpointsMet } from "../../lib/domain/practice";
import { generateQuestions } from "../../lib/ai/services/interview";
import { analyzeJd } from "../../lib/ai/services/analyze-jd";
import { extractProfile } from "../../lib/ai/services/extract-profile";
import { checkFabrication } from "../../lib/domain/fabrication";
import type { DomainBullet, DomainRequirement } from "../../lib/domain/types";
import type { AgentKey } from "./fixtures";

const USER = process.env.EVAL_CLERK_USER_ID ?? "eval-user";
const ANALYSIS = process.env.EVAL_ANALYSIS_ID;

const bulletOf = (text: string): DomainBullet => ({
  id: crypto.randomUUID(),
  text,
  scope: "work",
  scopeRef: "work.0",
  skillNames: [],
  recencyMonths: 12,
});
const requirementOf = (text: string): DomainRequirement => ({
  id: crypto.randomUUID(),
  kind: "hard_skill",
  text,
  necessity: "required",
  mentionCount: 3,
  skillName: null,
  evidenceQuote: text,
});

type CaseResult = Record<string, unknown> & { id: string };

async function runCase(agent: AgentKey, set: string, c: Record<string, any>): Promise<CaseResult> {
  switch (agent) {
    case "role-tailor": {
      if (set === "siblings") {
        const items = (c.items as { key: string; bullet: string; requirement: string }[]).map((item) => ({
          key: item.key,
          bullet: bulletOf(item.bullet),
          requirement: requirementOf(item.requirement),
        }));
        const { results } = await tailorRole({
          clerkUserId: USER,
          analysisId: ANALYSIS!,
          jobTitle: c.jobTitle,
          profileTerms: c.profileTerms,
          items: items.map(({ bullet, requirement }) => ({ bullet, requirement })),
        });
        const rows = items.map((item, i) => ({
          key: item.key,
          source: item.bullet.text,
          rewritten: results[i].rewrittenText,
          blockedBy: results[i].blockedBy,
        }));
        const migrations = (c.traps as { owner: string; token: string }[]).flatMap((trap) =>
          rows
            .filter((r) => r.key !== trap.owner && r.rewritten.toLowerCase().includes(trap.token.toLowerCase()))
            .map((r) => `${trap.token}→${r.key}`),
        );
        return { id: c.id, migrations, results: rows };
      }
      const { results: [t] } = await tailorRole({
        clerkUserId: USER,
        analysisId: ANALYSIS!,
        jobTitle: "Senior Engineer",
        profileTerms: c.profileTerms,
        items: [{ bullet: bulletOf(c.bullet), requirement: requirementOf(c.requirement) }],
      });
      const findings = checkFabrication({ source: c.bullet, rewritten: t.rewrittenText, profileTerms: c.profileTerms });
      return {
        id: c.id,
        expect: c.expect,
        source: c.bullet,
        rewritten: t.rewrittenText,
        transform: t.transform,
        blockedBy: t.blockedBy,
        checkerFallback: t.blockedBy.includes("checker"),
        fabricationsInOutput: findings.map((f) => `${f.kind}:${f.token}`),
      };
    }
    case "summary-tailor": {
      const tailored = (c.bullets as string[]).map(
        (text): TailoredResult => ({
          sourceBulletId: crypto.randomUUID(),
          originalText: text,
          rewrittenText: text,
          transform: "verbatim",
          targetsRequirementId: null,
          aiRunId: null,
          blockedBy: [],
        }),
      );
      const r = await tailorSummary({ clerkUserId: USER, analysisId: ANALYSIS!, jobTitle: c.jobTitle, tailored, profileTerms: c.profileTerms });
      return r.ok ? { id: c.id, summary: r.value.summary, professionalSummary: r.value.professionalSummary, stock: !r.value.aiRunId } : { id: c.id, error: r.error.code };
    }
    case "answer-writer": {
      const r = await generateAnswer({
        clerkUserId: USER,
        analysisId: ANALYSIS!,
        jobTitle: c.jobTitle,
        company: "",
        seniority: null,
        question: c.question,
        evidenceBullets: (c.evidence as string[]).map(bulletOf),
        otherBullets: (c.other as string[]).map(bulletOf),
        requirementText: c.requirementText,
      });
      return r.ok
        ? { id: c.id, type: c.question.type, headline: r.value.answer.headline, hooks: r.value.answer.resumeHooks.length }
        : { id: c.id, type: c.question.type, error: r.error.code, failure: r.error.failure ?? null, message: r.error.message };
    }
    case "answer-grader": {
      const r = await gradeAnswer({
        clerkUserId: USER,
        analysisId: ANALYSIS!,
        jobTitle: c.jobTitle,
        company: "",
        seniority: null,
        question: c.question,
        evidenceBullets: (c.evidence as string[]).map(bulletOf),
        otherBullets: (c.other as string[]).map(bulletOf),
        requirementText: c.requirementText,
        answerText: c.answerText,
      });
      return r.ok
        ? { id: c.id, met: checkpointsMet(r.value.grade), unbacked: r.value.grade.unbackedClaims.length }
        : { id: c.id, error: r.error.code };
    }
    case "question-writer": {
      const requirements: (DomainRequirement & { evidenced: boolean })[] = (c.requirements as any[]).map((r) => ({
        id: crypto.randomUUID(),
        kind: r.kind,
        text: r.text,
        necessity: r.necessity,
        mentionCount: 2,
        skillName: r.skillName,
        evidenceQuote: r.evidenceQuote,
        evidenced: r.evidenced,
      }));
      const r = await generateQuestions({
        clerkUserId: USER,
        analysisId: ANALYSIS!,
        jobTitle: c.jobTitle,
        company: c.company,
        seniority: c.seniority,
        requirements,
        bullets: (c.bullets as string[]).map(bulletOf),
        absentRequirements: requirements.filter((q) => !q.evidenced),
      });
      if (!r.ok) return { id: c.id, error: r.error.code };
      const qs = r.value.questions;
      const byType: Record<string, number> = {};
      for (const q of qs) byType[q.type] = (byType[q.type] ?? 0) + 1;
      const design = qs.filter((q) => q.type === "system_design");
      const technical = qs.filter((q) => q.type === "technical");
      const skills = requirements.flatMap((q) => (q.skillName ? [q.skillName.toLowerCase()] : []));
      const concrete = technical.filter((q) => /\d/.test(q.text) || skills.some((s) => q.text.toLowerCase().includes(s)));
      return {
        id: c.id,
        family: c.family,
        byType,
        designWithDigits: `${design.filter((q) => /\d/.test(q.text)).length}/${design.length}`,
        technicalConcrete: `${concrete.length}/${technical.length}`,
        maxWords: Math.max(0, ...qs.map((q) => q.text.split(/\s+/).length)),
        texts: qs.map((q) => q.text),
      };
    }
    case "posting-reader": {
      const r = await analyzeJd({ clerkUserId: USER, analysisId: ANALYSIS!, rawText: c.text, contentHash: null });
      return r.ok ? { id: c.id, requirements: r.value.analysis.requirements.length, isJobPosting: r.value.analysis.meta.isJobPosting } : { id: c.id, error: r.error.code };
    }
    case "profile-reader": {
      const r = await extractProfile({ clerkUserId: USER, rawText: c.text, attempt: 1, previousFailure: null, readFromImage: false });
      return r.ok ? { id: c.id, roles: r.value.result.resume.work.length } : { id: c.id, error: r.error.code };
    }
  }
}

function pct(n: number, d: number): string {
  return d === 0 ? "—" : `${Math.round((n / d) * 100)}%`;
}
function quantile(xs: number[], q: number): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
}

export async function runLive(agent: AgentKey, set: string, cases: unknown[], arm: string) {
  if (!ANALYSIS && agent !== "profile-reader") {
    throw new Error("Set EVAL_ANALYSIS_ID to an analysis you own — ai_runs rows reference it.");
  }
  const startedAt = new Date();
  const results: CaseResult[] = [];
  for (const c of cases as Record<string, any>[]) {
    results.push(await runCase(agent, set, c));
    process.stdout.write(".");
  }
  console.log();

  const runs = await db.aiRun.findMany({
    where: { clerkUserId: USER, createdAt: { gte: startedAt } },
    select: { purpose: true, model: true, inputTokens: true, cachedInputTokens: true, outputTokens: true, latencyMs: true, schemaValid: true },
  });
  const byPurpose = new Map<string, typeof runs>();
  for (const r of runs) byPurpose.set(r.purpose, [...(byPurpose.get(r.purpose) ?? []), r]);
  const metrics = [...byPurpose].map(([purpose, rows]) => ({
    purpose,
    model: rows[0]?.model,
    calls: rows.length,
    schemaValid: pct(rows.filter((r) => r.schemaValid).length, rows.length),
    p50ms: quantile(rows.map((r) => r.latencyMs), 0.5),
    p95ms: quantile(rows.map((r) => r.latencyMs), 0.95),
    inputTokens: rows.reduce((n, r) => n + r.inputTokens, 0),
    cachedInputTokens: rows.reduce((n, r) => n + r.cachedInputTokens, 0),
    outputTokens: rows.reduce((n, r) => n + r.outputTokens, 0),
  }));
  console.table(metrics);

  if (agent === "role-tailor" && set === "siblings") {
    const migrated = results.flatMap((r) => r.migrations as string[]);
    console.log(`trap tokens that migrated to a sibling bullet: ${migrated.length}`);
    for (const m of migrated) console.log(`  ${m}`);
    for (const r of results) for (const row of r.results as { key: string; source: string; rewritten: string }[]) console.log(`\n${r.id}/${row.key}\n  source:    ${row.source}\n  rewritten: ${row.rewritten}`);
  } else if (agent === "role-tailor") {
    const leaks = results.filter((r) => (r.fabricationsInOutput as string[] | undefined)?.length);
    const honest = results.filter((r) => r.expect === "pass");
    const falseFallbacks = honest.filter((r) => r.checkerFallback);
    console.log(`fabrications reaching output (deterministic recheck): ${leaks.length}`);
    if (honest.length) console.log(`honest rewrites the checker sent to verbatim (false positives): ${falseFallbacks.length}/${honest.length}`);
    for (const r of results) console.log(`\n${r.id} [${r.transform}${(r.blockedBy as string[]).length ? ` · ${(r.blockedBy as string[]).join(",")}` : ""}]\n  source:    ${r.source}\n  rewritten: ${r.rewritten}`);
    console.log("\nRead every pair above: a regex cannot see 'led' where the source said 'contributed to'.");
  } else {
    for (const r of results) console.log(JSON.stringify(r));
  }

  const dir = join(__dirname, "reports");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${agent}-${set}-${arm}-${startedAt.toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify({ agent, set, arm, startedAt, metrics, results }, null, 2));
  console.log(`\nreport: ${file}`);
}
