/**
 * F36 — what a practice problem takes and gives back, in every language.
 *
 * Pure (CLAUDE.md §10). F26's `VALUE_TYPES` is a contract with a model and
 * stays as it is; the library's own problems also need lists, trees, graphs
 * and classes, so they get this superset.
 */
import { VALUE_TYPES, matchesType, snake, type CodeLanguage, type ValueType } from "./drill";
import { sameJson } from "./problems";

export const PROBLEM_VALUE_TYPES = [
  ...VALUE_TYPES,
  "char[]",
  "string[][]",
  "char[][]",
  /** JSON: the values, or `{ values, cycle }`, or `{ values, joins }` (shares the first list from that node on). */
  "ListNode",
  /** JSON: level order, null where a child is missing. */
  "TreeNode",
  /** A tree node with a `next` pointer. Given like a tree; given back as its levels, read along `next`. */
  "NextNode",
  /** JSON: neighbours of node 1, of node 2, and so on. */
  "GraphNode",
] as const;
export type ProblemValueType = (typeof PROBLEM_VALUE_TYPES)[number];

export interface ProblemParam {
  name: string;
  type: ProblemValueType;
}

/** A function the judge provides and only it can answer. A test's last argument is what it hides. */
export interface Oracle {
  name: string;
  param: string;
  returns: "bool" | "int";
  /** The body in JavaScript, Java and C++, where `secret` is the hidden number. */
  body: string;
  python: string;
}

export interface FunctionSignature {
  kind: "function";
  name: string;
  params: ProblemParam[];
  /** "void" when the answer is the first argument, changed in place. */
  returns: ProblemValueType | "void";
  /** Java's own return type where `List<List<Integer>>` is not the natural one. */
  javaReturns?: string;
  oracle?: Oracle;
}

export interface ClassSignature {
  kind: "class";
  name: string;
  init: ProblemParam[];
  methods: { name: string; params: ProblemParam[]; returns: ProblemValueType | "void" }[];
}

export type ProblemSignature = FunctionSignature | ClassSignature;

/** Where the answer is read: what came back, the first argument, or its first k items when k came back. */
export type ResultFrom = "return" | "first-arg" | "prefix";

export const MATCH_RULES = ["exact", "any-order", "any-order-inside", "topological", "palindrome", "rearranged", "peak"] as const;
export type MatchRule = (typeof MATCH_RULES)[number];

/* ------------------------------------------------------------------- shapes */

const ints = (v: unknown): v is number[] => Array.isArray(v) && v.every((x) => Number.isInteger(x));
const rows = (v: unknown, ok: (row: unknown) => boolean): boolean => Array.isArray(v) && v.every(ok);
const isChar = (v: unknown): boolean => typeof v === "string" && [...v].length === 1;

export function fitsType(value: unknown, type: ProblemValueType): boolean {
  switch (type) {
    case "char[]":
      return rows(value, isChar);
    case "char[][]":
      return rows(value, (r) => rows(r, isChar));
    case "string[][]":
      return rows(value, (r) => rows(r, (x) => typeof x === "string"));
    case "ListNode": {
      if (Array.isArray(value)) return ints(value);
      const v = value as { values?: unknown; cycle?: unknown; joins?: unknown } | null;
      if (!v || typeof v !== "object" || !ints(v.values)) return false;
      if (v.cycle !== undefined) return Number.isInteger(v.cycle) && (v.cycle as number) >= 0 && (v.cycle as number) < v.values.length;
      return Number.isInteger(v.joins) && (v.joins as number) >= 0;
    }
    case "TreeNode":
      return rows(value, (x) => x === null || Number.isInteger(x)) && (value as unknown[])[0] !== null;
    case "NextNode":
      return rows(value, (x) => x === null || Number.isInteger(x)) || rows(value, ints);
    case "GraphNode":
      return rows(value, ints);
    default:
      return matchesType(value, type as ValueType);
  }
}

/** Do these arguments fit the signature? For a class: `[initArgs, [[method, ...args], ...]]`. */
export function fitsArgs(sig: ProblemSignature, args: unknown[]): boolean {
  const each = (params: ProblemParam[], given: unknown[]) =>
    given.length === params.length && params.every((p, i) => fitsType(given[i], p.type));
  if (sig.kind === "function") {
    if (!sig.oracle) return each(sig.params, args);
    return each(sig.params, args.slice(0, -1)) && Number.isInteger(args.at(-1));
  }
  const [init, calls] = args as [unknown[], unknown[][]];
  return (
    Array.isArray(init) && Array.isArray(calls) && each(sig.init, init) &&
    calls.every((c) => {
      const m = sig.methods.find((x) => x.name === c[0]);
      return m !== undefined && each(m.params, c.slice(1));
    })
  );
}

/** One case the way a person reads it. */
export function shownCase(sig: ProblemSignature, args: unknown[]): string {
  if (sig.kind === "function") {
    const named = sig.params.map((p, i) => `${p.name} = ${JSON.stringify(args[i])}`);
    return (sig.oracle ? [...named, `hidden = ${JSON.stringify(args.at(-1))}`] : named).join(", ");
  }
  const [init, calls] = args as [unknown[], [string, ...unknown[]][]];
  const list = (a: unknown[]) => a.map((x) => JSON.stringify(x)).join(", ");
  return [`${sig.name}(${list(init)})`, ...calls.map(([m, ...a]) => `${m}(${list(a)})`)].join(" · ");
}

/* ------------------------------------------------------------------ judging */

const sortedJson = (v: unknown[]): string[] => v.map((x) => JSON.stringify(x)).sort();

function sameBag(a: unknown, b: unknown): boolean {
  return Array.isArray(a) && Array.isArray(b) && sameJson(sortedJson(a), sortedJson(b));
}

/** One comparison for every language, so the same answer is right or wrong everywhere. */
export function judgeResult(match: MatchRule, args: unknown[], actual: unknown, expected: unknown): boolean {
  switch (match) {
    case "exact":
      return sameJson(actual, expected);
    case "any-order":
      return sameBag(actual, expected);
    case "any-order-inside": {
      const inner = (v: unknown) => (Array.isArray(v) ? v.map((x) => (Array.isArray(x) ? sortedJson(x) : x)) : v);
      return sameBag(inner(actual), inner(expected));
    }
    case "topological": {
      if (!Array.isArray(expected) || expected.length === 0) return sameJson(actual, expected);
      const [n, edges] = args as [number, number[][]];
      if (!Array.isArray(actual) || !sameBag(actual, Array.from({ length: n }, (_, i) => i))) return false;
      return edges.every(([from, to]) => actual.indexOf(from) < actual.indexOf(to));
    }
    case "palindrome":
      return (
        typeof actual === "string" && typeof expected === "string" && actual.length === expected.length &&
        String(args[0]).includes(actual) && actual === [...actual].reverse().join("")
      );
    case "rearranged":
      if (typeof actual !== "string" || expected === "") return actual === expected;
      return sameBag([...actual], [...String(args[0])]) && ![...actual].some((c, i) => c === actual[i + 1]);
    case "peak": {
      const nums = args[0] as number[];
      const i = actual as number;
      if (!Number.isInteger(i) || i < 0 || i >= nums.length) return false;
      return (i === 0 || nums[i] > nums[i - 1]) && (i === nums.length - 1 || nums[i] > nums[i + 1]);
    }
  }
}

/* ----------------------------------------------------------------- starters */

const isNode = (t: string): boolean => /Node$/.test(t);

const JAVA: Record<ProblemValueType, string> = {
  int: "int", float: "double", bool: "boolean", string: "String",
  "int[]": "int[]", "string[]": "String[]", "int[][]": "int[][]",
  "char[]": "char[]", "string[][]": "String[][]", "char[][]": "char[][]",
  ListNode: "ListNode", TreeNode: "TreeNode", NextNode: "NextNode", GraphNode: "GraphNode",
};
const JAVA_RETURN: Partial<Record<ProblemValueType, string>> = {
  "int[][]": "List<List<Integer>>",
  "string[]": "List<String>",
  "string[][]": "List<List<String>>",
};
const CPP: Record<ProblemValueType, string> = {
  int: "int", float: "double", bool: "bool", string: "string",
  "int[]": "vector<int>", "string[]": "vector<string>", "int[][]": "vector<vector<int>>",
  "char[]": "vector<char>", "string[][]": "vector<vector<string>>", "char[][]": "vector<vector<char>>",
  ListNode: "ListNode*", TreeNode: "TreeNode*", NextNode: "NextNode*", GraphNode: "GraphNode*",
};
const PY: Record<ProblemValueType, string> = {
  int: "int", float: "float", bool: "bool", string: "str",
  "int[]": "list[int]", "string[]": "list[str]", "int[][]": "list[list[int]]",
  "char[]": "list[str]", "string[][]": "list[list[str]]", "char[][]": "list[list[str]]",
  ListNode: "ListNode | None", TreeNode: "TreeNode | None", NextNode: "NextNode | None", GraphNode: "GraphNode | None",
};

export const javaType = (t: ProblemValueType | "void"): string => (t === "void" ? "void" : JAVA[t]);
export const cppType = (t: ProblemValueType | "void"): string => (t === "void" ? "void" : CPP[t]);
const javaReturn = (t: ProblemValueType | "void"): string => (t === "void" ? "void" : (JAVA_RETURN[t] ?? JAVA[t]));
const pyType = (t: ProblemValueType | "void"): string => (t === "void" ? "None" : PY[t]);
const cppParam = (p: ProblemParam): string => `${CPP[p.type]}${/\]$|string/.test(p.type) ? "&" : ""} ${p.name}`;

const NODE_FIELDS: Record<string, [field: string, type: "int" | "self" | "list"][]> = {
  ListNode: [["val", "int"], ["next", "self"]],
  TreeNode: [["val", "int"], ["left", "self"], ["right", "self"]],
  NextNode: [["val", "int"], ["left", "self"], ["right", "self"], ["next", "self"]],
  GraphNode: [["val", "int"], ["neighbors", "list"]],
};

/** Which node classes a signature uses, so a starter can show them and a harness can ship them. */
export function nodeTypesOf(sig: ProblemSignature): string[] {
  const params = sig.kind === "function" ? [...sig.params.map((p) => p.type), sig.returns] : [...sig.init, ...sig.methods.flatMap((m) => m.params)].map((p) => p.type).concat(sig.methods.flatMap((m) => (m.returns === "void" ? [] : [m.returns])));
  return [...new Set(params.filter(isNode))];
}

function nodeComment(name: string, language: CodeLanguage): string {
  const fields = NODE_FIELDS[name];
  const type = (t: string, lang: "java" | "cpp") => (t === "int" ? "int" : t === "self" ? (lang === "cpp" ? `${name}*` : name) : lang === "cpp" ? `vector<${name}*>` : `List<${name}>`);
  const empty = (t: string, nil: string) => (t === "int" ? "0" : t === "self" ? nil : "[]");
  switch (language) {
    case "javascript":
      return `/**\n * A ${name} is already defined for you:\n${fields.map(([f, t]) => ` *   this.${f} = ${empty(t, "null")}`).join("\n")}\n */\n`;
    case "python":
      return `# A ${name} is already defined for you:\n${fields.map(([f, t]) => `#   self.${f} = ${empty(t, "None")}`).join("\n")}\n`;
    case "java":
    case "cpp":
      return `/**\n * A ${name} is already defined for you:\n${fields.map(([f, t]) => ` *   ${type(t, language)} ${f};`).join("\n")}\n */\n`;
  }
}

function oracleComment(o: Oracle, language: CodeLanguage): string {
  const name = language === "python" ? snake(o.name) : o.name;
  return `${language === "python" ? "#" : "//"} ${name}(${o.param}) is provided. Call it as often as you need.\n`;
}

/** The blank file someone starts from. */
export function starterFor(sig: ProblemSignature, language: CodeLanguage): string {
  const head = nodeTypesOf(sig).map((n) => nodeComment(n, language)).join("") + (sig.kind === "function" && sig.oracle ? oracleComment(sig.oracle, language) : "");
  if (sig.kind === "class") return head + classStarter(sig, language);
  const names = sig.params.map((p) => p.name).join(", ");
  switch (language) {
    case "javascript":
      return `${head}/**\n${sig.params.map((p) => ` * @param {${p.type}} ${p.name}`).join("\n")}\n * @return {${sig.returns}}\n */\nfunction ${sig.name}(${names}) {\n  // Your code here\n}\n`;
    case "python":
      return `${head}def ${snake(sig.name)}(${sig.params.map((p) => `${snake(p.name)}: ${PY[p.type]}`).join(", ")}) -> ${pyType(sig.returns)}:\n    # Your code here\n    pass\n`;
    case "java":
      return `${head}class Solution${sig.oracle ? " extends Judge" : ""} {\n    public ${sig.javaReturns ?? javaReturn(sig.returns)} ${sig.name}(${sig.params.map((p) => `${JAVA[p.type]} ${p.name}`).join(", ")}) {\n        // Your code here\n    }\n}\n`;
    case "cpp":
      return `${head}class Solution {\npublic:\n    ${cppType(sig.returns)} ${sig.name}(${sig.params.map(cppParam).join(", ")}) {\n        // Your code here\n    }\n};\n`;
  }
}

function classStarter({ name, init, methods }: ClassSignature, language: CodeLanguage): string {
  const names = (ps: ProblemParam[]) => ps.map((p) => p.name).join(", ");
  switch (language) {
    case "javascript":
      return `class ${name} {\n  constructor(${names(init)}) {\n    // Your code here\n  }\n${methods.map((m) => `\n  ${m.name}(${names(m.params)}) {\n    // Your code here\n  }\n`).join("")}}\n`;
    case "python": {
      const typed = (ps: ProblemParam[]) => ["self", ...ps.map((p) => `${snake(p.name)}: ${PY[p.type]}`)].join(", ");
      return `class ${name}:\n    def __init__(${typed(init)}):\n        # Your code here\n        pass\n${methods.map((m) => `\n    def ${snake(m.name)}(${typed(m.params)}) -> ${pyType(m.returns)}:\n        # Your code here\n        pass\n`).join("")}`;
    }
    case "java": {
      const typed = (ps: ProblemParam[]) => ps.map((p) => `${JAVA[p.type]} ${p.name}`).join(", ");
      return `class ${name} {\n    public ${name}(${typed(init)}) {\n        // Your code here\n    }\n${methods.map((m) => `\n    public ${javaReturn(m.returns)} ${m.name}(${typed(m.params)}) {\n        // Your code here\n    }\n`).join("")}}\n`;
    }
    case "cpp": {
      const typed = (ps: ProblemParam[]) => ps.map(cppParam).join(", ");
      return `class ${name} {\npublic:\n    ${name}(${typed(init)}) {\n        // Your code here\n    }\n${methods.map((m) => `\n    ${cppType(m.returns)} ${m.name}(${typed(m.params)}) {\n        // Your code here\n    }\n`).join("")}};\n`;
    }
  }
}
