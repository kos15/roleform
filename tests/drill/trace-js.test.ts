/** F36 — counting steps and memory in JavaScript: the numbers here are worked out by hand. */
import { describe, expect, it } from "vitest";
import { instrumentJs } from "@/lib/drill/trace/instrument-js";
import { measureJs, walkJs } from "@/lib/drill/trace/measure";
import type { Traced } from "@/lib/drill/trace/program";

const list = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const onNums: Traced = { signature: { kind: "function", name: "f", params: [{ name: "nums", type: "int[]" }], returns: "int" }, resultFrom: "return" };
const onN: Traced = { signature: { kind: "function", name: "f", params: [{ name: "n", type: "int" }], returns: "int" }, resultFrom: "return" };
const measure = (code: string, sizes = [8, 16, 32, 64, 128], judge = onNums) => measureJs(judge, code, sizes.map((n) => ({ n, args: [judge === onNums ? list(n) : n] })));

const SUM = ["function f(nums) {", "  let t = 0;", "  for (const x of nums)", "    t += x;", "  return t;", "}"].join("\n");

describe("counting", () => {
  it("a loop over n items is 2n + 3 steps and three cells", () => {
    const { points } = measure(SUM, [8, 16]);
    expect(points.map((p) => p.steps)).toEqual([19, 35]);
    expect(points.map((p) => p.peak)).toEqual([3, 3]); // the open call, t and x
    expect(points[0].lines).toEqual({ 2: 1, 3: 9, 4: 8, 5: 1 });
  });
  it("the same with an index, a while and a do", () => {
    const loops = [
      "function f(nums) { let t = 0; for (let i = 0; i < nums.length; i++) t += nums[i]; return t; }",
      "function f(nums) { let t = 0; while (t < nums.length) t++; return t; }",
      "function f(nums) { let t = 0; do t++; while (t < nums.length); return t; }",
    ];
    expect(loops.map((c) => measure(c, [8]).points[0].steps)).toEqual([19, 19, 18]);
  });
  it("copying is n and sorting is n log n", () => {
    const m = measure("function f(nums) { return [...nums].sort((a, b) => a - b); }");
    expect(m.points[0].steps).toBe(1 + 8 + 24);
    expect([m.time, m.space]).toEqual(["n log n", "n"]);
  });
  it("a hidden loop is still a loop", () => {
    expect(measure("function f(nums) { let c = 0; for (const x of nums) { if (nums.includes(x)) c++; } return c; }").time).toBe("n^2");
  });
  it("recursion costs its depth in memory, as a function or as an arrow", () => {
    for (const code of ["function f(n) { if (n === 0) return 0; return 1 + f(n - 1); }", "const f = (n) => n === 0 ? 0 : 1 + f(n - 1);", "function f(n) { const go = (i) => i === n ? 0 : 1 + go(i + 1); return go(0); }"]) {
      const m = measure(code, [8, 16, 32, 64, 128], onN);
      expect([m.time, m.space], code).toEqual(["n", "n"]);
    }
  });
  it("names the class of a halving, a pair loop and a call tree", () => {
    expect(measure("function f(n) { let c = 0; while (n > 1) { n = Math.floor(n / 2); c++; } return c; }", [8, 16, 32, 64, 128, 256], onN).time).toBe("log n");
    expect(measure("function f(n) { let c = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) c++; return c; }", [8, 16, 32, 64, 128], onN).time).toBe("n^2");
    const tree = measure("function f(n) { return n === 0 ? 1 : f(n - 1) + f(n - 1); }", [2, 4, 6, 8, 10, 12], onN);
    expect([tree.time, tree.space]).toEqual(["2^n", "n"]);
  });
  it("does not count what the caller passed in, but does count what is added to it", () => {
    expect(measure("function f(nums) { nums.reverse(); return nums[0]; }").space).toBe("1");
    expect(measure("function f(nums) { const n = nums.length; for (let i = 0; i < n; i++) nums.push(i); return 0; }").space).toBe("n");
  });
  it("sees memory that only lives inside one statement", () => {
    expect(measure("function f(nums) { return nums.map((x) => x + 1).filter((x) => x > 2).length; }").space).toBe("n");
  });
  it("names a call it can't price, and then claims nothing", () => {
    const m = measureJs(onNums, "function f(nums) { new Intl.Collator(); let t = 0; for (const x of nums) t += nums.toLocaleString().length; return t; }", list(5).map((n) => ({ n: n * 8, args: [list(n * 8)] })));
    expect(m.unknown).toContain("toLocaleString");
    expect([m.time, m.space]).toEqual([null, null]);
  });
});

describe("a walk", () => {
  it("shows the state before each line, and what came back", () => {
    const { steps, cut, error } = walkJs(onNums, SUM, [[4, 5]]);
    expect([cut, error]).toEqual([false, null]);
    expect(steps.map((s) => s.line)).toEqual([2, 3, 4, 3, 4, 3, 5, 0]);
    expect(steps[2].frames).toEqual([{ name: "f", vars: [["nums", { k: "ref", id: 1 }], ["t", { k: "num", v: "0" }], ["x", { k: "num", v: "4" }]] }]);
    expect(steps[2].heap).toEqual([{ id: 1, more: 0, shape: "array", items: [{ k: "num", v: "4" }, { k: "num", v: "5" }] }]);
    expect(steps.at(-1)!.frames).toEqual([{ name: "returned", vars: [["result", { k: "num", v: "9" }]] }]);
  });
  it("stops an endless loop at 2,000 steps, even one that catches everything", () => {
    for (const code of ["function f(nums) { while (true) {} }", "function f(nums) { for (;;) { try { nums[0]++; } catch (e) {} } }"]) {
      const t = walkJs(onNums, code, [[1]]);
      expect([t.steps.length, t.cut]).toEqual([2000, true]);
    }
  });
  it("says what was thrown, after showing how it got there", () => {
    const t = walkJs(onNums, "function f(nums) {\n  const x = null;\n  return x.y;\n}", [[1]]);
    expect(t.steps.map((s) => s.line)).toEqual([2, 3]);
    expect(t.error).toMatch(/^TypeError/);
  });
  it("shows objects, private fields, maps, sets and variables outside the function", () => {
    const code = "const seen = new Set([7]);\nclass Box { #inner = 3; constructor(v) { this.v = v; } grow() { this.v++; return new Map([[1, 'a']]); } }\nfunction f(nums) { const b = new Box(2); const m = b.grow(); return seen.size + b.v; }";
    const t = walkJs(onNums, code, [[1]]);
    expect(t.error).toBeNull();
    const last = t.steps.at(-2)!;
    expect(last.frames.map((f) => f.name)).toEqual(["outside the function", "f"]);
    expect(last.heap.map((c) => c.shape)).toEqual(["set", "array", "object", "map"]);
    expect(last.heap[2]).toMatchObject({ type: "Box", fields: [["v", { k: "num", v: "3" }], ["#inner", { k: "num", v: "3" }]] });
    expect(t.steps.some((s) => s.frames.at(-1)!.name === "new Box")).toBe(true);
  });
  it("walks a class through every call", () => {
    const judge: Traced = { signature: { kind: "class", name: "Pile", init: [], methods: [{ name: "add", params: [{ name: "x", type: "int" }], returns: "void" }, { name: "size", params: [], returns: "int" }] }, resultFrom: "return" };
    const t = walkJs(judge, "class Pile { constructor() { this.items = []; } add(x) { this.items.push(x); } size() { return this.items.length; } }", [[], [["add", 4], ["size"]]]);
    expect(t.steps.map((s) => s.frames[0].name)).toEqual(["new Pile", "add", "size", "returned"]);
  });
});

describe("rewriting", () => {
  const same = (code: string) => {
    const r = instrumentJs(code);
    expect(r.ok, code).toBe(true);
    if (r.ok) expect(() => new Function("__t", r.value.code), r.value.code).not.toThrow();
    return r.ok ? r.value : null;
  };
  it("keeps every line where it was", () => {
    const out = same(SUM)!;
    expect(out.code.split("\n").slice(0, 6)).toHaveLength(6);
    expect(out.code.split("\n")[3]).toContain("t += x");
  });
  it("keeps odd but legal code legal", () => {
    for (const code of [
      "function f(a) { outer: for (const x of a) { for (let i = 0; i < 3; i++) if (i === x) continue outer; else break outer } }",
      "function f(a) { if (a) return 1\n else if (a.b) return 2\n else { return 3 } }",
      "function f(a) { switch (a) { case 1: let z = 2; break; case 2: { a++ } default: return a } }",
      "const f = function (a) { for (let i = 0, j = 1; ; i++, j--) { if (i > j) break } }",
      "var f = (a, { b, c: [d] } = {}, ...rest) => ({ a, b, ...rest, m(x) { return x } })",
      "function f(a) {\n  let x\n  x = a\n  ;[x, a] = [a, x]\n  return a\n    .map((v) => v)\n    .filter(Boolean)\n}",
      "function f(a) { for (const k in a) if (a?.b?.(k)) delete a[k]; do a--; while (a > 0) }",
      "class A { static make() { return new A() } get x() { return this.y } #p = 1 }",
      "function P() { this.a = [] } P.prototype.push = function (x) { this.a.push(x) }",
      "function f(s) { return `${s.split('').map((c) => `${c}!`).join('')}` }",
    ]) same(code);
  });
  it("finds which index moves over which array", () => {
    expect(same("function f(g, s, i, j) { return g[i][j] + s.charAt(i) + g[i + 1] }")!.pointers).toEqual([["g[]", "j"], ["g", "i"], ["s", "i"]]);
  });
  it("says so when it can't follow something, or can't read it", () => {
    for (const [code, why] of [["function* f() { yield 1 }", /generators/], ["async function f() { await 1 }", /async/], ["function f( {", /line 1/]] as const) {
      const r = instrumentJs(code);
      expect(r.ok ? "" : r.error.message).toMatch(why);
    }
  });
});

/** What the member's own code returns, and what its traced copy says it did. */
const both = (code: string, args: unknown[] = [[3, 1, 2]]) => {
  const own = new Function(`${code}\nreturn f;`)()(...structuredClone(args));
  const walk = walkJs(onNums, code, args);
  const shown = (v: { k: string; v?: string; id?: number }, at = walk.steps.at(-1)!): unknown => {
    if (v.k !== "ref") return v.v;
    const cell = at.heap.find((c) => c.id === v.id)!;
    return cell.shape === "array" ? cell.items.map((x) => shown(x)) : cell.shape;
  };
  const text = (v: unknown): unknown => (Array.isArray(v) ? v.map(text) : String(v));
  return { own: text(own), traced: walk.error ?? shown(walk.steps.at(-1)!.frames[0].vars[0][1]) };
};

describe("the traced copy does what the original does", () => {
  it.each([
    ["a name declared again in a loop's body", "function f(nums) { let x = 1; let t = 0; for (const n of nums) { let x = n * 2; t += x; } return t + x; }"],
    ["the same loop variable twice", "function f(nums) { let t = 0; for (const x of nums) { for (const x of [t, 1]) { t += x; } t += x; } return t; }"],
    ["a loop over what its own name used to hold", "function f(nums) { let t = 0; const xs = nums; for (const n of xs) { const xs = [n]; for (const y of xs) t += y; } return t; }"],
    ["a while body that declares an outer name", "function f(nums) { let x = 0; while (true) { const x = 5; if (x > 1) break; } return x; }"],
    ["a block and a case of their own", "function f(nums) { const a = 1; { const a = 2; nums.push(a); } switch (nums.length) { case 4: const a = 9; nums.push(a); break; default: nums.push(0); } return nums; }"],
    ["a name declared again inside try and catch", "function f(nums) { let e = 1; try { let e = 2; throw e; } catch (e) { const z = e; { let z = 8; nums.push(z); } nums.push(z); } return nums; }"],
    ["swapping two items", "function f(nums) { let i = 0, j = 2; [nums[i], nums[j]] = [nums[j], nums[i]]; return nums; }"],
    ["swapping in a loop's header, and in a function of one line", "function f(nums) { const swap = (i, j) => [nums[i], nums[j]] = [nums[j], nums[i]]; swap(0, 1); for (let i = 0, j = 2; i < j; [nums[i], nums[j]] = [nums[j], nums[i]], i++, j--); return nums; }"],
    ["swapping straight after an if", "function f(nums) { for (let i = 0; i < 2; i++) for (let j = 0; j < 2 - i; j++) if (nums[j] > nums[j + 1]) [nums[j], nums[j + 1]] = [nums[j + 1], nums[j]]; return nums; }"],
    ["swapping straight after a for, a while and an else if", "function f(nums) { const m = [[1, 2], [3, 4]]; for (let i = 0; i < 2; i++) for (let j = i; j < 2; j++)\n [m[i][j], m[j][i]] = [m[j][i], m[i][j]]; let k = 0; if (k) k++; else if (nums.length > (1 + 1)) [nums[0], nums[1]] = [nums[1], nums[0]]; let cur = { v: 1, next: { v: 2, next: null } }, prev = null; while (cur) [cur.next, prev, cur] = [prev, cur, cur.next]; return [m[0][1], nums[0], prev.v]; }"],
    ["swapping in a file with an emoji", "// \u{1F389}\nfunction f(nums) { [nums[0], nums[1]] = [nums[1], nums[0]]; return nums; }"],
    ["a getter that counts", "function f(nums) { let c = 0; const o = { get next() { return ++c; } }; o.next; nums.push(1); nums.push(2); return o.next; }"],
    ["swapping fields, with the rest", "function f(nums) { const o = { a: 1, b: [] }; [o.a, ...o.b] = nums; return [o.a, ...o.b]; }"],
    ["an array that only looks like a swap", "function f(nums) { const s = '[a] = [b]'; // [a[0]] = 1\n const [a, b] = nums; nums[a - 1] = b; return nums[a - 1] == b ? [s.length, a] : []; }"],
    ["a call to a method that may be missing", "function f(nums) { const o = {}; return [String(o.go?.()), String(o.a?.b.c()), o.go?.(1) ?? 7]; }"],
    ["a chain that stops early", "function f(nums) { let o; const p = { a: () => ({ b: [1, 2] }) }; return [String(o?.x().y()), String(o?.x().y), String(o?.[nums.at(0)].z(nums.at(1))), p?.a().b.at(-1), p.a?.().b.slice(1).length, nums.at(9)?.toFixed(1) ?? 5]; }"],
    ["a getter with a body", "function f(nums) { const o = { get last() { const n = nums.length; return nums[n - 1]; } }; return o.last; }"],
    ["a loop over the rest", "function f(nums) { const [h, ...t] = nums; let s = h; for (const [a, ...b] of [t]) s += a + b.length; return s; }"],
    ["arguments taken as a list", "function f(nums) { const all = (...xs) => xs.length; const first = ([h, ...t]) => t.length ? first(t) : h; return [all(1, 2), first(nums)]; }"],
  ])("%s", (_, code) => {
    const { own, traced } = both(code);
    expect(traced).toEqual(own);
  });
});

describe("work that is easy to miss", () => {
  const grew = (code: string) => { const m = measure(code); return m.time ?? `unknown: ${m.unknown.join(", ")}`; };
  it("counts what a spread or a rest copies", () => {
    expect(grew("function f(nums) { let a = {}; for (const x of nums) a = { ...a, [x]: 1 }; return a; }")).toBe("n^2");
    expect(grew("const f = ([h, ...t]) => h === undefined ? 0 : h + f(t);")).toBe("n^2");
    expect(grew("function f(nums) { const [h, ...t] = nums; return t.length === 0 ? h : f(t); }")).toBe("n^2");
    expect(grew("function f(nums) { let t = 0; for (const [a, ...b] of [nums, nums]) t += b.length; return t; }")).toBe("n");
  });
  it("counts an array turned into text", () => {
    const seen = (how: string) => `function f(nums) { const seen = new Set(); for (const x of nums) seen.add(${how}); return seen.size; }`;
    for (const how of ["nums.toString()", "String(nums)", "`${nums}`"]) expect(grew(seen(how)), how).toBe("n^2");
    expect(grew(seen("`${x},${x}`"))).toBe("n");
  });
  it("names a built-in that is called in a roundabout way", () => {
    expect(grew("function f(nums) { return Array.prototype.slice.call(nums).length; }")).toBe("unknown: slice.call");
    expect(grew("function f(nums) { const has = nums.includes.bind(nums); let t = 0; for (const x of nums) if (has(x)) t++; return t; }")).toBe("unknown: includes.bind");
    expect(grew("function f(nums) { let t = 0; for (const x of nums) if (Object.prototype.hasOwnProperty.call(nums, x)) t++; return t; }")).toBe("n");
    expect(grew("function f(nums) { return Math.max.apply(null, nums); }")).toBe("n");
  });
  it("leaves the outer function's memory alone when an object has methods", () => {
    const m = measure("function f(nums) { const o = { n: 1, up() { return this.n; } }; return o.up(); }", [8]);
    expect(m.points[0].peak).toBeLessThan(10);
  });
});
