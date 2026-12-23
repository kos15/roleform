import { snake } from "@/lib/domain/drill";
import type { ProblemSignature, ResultFrom } from "@/lib/domain/problem-signature";

/**
 * F36 — the Python side: node classes and helpers that load before the
 * member's code, and `__call(args)` which loads after it. The same text runs in
 * Pyodide and in `pnpm check:drill`.
 */
const RUNTIME = String.raw`
import collections, heapq, math, bisect, itertools, functools, string
from collections import Counter, OrderedDict, defaultdict, deque
from functools import cache, cmp_to_key, lru_cache, reduce
from heapq import heapify, heappop, heappush, heappushpop, heapreplace, nlargest, nsmallest
from bisect import bisect_left, bisect_right, insort
from itertools import accumulate, combinations, permutations, product
from math import ceil, floor, gcd, inf, sqrt
from typing import Any, Dict, List, Optional, Set, Tuple

class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

class NextNode:
    def __init__(self, val=0, left=None, right=None, next=None):
        self.val = val
        self.left = left
        self.right = right
        self.next = next

class GraphNode:
    def __init__(self, val=0, neighbors=None):
        self.val = val
        self.neighbors = neighbors if neighbors is not None else []

class __Harness:
    LIMIT = 20000
    first = None
    ListNode, TreeNode, NextNode, GraphNode = ListNode, TreeNode, NextNode, GraphNode

    def start(self):
        self.first = None

    def make(self, v, kind):
        if kind == "ListNode":
            values = v if isinstance(v, list) else v["values"]
            nodes = [ListNode(x) for x in values]
            for a, b in zip(nodes, nodes[1:]):
                a.next = b
            head = nodes[0] if nodes else None
            if isinstance(v, dict) and "cycle" in v:
                nodes[-1].next = nodes[v["cycle"]]
            if isinstance(v, dict) and "joins" in v:
                tail = self.first[v["joins"]] if self.first else None
                if nodes:
                    nodes[-1].next = tail
                else:
                    head = tail
            elif self.first is None:
                self.first = nodes
            return head
        if kind in ("TreeNode", "NextNode"):
            if not v:
                return None
            Node = TreeNode if kind == "TreeNode" else NextNode
            root = Node(v[0])
            queue = [root]
            i = at = 0
            i = 1
            while i < len(v):
                parent = queue[at]
                at += 1
                if v[i] is not None:
                    parent.left = Node(v[i])
                    queue.append(parent.left)
                i += 1
                if i < len(v) and v[i] is not None:
                    parent.right = Node(v[i])
                    queue.append(parent.right)
                i += 1
            return root
        if kind == "GraphNode":
            nodes = [GraphNode(i + 1) for i in range(len(v))]
            for node, row in zip(nodes, v):
                node.neighbors = [nodes[k - 1] for k in row]
            return nodes[0] if nodes else None
        return v

    def reach(self, node):
        found = [node] if node else []
        seen = {id(n) for n in found}
        for n in found:
            for m in n.neighbors:
                if id(m) not in seen:
                    seen.add(id(m))
                    found.append(m)
        return found

    def read(self, v, kind, old=None):
        if kind == "ListNode":
            out = []
            while v:
                if len(out) >= self.LIMIT:
                    return "This list never ends: a node points back"
                out.append(v.val)
                v = v.next
            return out
        if kind == "TreeNode":
            out, queue = [], [v]
            for n in queue:
                if len(queue) > self.LIMIT:
                    return "This tree never ends: a node points back"
                out.append(n.val if n else None)
                if n:
                    queue.append(n.left)
                    queue.append(n.right)
            while out and out[-1] is None:
                out.pop()
            return out
        if kind == "NextNode":
            levels = []
            while v and len(levels) < 100:
                row, below = [], None
                while v and len(row) < self.LIMIT:
                    row.append(v.val)
                    below = below or v.left or v.right
                    v = v.next
                levels.append(row)
                v = below
            return levels
        if kind == "GraphNode":
            if not v:
                return []
            nodes = self.reach(v)
            before = {id(n) for n in old}
            if any(id(n) in before for n in nodes):
                return "This returns nodes of the original graph, not a copy"
            nodes.sort(key=lambda n: n.val)
            return [[m.val for m in n.neighbors] for n in nodes]
        if isinstance(v, (set, frozenset, tuple, deque)):
            return list(v)
        return v

__harness = __Harness()
`;

export function pythonSetup(sig: ProblemSignature): string {
  if (sig.kind !== "function" || !sig.oracle) return RUNTIME;
  const { name, param, python } = sig.oracle;
  return `${RUNTIME}
__secret = [0]
def ${snake(name)}(${snake(param)}):
    secret = __secret[0]
    ${python}
`;
}

/** Defines `__prepare(args)` → (given, invoke, finish) and `__call(args)`. Loads after the member's code. */
export function pythonDriver(sig: ProblemSignature, from: ResultFrom = "return"): string {
  const py = (v: unknown) => JSON.stringify(v);
  if (sig.kind === "class") {
    const returns = Object.fromEntries(sig.methods.map((m) => [m.name, m.returns]));
    const names = Object.fromEntries(sig.methods.map((m) => [m.name, snake(m.name)]));
    return `
def __prepare(args):
    init, calls = args
    returns, names = ${py(returns)}, ${py(names)}
    def invoke():
        made = ${sig.name}(*init)
        out = []
        for name, *rest in calls:
            r = getattr(made, names[name])(*rest)
            out.append(None if returns[name] == "void" else __harness.read(r, returns[name]))
        return out
    return [], invoke, lambda back: back
def __call(args):
    given, invoke, finish = __prepare(args)
    return finish(invoke())
`;
  }
  const answer =
    from === "return" ? `__harness.read(back, ${py(sig.returns)}, old)`
    : from === "first-arg" ? `__harness.read(given[0], types[0], old)`
    : "given[0][:back] if isinstance(back, int) else back";
  return `
def __prepare(args):
    types = ${py(sig.params.map((p) => p.type))}
    __harness.start()
    ${sig.oracle ? "__secret[0] = args[-1]" : "pass"}
    given = [__harness.make(a, t) for a, t in zip(args, types)]
    old = __harness.reach(given[0]) if types and types[0] == "GraphNode" else None
    return given, (lambda: ${snake(sig.name)}(*given)), (lambda back: ${answer})
def __call(args):
    given, invoke, finish = __prepare(args)
    return finish(invoke())
`;
}

/**
 * The whole program, one file. It reads the cases from `__stdin`, which whoever
 * runs it sets first, and prints one marked line per event (see `protocol.ts`).
 * The member's code is compiled under its own name, so a line number in an
 * error is a line of theirs.
 */
export function pythonProgram(sig: ProblemSignature, code: string, from: ResultFrom = "return"): Record<string, string> {
  return {
    "main.py": `${pythonSetup(sig)}
import json, traceback
MARK = "\\x1e"

def __told(e):
    line = e.lineno if isinstance(e, SyntaxError) else None
    for frame in traceback.extract_tb(e.__traceback__):
        if frame.filename == "solution.py":
            line = frame.lineno
    said = f"{type(e).__name__}: {e.msg if isinstance(e, SyntaxError) else e}".replace("\\n", " ")
    return f"Line {line}: {said}" if line else said

def __main():
    try:
        exec(compile(${JSON.stringify(code)}, "solution.py", "exec"), globals())
        exec(compile(${JSON.stringify(pythonDriver(sig, from))}, "driver.py", "exec"), globals())
    except BaseException as e:
        print(MARK + "L" + __told(e))
        return
    job = json.loads(__stdin)
    for i in range(job["from"], len(job["cases"])):
        print(f"{MARK}S{i}")
        try:
            line = MARK + "R" + json.dumps(__call(job["cases"][i]))
        except BaseException as e:
            line = MARK + "E" + __told(e)
        print(line)
    print(MARK + "D")

__main()
`,
  };
}
