import type { PointerPair, TraceCell, TraceStep, TraceValue } from "./trace";

/**
 * F36 — turns one recorded step into things that can be drawn: rows of cells,
 * grids, chains, trees, graphs. Pure (CLAUDE.md §10); the components only
 * place what this returns.
 *
 * Every mark carries words (a variable's name on a cell, "back to 3" on a
 * cycle), so no picture depends on its colour.
 */
export interface Slot {
  text: string;
  /** Index variables that stand here. */
  marks: string[];
  changed: boolean;
}

export interface DrawnNode {
  id: number;
  text: string;
  /** Variables of the running call that point here. */
  names: string[];
  /** A call that is still open further down the stack points here. */
  open: boolean;
  changed: boolean;
}
export interface PlacedNode extends DrawnNode {
  x: number;
  y: number;
}
export interface Edge {
  from: number;
  to: number;
  /** A link that is not part of the tree's own shape, such as `next` across a level. */
  side?: boolean;
}

/** Places are in units of one node; the component decides how big that is. */
interface Drawing {
  nodes: PlacedNode[];
  edges: Edge[];
  width: number;
  height: number;
}

export type Structure = { names: string[]; key: string } & (
  | { kind: "array"; slots: Slot[]; more: number; past: string[]; text: boolean }
  /** `more` rows and `moreColumns` are left out. */
  | { kind: "grid"; rows: { marks: string[]; slots: Slot[] }[]; columns: string[][]; more: number; moreColumns: number }
  | { kind: "map"; entries: { key: string; value: string; changed: boolean }[]; more: number }
  | { kind: "set"; items: { text: string; changed: boolean }[]; more: number }
  | { kind: "list"; nodes: DrawnNode[]; end: string }
  | ({ kind: "tree" } & Drawing)
  | ({ kind: "graph" } & Drawing)
  | { kind: "object"; type: string; fields: { name: string; text: string; changed: boolean }[] }
);

type Heap = Map<number, TraceCell>;
type ObjectCell = Extract<TraceCell, { shape: "object" }>;

const heapOf = (step: TraceStep): Heap => new Map(step.heap.map((c) => [c.id, c]));
const field = (cell: ObjectCell, name: string): TraceValue | undefined => cell.fields.find(([k]) => k === name)?.[1];
const refOf = (v: TraceValue | undefined): number | null => (v?.k === "ref" ? v.id : null);

/** How a node is linked to the next ones, told from its fields, so a class of the member's own counts too. */
function nodeKind(cell: TraceCell | undefined): "list" | "tree" | "graph" | null {
  if (cell?.shape !== "object") return null;
  if (field(cell, "left") && field(cell, "right")) return "tree";
  if (field(cell, "neighbors")) return "graph";
  return field(cell, "next") ? "list" : null;
}

const NODE_VALUES = ["val", "value", "data", "key"];
function nodeText(cell: ObjectCell, heap: Heap): string {
  const v = NODE_VALUES.map((n) => field(cell, n)).find((x) => x !== undefined);
  return v ? textOf(v, heap, 1) : "node";
}

const MAX_TEXT = 40;
/** A value in one short line, as it would be written. */
export function textOf(v: TraceValue, heap: Heap, depth = 0): string {
  if (v.k === "str") return `"${v.v}"`;
  if (v.k !== "ref") return v.v;
  const cell = heap.get(v.id);
  if (!cell) return "…";
  if (nodeKind(cell)) return `node ${nodeText(cell as ObjectCell, heap)}`;
  if (depth >= 3) return "…";
  const list = (items: string[]) => (cell.more > 0 ? [...items, "…"] : items).join(", ");
  const inner = (x: TraceValue) => textOf(x, heap, depth + 1);
  const whole =
    cell.shape === "array"
      ? `[${list(cell.items.map(inner))}]`
      : cell.shape === "set"
        ? `{${list(cell.items.map(inner))}}`
        : cell.shape === "map"
          ? `{${list(cell.entries.map(([k, x]) => `${inner(k)}: ${inner(x)}`))}}`
          : `{${list(cell.fields.map(([k, x]) => `${k}: ${inner(x)}`))}}`;
  return whole.length > MAX_TEXT ? `${whole.slice(0, MAX_TEXT - 1)}…` : whole;
}

/* ----------------------------------------------------------------- changes */

/** What is different from the step before, as keys: `v0.i` a variable of call 0, `c4.2` a place in cell 4. */
export function changedSince(prev: TraceStep | null, step: TraceStep): Set<string> {
  const out = new Set<string>();
  if (!prev) return out;
  const before = heapOf(prev);
  const same = (a: TraceValue | undefined, b: TraceValue) => a !== undefined && a.k === b.k && (a.k === "ref" ? a.id === (b as { id: number }).id : a.v === (b as { v: string }).v);
  step.frames.forEach((f, i) => {
    const old = prev.frames[i]?.name === f.name ? new Map(prev.frames[i].vars) : null;
    for (const [name, v] of f.vars) if (old && !same(old.get(name), v)) out.add(`v${i}.${name}`);
  });
  for (const cell of step.heap) {
    const old = before.get(cell.id);
    // A new thing is new as a whole; marking every place in it would say nothing.
    if (!old || old.shape !== cell.shape) continue;
    const places = (c: TraceCell): [string, TraceValue][] =>
      c.shape === "map"
        ? c.entries.map(([k, v]) => [keyText(k), v])
        : c.shape === "object"
          ? c.fields
          : c.shape === "set"
            ? c.items.map((v) => [keyText(v), v])
            : c.items.map((v, i) => [String(i), v]);
    const was = new Map(places(old));
    for (const [at, v] of places(cell)) if (!same(was.get(at), v)) out.add(`c${cell.id}.${at}`);
  }
  return out;
}
const keyText = (v: TraceValue): string => (v.k === "ref" ? `#${v.id}` : `${v.k}:${v.v}`);

/* -------------------------------------------------------------- structures */

/** Everything the open calls can see, innermost first, each thing once. */
export function structuresOf(step: TraceStep, pointers: PointerPair[], changed: Set<string> = new Set()): Structure[] {
  const heap = heapOf(step);
  const roots = rootsOf(step, heap);
  const top = step.frames[step.frames.length - 1];
  const inTop = new Set(top?.vars.map(([name]) => name));
  const out: Structure[] = [];
  const nodes: { id: number; name: string }[] = [];

  for (const [id, root] of [...roots.cells]) {
    const cell = heap.get(id);
    if (!cell) continue;
    if (nodeKind(cell)) {
      for (const name of root.names) nodes.push({ id, name });
      continue;
    }
    const names = root.names;
    const key = `c${id}`;
    if (cell.shape === "array") out.push({ names, key, ...arrayOrGrid(cell, names, heap, pointers, roots.index, changed) });
    else if (cell.shape === "map")
      out.push({ names, key, kind: "map", more: cell.more, entries: cell.entries.map(([k, v]) => ({ key: textOf(k, heap), value: textOf(v, heap), changed: changed.has(`c${id}.${keyText(k)}`) })) });
    else if (cell.shape === "set")
      out.push({ names, key, kind: "set", more: cell.more, items: cell.items.map((v) => ({ text: textOf(v, heap), changed: changed.has(`c${id}.${keyText(v)}`) })) });
    else
      out.push({ names, key, kind: "object", type: cell.type, fields: cell.fields.map(([name, v]) => ({ name, text: textOf(v, heap), changed: changed.has(`c${id}.${name}`) })) });
  }
  for (const [name, text] of roots.strings) {
    if (!pointers.some(([a]) => a === name)) continue;
    const { slots, past } = withMarks([...text].map((c) => ({ text: c, marks: [], changed: false })), indexesInto(pointers, [name], roots.index));
    out.push({ names: [name], key: `s${name}`, kind: "array", slots, more: 0, past, text: true });
  }
  return [...linked(nodes, inTop, heap, changed), ...out];
}

interface Roots {
  cells: Map<number, { names: string[] }>;
  strings: [string, string][];
  /** The value of each number variable, nearest call first. */
  index: Map<string, number>;
}

function rootsOf(step: TraceStep, heap: Heap): Roots {
  const out: Roots = { cells: new Map(), strings: [], index: new Map() };
  const seen = new Set<string>();
  const add = (id: number, name: string) => {
    const had = out.cells.get(id);
    if (!had) out.cells.set(id, { names: [name] });
    else if (!had.names.includes(name)) had.names.push(name);
  };
  const calls = new Set<string>();
  for (const frame of [...step.frames].reverse()) {
    // A function that called itself shows its innermost call; the older ones only mark nodes.
    const again = calls.has(frame.name);
    calls.add(frame.name);
    for (const [name, v] of frame.vars) {
      if (v.k === "ref") {
        const cell = heap.get(v.id);
        if (again && !nodeKind(cell)) continue;
        add(v.id, again ? `${name} (open call)` : name);
        // What an object of the member's own holds is drawn as itself, one level in.
        if (cell?.shape === "object" && !nodeKind(cell)) for (const [f, x] of cell.fields) if (x.k === "ref") add(x.id, `${name}.${f}`);
      } else if (!seen.has(name)) {
        if (v.k === "str") out.strings.push([name, v.v]);
        if (v.k === "num" && /^-?\d+$/.test(v.v)) out.index.set(name, Number(v.v));
      }
      seen.add(name);
    }
  }
  return out;
}

const indexesInto = (pointers: PointerPair[], names: string[], index: Map<string, number>): [string, number][] =>
  [...new Set(pointers.filter(([a]) => names.includes(a)).map(([, i]) => i))].flatMap((i) => (index.has(i) ? [[i, index.get(i)!] as [string, number]] : []));

/** Puts each index's name on the slot it stands on. One past either end is said beside the row. */
function withMarks(slots: Slot[], at: [string, number][]): { slots: Slot[]; past: string[] } {
  const past: string[] = [];
  for (const [name, i] of at) {
    if (slots[i]) slots[i].marks.push(name);
    else past.push(`${name} = ${i}`);
  }
  return { slots, past };
}

function arrayOrGrid(cell: Extract<TraceCell, { shape: "array" }>, names: string[], heap: Heap, pointers: PointerPair[], index: Map<string, number>, changed: Set<string>) {
  const rows = cell.items.map((v) => (v.k === "ref" ? heap.get(v.id) : undefined));
  const isGrid = rows.length > 0 && rows.every((r) => r?.shape === "array") && (rows as Extract<TraceCell, { shape: "array" }>[]).some((r) => r.items.length > 0);
  const slot = (v: TraceValue, key: string): Slot => ({ text: textOf(v, heap), marks: [], changed: changed.has(key) });
  const at = indexesInto(pointers, names, index);
  if (!isGrid) {
    const { slots, past } = withMarks(cell.items.map((v, i) => slot(v, `c${cell.id}.${i}`)), at);
    return { kind: "array" as const, slots, more: cell.more, past, text: false };
  }
  const grid = rows as Extract<TraceCell, { shape: "array" }>[];
  const across = indexesInto(pointers, names.map((n) => `${n}[]`), index);
  const width = Math.max(...grid.map((r) => r.items.length));
  return {
    kind: "grid" as const,
    more: cell.more,
    moreColumns: Math.max(...grid.map((r) => r.items.length + r.more)) - width,
    rows: grid.map((r, i) => ({
      marks: at.filter(([, x]) => x === i).map(([name]) => name),
      slots: r.items.map((v, c) => slot(v, `c${r.id}.${c}`)),
    })),
    columns: Array.from({ length: width }, (_, c) => across.filter(([, x]) => x === c).map(([name]) => name)),
  };
}

/* ------------------------------------------------------------ linked nodes */

const LINKS = { list: ["next"], tree: ["left", "right"], graph: [] } as const;

function linked(from: { id: number; name: string }[], inTop: Set<string>, heap: Heap, changed: Set<string>): Structure[] {
  const drawn = (id: number): DrawnNode => {
    const cell = heap.get(id) as ObjectCell;
    const mine = from.filter((f) => f.id === id);
    return {
      id,
      text: nodeText(cell, heap),
      names: mine.filter((f) => inTop.has(f.name) || !f.name.endsWith("(open call)")).map((f) => f.name),
      open: mine.some((f) => f.name.endsWith("(open call)")),
      changed: cell.fields.some(([name]) => changed.has(`c${id}.${name}`)),
    };
  };
  /** Every node of one kind that a variable leads to, in the order it is met. */
  const reach = (kind: "list" | "tree" | "graph"): number[] => {
    const seen = new Set<number>();
    const queue = from.map((f) => f.id);
    for (let i = 0; i < queue.length; i++) {
      const cell = heap.get(queue[i]);
      if (nodeKind(cell) !== kind || seen.has(queue[i])) continue;
      seen.add(queue[i]);
      queue.push(...onward(cell as ObjectCell, kind, heap));
    }
    return [...seen];
  };
  const out: Structure[] = [];

  const chain = reach("list");
  const followers = new Set(chain.flatMap((id) => onward(heap.get(id) as ObjectCell, "list", heap)));
  const done = new Set<number>();
  // Heads first; a ring has none, so whatever is left after that starts at its first name.
  for (const head of [...chain.filter((id) => !followers.has(id)), ...chain]) {
    if (done.has(head)) continue;
    const nodes: DrawnNode[] = [];
    let at: number | null = head;
    let end = "null";
    while (at !== null) {
      const cell = heap.get(at);
      if (nodeKind(cell) !== "list") {
        end = "…";
        break;
      }
      if (done.has(at)) {
        const text = nodeText(cell as ObjectCell, heap);
        end = nodes.some((n) => n.id === at) ? `back to ${text}` : `joins at ${text}`;
        break;
      }
      done.add(at);
      nodes.push(drawn(at));
      at = refOf(field(cell as ObjectCell, "next"));
    }
    out.push({ kind: "list", names: nodes.flatMap((n) => n.names), key: `l${head}`, nodes, end });
  }

  const branches = reach("tree");
  const children = new Set(branches.flatMap((id) => onward(heap.get(id) as ObjectCell, "tree", heap)));
  const placed = new Set<number>();
  for (const root of [...branches.filter((id) => !children.has(id)), ...branches]) {
    if (placed.has(root)) continue;
    const at = layoutTree(heap, root);
    const own = at.filter((n) => !placed.has(n.id));
    own.forEach((n) => placed.add(n.id));
    const ids = new Set(own.map((n) => n.id));
    const edges: Edge[] = own.flatMap(({ id }) => {
      const cell = heap.get(id) as ObjectCell;
      const across = refOf(field(cell, "next"));
      return [
        ...onward(cell, "tree", heap).filter((to) => ids.has(to)).map((to) => ({ from: id, to })),
        ...(across !== null && ids.has(across) ? [{ from: id, to: across, side: true }] : []),
      ];
    });
    const nodes = own.map((n) => ({ ...drawn(n.id), x: n.x, y: n.y }));
    out.push({ kind: "tree", names: nodes.flatMap((n) => n.names), key: `t${root}`, nodes, edges, width: Math.max(...own.map((n) => n.x)) + 1, height: Math.max(...own.map((n) => n.y)) + 1 });
  }

  const left = new Set(reach("graph"));
  while (left.size > 0) {
    const group = component([...left][0], left, heap);
    group.forEach((id) => left.delete(id));
    out.push(ring(group.map(drawn), heap));
  }
  return out;
}

function onward(cell: ObjectCell, kind: "list" | "tree" | "graph", heap: Heap): number[] {
  if (kind !== "graph") return LINKS[kind].flatMap((f) => refOf(field(cell, f)) ?? []).filter((id) => nodeKind(heap.get(id)) === kind);
  const list = heap.get(refOf(field(cell, "neighbors")) ?? -1);
  return list?.shape === "array" ? list.items.flatMap((v) => refOf(v) ?? []).filter((id) => nodeKind(heap.get(id)) === "graph") : [];
}

/** Nodes joined to `start` in either direction: a copied graph is drawn apart from the first one. */
function component(start: number, among: Set<number>, heap: Heap): number[] {
  const links = new Map<number, Set<number>>([...among].map((id) => [id, new Set()]));
  for (const id of among) for (const to of onward(heap.get(id) as ObjectCell, "graph", heap)) if (among.has(to)) links.get(id)!.add(to), links.get(to)!.add(id);
  const seen = new Set([start]);
  for (const id of seen) for (const to of links.get(id)!) seen.add(to);
  return [...seen];
}

/** A graph has no order of its own, so its nodes stand on a circle and stay put from step to step. */
function ring(nodes: DrawnNode[], heap: Heap): Structure {
  const order = [...nodes].sort((a, b) => a.text.localeCompare(b.text, "en", { numeric: true }) || a.id - b.id);
  const radius = order.length === 1 ? 0 : Math.max(0.8, order.length / 5);
  const round = (n: number) => Math.round(n * 1000) / 1000;
  const placed = order.map((n, i) => {
    const angle = (2 * Math.PI * i) / order.length - Math.PI / 2;
    return { ...n, x: round(radius + radius * Math.cos(angle)), y: round(radius + radius * Math.sin(angle)) };
  });
  const ids = new Set(order.map((n) => n.id));
  const seen = new Set<string>();
  const edges = order.flatMap(({ id }) =>
    onward(heap.get(id) as ObjectCell, "graph", heap).flatMap((to) => {
      const key = [id, to].sort((a, b) => a - b).join();
      if (!ids.has(to) || seen.has(key)) return [];
      seen.add(key);
      return [{ from: id, to }];
    }),
  );
  return { kind: "graph", names: order.flatMap((n) => n.names), key: `g${Math.min(...ids)}`, nodes: placed, edges, width: round(2 * radius) + 1, height: round(2 * radius) + 1 };
}

/** Left to right in the order an in-order walk meets them, one row per level. A loop in the links is not followed twice. */
export function layoutTree(heap: Heap | TraceCell[], root: number): { id: number; x: number; y: number }[] {
  const cells: Heap = Array.isArray(heap) ? new Map(heap.map((c) => [c.id, c])) : heap;
  const out: { id: number; x: number; y: number }[] = [];
  const seen = new Set<number>();
  let x = 0;
  const visit = (id: number | null, y: number) => {
    const cell = id === null ? undefined : cells.get(id);
    if (id === null || seen.has(id) || nodeKind(cell) !== "tree") return;
    seen.add(id);
    visit(refOf(field(cell as ObjectCell, "left")), y + 1);
    out.push({ id, x: x++, y });
    visit(refOf(field(cell as ObjectCell, "right")), y + 1);
  };
  visit(root, 0);
  return out;
}

/* ------------------------------------------------------------ over the walk */

/** Steps taken before this one's line runs. The record is made as the line is charged, so it holds that one already. */
export const stepsBefore = (s: TraceStep): number => (s.line > 0 ? s.steps - 1 : s.steps);

/** Steps charged to each line before step `upto`: a record's line runs between it and the next. */
export function lineTallies(steps: TraceStep[], upto: number): { line: number; steps: number }[] {
  const out = new Map<number, number>();
  for (let i = 0; i < upto && i + 1 < steps.length; i++) {
    const spent = stepsBefore(steps[i + 1]) - stepsBefore(steps[i]);
    if (steps[i].line > 0 && spent > 0) out.set(steps[i].line, (out.get(steps[i].line) ?? 0) + spent);
  }
  return [...out].map(([line, n]) => ({ line, steps: n })).sort((a, b) => a.line - b.line);
}

/** The most cells held at any step up to `upto`, counting it. */
export const peakCells = (steps: TraceStep[], upto: number): number => Math.max(0, ...steps.slice(0, upto + 1).map((s) => s.cells));

/** How much bigger an exponential cost gets for each step of n, from the two largest sizes. */
export function growthPerStep(points: { n: number; y: number }[]): number | null {
  const [a, b] = [...points].sort((p, q) => p.n - q.n).slice(-2);
  if (!a || !b || a.y <= 0 || b.n <= a.n) return null;
  return Math.round((b.y / a.y) ** (1 / (b.n - a.n)) * 10) / 10;
}
