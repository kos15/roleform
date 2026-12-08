import {
  judge,
  parseMongoCommand,
  rejectTransactionControl,
  translateMysql,
  type DbOutput,
  type DbProbeResult,
  type DbRun,
  type DbVerdict,
} from "@/lib/domain/db-drill";
import type { DbProblem } from "@/lib/drill/db-bank";

/**
 * F26.4 — runs a database drill in the member's own browser (and in Vitest).
 *
 * SQL engines get one in-memory PGlite (PostgreSQL 17 in WebAssembly) per
 * opened drill. Every run is wrapped in a transaction that is always rolled
 * back, so the tables are the same on every run. MongoDB drills run on mingo
 * over a fresh deep copy of the collections each time. Nothing here touches
 * the network or the database: the engines load lazily, only on this tab.
 */

export interface DbSession {
  run(src: string): Promise<DbRun>;
  check(src: string): Promise<{ run: DbRun; verdict: DbVerdict }>;
  close(): Promise<void>;
}

/** Supabase's `auth` surface, as far as a policy needs it: two roles and the JWT readers. */
const SUPABASE_PRELUDE = `
create role authenticated nologin;
create role anon nologin;
create schema auth;
grant usage on schema auth to authenticated, anon;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create function auth.role() returns text language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon')
$$;
create function auth.jwt() returns jsonb language sql stable as $$
  select jsonb_build_object('sub', auth.uid(), 'role', auth.role())
$$;
`;

/** The MySQL functions drills lean on, defined on PostgreSQL. */
const MYSQL_PRELUDE = `
create function ifnull(anycompatible, anycompatible) returns anycompatible language sql immutable as $$ select coalesce($1, $2) $$;
create function "if"(boolean, anycompatible, anycompatible) returns anycompatible language sql immutable as $$ select case when $1 then $2 else $3 end $$;
create function datediff(date, date) returns integer language sql immutable as $$ select $1 - $2 $$;
create function curdate() returns date language sql stable as $$ select current_date $$;
`;

export async function openDbSession(problem: DbProblem): Promise<DbSession> {
  return problem.engine === "mongodb" ? openMongo(problem) : openSql(problem);
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

async function withReference(
  problem: DbProblem,
  run: (src: string) => Promise<DbRun>,
  src: string,
): Promise<{ run: DbRun; verdict: DbVerdict }> {
  const reference = await run(problem.solution);
  const mine = await run(src);
  return { run: mine, verdict: judge(reference, mine, problem.ordered) };
}

/* -------------------------------------------------------------------- SQL */

type Field = { name: string };
type Result = { rows: unknown[]; fields: Field[] };

async function openSql(problem: DbProblem): Promise<DbSession> {
  const { PGlite } = await import("@electric-sql/pglite");
  const prelude = problem.engine === "supabase" ? SUPABASE_PRELUDE : problem.engine === "mysql" ? MYSQL_PRELUDE : "";
  const fresh = async () => {
    const db = new PGlite();
    await db.exec(prelude + problem.setup);
    return db;
  };
  let pg = await fresh();

  const toOutput = (r: Result | undefined): DbOutput =>
    r ? { columns: r.fields.map((f) => f.name), rows: r.rows as unknown[][] } : { columns: [], rows: [] };

  // One run at a time: the next run's BEGIN must not land inside this one.
  let queue: Promise<unknown> = Promise.resolve();

  const runOnce = async (src: string): Promise<DbRun> => {
    const refused = rejectTransactionControl(src);
    if (refused) return { ok: false, error: refused };
    const sql = problem.engine === "mysql" ? translateMysql(src) : src;
    if (sql.trim() === "") return { ok: false, error: "Write a query first." };

    let escaped = false;
    await pg.exec("begin");
    try {
      const results = (await pg.exec(sql, { rowMode: "array" })) as Result[];
      // Second lock behind rejectTransactionControl: if the answer ended the
      // run's transaction anyway, a savepoint fails here and the engine is rebuilt.
      try {
        await pg.exec("savepoint __guard; release savepoint __guard;");
      } catch {
        escaped = true;
        return { ok: false, error: "Leave out transaction control: every run is rolled back for you." };
      }
      const last = [...results].reverse().find((r) => r.fields.length > 0);
      const probes: DbProbeResult[] = [];
      for (const probe of problem.probes ?? []) {
        await pg.exec("savepoint probe");
        try {
          // `as` is bank-authored, but it is spliced into SQL, so it must be a uuid.
          if (probe.as !== "anon" && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(probe.as)) {
            throw new Error("A probe's member id must be a uuid.");
          }
          const who =
            probe.as === "anon"
              ? "set local role anon;"
              : `set local role authenticated; select set_config('request.jwt.claim.sub', '${probe.as}', true), set_config('request.jwt.claim.role', 'authenticated', true);`;
          await pg.exec(who);
          const r = (await pg.query(probe.sql, [], { rowMode: "array" })) as Result;
          probes.push({ label: probe.label, output: toOutput(r), error: null });
        } catch (e) {
          probes.push({ label: probe.label, output: null, error: messageOf(e) });
        } finally {
          await pg.exec("rollback to savepoint probe; release savepoint probe;");
        }
      }
      return { ok: true, output: toOutput(last), probes };
    } catch (e) {
      return { ok: false, error: messageOf(e) };
    } finally {
      if (escaped) {
        await pg.close().catch(() => undefined);
        pg = await fresh();
      } else {
        await pg.exec("rollback");
      }
    }
  };

  const run = (src: string): Promise<DbRun> => {
    const next = queue.then(() => runOnce(src));
    queue = next.catch(() => undefined);
    return next;
  };

  return {
    run,
    check: (src) => withReference(problem, run, src),
    close: () => pg.close(),
  };
}

/* ---------------------------------------------------------------- MongoDB */

async function openMongo(problem: DbProblem): Promise<DbSession> {
  const { aggregate, find } = await import("mingo");
  const source = problem.collections ?? {};

  const run = async (src: string): Promise<DbRun> => {
    const parsed = parseMongoCommand(src);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    const { command } = parsed;
    const data = structuredClone(source);
    const docs = Object.hasOwn(data, command.collection) ? data[command.collection] : undefined;
    if (!docs) {
      return { ok: false, error: `There is no "${command.collection}" collection here. Try ${Object.keys(data).join(" or ")}.` };
    }
    try {
      let out: unknown[];
      if (command.op === "find") {
        let cursor = find(docs, command.filter, command.projection);
        if (command.sort) cursor = cursor.sort(command.sort);
        if (command.skip !== undefined) cursor = cursor.skip(command.skip);
        if (command.limit !== undefined) cursor = cursor.limit(command.limit);
        out = cursor.all();
      } else if (command.op === "aggregate") {
        out = aggregate(docs, command.pipeline, {
          collectionResolver: (name: string) => (Object.hasOwn(data, name) ? data[name] : []),
          scriptEnabled: false,
        });
      } else {
        out = [find(docs, command.filter).all().length];
      }
      return {
        ok: true,
        output: { columns: ["document"], rows: out.map((d) => [d]) },
        probes: [],
      };
    } catch (e) {
      return { ok: false, error: messageOf(e) };
    }
  };

  return {
    run,
    check: (src) => withReference(problem, run, src),
    close: async () => undefined,
  };
}
