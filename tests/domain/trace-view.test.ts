import { describe, expect, it } from "vitest";
import type { TraceCell, TraceStep, TraceValue } from "@/lib/domain/trace";
import { changedSince, growthPerStep, layoutTree, lineTallies, peakCells, structuresOf, textOf, type Structure } from "@/lib/domain/trace-view";

const num = (n: number): TraceValue => ({ k: "num", v: String(n) });
const str = (v: string): TraceValue => ({ k: "str", v });
const nil: TraceValue = { k: "nil", v: "null" };
const ref = (id: number): TraceValue => ({ k: "ref", id });
const array = (id: number, ...items: TraceValue[]): TraceCell => ({ id, more: 0, shape: "array", items });
const listNode = (id: number, next: TraceValue): TraceCell => ({ id, more: 0, shape: "object", type: "ListNode", fields: [["val", num(id)], ["next", next]] });
const treeNode = (id: number, left: TraceValue = nil, right: TraceValue = nil): TraceCell => ({ id, more: 0, shape: "object", type: "TreeNode", fields: [["val", num(id)], ["left", left], ["right", right]] });
const step = (vars: [string, TraceValue][], heap: TraceCell[] = [], more: Partial<TraceStep> = {}): TraceStep => ({ line: 1, steps: 0, cells: 0, frames: [{ name: "f", vars }], heap, ...more });
const only = <K extends Structure["kind"]>(all: Structure[], kind: K) => all.filter((s): s is Extract<Structure, { kind: K }> => s.kind === kind);

describe("what a step looks like", () => {
  it("puts an index's name under the cell it stands on, and beside the row when it is past the end", () => {
    const at = (i: number) => only(structuresOf(step([["nums", ref(1)], ["i", num(i)]], [array(1, num(4), num(5), num(6), num(7))]), [["nums", "i"]]), "array")[0];
    expect(at(2).slots.map((s) => s.marks)).toEqual([[], [], ["i"], []]);
    expect(at(2).past).toEqual([]);
    expect(at(9).slots.every((s) => s.marks.length === 0)).toBe(true);
    expect(at(9).past).toEqual(["i = 9"]);
  });
  it("draws a string that is indexed as its letters, and leaves the others as values", () => {
    const all = structuresOf(step([["s", str("abc")], ["t", str("xyz")], ["i", num(1)]]), [["s", "i"]]);
    expect(all).toHaveLength(1);
    expect(only(all, "array")[0]).toMatchObject({ names: ["s"], text: true, slots: [{ text: "a" }, { text: "b", marks: ["i"] }, { text: "c" }] });
  });
  it("draws rows of rows as a grid, with both indexes", () => {
    const grid = only(structuresOf(step([["grid", ref(1)], ["r", num(1)], ["c", num(0)]], [array(1, ref(2), ref(3)), array(2, num(1), num(2)), array(3, num(3), num(4))]), [["grid", "r"], ["grid[]", "c"]]), "grid")[0];
    expect(grid.rows.map((r) => [r.marks, r.slots.map((s) => s.text)])).toEqual([[[], ["1", "2"]], [["r"], ["3", "4"]]]);
    expect(grid.columns).toEqual([["c"], []]);
  });
  it("says how much of a big grid it leaves out, both ways", () => {
    const row = (id: number, more: number): TraceCell => ({ id, more, shape: "array", items: [num(1), num(2)] });
    const grid = only(structuresOf(step([["dp", ref(1)]], [{ id: 1, more: 5, shape: "array", items: [ref(2), ref(3)] }, row(2, 30), row(3, 0)]), []), "grid")[0];
    expect([grid.more, grid.moreColumns]).toEqual([5, 30]);
  });
  it("names one thing once when two variables hold it", () => {
    const all = structuresOf(step([["a", ref(1)], ["b", ref(1)]], [array(1, num(1))]), []);
    expect(all.map((s) => s.names)).toEqual([["a", "b"]]);
  });
  it("shows a half-reversed list as two chains", () => {
    const heap = [listNode(1, nil), listNode(2, ref(1)), listNode(3, ref(4)), listNode(4, nil)];
    const lists = only(structuresOf(step([["head", ref(1)], ["prev", ref(2)], ["node", ref(3)]], heap), []), "list");
    expect(lists.map((l) => [l.nodes.map((n) => n.text), l.end])).toEqual([[["2", "1"], "null"], [["3", "4"], "null"]]);
    expect(lists[0].nodes.map((n) => n.names)).toEqual([["prev"], ["head"]]);
  });
  it("says where a ring goes back to, and where two lists join", () => {
    const ringed = only(structuresOf(step([["head", ref(1)]], [listNode(1, ref(2)), listNode(2, ref(3)), listNode(3, ref(2))]), []), "list");
    expect(ringed.map((l) => [l.nodes.length, l.end])).toEqual([[3, "back to 2"]]);
    const joined = only(structuresOf(step([["a", ref(1)], ["b", ref(2)]], [listNode(1, ref(3)), listNode(2, ref(3)), listNode(3, nil)]), []), "list");
    expect(joined.map((l) => l.end)).toEqual(["null", "joins at 3"]);
  });
  it("places a tree by its in-order walk, and marks the calls still open", () => {
    const heap = [treeNode(4, ref(2), ref(6)), treeNode(2, ref(1)), treeNode(6), treeNode(1)];
    expect(layoutTree(heap, 4)).toEqual([{ id: 1, x: 0, y: 2 }, { id: 2, x: 1, y: 1 }, { id: 4, x: 2, y: 0 }, { id: 6, x: 3, y: 1 }]);
    const inside = step([], heap, { frames: [{ name: "walk", vars: [["node", ref(4)]] }, { name: "walk", vars: [["node", ref(2)]] }] });
    const tree = only(structuresOf(inside, []), "tree")[0];
    expect(tree.nodes.find((n) => n.id === 2)).toMatchObject({ names: ["node"], open: false });
    expect(tree.nodes.find((n) => n.id === 4)).toMatchObject({ names: [], open: true });
    expect(tree.edges).toContainEqual({ from: 4, to: 2 });
  });
  it("does not hang on links that make a loop in a tree", () => {
    expect(layoutTree([treeNode(1, ref(2)), treeNode(2, ref(1))], 1)).toHaveLength(2);
  });
  it("draws a copied graph apart from the first, each edge once", () => {
    const pair = (a: number, b: number): TraceCell[] => [a, b].flatMap((id): TraceCell[] => [{ id, more: 0, shape: "object", type: "GraphNode", fields: [["val", num(id % 10)], ["neighbors", ref(id + 100)]] }, array(id + 100, ref(id === a ? b : a))]);
    const graphs = only(structuresOf(step([["node", ref(1)], ["copy", ref(11)]], [...pair(1, 2), ...pair(11, 12)]), []), "graph");
    expect(graphs.map((g) => [g.nodes.length, g.edges.length])).toEqual([[2, 1], [2, 1]]);
  });
  it("draws what an object of the member's own holds, under its full name", () => {
    const heap: TraceCell[] = [{ id: 1, more: 0, shape: "object", type: "MinStack", fields: [["items", ref(2)], ["size", num(1)]] }, array(2, num(5))];
    const all = structuresOf(step([["this", ref(1)]], heap), []);
    expect(all.map((s) => [s.kind, s.names])).toEqual([["object", ["this"]], ["array", ["this.items"]]]);
  });
  it("shows only the innermost of the same function's calls", () => {
    const frames = [1, 2, 3].map((id) => ({ name: "sort", vars: [["part", ref(id)]] as [string, TraceValue][] }));
    const all = structuresOf(step([], [array(1, num(1)), array(2, num(2)), array(3, num(3))], { frames }), []);
    expect(all.map((s) => s.key)).toEqual(["c3"]);
  });
  it("writes nested values in one short line", () => {
    const heap = new Map([array(1, ref(2), num(3)), array(2, num(1), str("x"))].map((c) => [c.id, c]));
    expect(textOf(ref(1), heap)).toBe('[[1, "x"], 3]');
    expect(textOf(ref(1), new Map([[1, array(1, ...Array.from({ length: 60 }, (_, i) => num(i)))]])).length).toBeLessThanOrEqual(40);
  });
});

describe("what changed", () => {
  it("names the variable and the place, and nothing on the first step or in a new thing", () => {
    const a = step([["nums", ref(1)], ["i", num(0)]], [array(1, num(1), num(2))]);
    const b = step([["nums", ref(1)], ["i", num(1)], ["copy", ref(2)]], [array(1, num(9), num(2)), array(2, num(1))]);
    expect(changedSince(null, a).size).toBe(0);
    expect([...changedSince(a, b)].sort()).toEqual(["c1.0", "v0.copy", "v0.i"]);
    expect(only(structuresOf(b, [], changedSince(a, b)), "array")[0].slots.map((s) => s.changed)).toEqual([true, false]);
  });
});

describe("time and space over a walk", () => {
  const steps = ([[1, 1, 1], [2, 2, 2], [3, 5, 5], [2, 6, 5], [0, 9, 0]] as const).map(([line, n, cells]) => step([], [], { line, steps: n, cells }));
  it("charges each line for what ran between it and the next", () => {
    expect(lineTallies(steps, 4)).toEqual([{ line: 1, steps: 1 }, { line: 2, steps: 7 }, { line: 3, steps: 1 }]);
    expect(lineTallies(steps, 1)).toEqual([{ line: 1, steps: 1 }]);
    expect(lineTallies(steps, 0)).toEqual([]);
  });
  it("keeps the most memory seen so far", () => {
    expect([0, 1, 2, 4].map((i) => peakCells(steps, i))).toEqual([1, 2, 5, 5]);
  });
  it("says how fast an exponential grows per step of n", () => {
    expect(growthPerStep([{ n: 4, y: 16 }, { n: 8, y: 256 }, { n: 6, y: 64 }])).toBe(2);
    expect(growthPerStep([{ n: 4, y: 16 }])).toBeNull();
  });
});
