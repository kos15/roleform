import Link from "next/link";
import { Card, Tag } from "@/components/ui";
import { checkpointsMet, UNBACKED_NOTE } from "@/lib/domain/practice";
import type { StoredGrade } from "@/lib/ai/schemas/answer-grade";

/** A graded answer in words (F34). Counts of checkpoints, never a number or a verdict (N4/N16). */
export function GradeCard({ grade }: { grade: StoredGrade }) {
  return (
    <Card className="mt-4">
      <h3>{`${checkpointsMet(grade)} of 3 checkpoints met`}</h3>

      <ul className="mt-3 space-y-3">
        {grade.rubric.map((point, i) => {
          const c = grade.checkpoints[i];
          return (
            <li key={i} className="flex flex-wrap items-start gap-x-3 gap-y-1">
              <Tag tone={c?.met ? "accent" : "outline"}>{c?.met ? "Met" : "Not yet"}</Tag>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold">{point}</p>
                <p className="text-[var(--color-text-muted)]">{c?.reading}</p>
              </div>
            </li>
          );
        })}
      </ul>

      {grade.hits.length > 0 ? (
        <div className="mt-4">
          <p className="eyebrow mb-1.5">What landed</p>
          <ul className="space-y-1">
            {grade.hits.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {grade.misses.length > 0 ? (
        <div className="mt-4">
          <p className="eyebrow mb-1.5">Add next time</p>
          <ul className="space-y-1">
            {grade.misses.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {grade.factCorrections.length > 0 ? (
        <div className="mt-4">
          <p className="eyebrow mb-1.5">Fact check</p>
          <ul className="space-y-2">
            {grade.factCorrections.map((f, i) => (
              <li key={i}>
                <q>{f.claim}</q>
                <p className="text-[var(--color-text-muted)]">{f.correction}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {grade.unbackedClaims.length > 0 ? (
        <div className="mt-4">
          <p className="eyebrow mb-1.5">Your profile doesn&apos;t show</p>
          <ul className="space-y-2">
            {grade.unbackedClaims.map((c, i) => (
              <li key={i}>
                <q>{c}</q>
                <p className="text-[var(--color-text-muted)]">{UNBACKED_NOTE}</p>
                <Link href="/profile" className="font-extrabold underline">
                  Add it to your profile
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-4">
        <p className="eyebrow mb-1.5">They&apos;d ask next</p>
        <p>{grade.followUp}</p>
      </div>
      <div className="mt-4">
        <p className="eyebrow mb-1.5">One change for the next take</p>
        <p>{grade.tip}</p>
      </div>
    </Card>
  );
}
