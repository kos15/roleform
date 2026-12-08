import { DB_BANK } from "@/lib/drill/db-bank";
import { DbPractice } from "./db-practice";

/**
 * F26.4 — Database practice. Curated MySQL · PostgreSQL · MongoDB · Supabase
 * drills that run in the member's own browser (PGlite, mingo). The answer is
 * checked against the reference answer on the same data, so the reference
 * ships with the page — this is practice, not an exam, and nothing is stored.
 *
 * Zero tokens and no row written (N12/N13): it never counts against a plan.
 * The rapid layout already enforces sign-in, ownership and the F31 switch.
 */
export default function DbPracticePage() {
  return <DbPractice bank={DB_BANK} />;
}
