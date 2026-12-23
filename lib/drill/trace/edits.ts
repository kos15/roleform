import type { SyntaxNode, Tree } from "@lezer/common";
import type { PointerPair } from "@/lib/domain/trace";

/**
 * F36 — text edits over a parsed file, applied in one go.
 *
 * Insertions at one place keep the order they were asked for, so a visitor
 * that opens on the way in and closes on the way out nests correctly. No edit
 * ever holds a newline: a line number in the traced file is the member's own.
 */
export class Edits {
  private readonly list: { from: number; to: number; text: string }[] = [];

  constructor(readonly code: string) {}

  insert(at: number, text: string): void {
    this.list.push({ from: at, to: at, text });
  }
  replace(from: number, to: number, text: string): void {
    // What is taken out may span lines; those line breaks stay.
    this.list.push({ from, to, text: text + "\n".repeat(this.code.slice(from, to).split("\n").length - 1) });
  }
  apply(): string {
    const sorted = this.list.map((e, i) => ({ ...e, i })).sort((a, b) => a.from - b.from || a.i - b.i);
    let out = "";
    let at = 0;
    for (const e of sorted) {
      out += this.code.slice(at, e.from) + e.text;
      at = Math.max(at, e.to);
    }
    return out + this.code.slice(at);
  }
}

/**
 * What each name was declared as. The same name can be a number in one function
 * and an array in the next, so a lookup asks from where it is used: the
 * smallest scope around that place wins.
 */
export class Declared<T> {
  private readonly all = new Map<string, { from: number; to: number; what: T }[]>();
  add(name: string, scope: { from: number; to: number }, what: T): void {
    this.all.set(name, [...(this.all.get(name) ?? []), { from: scope.from, to: scope.to, what }]);
  }
  at(name: string, pos: number): T | undefined {
    let best: { from: number; to: number; what: T } | undefined;
    for (const d of this.all.get(name) ?? []) if (d.from <= pos && pos < d.to && (!best || d.to - d.from < best.to - best.from)) best = d;
    return best?.what;
  }
  /** For `node.val`, whose type we don't follow: what every declaration of that name agrees on. */
  anywhere(name: string, test: (what: T) => boolean): boolean {
    const found = this.all.get(name) ?? [];
    return found.length > 0 && found.every((d) => test(d.what));
  }
}

export function childrenOf(n: SyntaxNode): SyntaxNode[] {
  const out: SyntaxNode[] = [];
  for (let c = n.firstChild; c; c = c.nextSibling) if (c.name !== "LineComment" && c.name !== "BlockComment") out.push(c);
  return out;
}

export const child = (n: SyntaxNode, ...names: string[]): SyntaxNode | null => childrenOf(n).find((c) => names.includes(c.name)) ?? null;

/** Line numbers from positions, without counting from the top each time. */
export function lineCounter(code: string): (pos: number) => number {
  const starts = [0];
  for (let i = code.indexOf("\n"); i >= 0; i = code.indexOf("\n", i + 1)) starts.push(i + 1);
  return (pos) => {
    let lo = 0;
    let hi = starts.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (starts[mid] <= pos) lo = mid;
      else hi = mid;
    }
    return lo + 1;
  };
}

/** Where the file stops making sense, or null. */
export function firstError(tree: Tree): number | null {
  let at: number | null = null;
  tree.iterate({
    enter: (n) => {
      if (at === null && n.type.isError) at = n.from;
      return at === null;
    },
  });
  return at;
}

/** The grammar gave up, which does not prove the member's code is wrong: only running it can say that. */
export const unreadable = (line: number): string => `The visualiser can't read line ${line}. Run your code: if there is a mistake there, it will say what.`;

export interface Instrumented {
  code: string;
  /** Calls whose cost we don't know, seen without running anything. */
  unknown: string[];
  /** `nums[i]` in the code: worth drawing i under nums. A grid's second index names it `grid[]`. */
  pointers: PointerPair[];
}

export class Pointers {
  private readonly seen = new Map<string, PointerPair>();
  add(array: string, index: string): void {
    this.seen.set(`${array}|${index}`, [array, index]);
  }
  list(): PointerPair[] {
    return [...this.seen.values()].slice(0, 40);
  }
}
