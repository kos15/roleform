import Link from "next/link";

/** Questions | Practice (F34): two views of the same prep, one URL each. */
export function PrepSwitch({ analysisId, current }: { analysisId: string; current: "questions" | "practice" }) {
  const base = `/analysis/${analysisId}/prep`;
  return (
    <nav className="seg mb-6" aria-label="Prep mode">
      <Link href={base} aria-current={current === "questions" ? "page" : undefined}>
        Questions
      </Link>
      <Link href={`${base}/practice`} aria-current={current === "practice" ? "page" : undefined}>
        Practice
      </Link>
    </nav>
  );
}
