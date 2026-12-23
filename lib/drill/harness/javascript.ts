import { nodeTypesOf, type ProblemSignature, type ResultFrom } from "@/lib/domain/problem-signature";

/**
 * F36 — everything a JavaScript answer needs around it: the node classes, a
 * builder from JSON, a reader back to JSON, and `__call(args)`.
 *
 * Runs before the member's code, in the server's sandbox and in the browser's
 * tracer. Classes are set on `globalThis`, so pasting your own `class ListNode`
 * replaces ours instead of failing to load.
 */
const RUNTIME = String.raw`(() => {
  const LIMIT = 20000;
  globalThis.ListNode = function ListNode(val, next) { this.val = val === undefined ? 0 : val; this.next = next === undefined ? null : next; };
  globalThis.TreeNode = function TreeNode(val, left, right) { this.val = val === undefined ? 0 : val; this.left = left === undefined ? null : left; this.right = right === undefined ? null : right; };
  globalThis.NextNode = function NextNode(val, left, right, next) { this.val = val === undefined ? 0 : val; this.left = left || null; this.right = right || null; this.next = next || null; };
  globalThis.GraphNode = function GraphNode(val, neighbors) { this.val = val === undefined ? 0 : val; this.neighbors = neighbors || []; };
  let first = null;
  const list = (v) => {
    if (v === null) return null;
    const values = Array.isArray(v) ? v : v.values;
    const nodes = values.map((x) => new globalThis.ListNode(x, null));
    nodes.forEach((n, i) => { n.next = nodes[i + 1] || null; });
    let head = nodes[0] || null;
    const last = nodes[nodes.length - 1];
    if (v.cycle !== undefined) last.next = nodes[v.cycle];
    if (v.joins !== undefined) {
      const tail = first ? first[v.joins] : null;
      if (last) last.next = tail; else head = tail;
    } else if (!first) first = nodes;
    return head;
  };
  const tree = (v, Node) => {
    if (!v || v.length === 0) return null;
    const root = new Node(v[0]);
    const queue = [root];
    for (let i = 1, at = 0; i < v.length; at++) {
      const parent = queue[at];
      if (v[i] !== null && v[i] !== undefined) queue.push(parent.left = new Node(v[i]));
      i++;
      if (i < v.length && v[i] !== null) queue.push(parent.right = new Node(v[i]));
      i++;
    }
    return root;
  };
  const graph = (v) => {
    const nodes = v.map((_, i) => new globalThis.GraphNode(i + 1, []));
    v.forEach((row, i) => row.forEach((k) => nodes[i].neighbors.push(nodes[k - 1])));
    return nodes[0] || null;
  };
  const make = (v, type) =>
    type === "ListNode" ? list(v) : type === "TreeNode" ? tree(v, globalThis.TreeNode) : type === "NextNode" ? tree(v, globalThis.NextNode) : type === "GraphNode" ? graph(v) : v;
  const reach = (node) => {
    const seen = new Set(node ? [node] : []);
    for (const n of seen) for (const m of n.neighbors) seen.add(m);
    return seen;
  };
  const read = (v, type, original) => {
    if (v === undefined) return null;
    if (type === "ListNode") {
      const out = [];
      for (let n = v; n; n = n.next) { if (out.length >= LIMIT) return "This list never ends: a node points back"; out.push(n.val); }
      return out;
    }
    if (type === "TreeNode") {
      const out = [], queue = [v];
      for (let i = 0; i < queue.length; i++) {
        if (queue.length > LIMIT) return "This tree never ends: a node points back";
        const n = queue[i];
        out.push(n ? n.val : null);
        if (n) queue.push(n.left, n.right);
      }
      while (out.length && out[out.length - 1] === null) out.pop();
      return out;
    }
    if (type === "NextNode") {
      const levels = [];
      for (let start = v; start && levels.length < 100;) {
        const row = []; let below = null;
        for (let n = start; n && row.length < LIMIT; n = n.next) { row.push(n.val); below = below || n.left || n.right; }
        levels.push(row); start = below;
      }
      return levels;
    }
    if (type === "GraphNode") {
      if (!v) return [];
      const old = original, nodes = [...reach(v)];
      if (nodes.some((n) => old.has(n))) return "This returns nodes of the original graph, not a copy";
      nodes.sort((a, b) => a.val - b.val);
      return nodes.map((n) => n.neighbors.map((m) => m.val));
    }
    return v;
  };
  globalThis.__harness = { make, read, reach, start: () => { first = null; } };
})();`;

export function javascriptSetup(sig: ProblemSignature, from: ResultFrom = "return"): string {
  return `${RUNTIME}\n${sig.kind === "class" ? classCall(sig) : functionCall(sig, from)}`;
}

function functionCall(sig: Extract<ProblemSignature, { kind: "function" }>, from: ResultFrom): string {
  const types = JSON.stringify(sig.params.map((p) => p.type));
  const oracle = sig.oracle
    ? `let __secret = 0; globalThis.${sig.oracle.name} = (${sig.oracle.param}) => { const secret = __secret; ${sig.oracle.body} };`
    : "";
  const answer =
    from === "return" ? `h.read(back, ${JSON.stringify(sig.returns)}, old)`
    : from === "first-arg" ? `h.read(given[0], types[0], old)`
    : `Number.isInteger(back) ? given[0].slice(0, back) : back === undefined ? null : back`;
  // __prepare and __finish are apart so the tracer can measure the call alone.
  return `${oracle}
globalThis.__prepare = (args) => {
  const h = __harness, types = ${types};
  h.start();
  ${sig.oracle ? "__secret = args[args.length - 1];" : ""}
  const given = types.map((t, i) => h.make(args[i], t));
  const old = types[0] === "GraphNode" ? h.reach(given[0]) : null;
  return { given, invoke: () => ${sig.name}(...given), finish: (back) => ${answer} };
};
globalThis.__call = (args) => { const p = __prepare(args); return p.finish(p.invoke()); };`;
}

function classCall(sig: Extract<ProblemSignature, { kind: "class" }>): string {
  const returns = JSON.stringify(Object.fromEntries(sig.methods.map((m) => [m.name, m.returns])));
  return `globalThis.__prepare = ([init, calls]) => {
  const returns = ${returns};
  return {
    given: [],
    invoke: () => { const made = new ${sig.name}(...init); return calls.map(([name, ...args]) => { const r = made[name](...args); return returns[name] === "void" ? null : __harness.read(r, returns[name]); }); },
    finish: (back) => back,
  };
};
globalThis.__call = (args) => { const p = __prepare(args); return p.finish(p.invoke()); };`;
}

export const usesNodes = (sig: ProblemSignature): boolean => nodeTypesOf(sig).length > 0;
