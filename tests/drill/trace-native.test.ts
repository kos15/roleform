import { spawnSync } from "node:child_process";
import { describe, expect, it, vi } from "vitest";
import type { CodeLanguage } from "@/lib/domain/drill";
import type { ProblemSignature } from "@/lib/domain/problem-signature";
import { growthReport, readGrowth, readTrace, type GrowthPoint, type Trace, type TraceValue } from "@/lib/domain/trace";
import { walkJs } from "@/lib/drill/trace/measure";
import { traceInput, traceProgram, type Traced } from "@/lib/drill/trace/program";
import { withNative, type NativeLanguage } from "@/scripts/catalog/native";

/**
 * F36 — the four tracers count alike. These build with the tools on this
 * machine, so each language is skipped where its compiler is missing; the
 * JavaScript half of every comparison always runs.
 */

// Each test waits for a compiler or two, which on a busy machine is more than the usual 5 s.
vi.setConfig({ testTimeout: 60_000 });

const has = (command: string) => spawnSync(command, ["--version"]).status === 0;
const HAVE: Record<NativeLanguage, boolean> = { python: has("python3"), java: has("javac"), cpp: has("g++") };

const judge = (name: string, params: [string, string][], returns: string): Traced => ({
  signature: { kind: "function", name, params: params.map(([n, type]) => ({ name: n, type })), returns } as ProblemSignature,
  resultFrom: "return",
});
const SUM = judge("sum", [["nums", "int[]"]], "int");

async function trace(language: NativeLanguage, on: Traced, code: string, args: unknown[]) {
  const made = traceProgram(language, on, code);
  if (!made.ok) throw new Error(made.error.message);
  return withNative(
    language,
    made.value,
    async (run) => {
      const walk = readTrace((await run(traceInput(args, "walk"))).stdout);
      const { point, unknown } = readGrowth((await run(traceInput(args, "growth"))).stdout, 0);
      return { walk, point, unknown };
    },
    (e) => {
      throw new Error(e);
    },
  );
}

const refuses = (language: CodeLanguage, code: string) => {
  const made = traceProgram(language, SUM, code);
  return made.ok ? null : made.error.message;
};
/** What a value looks like, with what it points to in its place. */
function plain(t: Trace, at: number, v: TraceValue): unknown {
  if (v.k !== "ref") return v.v;
  const cell = t.steps[at].heap.find((c) => c.id === v.id)!;
  if (cell.shape === "map") return cell.entries.map(([k, x]) => [plain(t, at, k), plain(t, at, x)]);
  if (cell.shape === "object") return Object.fromEntries(cell.fields.map(([k, x]) => [k, plain(t, at, x)]));
  return cell.items.map((x) => plain(t, at, x));
}
const last = (t: Trace) => plain(t, t.steps.length - 1, t.steps.at(-1)!.frames[0].vars[0][1]);

const SUMS: Record<NativeLanguage, string> = {
  python: "def sum(nums):\n    total = 0\n    for x in nums:\n        total += x\n    return total\n",
  java: "class Solution {\n  int sum(int[] nums) {\n    int total = 0;\n    for (int i = 0; i < nums.length; i++) {\n      total += nums[i];\n    }\n    return total;\n  }\n}",
  cpp: "class Solution {\npublic:\n  int sum(vector<int>& nums) {\n    int total = 0;\n    for (int i = 0; i < (int)nums.size(); i++) {\n      total += nums[i];\n    }\n    return total;\n  }\n};",
};

describe.each(["python", "java", "cpp"] as const)("the %s tracer", (language) => {
  it.skipIf(!HAVE[language])("counts a loop the way JavaScript's does", async () => {
    const js = walkJs(SUM, "function sum(nums) {\n  let total = 0;\n  for (let i = 0; i < nums.length; i++) {\n    total += nums[i];\n  }\n  return total;\n}", [[4, 5, 6, 7, 8, 9, 1, 2]]);
    const { walk, point, unknown } = await trace(language, SUM, SUMS[language], [[4, 5, 6, 7, 8, 9, 1, 2]]);
    expect(js.steps.at(-1)!.steps).toBe(19);
    expect({ steps: point!.steps, peak: point!.peak, unknown }).toEqual({ steps: 19, peak: 3, unknown: [] });
    expect(walk.steps.map((s) => s.steps)).toEqual(js.steps.map((s) => s.steps));
    expect(last(walk)).toBe("42");
  });

  it.skipIf(!HAVE[language])("shows structures, and gives a pointer its target", async () => {
    const on = judge("pick", [["head", "ListNode"]], "int[]");
    const code: Record<NativeLanguage, string> = {
      python: "def pick(head):\n    seen = {}\n    at = head\n    while at:\n        seen[at.val] = at\n        at = at.next\n    return list(seen)\n",
      java: "class Solution {\n  int[] pick(ListNode head) {\n    Map<Integer, ListNode> seen = new LinkedHashMap<>();\n    ListNode at = head;\n    while (at != null) {\n      seen.put(at.val, at);\n      at = at.next;\n    }\n    int[] out = new int[seen.size()];\n    int i = 0;\n    for (int k : seen.keySet()) out[i++] = k;\n    return out;\n  }\n}",
      cpp: "class Solution {\npublic:\n  vector<int> pick(ListNode* head) {\n    map<int, ListNode*> seen;\n    ListNode* at;\n    at = head;\n    while (at) {\n      seen[at->val] = at;\n      at = at->next;\n    }\n    vector<int> out;\n    for (auto& [k, v] : seen) out.push_back(k);\n    return out;\n  }\n};",
    };
    const { walk, unknown } = await trace(language, on, code[language], [[1, 2, 3]]);
    expect(unknown).toEqual([]);
    expect(last(walk)).toEqual(["1", "2", "3"]);
    const filled = walk.steps.findIndex((s) => s.frames.at(-1)!.vars.some(([n, v]) => n === "seen" && v.k === "ref" && (s.heap.find((c) => c.id === v.id) as { entries: unknown[] }).entries.length === 3));
    const seen = walk.steps[filled].frames.at(-1)!.vars.find(([n]) => n === "seen")![1];
    const nil = language === "python" ? "None" : language === "java" ? "null" : "nullptr";
    expect(plain(walk, filled, seen)).toEqual([["1", { val: "1", next: { val: "2", next: { val: "3", next: nil } } }], ["2", { val: "2", next: { val: "3", next: nil } }], ["3", { val: "3", next: nil }]]);
  });

  it.skipIf(!HAVE[language])("keeps one frame per open call and counts memory for each", async () => {
    const on = judge("fact", [["n", "int"]], "int");
    const code: Record<NativeLanguage, string> = {
      python: "def fact(n):\n    if n < 2:\n        return 1\n    return n * fact(n - 1)\n",
      java: "class Solution {\n  int fact(int n) {\n    if (n < 2) return 1;\n    return n * fact(n - 1);\n  }\n}",
      cpp: "class Solution {\npublic:\n  int fact(int n) {\n    if (n < 2) return 1;\n    return n * fact(n - 1);\n  }\n};",
    };
    const { walk, point } = await trace(language, on, code[language], [5]);
    // Five calls; each one but the first holds its own n.
    expect(point).toMatchObject({ steps: 10, peak: 9 });
    expect(Math.max(...walk.steps.map((s) => s.frames.length))).toBe(5);
    expect(last(walk)).toBe("120");
  });

  it.skipIf(!HAVE[language])("names a call it has no price for", async () => {
    const code: Record<NativeLanguage, string> = {
      python: "import statistics\ndef sum(nums):\n    return int(statistics.mean(nums))\n",
      java: "class Solution {\n  int sum(int[] nums) {\n    return Arrays.mismatch(nums, nums) + 1;\n  }\n}",
      cpp: "class Solution {\npublic:\n  int sum(vector<int>& nums) {\n    return (int)count_if(nums.begin(), nums.end(), [](int x) { return x > 1; }) + (int)strspn(\"a\", \"a\");\n  }\n};",
    };
    const { unknown } = await trace(language, SUM, code[language], [[1, 2, 3]]);
    expect(unknown).toEqual([{ python: "mean", java: "Arrays.mismatch", cpp: "strspn" }[language]]);
  });

  it.skipIf(!HAVE[language])("stops a walk that would go on too long, and says so", async () => {
    const code: Record<NativeLanguage, string> = {
      python: "def sum(nums):\n    n = 0\n    while True:\n        n += 1\n",
      java: "class Solution {\n  int sum(int[] nums) {\n    int n = 0;\n    while (true) n++;\n  }\n}",
      cpp: "class Solution {\npublic:\n  int sum(vector<int>& nums) {\n    int n = 0;\n    while (true) n++;\n  }\n};",
    };
    const made = traceProgram(language, SUM, code[language]);
    if (!made.ok) throw new Error(made.error.message);
    const t = await withNative(language, made.value, async (run) => readTrace((await run(traceInput([[1]], "walk"))).stdout), (e) => { throw new Error(e); });
    expect({ cut: t.cut, steps: t.steps.length, error: t.error }).toEqual({ cut: true, steps: 2000, error: null });
  });
});

describe("shapes that are easy to get wrong", () => {
  it.skipIf(!HAVE.java)("follows Java's labels, switches, lambdas and variables with no value yet", async () => {
    const code = [
      "class Solution {",
      "  record Pair(int a, int b) {}",
      "  static int calls;",
      "  int sum(int[] nums) {",
      "    int best; int to = 0;",
      "    int[][] grid = new int[nums.length][nums.length];",
      "    List<List<Integer>> all = new ArrayList<>();",
      "    PriorityQueue<Pair> heap = new PriorityQueue<>((x, y) -> x.a() - y.a());",
      "    outer: for (int i = 0; i < nums.length; i++)",
      "      for (int j = 0; ; j++) { if (j > i) continue outer; grid[i][j] = 1; heap.add(new Pair(i, j)); }",
      "    if (to == 0) best = 1; else best = 2;",
      "    switch (best) { case 1: to++; break; default: to--; }",
      "    int kind = switch (to) { case 1 -> 10; default -> { int z = 3; yield z; } };",
      "    IntUnaryOperator twice = x -> { int y = x * 2; return y; };",
      "    do to += twice.applyAsInt(1); while (to < 9);",
      "    calls++;",
      "    return kind + to + heap.poll().a();",
      "  }",
      "}",
    ].join("\n");
    const { walk, unknown } = await trace("java", SUM, code, [[1, 2, 3]]);
    expect(unknown).toEqual([]);
    expect(last(walk)).toBe("19");
    expect(walk.steps.some((s) => s.frames.at(-1)!.name === "lambda")).toBe(true);
    expect(walk.steps[0].frames[0]).toMatchObject({ name: "outside the function" });
  });

  it.skipIf(!HAVE.cpp)("follows C++'s structs, sized arrays, freed pointers and copies", async () => {
    const code = [
      "#include <bits/stdc++.h>",
      "using namespace std;",
      "const int MOD = 1000; int memo[4];",
      "struct Node { int key; Node* next; };",
      "class Solution {",
      "  vector<vector<pair<int, int>>> near;",
      "public:",
      "  int sum(vector<int>& nums) {",
      "    int n = nums.size(), best;",
      "    int grid[n][n]; memo[0] = 1;",
      "    near = vector<vector<pair<int, int>>>(n);",
      "    vector<int> dp(n);",
      "    Node* old = new Node;",
      "    old->key = 3; delete old;",
      "    stack<pair<int, string>> st; st.push({1, \"abc\"});",
      "    auto [a, b] = st.top();",
      "    for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) grid[i][j] = i;",
      "    priority_queue<int, vector<int>, greater<int>> heap(nums.begin(), nums.end());",
      "    function<int(int)> go = [&](int i) -> int { if (i == 0) return 0; return go(i - 1) + 1; };",
      "    switch (n) { case 3: { best = 5; break; } default: best = 6; }",
      "    sort(nums.begin(), nums.end(), [](int x, int y) { return x > y; });",
      "    return (best + go(3) + heap.top() + grid[2][1] + a + (int)b.size() + dp[0]) % MOD;",
      "  }",
      "};",
    ].join("\n");
    const { walk, unknown } = await trace("cpp", SUM, code, [[3, 1, 2]]);
    expect(unknown).toEqual([]);
    expect(last(walk)).toBe("15");
    expect(walk.steps.some((s) => s.frames.at(-1)!.name === "go")).toBe(true);
    const freed = walk.steps.find((s) => s.line === 15)!.frames.at(-1)!.vars.find(([n]) => n === "old");
    expect(freed).toEqual(["old", { k: "str", v: "pointer" }]);
  });

  it.skipIf(!HAVE.python)("follows Python's closures, caches, comprehensions and classes", async () => {
    const code = [
      "from functools import cache",
      "class Box:",
      "    def __init__(self, n):",
      "        self.n = n",
      "def sum(nums):",
      "    @cache",
      "    def fib(k):",
      "        return k if k < 2 else fib(k - 1) + fib(k - 2)",
      "    boxes = [Box(x) for x in nums if x > 1]",
      "    twice = lambda x: x * 2",
      "    for i, b in enumerate(boxes):",
      "        if i > 5: break",
      "    else:",
      "        b.n += 1",
      "    return fib(6) + twice(boxes[-1].n) + max(b.n for b in boxes)",
    ].join("\n");
    const { walk, unknown } = await trace("python", SUM, code, [[1, 2, 3]]);
    expect(unknown).toEqual([]);
    expect(last(walk)).toBe("20");
    expect(walk.steps.some((s) => s.frames[0].name === "outside the function" && s.frames[0].vars[0][0] === "fib cache")).toBe(true);
  });

  it("says in plain words what it can't follow", () => {
    expect(refuses("java", "class Solution { int sum(int[] nums) { return 1 }")).toBe("The visualiser can't read line 1. Run your code: if there is a mistake there, it will say what.");
    expect(refuses("cpp", "#define rep(i, n) for (int i = 0; i < n; i++)\nclass Solution {};")).toBe("The visualiser can't follow macros yet. Everything else in the editor works as usual.");
  });

  it("keeps every line where the member wrote it", () => {
    for (const language of ["java", "cpp"] as const) {
      const made = traceProgram(language, SUM, SUMS[language]);
      const text = made.ok ? (made.value["Solution.java"] ?? made.value["solution.cpp"]) : "";
      SUMS[language].split("\n").forEach((line, i) => {
        const words = line.trim().split(/[^\w]+/).filter(Boolean);
        for (const w of words) expect(text.split("\n")[i]).toContain(w);
      });
    }
  });
});

/** The class its steps grow like, over lists of 8 to 128, or what kept it from having one. */
async function grew(language: NativeLanguage, code: string): Promise<string> {
  // Python's own `sum` has to stay reachable, so there the function has another name.
  const made = traceProgram(language, language === "python" ? { ...SUM, signature: { ...SUM.signature, name: "total" } } as typeof SUM : SUM, code);
  if (!made.ok) return made.error.message;
  return withNative(
    language,
    made.value,
    async (run) => {
      const points: GrowthPoint[] = [];
      const unknown = new Set<string>();
      for (const n of [8, 16, 32, 64, 128]) {
        const r = readGrowth((await run(traceInput([Array.from({ length: n }, (_, i) => i + 1)], "growth"))).stdout, n);
        if (r.error) return r.error;
        if (r.point) points.push(r.point);
        r.unknown.forEach((u) => unknown.add(u));
      }
      return growthReport(points, [...unknown]).time ?? `unknown: ${[...unknown].join(", ")}`;
    },
    (e) => e,
  );
}
const cpp = (...lines: string[]) => ["class Solution {", "public:", "  int sum(vector<int>& nums) {", "    int n = nums.size();", ...lines.map((l) => `    ${l}`), "  }", "};"].join("\n");
const java = (...lines: string[]) => ["class Solution {", "  int sum(int[] nums) {", "    int n = nums.length;", ...lines.map((l) => `    ${l}`), "  }", "}"].join("\n");
const py = (...lines: string[]) => ["import heapq", "def total(nums):", ...lines.map((l) => `    ${l}`)].join("\n");

describe.skipIf(!HAVE.cpp)("C++ that the tracer used to change or underprice", () => {
  it("reads every way of writing a value in braces", async () => {
    const code = cpp(
      "int x{}; vector<int> v{}; unordered_map<int, int> m{}; string s{}; int c[26]{}; array<int, 26> d{};",
      "vector<int> dirs{0, 1, 0, -1, 0}; set<char> vowels{'a', 'e', '}', ','}; vector<int> w{n, x, abs(-3)}; int a[3]{1, 2, 3};",
      "vector<vector<int>> grid{{0, 1}, {1, 0}, {0, -1}}; vector<string> words{\"a,b\", \"c\", s};",
      "enum Color { RED, GREEN, BLUE }; struct Empty {}; struct Pair { int l{}; int r{2}; Pair() : l{1}, r{3} {} };",
      "priority_queue<pair<int, pair<int, int>>, vector<pair<int, pair<int, int>>>, greater<pair<int, pair<int, int>>>> pq;",
      "pq.push({4, {1, 2}}); m[1]++; v.push_back(BLUE); Pair p{}; Empty e{};",
      "return x + c[3] + d[2] + (int)dirs.size() * 1000 + (int)vowels.size() * 100 + w[2] * 10 + a[2] + (int)words[0].size() + v[0] + pq.top().first + p.r;",
    );
    const { walk, unknown } = await trace("cpp", SUM, code, [[1, 2]]);
    expect([walk.error, last(walk), unknown]).toEqual([null, "5445", []]);
    const names = walk.steps.flatMap((s) => s.frames.flatMap((f) => f.vars.map(([v]) => v)));
    for (const v of ["x", "v", "m", "s", "c", "d", "dirs", "vowels", "w", "a", "words"]) expect(names, v).toContain(v);
  });
  it("leaves braces, constants and returns meaning what they meant", async () => {
    const code = [
      "class Solution {", "  static const int INF = 1000; string word = \"ab\"; struct Bits { bool end : 1; int n : 7; }; Bits bits{true, 5};",
      "  struct Point { int r, c; }; typedef struct { int x, y; } Two; typedef enum { RED, BLUE } Color; enum Size : unsigned int { SMALL, LARGE }; struct Empty {};",
      "  int far(int k) { if (k > 5) return INF; int r = k > 2 ? INF : k; r += INF; return k > 1 ? r : INF; }",
      "  bool ended() { return bits.end; }",
      "  void one() { word += \"c\"; } void two() { word += \"de\"; } void either(bool a) { return a ? one() : two(); }",
      "public:", "  int sum(vector<int>& nums) {", "    int n = nums.size(), i = 1, j = 2;",
      "    pair<int, int> p{i, j + 1}; vector<int> v{n, n + 1}, w{i + 1, j}; Point t{i + 1, j + 1}; Two two{4, 5};",
      "    auto f = [&](int k) -> long long { int a, b; vector<int> c(k), d(k); pair<int, int> q{1, 2}; a = 1; b = 2; return a + b + c.size() + d.size() + q.second; };",
      "    either(false); either(true);",
      "    return far(9) + far(1) + p.second + v[1] + w.back() + t.c + two.y + f(2) + word.size() + ended() + BLUE + LARGE;", "  }", "};",
    ].join("\n");
    const { walk, unknown } = await trace("cpp", SUM, code, [[1, 2]]);
    expect([walk.error, last(walk), unknown]).toEqual([null, "2033", []]);
  });
  it("keeps one function's names out of another's", async () => {
    const code = [
      "class Solution {", "  list<int> ones{1}; vector<int> dirs{0, 1, 0, -1, 0}; int zero{};",
      "  int sized(vector<int>& a) { const int m = a.size(); int row[m]; static const int J = 2 + 3; const int K = J; int five[K]; row[0] = 0; five[K - 1] = 0; return row[0] + five[K - 1] + zero; }",
      "  int ways(int n) { int dp[n + 1]; dp[0] = 1; for (int i = 1; i <= n; i++) dp[i] = dp[i - 1] + 1; return dp[n]; }",
      "  int twice(int n) { vector<int> dp(n, 2); return dp.back(); }",
      "  int plain() { string word[2]; map<int, int> g; word[0] = \"a\"; g[1] = 2; return (int)word[0].size() + g[1]; }",
      "  bool has(vector<string>& w, string word) { return find(w.begin(), w.end(), word) != w.end(); }",
      "public:", "  int sum(vector<int>& nums) {", "    int n = nums.size(); int dp = 0; vector<vector<int>> g(n); vector<string> w(1, \"b\");", "    for (int x : nums) dp += x;",
      "    for (int i = 0; i < n; i++) g[i].push_back(i);", "    return dp * 1000 + sized(nums) + ways(n) * 100 + twice(n) * 10 + plain() + has(w, \"b\");", "  }", "};",
    ].join("\n");
    const { walk, unknown } = await trace("cpp", SUM, code, [[1, 2]]);
    expect([walk.error, last(walk), unknown]).toEqual([null, "3324", []]);
  });
  it.each(Object.entries({
      "text in a list": ['vector<string> rows(1);', "for (int x : nums) rows[0] = rows[0] + 'a';", "return rows[0].size();"],
      "a struct with a list in it": ["struct State { vector<int> path; int at; }; State s{nums, 0}; int t = 0;", "for (int x : nums) { State c = s; t += c.path.size(); }", "return t;"],
      "a pair with a list in it": ["int t = 0;", "for (int x : nums) { auto p = make_pair(nums, x); t += p.second; }", "return t;"],
      "the distance across a set": ["set<int> st(nums.begin(), nums.end()); int t = 0;", "for (int x : nums) t += distance(st.begin(), st.find(x)) + distance(st.begin(), st.end());", "return t;"],
      "a step along a list": ["struct Node { Node* next; }; list<int> l(nums.begin(), nums.end()); int t = 0;", "for (int i = 0; i < n; i++) t += *next(l.begin(), i);", "return t;"],
      "a search over a set's iterators": ["set<int> st(nums.begin(), nums.end()); int t = 0;", "for (int x : nums) t += *lower_bound(st.begin(), st.end(), x);", "return t;"],
      "a merge into a long list": ["vector<int> one{1}, out(n + 1); int t = 0;", "for (int x : nums) { merge(one.begin(), one.end(), nums.begin(), nums.end(), out.begin()); t += out[0] + x; }", "return t;"],
      "strlen in a loop": ["char s[n + 1]; memset(s, 'a', n); s[n] = 0; int t = 0;", "for (int x : nums) t += strlen(s);", "return t;"],
      "a list handed back": ["vector<int> kept(n); map<int, vector<int>> m; m[0] = kept; auto get = [&](int k) { return m[k]; }; int t = 0;", "for (int x : nums) t += get(0).size() + x;", "return t;"],
      "one of two lists": ["vector<int> kept(n); int t = 0;", "for (int x : nums) { vector<int> v = x > 3 ? kept : nums; t += v.size(); }", "return t;"],
      "a grid sized at run time": ["int g[n][n]; memset(g, 0, sizeof(g));", "return g[0][0];"],
      "a memset in a loop": ["vector<int> v(n); int t = 0;", "for (int x : nums) { memset(v.data(), 0, n * sizeof(int)); t += v[0]; }", "return t;"],
  }))("counts a copy it used to miss: %s", async (_, lines) => expect(await grew("cpp", cpp(...lines))).toBe("n^2"), 30_000);
  it("counts no copy where nothing is copied", async () => {
    const refs = ["class Solution {", "  vector<int> kept;", "  vector<int>& ref() { return kept; }", "  vector<int> made(int n) { vector<int> v; v.push_back(n); return v; }", "public:", "  int sum(vector<int>& nums) {", "    kept = nums; int t = 0;", "    for (int x : nums) t += ref().size() + made(x).size();", "    return t;", "  }", "};"].join("\n");
    expect(await grew("cpp", refs)).toBe("n");
    expect(await grew("cpp", refs.replace("vector<int>& ref()", "vector<int> ref()"))).toBe("n^2");
    expect(await grew("cpp", cpp("int t = 0;", "for (int i = 0; i < n; i++) t += distance(nums.begin(), nums.begin() + i) + *next(nums.begin(), i);", "return t;"))).toBe("n");
  }, 90_000);
  it("lets algorithms work on plain arrays, sized when written or when run", async () => {
    const code = cpp(
      "int a[4] = {4, 2, 3, 1}, c[26]; int v[n], g[n][n];",
      "sort(a, a + 4); fill(c, c + 26, 0); c[3] = 9;",
      "for (int i = 0; i < n; i++) v[i] = n - i;",
      "sort(v, v + n); fill(g[1], g[1] + n, 7); reverse(begin(a), end(a));",
      "return a[0] * 1000 + *max_element(c, c + 26) * 100 + v[0] * 10 + g[1][n - 1] + accumulate(a, a + 4, 0);",
    );
    const { walk, unknown } = await trace("cpp", SUM, code, [[3, 1, 2]]);
    expect([walk.error, last(walk), unknown]).toEqual([null, "4927", []]);
  });
  it("runs what is written once", async () => {
    const code = cpp(
      "vector<vector<int>> g(3); int i = 0, k = 0;",
      "g[i++].resize(5); g[i++].assign(4, 1);",
      "vector<int*> all{new int(1), new int(2)}; delete all[k++]; delete all[k++];",
      "return i * 100 + k * 10 + (int)(g[0].size() + g[1].size() + g[2].size());",
    );
    const { walk } = await trace("cpp", SUM, code, [[1, 2]]);
    expect([walk.error, last(walk)]).toEqual([null, "229"]);
  });
  it("prices an algorithm with a middle by its whole range", async () => {
    expect(await grew("cpp", cpp("nth_element(nums.begin(), nums.begin() + 1, nums.end()); return nums[1];"))).toBe("n");
    expect(await grew("cpp", cpp("rotate(nums.begin(), nums.begin() + 1, nums.end()); return nums[1];"))).toBe("n");
  });
});

describe.skipIf(!HAVE.java)("Java that the tracer used to refuse or underprice", () => {
  it("tells a String from a number of the same name somewhere else", async () => {
    const code = [
      "class Solution {", "  static final String A = \"k\"; static final String B = A + 1; String val = \"\";", "  record Node(int val) {}", "  interface Keys { String K = \"k\"; }",
      "  boolean ok(String s, String[] cnt, String a, String b) { String c = a + b; return (s + c).length() > 1 && cnt.length == 0; }",
      "  int sum(int[] nums) {", "    int s = 0; int[] cnt = new int[2]; char c = 'a'; int a = 200, b = 1;",
      "    for (int x : nums) s += x;", "    cnt[1] += 2; char d = (char) (c + 1); val += d; val += 1;",
      "    final String one = \"o\", two = one + 2, far = \"f\" + Keys.K; switch (val) { case far: s += 700; break; case two: s += 500; break; case B: s += 1000; break; case A + 2: s += 5; break; default: s += 100; }",
      "    return s + cnt[1] + ((a + b) == (b + a) ? 10 : 0) + val.length() + new Node(3).val();", "  }", "}",
    ].join("\n");
    const { walk, unknown } = await trace("java", SUM, code, [[1, 2]]);
    expect([walk.error, last(walk), unknown]).toEqual([null, "120", []]);
  });
  it("reads arrays with their last sizes left out, or with spaces between", async () => {
    const { walk } = await trace("java", SUM, java("int[][][] a = new int[2][][]; int [] [] b = new int [n] [n];", "a[1] = new int[3][4]; List<Integer>[] g = new List[n];", "return a[1].length * 10 + b[1].length + g.length;"), [[1, 2]]);
    expect([walk.error, last(walk)]).toEqual([null, "34"]);
  });
  it.each(Object.entries({
      "a list": ['List<String> l = new ArrayList<>(); l.add("");', "for (int x : nums) l.set(0, l.get(0) + 'a');", "return l.get(0).length();"],
      "a queue": ['Queue<String> q = new LinkedList<>(); q.add("");', "for (int x : nums) q.add(q.poll() + 'a');", "return q.poll().length();"],
      "either of two": ['String s = "";', "for (int x : nums) s = (x > 3 ? s : s) + 'a';", "return s.length();"],
      "a var": ['var s = "";', "for (int x : nums) s += 'a';", "return s.length();"],
      "a builder given most of a text": ['String w = "a".repeat(n); StringBuilder sb = new StringBuilder();', "for (int x : nums) sb.append(w, 1, n);", "return sb.length();"],
      "a builder given most of an array": ["char[] w = new char[n]; StringBuilder sb = new StringBuilder();", "for (int x : nums) sb.append(w, 1, n - 1);", "return sb.length();"],
      "a builder given long text": ['String w = "a".repeat(n); StringBuilder sb = new StringBuilder();', "for (int x : nums) sb.append(w);", "return sb.length();"],
  }))("counts text put together, kept in %s", async (_, lines) => expect(await grew("java", java(...lines))).toBe("n^2"), 30_000);
  it("counts only what a builder is given", async () => {
    expect(await grew("java", java("StringBuilder sb = new StringBuilder();", "for (int x : nums) sb.append('a').append(x % 7);", "return sb.length();"))).toBe("n");
    for (const w of ['String w = "a".repeat(n);', "char[] w = new char[n];"])
      expect(await grew("java", java(`${w} StringBuilder sb = new StringBuilder();`, `for (int i = 0; i < n; i++) sb.append(w, i, ${w[0] === "S" ? "i + 1" : "1"});`, "return sb.length();")), w).toBe("n");
  }, 60_000);
  it("reads arrays of three and more dimensions", async () => {
    const code = java("int[][][] dp = new int[n][2][3];", "long[][][][] far = new long[2][2][2][n];", "dp[1][1][2] = 4; far[1][1][1][0] = 5;", "return dp[1][1][2] * 10 + (int) far[1][1][1][0] + dp[0].length;");
    const { walk } = await trace("java", SUM, code, [[1, 2]]);
    expect([walk.error, last(walk)]).toEqual([null, "47"]);
  });
  it("keeps the value of text put together, whatever its parts", async () => {
    const code = java('String s = "";', "char c = 'a' + 1; byte b = 1 + 2; final String k = \"x\" + 1;", "s += c; s += 1; s += null; s = s + 'z' + 2L; s = 1 + 2 + s; String t = s + s;", 'switch (k) { case "x" + 1: s += b; break; default: s += "no"; }', "return s.equals(\"3b1nullz23\") && t.length() == 18 ? 1 : -s.length();");
    const { walk, unknown } = await trace("java", SUM, code, [[1, 2]]);
    expect([walk.error, last(walk), unknown]).toEqual([null, "1", []]);
  });
  it("counts the copy that adding to a String makes", async () => {
    expect(await grew("java", java('String s = "";', "for (int x : nums) s += 'a';", "return s.length();"))).toBe("n^2");
    expect(await grew("java", java('String s = "";', "for (int x : nums) s = s + 'a';", "return s.length();"))).toBe("n^2");
  });
});

describe.skipIf(!HAVE.python)("Python that the tracer used to break or underprice", () => {
  it("counts what a lazy list makes a call walk", async () => {
    for (const call of ["sum(map(abs, nums))", "max(map(abs, nums))", "min(filter(None, nums))", "any(map(lambda x: x < 0, nums))", "len(Counter(map(abs, nums)))", "reduce(max, map(abs, nums))", "heapq.nlargest(n=1, iterable=nums)[0]", "sum(x for x in nums)", "max(nums)"])
      expect(await grew("python", ["from collections import Counter", "from functools import reduce", py(`return int(${call})`)].join("\n")), call).toMatch(/heapq/.test(call) ? /^n( log n)?$/ : /^n$/);
    for (const keep of ["a.extend(map(abs, nums))", "a += map(abs, nums)", "s.update(map(abs, nums))", "a.append(next(filter(lambda y: y < 0, nums), 0))", "a.append(len(list(filter(lambda y: y < 0, nums))))"]) expect(await grew("python", py("a = []; s = set()", `for x in nums: ${keep}`, "return len(a)")), keep).toBe("n^2");
    expect(await grew("python", py("lo, hi = 1, len(nums)", "while lo < hi:", "    m = (lo + hi) // 2", "    if sum(map(lambda p: p // m, nums)) < 3: hi = m", "    else: lo = m + 1", "return lo"))).toBe("n log n");
  });
  it("counts text that is copied to be longer", async () => {
    const loops = {
      "added in front": ["res = ''", "for x in nums: res = 'a' + res", "return len(res)"],
      "added to another name": ["res = ''", "for x in nums:", "    t = res + 'a'", "    res = t", "return len(res)"],
      "passed on": ["def go(i, path): return len(path) if i == len(nums) else go(i + 1, path + 'a')", "return go(0, '')"],
      "written into a template": ["res = ''", "for x in nums: res = f'a{res}'", "return len(res)"],
      "added to twice": ["s = ''", "for x in nums: s = s + 'a' + 'b'", "return len(s)"],
      "long, and added in place": ["s = ''; w = 'a' * len(nums)", "for x in nums: s += w", "return len(s)"],
      "long, and added the long way": ["s = ''; w = 'a' * len(nums)", "for x in nums: s = s + w", "return len(s)"],
      "filled in with %": ["s = ''", "for x in nums: s = '%sa' % s", "return len(s)"],
      "filled in with format": ["s = ''", "for x in nums: s = '{}a'.format(s)", "return len(s)"],
      "a list, doubled": ["t = 0", "for x in nums: t += len(nums * 2)", "return t"],
      "repeated": ["t = 0", "for x in nums: t += len('a' * len(nums))", "return t"],
    };
    for (const [what, lines] of Object.entries(loops)) expect(await grew("python", py(...lines)), what).toBe("n^2");
    for (const add of ["res += 'a'", "res = res + 'a'"]) expect(await grew("python", py("res = ''", `for x in nums: ${add}`, "return len(res)")), add).toBe("n");
  });
  it("answers what a cache is asked about itself", async () => {
    const code = ["from functools import lru_cache", "def sum(nums):", "    @lru_cache(None)", "    def fib(k): return k if k < 2 else fib(k - 1) + fib(k - 2)", "    fib(5); i = fib.cache_info()", "    return i.hits * 100 + i.misses * 10 + i.currsize + (fib.__name__ != 'fib') + (fib.cache_clear() or 0) + fib.cache_info().misses"].join("\n");
    expect(last((await trace("python", SUM, code, [[1]])).walk)).toBe("366");
  });
  it("runs the calls that take the list second, and caches called by name", async () => {
    const code = ["import heapq", "from functools import cache", "def sum(nums):", "    @cache", "    def go(i, step=1):", "        return 0 if i <= 0 else 1 + go(i - step, step=step)", "    return heapq.nlargest(1, nums)[0] * 100 + heapq.nsmallest(1, (x for x in nums))[0] * 10 + go(4, step=2)"].join("\n");
    const { walk, unknown } = await trace("python", SUM, code, [[3, 1, 2]]);
    expect([walk.error, last(walk), unknown]).toEqual([null, "312", []]);
  });
  it("counts what merging, unpacking and looking through values cost", async () => {
    const loops = {
      "a merged dict": ["d = {}", "for x in nums: d = {**d, x: 1}", "return len(d)"],
      "a dict joined with a bar": ["d = {}", "for x in nums: d = d | {x: 1}", "return len(d)"],
      "the rest of a list": ["t = 0", "while nums:", "    h, *nums = nums", "    t += h", "return t"],
      "a set joined with a bar": ["s = set()", "for x in nums: s = s | {x}", "return len(s)"],
      "a set less one": ["s = set(nums)", "for x in nums: s = s - {x}", "return len(s)"],
      "a dict's values": ["d = {x: x for x in nums}; t = 0", "for x in nums: t += x in d.values()", "return t"],
      "a lazy list": ["t = 0", "for x in nums: t += 999 in map(abs, nums)", "return t"],
    };
    for (const [what, lines] of Object.entries(loops)) expect(await grew("python", py(...lines)), what).toBe("n^2");
    expect(await grew("python", py("s = set()", "for x in nums: s |= {x}", "return len(s) - 1 & 255"))).toBe("n");
  });
});
