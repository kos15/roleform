/**
 * F36 — what a compiled program says on stdout, and how it is read back.
 *
 * Every event is one line that starts with U+001E: `S<i>` a case started,
 * `R<json>` its result, `E<message>` it threw, `D` all done, `L<message>` the
 * member's file did not load. Anything else is
 * the member's own output and belongs to the case that was open. (U+0001 and
 * U+0002 are javac's own placeholders in string joins, so they are not used.)
 */
export const MARK = "\u001e";
const MAX_LOGS = 100;
const MAX_LOG_CHARS = 500;

export interface ProgramCase {
  ok: boolean;
  /** JSON when ok, otherwise what went wrong. */
  value: string;
  logs: string[];
}

export interface ProgramOutput {
  cases: Map<number, ProgramCase>;
  /** The case that was running when the program stopped, if one was. */
  open: number | null;
  /** What that case had printed by then. */
  openLogs: string[];
  done: boolean;
  /** Why the file did not load, when it didn't. */
  unloaded: string | null;
}

export const programInput = (cases: unknown[][], from: number, more: object = {}): string => asciiJson({ from, cases, ...more });

/** Programs read bytes, so anything outside ASCII travels as an escape. */
function asciiJson(value: unknown): string {
  return JSON.stringify(value).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

export function readProgram(stdout: string): ProgramOutput {
  const cases = new Map<number, ProgramCase>();
  let open: number | null = null;
  let logs: string[] = [];
  let done = false;
  let unloaded: string | null = null;
  for (const line of stdout.split("\n")) {
    const at = line.indexOf(MARK);
    const printed = at < 0 ? line : line.slice(0, at);
    if (printed && open !== null && logs.length < MAX_LOGS) logs.push(printed.slice(0, MAX_LOG_CHARS));
    if (at < 0) continue;
    const kind = line[at + 1];
    const rest = line.slice(at + 2);
    if (kind === "S") {
      open = Number(rest);
      logs = [];
    } else if (kind === "D") done = true;
    else if (kind === "L") unloaded = rest;
    else if ((kind === "R" || kind === "E") && open !== null) {
      cases.set(open, { ok: kind === "R", value: rest, logs });
      open = null;
    }
  }
  return { cases, open, openLogs: open === null ? [] : logs, done, unloaded };
}
