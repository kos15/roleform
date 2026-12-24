import { cppType, nodeTypesOf, type ProblemParam, type ProblemSignature, type ResultFrom } from "@/lib/domain/problem-signature";

/**
 * F36 — a whole C++ program around one answer.
 *
 * `solution.cpp` is the member's file, line for line, so clang's line numbers
 * are theirs. `main.cc` includes it, reads the cases on stdin and prints one marked
 * line per event (see `protocol.ts`). A failed `.at()`, a `throw` or an index
 * past the end stops the program, and the page resumes from the next case.
 */
export const CPP_FLAGS = ["-std=c++20", "-O0", "-fexceptions", "-D_LIBCPP_HARDENING_MODE=_LIBCPP_HARDENING_MODE_FAST", "-Wno-everything"];
export const CPP_LINK_FLAGS = ["-Wl,-z,stack-size=8388608"];

const HEADERS = ["algorithm", "array", "bitset", "climits", "cmath", "cstdint", "cstdio", "cstdlib", "cstring", "deque", "functional", "list", "map", "memory", "numeric", "queue", "set", "stack", "string", "tuple", "type_traits", "unordered_map", "unordered_set", "utility", "vector"];

/** Slow to compile, so only for code that prints or formats with streams. */
const STREAMS = /\b(cout|cerr|clog|cin|endl|getline|[io]?stringstream|istringstream|ostringstream|ostream|istream|setw|setprecision|setfill)\b/;
/** g++'s everything-header, which clang's library doesn't have. Ours stands in, on the same line. */
const EVERYTHING = /^([ \t]*#[ \t]*include[ \t]*)<bits\/stdc\+\+\.h>/gm;

/**
 * The browser's C++ library was built without exceptions, so code with a `throw`
 * would not link. These stand in: a throw names its type and ends the program.
 * A `catch` compiles and never runs; `run-engine.ts` says so.
 */
const THROWS = `
#ifdef __wasm__
#include <typeinfo>
extern "C" {
[[noreturn]] inline void judge_thrown(const char* type) { fprintf(stderr, "%s was thrown\\n", type); abort(); }
inline void* __cxa_allocate_exception(size_t size) noexcept { return malloc(size); }
inline void __cxa_free_exception(void*) noexcept {}
[[noreturn]] inline void __cxa_throw(void*, std::type_info* type, void* (*)(void*)) { judge_thrown(type->name()); }
[[noreturn]] inline void __cxa_rethrow() { judge_thrown("exception"); }
}
#endif`;

const NODES: Record<string, string> = {
  ListNode: "struct ListNode { int val; ListNode* next; ListNode() : val(0), next(nullptr) {} ListNode(int x) : val(x), next(nullptr) {} ListNode(int x, ListNode* n) : val(x), next(n) {} };",
  TreeNode: "struct TreeNode { int val; TreeNode* left; TreeNode* right; TreeNode() : val(0), left(nullptr), right(nullptr) {} TreeNode(int x) : val(x), left(nullptr), right(nullptr) {} TreeNode(int x, TreeNode* l, TreeNode* r) : val(x), left(l), right(r) {} };",
  NextNode: "struct NextNode { int val; NextNode* left; NextNode* right; NextNode* next; NextNode() : val(0), left(nullptr), right(nullptr), next(nullptr) {} NextNode(int x) : val(x), left(nullptr), right(nullptr), next(nullptr) {} NextNode(int x, NextNode* l, NextNode* r, NextNode* n) : val(x), left(l), right(r), next(n) {} };",
  GraphNode: "struct GraphNode { int val; vector<GraphNode*> neighbors; GraphNode() : val(0) {} GraphNode(int x) : val(x) {} GraphNode(int x, vector<GraphNode*> n) : val(x), neighbors(n) {} };",
};

const RUNTIME = String.raw`
namespace judge {
struct J { char kind = 'z'; double num = 0; string text; vector<J> items; vector<string> keys;
  const J* get(const char* k) const { for (size_t i = 0; i < keys.size(); i++) if (keys[i] == k) return &items[i]; return nullptr; } };
static string src, mode; static size_t at = 0; static const size_t LIMIT = 20000;
static void skip() { while (at < src.size() && (unsigned char)src[at] <= ' ') at++; }
static J parse() {
  skip(); J j; char c = src[at];
  if (c == '[' || c == '{') {
    char end = c == '[' ? ']' : '}'; j.kind = c; at++; skip();
    if (src[at] == end) { at++; return j; }
    while (true) {
      if (c == '{') { j.keys.push_back(parse().text); skip(); at++; }
      j.items.push_back(parse()); skip();
      if (src[at++] == end) return j;
    }
  }
  if (c == '"') {
    j.kind = 's'; at++;
    while (src[at] != '"') {
      char d = src[at++];
      if (d != '\\') { j.text += d; continue; }
      d = src[at++];
      if (d == 'n') j.text += '\n'; else if (d == 't') j.text += '\t'; else if (d == 'r') j.text += '\r'; else if (d == 'b') j.text += '\b'; else if (d == 'f') j.text += '\f';
      else if (d == 'u') { j.text += (char)strtol(src.substr(at, 4).c_str(), nullptr, 16); at += 4; }
      else j.text += d;
    }
    at++; return j;
  }
  if (c == 't') { j.kind = 'b'; j.num = 1; at += 4; return j; }
  if (c == 'f') { j.kind = 'b'; at += 5; return j; }
  if (c == 'n') { at += 4; return j; }
  j.kind = 'n'; char* end; j.num = strtod(src.c_str() + at, &end); at = end - src.c_str(); return j;
}
template <class T> struct Of { static T from(const J& j) { return (T)j.num; } };
template <> struct Of<string> { static string from(const J& j) { return j.text; } };
template <> struct Of<char> { static char from(const J& j) { return j.text[0]; } };
template <class T> struct Of<vector<T>> { static vector<T> from(const J& j) { vector<T> v; for (auto& x : j.items) v.push_back(Of<T>::from(x)); return v; } };

static void text(string& b, const string& s) {
  b += '"';
  for (char c : s) { if (c == '"' || c == '\\') { b += '\\'; b += c; } else if ((unsigned char)c < ' ') { char h[8]; snprintf(h, 8, "\\u%04x", c); b += h; } else b += c; }
  b += '"';
}
static void show(string& b, bool v) { b += v ? "true" : "false"; }
static void show(string& b, char v) { text(b, string(1, v)); }
static void show(string& b, const string& v) { text(b, v); }
static void show(string& b, const char* v) { text(b, v); }
template <class T> requires is_integral_v<T> static void show(string& b, T v) { b += to_string(v); }
template <class T> requires is_floating_point_v<T> static void show(string& b, T v) { char h[40]; if (std::isfinite((double)v)) { snprintf(h, 40, "%.12g", (double)v); b += h; } else text(b, "not a finite number"); }
template <class T> static void show(string& b, const vector<T>& v) { b += '['; for (size_t i = 0; i < v.size(); i++) { if (i) b += ','; show(b, (T)v[i]); } b += ']'; }
`;

const NODE_HELPERS: Record<string, string> = {
  ListNode: String.raw`
static vector<ListNode*> first; static bool haveFirst = false;
template <> struct Of<ListNode*> { static ListNode* from(const J& j) {
  if (j.kind == 'z') return nullptr;
  const J& values = j.kind == '{' ? *j.get("values") : j;
  vector<ListNode*> nodes; for (auto& x : values.items) nodes.push_back(new ListNode((int)x.num));
  for (size_t i = 0; i + 1 < nodes.size(); i++) nodes[i]->next = nodes[i + 1];
  ListNode* head = nodes.empty() ? nullptr : nodes[0];
  if (const J* c = j.get("cycle")) nodes.back()->next = nodes[(int)c->num];
  if (const J* k = j.get("joins")) { ListNode* tail = haveFirst && (size_t)k->num < first.size() ? first[(int)k->num] : nullptr; if (nodes.empty()) head = tail; else nodes.back()->next = tail; }
  else if (!haveFirst) { first = nodes; haveFirst = true; }
  return head; } };
static void show(string& b, ListNode* n) {
  vector<int> out; for (; n; n = n->next) { if (out.size() >= LIMIT) return text(b, "This list never ends: a node points back"); out.push_back(n->val); }
  show(b, out);
}`,
  TreeNode: tree("TreeNode") + String.raw`
static void show(string& b, TreeNode* root) {
  vector<TreeNode*> q{root}; vector<string> out;
  for (size_t i = 0; i < q.size(); i++) { if (q.size() > LIMIT) return text(b, "This tree never ends: a node points back"); TreeNode* n = q[i]; out.push_back(n ? to_string(n->val) : "null"); if (n) { q.push_back(n->left); q.push_back(n->right); } }
  while (!out.empty() && out.back() == "null") out.pop_back();
  b += '['; for (size_t i = 0; i < out.size(); i++) { if (i) b += ','; b += out[i]; } b += ']';
}`,
  NextNode: tree("NextNode") + String.raw`
static void show(string& b, NextNode* v) {
  vector<vector<int>> levels;
  while (v && levels.size() < 100) { vector<int> row; NextNode* below = nullptr; for (NextNode* n = v; n && row.size() < LIMIT; n = n->next) { row.push_back(n->val); if (!below) below = n->left ? n->left : n->right; } levels.push_back(row); v = below; }
  show(b, levels);
}`,
  GraphNode: String.raw`
static vector<GraphNode*> before;
static vector<GraphNode*> reach(GraphNode* from) { vector<GraphNode*> found; if (from) found.push_back(from); set<GraphNode*> seen(found.begin(), found.end()); for (size_t i = 0; i < found.size(); i++) for (GraphNode* m : vector<GraphNode*>(found[i]->neighbors)) if (seen.insert(m).second) found.push_back(m); return found; }
template <> struct Of<GraphNode*> { static GraphNode* from(const J& j) {
  vector<GraphNode*> nodes; for (size_t i = 0; i < j.items.size(); i++) nodes.push_back(new GraphNode((int)i + 1));
  for (size_t i = 0; i < j.items.size(); i++) for (auto& k : j.items[i].items) nodes[i]->neighbors.push_back(nodes[(int)k.num - 1]);
  before = reach(nodes.empty() ? nullptr : nodes[0]); return nodes.empty() ? nullptr : nodes[0]; } };
static void show(string& b, GraphNode* v) {
  vector<GraphNode*> nodes = reach(v);
  for (GraphNode* n : nodes) if (find(before.begin(), before.end(), n) != before.end()) return text(b, "This returns nodes of the original graph, not a copy");
  sort(nodes.begin(), nodes.end(), [](GraphNode* a, GraphNode* c) { return a->val < c->val; });
  vector<vector<int>> out; for (GraphNode* n : nodes) { vector<int> row; for (GraphNode* m : n->neighbors) row.push_back(m->val); out.push_back(row); }
  show(b, out);
}`,
};

function tree(name: string): string {
  return `
template <> struct Of<${name}*> { static ${name}* from(const J& j) {
  if (j.items.empty()) return nullptr;
  ${name}* root = new ${name}((int)j.items[0].num); vector<${name}*> q{root};
  for (size_t i = 1, at = 0; i < j.items.size(); at++) {
    ${name}* p = q[at];
    if (j.items[i].kind == 'n') q.push_back(p->left = new ${name}((int)j.items[i].num));
    i++;
    if (i < j.items.size() && j.items[i].kind == 'n') q.push_back(p->right = new ${name}((int)j.items[i].num));
    i++;
  }
  return root; } };`;
}

const MAIN = String.raw`
int main() {
  string all; char buf[4096]; size_t got;
  while ((got = fread(buf, 1, sizeof buf, stdin)) > 0) all.append(buf, got);
  judge::src = all;
  judge::J job = judge::parse(); if (const judge::J* mode = job.get("mode")) judge::mode = mode->text; const judge::J& cases = *job.get("cases");
  for (size_t i = (size_t)job.get("from")->num; i < cases.items.size(); i++) {
    printf("\x1eS%d\n", (int)i); fflush(stdout);
    string b; answer(b, cases.items[i]);
    fflush(stdout); printf("\x1eR%s\n", b.c_str()); fflush(stdout);
  }
  printf("\x1e" "D\n"); fflush(stdout);
}`;

/** For the visualiser: what a class's method gave back, as one shown value. */
const TOLD = `
template <class T> static _t_::Any told(const T& v) { string b; say<T>(b, v); if constexpr (is_same_v<T, string>) return {"str", v}; else return {is_same_v<T, bool> ? "bool" : is_arithmetic_v<T> ? "num" : "str", b}; }`;

/** `traced`: the call is wrapped for the visualiser, which wants the values themselves and no answer. */
function answer(sig: ProblemSignature, from: ResultFrom, traced: boolean): string {
  const read = (p: ProblemParam, source: string) => `judge::Of<${cppType(p.type)}>::from(${source})`;
  if (sig.kind === "class") {
    const cases = sig.methods.map((m) => {
      const args = m.params.map((p, i) => `${cppType(p.type)} x${i} = ${read(p, `c.items[${i + 1}]`)};`).join(" ");
      const run = `made.${m.name}(${m.params.map((_, i) => `x${i}`).join(", ")})`;
      if (traced) return `if (c.items[0].text == "${m.name}") { ${args} ${m.returns === "void" ? `${run}; out.push_back({"nil", "nothing"});` : `out.push_back(judge::told<${cppType(m.returns)}>(${run}));`} }`;
      return `if (c.items[0].text == "${m.name}") { ${args} ${m.returns === "void" ? `${run}; b += "null";` : `judge::say<${cppType(m.returns)}>(b, ${run});`} }`;
    });
    const init = sig.init.map((p, i) => `${cppType(p.type)} i${i} = ${read(p, `a.items[0].items[${i}]`)};`).join(" ");
    const made = `${sig.name} made${sig.init.length ? `(${sig.init.map((_, i) => `i${i}`).join(", ")})` : ""}`;
    if (traced) return `${init} vector<_t_::Any> out; _t_::start(judge::mode); ${made}; for (auto& c : a.items[1].items) { ${cases.join(" else ")} } _t_::end("results", {_t_::ref(out)});`;
    return `${init} ${made};
  b += '['; bool more = false;
  for (auto& c : a.items[1].items) { if (more) b += ','; more = true; ${cases.join(" else ")} }
  b += ']';`;
  }
  const given = sig.params.map((p, i) => `${cppType(p.type)} a${i} = ${read(p, `a.items[${i}]`)};`).join(" ");
  const run = `Solution().${sig.name}(${sig.params.map((_, i) => `a${i}`).join(", ")})`;
  const lists = nodeTypesOf(sig).includes("ListNode") ? "judge::haveFirst = false; " : "";
  const secret = sig.oracle ? "judge_secret = (int)a.items.back().num; " : "";
  if (traced) {
    const first = sig.params[0]?.name;
    const ends =
      from === "first-arg" ? `${run}; _t_::end("${first}", {_t_::ref(a0)});`
      : from === "prefix" ? `int k = ${run}; _t_::end("result,${first}", {_t_::ref(k), _t_::ref(a0)});`
      : `${cppType(sig.returns)} back = ${run}; _t_::end("result", {_t_::ref(back)});`;
    return `${lists}${secret}${given} _t_::start(judge::mode); ${ends}`;
  }
  const back =
    from === "first-arg" ? `${run}; judge::say(b, a0);`
    : from === "prefix" ? `int k = ${run}; if (k < 0 || k > (int)a0.size()) judge::say(b, k); else judge::say(b, decltype(a0)(a0.begin(), a0.begin() + k));`
    : `judge::say<${cppType(sig.returns)}>(b, ${run});`;
  return `${lists}${secret}${given} ${back}`;
}

/** What each node class tells the visualiser about itself. */
const NODE_FIELDS: Record<string, string[]> = { ListNode: ["val", "next"], TreeNode: ["val", "left", "right"], NextNode: ["val", "left", "right", "next"], GraphNode: ["val", "neighbors"] };
const shownNode = (n: string) => NODES[n].replace(/};$/, `void trace_fields(_t_::Fields& v) const { v.type("${n}"); ${NODE_FIELDS[n].map((f) => `v("${f}", ${f});`).join(" ")} } };`);

/** The files to compile. `main.cc` is the one to build; it pulls in the rest. `tracer`: the visualiser's counter, when it watches. */
export function cppProgram(sig: ProblemSignature, code: string, from: ResultFrom = "return", tracer = ""): Record<string, string> {
  const nodes = nodeTypesOf(sig);
  const oracle =
    sig.kind === "function" && sig.oracle
      ? `static int judge_secret = 0;\nstatic ${sig.oracle.returns} ${sig.oracle.name}(int ${sig.oracle.param}) { int secret = judge_secret; ${sig.oracle.body} }\n`
      : "";
  return {
    "pre.h": `#pragma once\n${[...HEADERS, ...(STREAMS.test(code) ? ["iomanip", "iostream", "sstream"] : [])].map((h) => `#include <${h}>`).join("\n")}${THROWS}\nusing namespace std;\n${tracer}${nodes.map((n) => (tracer ? shownNode(n) : NODES[n])).join("\n")}\n${oracle}`,
    "solution.cpp": code.replace(EVERYTHING, '$1"pre.h"'),
    "main.cc": `#include "pre.h"\n#include "solution.cpp"\n${RUNTIME}${nodes.map((n) => NODE_HELPERS[n]).join("")}\n// Last, so it sees every show above.\ntemplate <class T> static void say(string& b, T v) { show(b, v); }\n${tracer && TOLD}}\nstatic void answer(string& b, const judge::J& a) {\n  ${answer(sig, from, tracer !== "")}\n}\n${MAIN}\n`,
  };
}
