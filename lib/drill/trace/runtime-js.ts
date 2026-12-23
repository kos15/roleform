import type { ResultFrom } from "@/lib/domain/problem-signature";
import { flatCosts, JS_COSTS } from "./costs";
import { MAX_CELLS, MAX_ITEMS, MAX_WALK_BYTES, MAX_WALK_STEPS } from "./limits";

/**
 * F36 — the counter inside a traced JavaScript program.
 *
 * `instrument` puts a call to `__t` at every statement, loop check and library
 * call; this keeps the count, the open calls and the memory they can reach. In
 * a walk it prints the whole state at each step; in a growth run it only keeps
 * totals, and after the first 200 steps recounts memory once the steps since
 * last time pass a sixteenth of that count, so a big run stays linear and the
 * peak is within about 6%.
 */
const RUNTIME = String.raw`
const __job = JSON.parse(stdin), MODE = __job.mode;
const __t = (() => {
  const CUT = { cut: true }, MARK = "\u001e";
  // looking: reading the member's values, where a getter's own steps are not theirs.
  let live = false, stopped = false, looking = false, steps = 0, peak = 0, cells = 0, work = 0, countedAt = 0, printed = 0;
  let globals = () => [], given = new Map(), givenText = new Set();
  const frames = [], lines = Object.create(null), unknown = new Set(), ids = new WeakMap();
  let nextId = 0;
  const say = (kind, value) => { const s = MARK + kind + (typeof value === "string" ? value : JSON.stringify(value)); printed += s.length; print(s); };

  const isList = (v) => Array.isArray(v) || ArrayBuffer.isView(v);
  const sizeOf = (v) => typeof v === "string" || isList(v) ? v.length : v instanceof Map || v instanceof Set ? v.size : 0;
  const fieldsOf = (o) => { const own = Object.entries(Object.getOwnPropertyDescriptors(o)).filter(([, d]) => d.enumerable && !d.get && !d.set).map(([k, d]) => [k, d.value]); return typeof o.__fields === "function" ? own.concat(o.__fields()) : own; };
  const top = () => frames[frames.length - 1];
  const charge = (k) => { if (!live || looking || !k) return; steps += k; const l = frames.length ? top().line : 0; lines[l] = (lines[l] || 0) + k; };
  // Something new, beside all there is now. Only a big one is worth a fresh count.
  const hold = (k) => { if (!live || looking || !k) return; if (steps !== countedAt && k * 16 >= work) recount(); if (cells + k > peak) peak = cells + k; };

  /** Every object a root can reach, once, with the cells it takes beyond what the caller passed in. */
  const measure = (roots) => {
    const seen = new Set(), text = new Set(), queue = [];
    let total = 0, seenItems = 0;
    const look = (v) => {
      if (typeof v === "string") { if (v.length > 1 && !givenText.has(v) && !text.has(v)) { text.add(v); total += v.length; } }
      else if (v !== null && typeof v === "object" && !seen.has(v)) { seen.add(v); queue.push(v); }
    };
    roots.forEach(look);
    for (let i = 0; i < queue.length; i++) {
      const o = queue[i];
      let size;
      if (isList(o)) { size = o.length; if (Array.isArray(o)) for (let j = 0; j < o.length; j++) look(o[j]); }
      else if (o instanceof Map) { size = 2 * o.size; for (const [k, v] of o) { look(k); look(v); } }
      else if (o instanceof Set) { size = o.size; for (const v of o) look(v); }
      else { const f = fieldsOf(o); size = f.length; for (const [, v] of f) look(v); }
      seenItems += size + 1;
      const before = given.get(o);
      total += before === undefined ? size + 1 : Math.max(0, size - before);
    }
    return { total, work: seenItems };
  };
  const variables = () => {
    const roots = []; let count = 0;
    for (const [, v] of globals()) if (typeof v !== "function") { roots.push(v); count++; }
    frames.forEach((f, i) => {
      count++;
      for (const [name, v] of f.vars()) { if (typeof v === "function") continue; roots.push(v); if (name !== "this" && !(i === 0 && f.given.has(name))) count++; }
      for (const v of f.held) roots.push(v);
    });
    return { roots, count };
  };
  const quietly = (f) => { const before = looking; looking = true; try { return f(); } finally { looking = before; } };
  const recount = (extra = []) => {
    const { roots, count } = variables();
    roots.push(...extra);
    const m = quietly(() => measure(roots));
    cells = count + m.total; work = m.work + count; countedAt = steps;
    if (cells > peak) peak = cells;
  };

  const value = (v) => {
    if (v === null || v === undefined) return { k: "nil", v: String(v) };
    if (typeof v === "string") return { k: "str", v: v.length > 80 ? v.slice(0, 79) + "…" : v };
    if (typeof v === "boolean") return { k: "bool", v: String(v) };
    if (typeof v === "object") { if (!ids.has(v)) ids.set(v, ++nextId); return { k: "ref", id: ids.get(v) }; }
    return typeof v === "function" ? { k: "str", v: "function" } : { k: "num", v: String(v) };
  };
  const draw = (stack) => quietly(() => {
    const heap = [], seen = new Set(), queue = [];
    const look = (v) => { if (v !== null && typeof v === "object" && !seen.has(v)) { seen.add(v); queue.push(v); } return value(v); };
    const shown = stack.map((f) => ({ name: f.name, vars: f.vars.filter(([, v]) => typeof v !== "function").map(([k, v]) => [k, look(v)]) }));
    for (let i = 0; i < queue.length && i < ${MAX_CELLS}; i++) {
      const o = queue[i], id = ids.get(o);
      const cut = (all) => ({ id, more: Math.max(0, all.length - ${MAX_ITEMS}) });
      if (isList(o)) heap.push({ ...cut(o), shape: "array", items: Array.from(o.slice(0, ${MAX_ITEMS}), look) });
      else if (o instanceof Set) { const all = [...o]; heap.push({ ...cut(all), shape: "set", items: all.slice(0, ${MAX_ITEMS}).map(look) }); }
      else if (o instanceof Map) { const all = [...o]; heap.push({ ...cut(all), shape: "map", entries: all.slice(0, ${MAX_ITEMS}).map(([k, v]) => [look(k), look(v)]) }); }
      else { const all = fieldsOf(o); heap.push({ ...cut(all), shape: "object", type: (o.constructor && o.constructor.name) || "Object", fields: all.slice(0, ${MAX_ITEMS}).map(([k, v]) => [String(k), look(v)]) }); }
    }
    return [shown, heap];
  });
  const stackNow = () => {
    const g = globals().filter(([, v]) => typeof v !== "function");
    return (g.length ? [{ name: "outside the function", vars: g }] : []).concat(frames.map((f) => ({ name: f.name, vars: f.vars() })));
  };

  const at = (line, vars) => {
    if (looking) return true;
    if (stopped) throw CUT;
    if (!live || !frames.length) return true;
    const f = top();
    f.line = line; f.vars = vars;
    steps++;
    lines[line] = (lines[line] || 0) + 1;
    if (MODE === "walk") {
      recount();
      say("T", [line, steps, cells, ...draw(stackNow())]);
      if (++walked >= ${MAX_WALK_STEPS} || printed > ${MAX_WALK_BYTES}) { stopped = true; say("X", ""); throw CUT; }
    } else if (steps < 200 || steps - countedAt >= work / 16) recount();
    return true;
  };
  let walked = 0;

  const enter = (name, line, vars) => {
    const f = { name, line, vars, given: new Set(), held: [] };
    if (live && !frames.length) {
      // Whatever the caller hands to the outermost call is the input.
      const passed = vars().filter(([k]) => k !== "this");
      given = new Map(); givenText = new Set();
      const queue = passed.map(([, v]) => v);
      for (let i = 0; i < queue.length; i++) {
        const v = queue[i];
        if (typeof v === "string") givenText.add(v);
        if (v === null || typeof v !== "object" || given.has(v)) continue;
        const f = isList(v) ? null : v instanceof Map ? [...v].flat() : v instanceof Set ? [...v] : fieldsOf(v).map((x) => x[1]);
        given.set(v, f ? (v instanceof Map ? 2 * v.size : f.length) : v.length);
        for (const x of f || v) if (typeof x === "string" || typeof x === "object") queue.push(x);
      }
      f.given = new Set(passed.map(([k]) => k));
    }
    frames.push(f);
  };
  const leave = () => { frames.pop(); };

  const GLOBALS = new Map([[Object, "the Object global"], [Array, "the Array global"], [String, "the String global"], [Map, "the Map global"], [JSON, "the JSON global"]]);
  const kindOf = (r) => {
    if (GLOBALS.has(r)) return GLOBALS.get(r);
    if (isList(r)) return "Array";
    if (r instanceof Map) return "Map";
    if (r instanceof Set) return "Set";
    if (r instanceof RegExp) return "RegExp";
    if (typeof r === "object" || typeof r === "function") return typeof r === "function" ? "Function" : typeof r.next === "function" && typeof r[Symbol.iterator] === "function" ? "Iterator" : "Object";
    return { string: "String", number: "Number", bigint: "BigInt", boolean: "Boolean" }[typeof r] || "Object";
  };
  const CONSTANT = new Set([Object.prototype.hasOwnProperty, Object.prototype.toString]);
  // A built-in reached through call, apply or bind: its cost depends on what it ends up walking.
  const roundabout = (f, name) => {
    if (name === "apply" && (f === Math.max || f === Math.min)) return (self, a) => { charge(sizeOf(a)); return f.apply(self, a); };
    if (isNative(f) && !CONSTANT.has(f)) unknown.add(f.name + "." + name);
    return (...a) => f[name](...a);
  };
  const isNative = (f) => /\[native code\]/.test(Function.prototype.toString.call(f));
  const makes = (v) => { const k = typeof v === "object" && v !== null && !sizeOf(v) ? Object.keys(v).length : sizeOf(v); charge(k); hold(k); return v; };
  const method = (r, name, optional) => {
    if (optional & 1 && (r === null || r === undefined)) return () => undefined;
    const f = r[name];
    if (optional & 2 && (f === null || f === undefined)) return undefined;
    if (typeof r === "function" && /^(call|apply|bind)$/.test(name) && f === Function.prototype[name]) return roundabout(r, name);
    const cost = COST[kindOf(r) + "." + name];
    if (typeof f !== "function") { unknown.add(name); throw new TypeError(name + " is not a function"); }
    if (cost === undefined || !isNative(f)) { if (isNative(f)) unknown.add(name); return (...a) => f.apply(r, a); }
    if (cost === "0") return (...a) => f.apply(r, a);
    return (...a) => {
      const n = sizeOf(r);
      if (cost === "n" || cost === "build") charge(n);
      else if (cost === "sort") charge(n * Math.ceil(Math.log2(Math.max(1, n))));
      else if (cost === "arg") charge(sizeOf(a[0]));
      const out = f.apply(r, a);
      if (cost === "made") makes(out);
      else if (cost === "build" || (cost === "sort" && out !== r)) hold(sizeOf(out));
      return out;
    };
  };

  return {
    at, on: at, in: enter, out: leave, m: method, made: makes,
    globals: (f) => { globals = f; },
    fn: (name, line, vars, body) => { enter(name, line, vars); try { at(line, vars); return body(); } finally { leave(); } },
    *each(line, vars, items) {
      const f = top();
      if (f) f.held.push(items);
      try { for (const x of items) { at(line, vars); yield x; } at(line, vars); }
      finally { if (f) f.held.splice(f.held.indexOf(items), 1); }
    },
    // An array becomes text item by item.
    str: (v) => { if (isList(v)) charge(v.length); return v; },
    keys: (o) => { const out = []; for (const k in o) out.push(k); return out; },
    sp: (v) => {
      if (v === null || v === undefined) return v;
      const items = typeof v === "string" || typeof v !== "object" || isList(v) || v instanceof Map || v instanceof Set || typeof v[Symbol.iterator] !== "function" ? v : [...v];
      makes(items);
      return items;
    },
    run: (invoke, result) => {
      let back, failed = null;
      live = true;
      try { back = invoke(); } catch (e) { if (e !== CUT) failed = e instanceof Error ? e.name + ": " + e.message : String(e); }
      frames.length = 0;
      if (stopped) return;
      if (failed !== null) return say("E", failed.replace(/\n/g, " ").slice(0, 300));
      const vars = result(back);
      if (MODE === "walk") {
        const m = measure(vars.map((v) => v[1]));
        say("T", [0, steps, m.total, ...draw([{ name: "returned", vars }])]);
      } else {
        globals = () => [];
        recount(vars.map((v) => v[1]));
        say("U", [...unknown]);
        say("G", [steps, peak, lines]);
      }
    },
  };
})();`;

export const jsRuntime = (): string => `const COST = ${JSON.stringify(flatCosts(JS_COSTS))};${RUNTIME}`;

/** Runs the one case on stdin. What it shows at the end is what the judge would look at. */
export function jsMain(from: ResultFrom, firstParam: string, isClass: boolean): string {
  const result =
    isClass ? `[["results", back]]`
    : from === "return" ? `[["result", back]]`
    : from === "first-arg" ? `[[${JSON.stringify(firstParam)}, p.given[0]]]`
    : `[["result", back], [${JSON.stringify(firstParam)}, p.given[0]]]`;
  return `{ const { from, cases } = JSON.parse(stdin); const p = __prepare(cases[from]); __t.run(p.invoke, (back) => ${result}); }`;
}
