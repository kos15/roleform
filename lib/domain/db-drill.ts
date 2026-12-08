import JSON5 from "json5";
import type { Difficulty } from "@/lib/domain/drill";

/**
 * F26.4 — Database practice, the pure half.
 *
 * The drills run in the member's own browser (PGlite for the SQL engines,
 * mingo for MongoDB — `lib/drill/db-runner.ts`). Everything that decides
 * whether an answer is right lives here, so it is testable without either
 * engine: the MySQL dialect shim, the Mongo command parser (which never
 * evaluates code), and the result comparison that produces the verdict.
 *
 * No model call, no row written (N12/N13): a drill is a curated problem, the
 * member's query and the reference query, both run on the same engine.
 */

export const DB_ENGINES = [
  { key: "mysql", label: "MySQL" },
  { key: "postgres", label: "PostgreSQL" },
  { key: "mongodb", label: "MongoDB" },
  { key: "supabase", label: "Supabase" },
] as const;

export type DbEngine = (typeof DB_ENGINES)[number]["key"];

export interface DbProblemSummary {
  slug: string;
  title: string;
  engine: DbEngine;
  difficulty: Difficulty;
  topic: string;
}

/** A result in one shape for both engines: SQL rows as arrays, Mongo docs as one-cell rows. */
export interface DbOutput {
  columns: string[];
  rows: unknown[][];
}

export interface DbVerdict {
  match: boolean;
  reason: string;
}

/* ------------------------------------------------------------- MySQL shim */

/**
 * MySQL drills run on PostgreSQL (there is no MySQL that runs in a browser),
 * so the dialect differences a MySQL answer most often leans on are
 * translated: backtick identifiers and `LIMIT offset, count`. Functions
 * (IFNULL, IF, DATEDIFF, CURDATE) are defined in the drill's setup instead.
 * The screen says so — this is an emulation and does not claim to be MySQL.
 */
export function translateMysql(sql: string): string {
  let out = "";
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    if (ch === "'" || ch === '"') {
      const end = endOfQuoted(sql, i, ch);
      out += sql.slice(i, end);
      i = end;
    } else if (ch === "`") {
      const close = sql.indexOf("`", i + 1);
      if (close === -1) {
        out += sql.slice(i);
        break;
      }
      out += `"${sql.slice(i + 1, close)}"`;
      i = close + 1;
    } else {
      out += ch;
      i++;
    }
  }
  return out.replace(/\blimit\s+(\d+)\s*,\s*(\d+)/gi, (m, offset: string, count: string) => {
    const kw = m.slice(0, 5);
    return `${kw} ${count} OFFSET ${offset}`;
  });
}

function endOfQuoted(s: string, start: number, quote: string): number {
  let i = start + 1;
  while (i < s.length) {
    if (s[i] === quote) {
      if (s[i + 1] === quote) {
        i += 2;
        continue;
      }
      return i + 1;
    }
    i++;
  }
  return s.length;
}

/** Strips string literals and comments, so keyword checks only see code. */
function codeOnly(sql: string): string {
  return sql
    .replace(/\$([A-Za-z_]\w*)?\$[\s\S]*?\$\1\$/g, "''")
    .replace(/--[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/'(?:[^']|'')*'/g, "''")
    .replace(/"(?:[^"]|"")*"/g, '""');
}

/**
 * Each run is wrapped in a transaction that is always rolled back, so the
 * drill's tables are the same on every run. An answer that commits or rolls
 * back itself would escape that, so it is refused with a reason.
 */
export function rejectTransactionControl(sql: string): string | null {
  const code = codeOnly(sql);
  // END and ABORT are PostgreSQL's synonyms for COMMIT and ROLLBACK. Only at the
  // start of a statement: a bare \bend\b would refuse every CASE expression.
  return /\b(begin|commit|rollback|start\s+transaction|savepoint|release)\b/i.test(code) ||
    /(^|;)\s*(end|abort)\b/i.test(code)
    ? "Leave out BEGIN / COMMIT / ROLLBACK: every run is rolled back for you, so the tables start fresh each time."
    : null;
}

/* ---------------------------------------------------------- Mongo parser */

export type MongoCommand =
  | {
      collection: string;
      op: "find";
      filter: Record<string, unknown>;
      projection?: Record<string, unknown>;
      sort?: Record<string, 1 | -1>;
      skip?: number;
      limit?: number;
    }
  | { collection: string; op: "aggregate"; pipeline: Record<string, unknown>[] }
  | { collection: string; op: "countDocuments"; filter: Record<string, unknown> };

export type MongoParse = { ok: true; command: MongoCommand } | { ok: false; error: string };

const METHOD_HELP = "Use db.<collection>.find(…), aggregate([…]) or countDocuments(…) — find, aggregate or countDocuments.";

/**
 * Parses `db.<collection>.<method>(<args>)` with optional `.sort()`,
 * `.skip()`, `.limit()` after a find. Arguments are read as JSON5 (unquoted
 * keys, single quotes, trailing commas — what people type in mongosh), never
 * evaluated: a function or an expression is a parse error, not code.
 */
export function parseMongoCommand(src: string): MongoParse {
  const text = src.trim().replace(/;\s*$/, "");
  const head = /^db\.([A-Za-z_][\w]*)\.([A-Za-z]+)\s*\(/.exec(text);
  if (!head) return { ok: false, error: `Start with db.<collection>. ${METHOD_HELP}` };
  const [, collection, method] = head;

  const calls: { name: string; args: unknown[] }[] = [];
  let pos = head[0].length - 1;
  let name = method;
  for (;;) {
    const close = matchParen(text, pos);
    if (close === -1) return { ok: false, error: "A bracket is not closed." };
    const inner = text.slice(pos + 1, close);
    let args: unknown[];
    try {
      args = JSON5.parse(`[${inner}]`) as unknown[];
    } catch {
      return {
        ok: false,
        error: `Couldn't read the arguments to ${name}(…). Use plain objects and arrays — functions and expressions are not run.`,
      };
    }
    calls.push({ name, args });
    const rest = text.slice(close + 1).trim();
    if (rest === "") break;
    const next = /^\.([A-Za-z]+)\s*\(/.exec(rest);
    if (!next) return { ok: false, error: `Unexpected text after ${name}(…).` };
    name = next[1];
    pos = text.length - rest.length + next[0].length - 1;
  }

  const [first, ...chain] = calls;
  const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

  if (first.name === "find") {
    const [filter = {}, projection] = first.args;
    if (!obj(filter)) return { ok: false, error: "find() takes a filter object." };
    if (projection !== undefined && !obj(projection)) return { ok: false, error: "The projection must be an object." };
    const command: Extract<MongoCommand, { op: "find" }> = { collection, op: "find", filter };
    if (projection) command.projection = projection;
    for (const c of chain) {
      const [arg] = c.args;
      if (c.name === "sort" && obj(arg)) command.sort = arg as Record<string, 1 | -1>;
      else if ((c.name === "skip" || c.name === "limit") && typeof arg === "number" && arg >= 0) command[c.name] = arg;
      else return { ok: false, error: `.${c.name}(…) isn't supported here — use .sort({…}), .skip(n) or .limit(n).` };
    }
    return { ok: true, command };
  }

  if (chain.length > 0) return { ok: false, error: `Only find() takes .sort / .skip / .limit.` };

  if (first.name === "aggregate") {
    const [pipeline] = first.args;
    if (!Array.isArray(pipeline) || !pipeline.every(obj)) {
      return { ok: false, error: "aggregate() takes an array of stages." };
    }
    return { ok: true, command: { collection, op: "aggregate", pipeline } };
  }

  if (first.name === "countDocuments") {
    const [filter = {}] = first.args;
    if (!obj(filter)) return { ok: false, error: "countDocuments() takes a filter object." };
    return { ok: true, command: { collection, op: "countDocuments", filter } };
  }

  return { ok: false, error: METHOD_HELP };
}

/** Index of the `)` matching the `(` at `open`, skipping strings; -1 if none. */
function matchParen(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    const ch = s[i];
    if (ch === "'" || ch === '"' || ch === "`") {
      let j = i + 1;
      while (j < s.length && s[j] !== ch) j += s[j] === "\\" ? 2 : 1;
      i = j;
    } else if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/* ------------------------------------------------------------ comparison */

/** One canonical string per value: numbers and numeric text agree, keys are sorted. */
function canon(v: unknown): string {
  if (v === null || v === undefined) return "null";
  if (typeof v === "bigint") return String(Number(v));
  if (typeof v === "number") return String(Number(v.toFixed(6)));
  if (typeof v === "string") {
    if (/^-?\d+(\.\d+)?$/.test(v.trim())) return String(Number(Number(v).toFixed(6)));
    return JSON.stringify(v);
  }
  if (v instanceof Date) return JSON.stringify(v.toISOString());
  if (Array.isArray(v)) return `[${v.map(canon).join(",")}]`;
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canon(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Compares the member's result with the reference query's result on the same
 * data. Column names are ignored (an alias is style); values are compared by
 * position. Row order counts only when the problem asks for an order.
 */
export function compareOutputs(expected: DbOutput, actual: DbOutput, ordered: boolean): DbVerdict {
  if (expected.rows.length !== actual.rows.length) {
    return { match: false, reason: `Expected ${plural(expected.rows.length, "row")}, got ${actual.rows.length}.` };
  }
  const width = (o: DbOutput) => o.rows[0]?.length ?? o.columns.length;
  if (expected.rows.length > 0 && width(expected) !== width(actual)) {
    return { match: false, reason: `Expected ${plural(width(expected), "column")}, got ${width(actual)}.` };
  }
  const want = expected.rows.map(canon);
  const got = actual.rows.map(canon);
  if (ordered) {
    const i = want.findIndex((w, k) => w !== got[k]);
    if (i !== -1) return { match: false, reason: `Row ${i + 1} differs from the expected result.` };
  } else {
    const a = [...want].sort();
    const b = [...got].sort();
    if (a.some((w, k) => w !== b[k])) return { match: false, reason: "Some rows differ from the expected result." };
  }
  return { match: true, reason: "Matches the expected result." };
}

/* ----------------------------------------------------------------- judge */

/** One probe: the same statement run as a given member (Supabase drills). */
export interface DbProbeResult {
  label: string;
  output: DbOutput | null;
  error: string | null;
}

export type DbRun = { ok: true; output: DbOutput; probes: DbProbeResult[] } | { ok: false; error: string };

/**
 * The verdict on a member's run, against the reference run on the same data.
 * With probes (a Supabase policy drill) the policy is what is being judged,
 * so every probe has to agree: the same rows, or a refusal where the
 * reference was refused. Any refusal matches any refusal: the drills' probes
 * only differ in whether a statement is allowed, not in why it is refused.
 */
export function judge(expected: DbRun, actual: DbRun, ordered: boolean): DbVerdict {
  if (!actual.ok) return { match: false, reason: actual.error };
  if (!expected.ok) return { match: false, reason: "The reference answer did not run." };

  if (expected.probes.length === 0) return compareOutputs(expected.output, actual.output, ordered);

  for (const [i, want] of expected.probes.entries()) {
    const got = actual.probes[i];
    if (!got) return { match: false, reason: `As ${want.label}: the check did not run.` };
    if (want.error && got.error) continue;
    if (want.error) return { match: false, reason: `As ${want.label}: expected this to be refused, but it ran.` };
    if (got.error) return { match: false, reason: `As ${want.label}: refused — ${got.error}` };
    const v = compareOutputs(want.output!, got.output!, ordered);
    if (!v.match) return { match: false, reason: `As ${want.label}: ${v.reason}` };
  }
  return { match: true, reason: "Every check passes." };
}
