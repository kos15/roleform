import { afterAll, describe, expect, it } from "vitest";
import { DB_BANK } from "@/lib/drill/db-bank";
import { openDbSession, type DbSession } from "@/lib/drill/db-runner";
import { DB_ENGINES } from "@/lib/domain/db-drill";

/**
 * F26.4 — every database drill, run for real: PGlite (PostgreSQL 17 in
 * WebAssembly) for MySQL · PostgreSQL · Supabase, mingo for MongoDB. The
 * reference answer must pass its own check, and the common mistake each
 * drill names must fail it — so the checker is shown to tell them apart.
 */

const sessions: DbSession[] = [];
afterAll(async () => {
  await Promise.all(sessions.map((s) => s.close()));
});

describe("DB_BANK", () => {
  it("covers every engine at easy, medium and hard", () => {
    for (const { key } of DB_ENGINES) {
      expect(DB_BANK.filter((p) => p.engine === key).map((p) => p.difficulty).sort()).toEqual(["easy", "hard", "medium"]);
    }
  });

  it("slugs are unique", () => {
    expect(new Set(DB_BANK.map((p) => p.slug)).size).toBe(DB_BANK.length);
  });

  it("probes appear only on Supabase drills, and every Supabase drill has them", () => {
    for (const p of DB_BANK) expect(Boolean(p.probes?.length)).toBe(p.engine === "supabase");
  });

  for (const problem of DB_BANK) {
    describe(`${problem.engine} · ${problem.slug}`, () => {
      it("the reference answer passes and returns something to compare", async () => {
        const s = await openDbSession(problem);
        sessions.push(s);
        const { run, verdict } = await s.check(problem.solution);
        expect(run.ok ? "ran" : run.error).toBe("ran");
        expect(verdict.match).toBe(true);
        if (run.ok && !problem.probes) expect(run.output.rows.length).toBeGreaterThan(0);
      }, 30_000);

      it("the named common mistake fails", async () => {
        const s = await openDbSession(problem);
        sessions.push(s);
        const { verdict } = await s.check(problem.trap.answer);
        expect(verdict.match).toBe(false);
      }, 30_000);

      it("the starter does not already pass", async () => {
        const s = await openDbSession(problem);
        sessions.push(s);
        expect((await s.check(problem.starter)).verdict.match).toBe(false);
      }, 30_000);
    });
  }
});

describe("openDbSession", () => {
  it("rolls every run back, so a DELETE does not leak into the next run", async () => {
    const problem = DB_BANK.find((p) => p.engine === "postgres")!;
    const s = await openDbSession(problem);
    sessions.push(s);
    await s.run("delete from customers");
    const after = await s.run("select count(*) from customers");
    expect(after.ok && Number(after.output.rows[0][0])).toBeGreaterThan(0);
  }, 30_000);

  it("refuses transaction control with a reason instead of running it", async () => {
    const problem = DB_BANK.find((p) => p.engine === "postgres")!;
    const s = await openDbSession(problem);
    sessions.push(s);
    const r = await s.run("commit; delete from customers");
    expect(r.ok).toBe(false);
  }, 30_000);

  it("a Mongo run cannot change the collections the next run sees", async () => {
    const problem = DB_BANK.find((p) => p.engine === "mongodb")!;
    const s = await openDbSession(problem);
    sessions.push(s);
    const first = await s.run("db.users.aggregate([{ $set: { name: 'x' } }])");
    const second = await s.run("db.users.find({ name: 'x' })");
    expect(first.ok).toBe(true);
    expect(second.ok && second.output.rows.length).toBe(0);
  });
});

describe("countDocuments", () => {
  it("returns the count as a single result", async () => {
    const problem = DB_BANK.find((p) => p.engine === "mongodb")!;
    const s = await openDbSession(problem);
    const r = await s.run("db.users.countDocuments({ active: true })");
    expect(r.ok && r.output.rows).toEqual([[4]]);
  });
});

describe("ordering", () => {
  it("a Mongo answer that forgets .sort() does not pass on the stored order by luck", async () => {
    const problem = DB_BANK.find((p) => p.slug === "mongo-active-over-thirty")!;
    const s = await openDbSession(problem);
    const { verdict } = await s.check("db.users.find({ active: true, age: { $gt: 30 } }, { _id: 0, name: 1 })");
    expect(verdict).toEqual({ match: false, reason: "Row 1 differs from the expected result." });
  });
});

describe("rollback isolation (neji)", () => {
  it("a statement that ends the run's transaction is refused and leaves the tables intact", async () => {
    const problem = DB_BANK.find((p) => p.slug === "postgres-no-shipped-orders")!;
    const s = await openDbSession(problem);
    sessions.push(s);
    const escaped = await s.run("select 1; end; truncate customers cascade;");
    expect(escaped.ok).toBe(false);
    const after = await s.run("select count(*) from customers");
    expect(after.ok && Number(after.output.rows[0][0])).toBe(5);
    expect((await s.check("select 1 where false")).verdict.match).toBe(false);
  }, 30_000);
});
