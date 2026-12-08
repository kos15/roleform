import { describe, expect, it } from "vitest";
import {
  DB_ENGINES,
  compareOutputs,
  parseMongoCommand,
  rejectTransactionControl,
  translateMysql,
} from "@/lib/domain/db-drill";

describe("DB_ENGINES", () => {
  it("names the four engines the drill covers", () => {
    expect(DB_ENGINES.map((e) => e.key)).toEqual(["mysql", "postgres", "mongodb", "supabase"]);
  });
});

describe("translateMysql", () => {
  it("turns backtick identifiers into double-quoted ones", () => {
    expect(translateMysql("SELECT `name` FROM `customers`")).toBe('SELECT "name" FROM "customers"');
  });

  it("leaves backticks inside string literals alone", () => {
    expect(translateMysql("SELECT 'a`b' AS `x`")).toBe(`SELECT 'a\`b' AS "x"`);
  });

  it("rewrites LIMIT offset, count as LIMIT count OFFSET offset", () => {
    expect(translateMysql("SELECT 1 LIMIT 1, 1")).toBe("SELECT 1 LIMIT 1 OFFSET 1");
    expect(translateMysql("select 1 limit 10 , 5;")).toBe("select 1 limit 5 OFFSET 10;");
  });

  it("does not touch a plain LIMIT n", () => {
    expect(translateMysql("SELECT 1 LIMIT 3")).toBe("SELECT 1 LIMIT 3");
  });
});

describe("rejectTransactionControl", () => {
  it("refuses COMMIT / ROLLBACK / BEGIN, which would escape the per-run rollback", () => {
    expect(rejectTransactionControl("select 1; commit;")).toMatch(/rolled back/);
    expect(rejectTransactionControl("BEGIN; select 1")).toMatch(/rolled back/);
    expect(rejectTransactionControl("rollback")).toMatch(/rolled back/);
  });

  it("ignores the words inside strings and identifiers", () => {
    expect(rejectTransactionControl("select 'commit' as begin_at")).toBeNull();
    expect(rejectTransactionControl("select committed from t")).toBeNull();
  });
});

describe("parseMongoCommand", () => {
  it("parses find with filter, projection and chained sort / skip / limit", () => {
    const r = parseMongoCommand('db.users.find({ age: { $gt: 30 } }, { _id: 0, name: 1 }).sort({ name: 1 }).skip(1).limit(2)');
    expect(r).toEqual({
      ok: true,
      command: {
        collection: "users",
        op: "find",
        filter: { age: { $gt: 30 } },
        projection: { _id: 0, name: 1 },
        sort: { name: 1 },
        skip: 1,
        limit: 2,
      },
    });
  });

  it("parses aggregate with a pipeline", () => {
    const r = parseMongoCommand("db.orders.aggregate([{ $group: { _id: '$city', n: { $sum: 1 } } }]);");
    expect(r).toEqual({
      ok: true,
      command: { collection: "orders", op: "aggregate", pipeline: [{ $group: { _id: "$city", n: { $sum: 1 } } }] },
    });
  });

  it("parses countDocuments", () => {
    const r = parseMongoCommand("db.users.countDocuments({ active: true })");
    expect(r).toEqual({ ok: true, command: { collection: "users", op: "countDocuments", filter: { active: true } } });
  });

  it("never evaluates code: a function in the arguments is a parse error", () => {
    const r = parseMongoCommand("db.users.find({ $where: function () { return true } })");
    expect(r.ok).toBe(false);
  });

  it("explains an unknown method in words", () => {
    const r = parseMongoCommand("db.users.drop()");
    expect(r).toEqual({ ok: false, error: expect.stringMatching(/find, aggregate or countDocuments/) });
  });

  it("rejects anything that is not db.<collection>.<method>(…)", () => {
    expect(parseMongoCommand("users.find({})").ok).toBe(false);
    expect(parseMongoCommand("").ok).toBe(false);
  });
});

describe("compareOutputs", () => {
  const out = (rows: unknown[][]) => ({ columns: ["a", "b"], rows });

  it("matches identical results", () => {
    expect(compareOutputs(out([[1, "x"]]), out([[1, "x"]]), true)).toEqual({ match: true, reason: "Matches the expected result." });
  });

  it("ignores column names: an alias is a style choice, not a wrong answer", () => {
    expect(compareOutputs(out([[1, "x"]]), { columns: ["p", "q"], rows: [[1, "x"]] }, true).match).toBe(true);
  });

  it("treats numeric strings and numbers alike (NUMERIC comes back as text)", () => {
    expect(compareOutputs(out([["12.50", 3]]), out([[12.5, "3"]]), true).match).toBe(true);
  });

  it("says how the row count differs", () => {
    expect(compareOutputs(out([[1, "x"], [2, "y"]]), out([[1, "x"]]), true)).toEqual({
      match: false,
      reason: "Expected 2 rows, got 1.",
    });
  });

  it("says how the column count differs", () => {
    expect(compareOutputs(out([[1, "x"]]), { columns: ["a"], rows: [[1]] }, true).reason).toBe("Expected 2 columns, got 1.");
  });

  it("order matters only when the problem asks for an order", () => {
    const want = out([[1, "x"], [2, "y"]]);
    const got = out([[2, "y"], [1, "x"]]);
    expect(compareOutputs(want, got, false).match).toBe(true);
    expect(compareOutputs(want, got, true)).toEqual({ match: false, reason: "Row 1 differs from the expected result." });
  });

  it("compares documents with keys in any order", () => {
    const a = { columns: [], rows: [[{ x: 1, y: { b: 2, a: 1 } }]] };
    const b = { columns: [], rows: [[{ y: { a: 1, b: 2 }, x: 1 }]] };
    expect(compareOutputs(a, b, true).match).toBe(true);
  });
});

import { judge, type DbProbeResult, type DbRun } from "@/lib/domain/db-drill";

describe("judge", () => {
  const o = (rows: unknown[][]) => ({ columns: ["id"], rows });
  const run = (probes: DbProbeResult[]): DbRun => ({
    ok: true,
    output: o([]),
    probes,
  });

  it("a failed run is not a match, and says why in the engine's words", () => {
    expect(judge(run([]), { ok: false, error: 'relation "x" does not exist' }, true)).toEqual({
      match: false,
      reason: 'relation "x" does not exist',
    });
  });

  it("compares the main output when there are no probes", () => {
    const want: DbRun = { ok: true, output: o([[1]]), probes: [] };
    const got: DbRun = { ok: true, output: o([[2]]), probes: [] };
    expect(judge(want, got, true)).toEqual({ match: false, reason: "Row 1 differs from the expected result." });
  });

  it("with probes, every probe must agree — rows, or a refusal where one is expected", () => {
    const want = run([
      { label: "member A", output: o([[1], [2]]), error: null },
      { label: "a signed-out visitor", output: null, error: "permission denied" },
    ]);
    expect(judge(want, want, true)).toEqual({ match: true, reason: "Every check passes." });

    const leaky = run([
      { label: "member A", output: o([[1], [2]]), error: null },
      { label: "a signed-out visitor", output: o([[1]]), error: null },
    ]);
    expect(judge(want, leaky, true)).toEqual({
      match: false,
      reason: "As a signed-out visitor: expected this to be refused, but it ran.",
    });

    const blocked = run([
      { label: "member A", output: null, error: "new row violates row-level security policy" },
      { label: "a signed-out visitor", output: null, error: "permission denied" },
    ]);
    expect(judge(want, blocked, true).reason).toBe(
      "As member A: refused — new row violates row-level security policy",
    );

    const wrongRows = run([
      { label: "member A", output: o([[1]]), error: null },
      { label: "a signed-out visitor", output: null, error: "x" },
    ]);
    expect(judge(want, wrongRows, true).reason).toBe("As member A: Expected 2 rows, got 1.");
  });
});

describe("rejectTransactionControl — synonyms (neji)", () => {
  it("refuses END and ABORT, PostgreSQL's synonyms for COMMIT and ROLLBACK", () => {
    expect(rejectTransactionControl("select 1; end; truncate customers cascade;")).toMatch(/rolled back/);
    expect(rejectTransactionControl("abort")).toMatch(/rolled back/);
  });

  it("still allows END inside a CASE expression and BEGIN … END in a dollar-quoted body", () => {
    expect(rejectTransactionControl("select case when 1 > 0 then 'a' else 'b' end from t")).toBeNull();
    expect(
      rejectTransactionControl("create function f() returns int language plpgsql as $$ begin return 1; end $$; select f();"),
    ).toBeNull();
  });
});
