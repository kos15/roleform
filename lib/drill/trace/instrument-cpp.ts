import { parser } from "@lezer/cpp";
import type { SyntaxNode } from "@lezer/common";
import { appError, err, ok, type Result } from "@/lib/domain/types";
import { CPP_COSTS, flatCosts, type Cost } from "./costs";
import { child, childrenOf, Declared, Edits, firstError, lineCounter, Pointers, unreadable, type Instrumented } from "./edits";

const COSTS = flatCosts(CPP_COSTS);
const METHODS = new Map<string, Set<Cost>>();
for (const [key, cost] of Object.entries(COSTS)) {
  const [kind, name] = key.split(".");
  if (kind === "call") continue;
  if (!METHODS.has(name)) METHODS.set(name, new Set());
  METHODS.get(name)!.add(cost);
}

const FUNCTION_LIKE = new Set(["FunctionDeclarator", "AbstractFunctionDeclarator"]);
const TYPES = new Set(["ClassSpecifier", "StructSpecifier"]);
const CONTAINER = /^(vector|string|map|set|multimap|multiset|unordered_\w+|deque|list|array|queue|stack|priority_queue|bitset)$/;
/** Something with a name of its own, so using it as a value makes a copy. */
const NAMED = new Set(["Identifier", "FieldExpression", "SubscriptExpression", "PointerExpression"]);
const COPIES_IN = /^(push|push_back|push_front|insert|emplace|emplace_back|emplace_front|insert_or_assign|try_emplace)$/;
const ALWAYS = /^(true|1)$/;
/** Algorithms that take a place in the middle as their second argument. */
const MIDDLE = /^(nth_element|rotate|partial_sort|inplace_merge)$/;

/** Algorithms that walk two ranges, given as four places. */
const PAIRED = /^(merge|includes|set_(union|intersection|difference|symmetric_difference))$/;

/** Words that end just before a `{` that opens a body, or come just before a type's name. */
const NOT_A_NAME = /^(const|override|final|noexcept|mutable|else|do|try|return|auto|default|delete|long|int|double|float|char|short|unsigned|signed|bool|void|struct|class|enum|union)$/;
const NOT_A_TYPE = /^(return|new|struct|class|enum|union|namespace|else|do|try|throw|case|goto|typename|operator|public|private|protected|virtual|co_return|co_yield)$/;

/**
 * The grammar reads `>>>` as an operator, so a type three templates deep looks
 * like arithmetic. It also takes `int x{};` for a function with an empty body,
 * and stops at a third value in `vector<int> v{1, 2, 3}`. It gets a copy, equal
 * in length, with `int` inside the first, `int x=0;` for the second and `|`
 * between the values of the third. Everything written or shown comes from the
 * member's own text.
 */
function readable(code: string): string {
  let out = code;
  let done = 0;
  for (const start of code.matchAll(/\b[a-z_]\w*</g)) {
    if (start.index < done) continue;
    const from = start.index + start[0].length;
    let depth = 1;
    let deepest = 1;
    let to = from;
    for (; to < code.length && depth > 0 && /[\w\s,:*&()<>]/.test(code[to]); to++) {
      if (code[to] === "<") deepest = Math.max(deepest, ++depth);
      else if (code[to] === ">") depth--;
    }
    if (depth !== 0 || deepest <= 2) continue;
    out = out.slice(0, from) + "int" + code.slice(from + 3, to - 1).replace(/\S/g, " ") + out.slice(to - 1);
    done = to;
  }

  // Braces and commas inside text or a comment say nothing.
  const bare = out.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])+'/g, (all) => (all[0] === "/" ? all.replace(/\S/g, " ") : all.replace(/\S/g, "_")));
  const copy = out.split("");
  let after = -1;
  for (let open = bare.indexOf("{"); open >= 0; open = bare.indexOf("{", open + 1)) {
    const start = Math.max(0, open - 200);
    const [, before, name] = /^([\s\S]*?)([A-Za-z_]\w*)?\s*(?:\[[^\]]*\]\s*)*$/.exec(bare.slice(start, open))!;
    if (!name || NOT_A_NAME.test(name)) continue;
    const type = before.trimEnd();
    // `int a{1}, b{2}`: the second follows the first one's closing brace.
    const next = after >= 0 && /^\s*,[\s*&]*$/.test(bare.slice(after + 1, start + before.length));
    if (!next && (!/[\w>*&]$/.test(type) || type.endsWith("->") || NOT_A_TYPE.test(/\w*$/.exec(type)![0]))) continue;
    const commas: number[] = [];
    let depth = 1;
    let close = open + 1;
    let nested = false;
    for (; close < bare.length; close++) {
      const c = bare[close];
      if (c === "{" && depth === 1 && /[{,]\s*$/.test(bare.slice(open, close))) nested = true;
      if ("([{".includes(c)) depth++;
      else if (")]}".includes(c) && --depth === 0) break;
      else if (c === "," && depth === 1) commas.push(close);
    }
    if (depth !== 0) continue;
    after = close;
    if (bare.slice(open + 1, close).trim() === "") {
      copy[open] = "=";
      copy[close] = "0";
    } else if (!nested) {
      for (const at of commas) copy[at] = bare.slice(at + 1, close).trim() === "" ? " " : "|";
    }
  }
  return copy.join("");
}

/** What we know of a variable from how it is written. */
interface CppType {
  /** An ordered map, where `m[key]` is a search. */
  ordered: boolean;
  /** Dimensions of a plain array; 0 when it isn't one. */
  dimensions: number;
  /** A number the compiler already knows, so an array of that size is a plain one. */
  fixed: boolean;
  /** Where its scope starts, when it holds its own value. A reference, a field and a global hold somebody else's. */
  own: number | null;
}
const SCOPES = new Set(["CompoundStatement", "FieldDeclarationList", "ForStatement", "ForRangeLoop", "IfStatement", "WhileStatement", "LambdaExpression", "FunctionDefinition", "Program"]);

/**
 * F36 — puts `_t_` calls into a C++ file (see `runtime-cpp.ts`).
 *
 * Each step passes references to the variables in scope, so nothing is copied
 * by being watched. A plain number or pointer is shown once it has been given
 * a value; before that it holds whatever was in memory.
 */
export function instrumentCpp(code: string, known: string[] = []): Result<Instrumented> {
  if (/^[ \t]*#[ \t]*define[ \t]+\w+\(/m.test(code)) return err(appError("invalid_input", "The visualiser can't follow macros yet. Everything else in the editor works as usual."));
  const tree = parser.parse(readable(code));
  const line = lineCounter(code);
  const wrong = firstError(tree);
  if (wrong !== null) return err(appError("invalid_input", unreadable(line(wrong))));

  const edits = new Edits(code);
  const pointers = new Pointers();
  const unknown = new Set<string>();
  const text = (n: SyntaxNode) => code.slice(n.from, n.to);
  const inside = (n: SyntaxNode) => childrenOf(n).slice(1, -1);
  const wrap = (n: SyntaxNode, before: string, inner: () => void, after = ")") => {
    edits.insert(n.from, before);
    inner();
    edits.insert(n.to, after);
  };

  /** What the file defines, and what it tells us about types. */
  const types = new Set<string>(known);
  const functions = new Set<string>(known);
  const variables = new Set<string>();
  /** Fields of a few bits each. */
  const narrow = new Set<string>();
  const names = new Declared<CppType>();
  const about = (n: SyntaxNode) => names.at(text(n), n.from);
  const PLAIN: CppType = { ordered: false, dimensions: 0, fixed: false, own: null };
  /** Numbers, and names of numbers, that the compiler can work out. */
  const isKnown = (written: string, pos: number) => !/\w\s*\(/.test(written) && (written.replace(/'[^']*'|\b\d[\w.']*/g, "").match(/[A-Za-z_]\w*/g) ?? []).every((v) => names.at(v, pos)?.fixed);
  /** Text in the file means a `+` may be putting some together. */
  const joins = /\bstring\b/.test(code);

  const declarators = (n: SyntaxNode) => childrenOf(n).filter((c) => /Declarator$|^(Field)?Identifier$/.test(c.name));
  function declared(n: SyntaxNode): string[] {
    if (n.name === "Identifier" || n.name === "FieldIdentifier") return [text(n)];
    if (n.name === "StructuredBindingDeclarator") return childrenOf(n).flatMap(declared);
    const first = childrenOf(n).find((c) => /Declarator$|^(Field)?Identifier$/.test(c.name));
    return first ? declared(first) : [];
  }
  /** `vector<int> dp(n);` reads as a function that takes an `n`. Inside a body it is a variable. */
  const looksLikeCall = (n: SyntaxNode): boolean => {
    let up = n.parent;
    while (up && up.name !== "CompoundStatement" && up.name !== "FieldDeclarationList") up = up.parent;
    const list = child(n, "ParameterList");
    return up?.name === "CompoundStatement" && up.parent?.name !== "NamespaceDefinition" && list !== null && inside(list).length > 0 && inside(list).filter((c) => c.name !== ",").every((c) => c.name === "ParameterDeclaration" && /^\w+$/.test(text(c)) && !childrenOf(c).some((x) => x.name === "PrimitiveType"));
  };
  const has = (n: SyntaxNode, name: string): boolean => n.name === name || childrenOf(n).some((c) => /Declarator$/.test(c.name) && has(c, name));
  const isFunction = (n: SyntaxNode): boolean => (n.name === "FunctionDeclarator" ? !looksLikeCall(n) : childrenOf(n).some((c) => /Declarator$/.test(c.name) && isFunction(c)));
  const typeOf = (n: SyntaxNode) => code.slice(n.from, (declarators(n)[0] ?? n).from).replace(/\b(const|static|constexpr|std::)\s*/g, "").trim();
  const functionName = (n: SyntaxNode): string => text(childrenOf(n)[0]);

  tree.iterate({
    enter: ({ node: n }) => {
      if (n.name === "FunctionDeclarator" && isFunction(n)) functions.add(functionName(n));
      else if (/^(Class|Struct|Union|Enum)Specifier$/.test(n.name)) {
        const name = child(n, "TypeIdentifier");
        if (name) types.add(text(name));
      } else if (n.name === "Enumerator" || (n.name === "PreprocDirective" && /^#\s*define/.test(text(n)))) names.add(text(child(n, "Identifier") ?? n), tree.topNode, { ...PLAIN, fixed: true });
      else if (n.name === "AliasDeclaration" || n.name === "TypeDefinition") types.add(text(childrenOf(n).filter((c) => c.name === "TypeIdentifier").at(n.name === "TypeDefinition" ? -1 : 0) ?? n));
      else if (/^(Declaration|FieldDeclaration|(Optional)?ParameterDeclaration|ForRangeLoop)$/.test(n.name)) {
        let scope = n;
        while (scope.parent && !SCOPES.has(scope.name)) scope = scope.parent;
        const ordered = /^(multi)?map\b/.test(typeOf(n));
        if (n.name === "FieldDeclaration" && child(n, "BitfieldClause")) declarators(n).flatMap(declared).forEach((v) => narrow.add(v));
        const constant = /\bconst(expr)?\b/.test(code.slice(n.from, (declarators(n)[0] ?? n).from));
        for (const d of declarators(n)) {
          if (isFunction(d)) continue;
          let dimensions = 0;
          for (let a: SyntaxNode | undefined = d; a; a = childrenOf(a).find((c) => /Declarator$/.test(c.name))) if (a.name === "ArrayDeclarator") dimensions++;
          const value = n.name === "FieldDeclaration" ? code.slice(d.to, n.to - 1) : code.slice(childrenOf(d)[0]?.to ?? d.to, d.to);
          const fixed = constant && /^\s*[={]/.test(value) && isKnown(value, n.from);
          for (const v of declared(d)) {
            variables.add(v);
            names.add(v, scope, { ordered, dimensions, fixed, own: has(d, "ReferenceDeclarator") || /^(FieldDeclarationList|Program)$/.test(scope.name) ? null : scope.from });
          }
        }
      }
    },
  });

  /** `flat`: arrays sized at run time, which have no type a template could name, and what to write for each. */
  /** `lends`: gives back a reference, so nothing is copied on the way out. */
  type Scope = { names: string[]; waiting: Set<string>; self: boolean; flat?: Map<string, string>; from: number; lends: boolean };
  /** Plain variables this statement gave a value to. */
  let assigned = new Set<string>();
  const inBlock = (s: Scope): Scope => ({ names: [...s.names], waiting: new Set(s.waiting), self: s.self, flat: new Map(s.flat), from: s.from, lends: s.lends });
  const values = (s: Scope): string => {
    const names = [...new Set(s.names)];
    return `"${[...(s.self ? ["this"] : []), ...names].join(",")}", {${[...(s.self ? ["_t_::ref(*this)"] : []), ...names.map((v) => s.flat?.get(v) ?? `_t_::ref(${v})`)].join(", ")}}`;
  };
  const at = (n: SyntaxNode, s: Scope) => `_t_::at(${line(n.from)}, ${values(s)});`;

  function visitBody(block: SyntaxNode, name: string, scope: Scope, header: SyntaxNode, taken: string[]): void {
    edits.insert(block.from + 1, ` _t_::Frame _f_("${name}", ${line(header.from)}, ${values(scope)});${taken.map((v) => ` _t_::taken(${v});`).join("")} `);
    statements(block, scope);
  }

  function statements(block: SyntaxNode, scope: Scope): void {
    childrenOf(block).forEach((c) => statement(c, scope));
  }

  function body(n: SyntaxNode, scope: Scope, first = ""): void {
    if (n.name === "CompoundStatement") {
      if (first) edits.insert(n.from + 1, first);
      return statements(n, inBlock(scope));
    }
    edits.insert(n.from, `{${first}`);
    statement(n, inBlock(scope));
    edits.insert(n.to, "}");
  }

  /** Counts each check of a loop, or says what to put in the body when there is nothing to check. */
  function check(parts: SyntaxNode[], header: SyntaxNode, scope: Scope): string {
    if (parts.length === 0 || ALWAYS.test(code.slice(parts[0].from, parts.at(-1)!.to))) return at(header, scope);
    if (parts[0].name === "Declaration") {
      declaration(parts[0], scope, false);
      return at(header, scope);
    }
    edits.insert(parts[0].from, `_t_::at(${line(header.from)}, ${values(scope)}) && (`);
    parts.forEach((p) => visit(p));
    edits.insert(parts.at(-1)!.to, ")");
    return "";
  }
  /** `after`: whether a statement may follow it, which counts what it filled. */
  function declaration(n: SyntaxNode, scope: Scope, after: boolean): void {
    const type = typeOf(n);
    const plain = childrenOf(n).some((c) => /^(PrimitiveType|SizedTypeSpecifier|ScopedTypeIdentifier)$/.test(c.name)) || (types.has(type) && !tree.topNode.getChildren("ClassSpecifier").length);
    const filled: string[] = [];
    const flat = (scope.flat ??= new Map());
    // `while (auto t = f())` and friends keep the value beside the name.
    const loose = childrenOf(n).some((c) => c.name === "InitDeclarator") ? [] : childrenOf(n).filter((c) => /Expression$|Literal$|^Number$/.test(c.name));
    for (const d of declarators(n)) {
      if (isFunction(d)) continue;
      const names = declared(d);
      names.forEach((v) => flat.delete(v));
      const array = has(d, "ArrayDeclarator");
      if (array) {
        const sizes: SyntaxNode[] = [];
        for (let a: SyntaxNode | null = d.name === "InitDeclarator" ? childrenOf(d)[0] : d; a?.name === "ArrayDeclarator"; a = childrenOf(a)[0]) sizes.push(...childrenOf(a).slice(1).filter((c) => c.name !== "[" && c.name !== "]"));
        sizes.forEach((s) => visit(s));
        if (sizes.some((s) => !isKnown(text(s), n.from))) flat.set(names[0], `_t_::flat((const ${type}*)${names[0]}, sizeof(${names[0]}) / sizeof(${type}))`);
      }
      if (has(d, "FunctionDeclarator")) {
        scope.names.push(...names);
        filled.push(...names);
      } else if (d.name === "InitDeclarator") {
        const value = childrenOf(d).at(-1)!;
        initial(value, d, names[0]);
        scope.names.push(...names);
        if (/^(ArgumentList|InitializerList)$/.test(value.name) && inside(value).length > 0 && !has(d, "PointerDeclarator") && !has(d, "ReferenceDeclarator")) filled.push(...names);
      } else if (loose.length > 0 || array || (!plain && !has(d, "PointerDeclarator"))) scope.names.push(...names);
      else names.forEach((v) => scope.waiting.add(v));
    }
    loose.forEach((c) => visit(c));
    if (after && filled.length > 0) edits.insert(n.to, filled.filter((v) => !flat.has(v)).map((v) => ` _t_::grown(${v});`).join(""));
  }

  /**
   * Whether using it as a value copies something with a name. A number the
   * compiler knows may have no address to look at, and nor has a bit-field.
   */
  function copied(n: SyntaxNode): boolean {
    if (n.name === "ConditionalExpression") return childrenOf(n).slice(-2).every(copied);
    if (n.name === "ParenthesizedExpression") return copied(childrenOf(n)[1]);
    return NAMED.has(n.name) && !about(n)?.fixed && !narrow.has(text(childrenOf(n).at(-1) ?? n));
  }

  function initial(value: SyntaxNode, target: SyntaxNode, name: string): void {
    if (value.name === "LambdaExpression") return lambda(value, name);
    if (has(target, "ReferenceDeclarator")) return visit(value);
    if (copied(value) || /(\.|->)\s*(front|back|top|at)\s*\([^()]*\)$/.test(text(value))) return wrap(value, "_t_::copy(", () => visit(value));
    visit(value);
  }

  function statement(n: SyntaxNode, scope: Scope, start = n.from): void {
    assigned = new Set();
    step(n, scope, start);
    for (const v of assigned) if (scope.waiting.delete(v)) scope.names.push(v);
  }

  function step(n: SyntaxNode, scope: Scope, start: number): void {
    const kids = childrenOf(n);
    switch (n.name) {
      case "CompoundStatement":
        return statements(n, inBlock(scope));
      case "ClassSpecifier":
      case "StructSpecifier":
        return visitType(n);
      case "Declaration":
        kids.filter((c) => TYPES.has(c.name)).forEach(visitType);
        if (child(n, "InitDeclarator") || declarators(n).some((d) => has(d, "FunctionDeclarator") && !isFunction(d))) edits.insert(start, at(n, scope));
        return declaration(n, scope, true);
      case "IfStatement": {
        edits.insert(start, at(n, scope));
        const inner = inBlock(scope);
        for (const c of inside(kids.find((k) => k.name === "ConditionClause")!)) {
          if (c.name === "Declaration") declaration(c, inner, false);
          else if (/Statement$/.test(c.name)) childrenOf(c).forEach((x) => visit(x));
          else visit(c);
        }
        const [then, , otherwise] = kids.slice(kids.findIndex((k) => k.name === "ConditionClause") + 1);
        body(then, inner);
        if (otherwise) body(otherwise, inner);
        return;
      }
      case "WhileStatement": {
        const inner = inBlock(scope);
        return body(kids[2], inner, check(inside(kids[1]), n, inner));
      }
      case "DoStatement": {
        const parts = inside(kids[3]);
        const always = parts.length > 0 && ALWAYS.test(text(parts[0]));
        body(kids[1], scope, always ? at(n, scope) : "");
        if (!always) check(parts, n, scope);
        return;
      }
      case "ForStatement": {
        const inner = inBlock(scope);
        const close = kids.findIndex((k) => k.name === ")");
        const [first, second] = semicolons(kids[1].to, kids[close].from);
        const parts = kids.slice(2, close);
        for (const p of parts.filter((c) => c.from < first)) p.name === "Declaration" ? declaration(p, inner, false) : visit(p);
        const pre = check(parts.filter((c) => c.from > first && c.from < second), n, inner);
        for (const p of parts.filter((c) => c.from > second)) {
          // What the body declared is gone by now, so a call in here must not look at it.
          if (calls(p)) edits.insert(p.from, `_t_::see(${values(inner)}), `);
          visit(p);
        }
        return body(kids[close + 1], inner, pre);
      }
      case "ForRangeLoop": {
        // One check before the first item, then one after each: n + 1 in all.
        const close = kids.findIndex((k) => k.name === ")");
        const range = kids[close - 1];
        const item = kids[close - 2];
        edits.insert(start, at(n, scope));
        visit(range);
        const inner = inBlock(scope);
        const names = declared(item);
        inner.names.push(...names);
        names.forEach((v) => inner.flat!.delete(v));
        const copies = item.name === "Identifier" && !/^(int|char|bool|long|double|float|unsigned|size_t|short)\b/.test(typeOf(n).replace(/^for\s*\(\s*/, ""));
        return body(kids[close + 1], inner, at(n, inner) + (copies ? ` _t_::copied(${names[0]});` : ""));
      }
      case "SwitchStatement":
        edits.insert(start, at(n, scope));
        visit(kids[1]);
        for (const c of inside(kids[2])) {
          const inner = inBlock(scope);
          const rest = childrenOf(c);
          for (const s of rest) if (/Statement$|^Declaration$/.test(s.name)) statement(s, inner);
        }
        return;
      case "ReturnStatement": {
        edits.insert(start, at(n, scope));
        const value = kids[1];
        // A variable of its own is moved out. Anything it only had a name for is copied.
        const moved = value?.name === "Identifier" && (about(value)?.own ?? -1) >= scope.from;
        if (value && !scope.lends && !moved && !isArray(value) && copied(value)) return wrap(value, "_t_::copy(", () => visit(value));
        return kids.forEach((c) => visit(c));
      }
      case "LabeledStatement":
        return step(kids.at(-1)!, scope, start);
      case "ExpressionStatement":
      case "BreakStatement":
      case "ContinueStatement":
      case "GotoStatement":
        edits.insert(start, at(n, scope));
        return kids.forEach((c) => visit(c));
      case "TryStatement":
        return kids.forEach((c) => (c.name === "CompoundStatement" ? statements(c, inBlock(scope)) : undefined));
      default:
        return kids.forEach((c) => visit(c));
    }
  }

  /** Whether writing it twice would do something twice. */
  const acts = (n: SyntaxNode): boolean => /^(Call|Update|Assignment)Expression$/.test(n.name) || childrenOf(n).some(acts);
  /** Dimensions left in `a`, or in a row of a grid. More than none is an array where an algorithm wants a pointer. */
  function dimensionsOf(n: SyntaxNode): number {
    let depth = 0;
    let at = n;
    for (; at.name === "SubscriptExpression"; at = childrenOf(at)[0]) depth++;
    return at.name === "Identifier" ? Math.max(0, (about(at)?.dimensions ?? 0) - depth) : 0;
  }
  const isArray = (n: SyntaxNode): boolean => dimensionsOf(n) > 0;

  const calls = (n: SyntaxNode): boolean => n.name === "CallExpression" || childrenOf(n).some(calls);

  /** The two `;` of a `for`, which the tree leaves out. */
  function semicolons(from: number, to: number): [number, number] {
    const found: number[] = [];
    let depth = 0;
    for (let i = from; i < to; i++) {
      const c = code[i];
      if (c === '"' || c === "'") for (i++; i < to && code[i] !== c; i++) i += code[i] === "\\" ? 1 : 0;
      else if ("([{".includes(c)) depth++;
      else if (")]}".includes(c)) depth--;
      else if (c === ";" && depth === 0) found.push(i);
    }
    return [found[0] ?? from, found[1] ?? to];
  }

  function visitFunction(n: SyntaxNode, owner: string, self: boolean): void {
    const block = child(n, "CompoundStatement");
    let head: SyntaxNode | null = n;
    while (head && head.name !== "FunctionDeclarator") head = childrenOf(head).find((c) => /Declarator$/.test(c.name)) ?? null;
    if (!block || !head || /\bconstexpr\b/.test(code.slice(n.from, head.from))) return;
    const lends = childrenOf(n).some((c) => c.name === "ReferenceDeclarator");
    const isStatic = /\bstatic\b/.test(code.slice(n.from, head.from));
    const { names, taken } = parameters(head);
    const name = functionName(head);
    const inits = child(n, "FieldInitializerList");
    if (inits) childrenOf(inits).forEach((c) => visit(c));
    visitBody(block, name === owner ? `new ${owner}` : name.replace(/"/g, ""), { names, waiting: new Set(), self: self && !isStatic, from: n.from, lends }, n, taken);
  }

  /** `taken`: passed by value, so the call made a copy. */
  function parameters(head: SyntaxNode): { names: string[]; taken: string[] } {
    const names: string[] = [];
    const taken: string[] = [];
    const list = child(head, "ParameterList");
    for (const p of list ? childrenOf(list) : []) {
      const d = declarators(p)[0];
      if (!d) continue;
      names.push(...declared(d));
      if (d.name === "Identifier" && !/^(int|char|bool|double|float|long|unsigned|size_t|short)\b/.test(typeOf(p))) taken.push(text(d));
    }
    return { names, taken };
  }

  function lambda(n: SyntaxNode, name: string | null): void {
    const block = child(n, "CompoundStatement")!;
    const only = childrenOf(block).slice(1, -1);
    // A one-line comparator is part of the call it is given to.
    if (name === null && only.length === 1 && only[0].name === "ReturnStatement") return childrenOf(only[0]).forEach((c) => visit(c));
    const head = child(n, "AbstractFunctionDeclarator");
    const { names, taken } = head ? parameters(head) : { names: [], taken: [] };
    visitBody(block, name ?? "lambda", { names, waiting: new Set(), self: false, from: n.from, lends: head !== null && /->[^{]*&\s*$/.test(text(head)) }, n, taken);
  }

  function visitType(n: SyntaxNode): void {
    const block = child(n, "FieldDeclarationList");
    if (!block) return;
    const id = child(n, "TypeIdentifier");
    const name = id ? text(id) : "struct";
    const fields = childrenOf(block)
      .filter((c) => c.name === "FieldDeclaration" && !/^\s*static\b/.test(text(c)))
      .flatMap((c) => declarators(c).filter((d) => !isFunction(d)).flatMap(declared));
    for (const c of childrenOf(block)) {
      if (c.name === "FunctionDefinition") visitFunction(c, name, fields.length > 0);
      else if (c.name === "TemplateDeclaration") childrenOf(c).filter((x) => x.name === "FunctionDefinition").forEach((x) => visitFunction(x, name, fields.length > 0));
      else if (c.name === "FieldDeclaration") {
        childrenOf(c).filter((x) => TYPES.has(x.name)).forEach(visitType);
        // A field's own function object is still a function worth watching.
        const value = child(c, "LambdaExpression");
        if (value) lambda(value, declarators(c).flatMap(declared)[0] ?? null);
      } else if (TYPES.has(c.name)) visitType(c);
    }
    if (fields.length > 0) edits.insert(block.to - 1, ` public: void trace_fields(_t_::Fields& _v_) const { _v_.type("${name}"); ${fields.map((f) => `_v_("${f}", ${f});`).join(" ")} } `);
  }

  function visitCall(n: SyntaxNode): void {
    const [callee, list] = childrenOf(n);
    const args = inside(list).filter((c) => c.name !== ",");
    const visitArgs = () => args.forEach((a) => visit(a));
    if (callee.name === "FieldExpression") {
      const parts = childrenOf(callee);
      const object = parts[0];
      const name = text(parts.at(-1)!).replace(/<[\s\S]*$/, "");
      const costs = METHODS.get(name);
      const given = () => {
        if (!COPIES_IN.test(name)) return visitArgs();
        for (const a of args) (a.name === "InitializerList" ? inside(a) : [a]).forEach((x) => (copied(x) ? wrap(x, "_t_::copy(", () => visit(x)) : visit(x)));
      };
      if (object.name === "this" || !costs) {
        if (!costs && !functions.has(name) && !variables.has(name)) unknown.add(name);
        visit(object);
        return visitArgs();
      }
      const priced = [...costs].filter((c) => c !== "0");
      if (priced.length === 0) {
        visit(object);
        return given();
      }
      if (costs.has("made")) return wrap(n, "_t_::made(", () => (visit(object), visitArgs()));
      if (costs.has("grow") && !acts(object)) {
        const whole = text(callee).slice(0, object.to - object.from);
        return wrap(n, "(", () => (visit(object), visitArgs()), `, _t_::grown(${code.slice(object.to, parts.at(-1)!.from).includes("->") ? `*${whole}` : whole}))`);
      }
      if (costs.has("arg")) {
        visit(object);
        // `compare(from, length, other)` walks what it is given, not the whole string.
        const walked = name === "compare" ? args.at(-1) : args[0];
        return args.forEach((a) => (a === walked ? wrap(a, "_t_::sized(", () => visit(a)) : visit(a)));
      }
      wrap(object, `_t_::on("${name}", `, () => visit(object));
      return given();
    }
    if (!/^(Identifier|ScopedIdentifier|TemplateFunction)$/.test(callee.name)) {
      visit(callee);
      return visitArgs();
    }
    const name = text(callee).replace(/<[\s\S]*$/, "").split("::").at(-1)!.trim();
    if (functions.has(name) || types.has(name) || (callee.name === "Identifier" && about(callee))) return visitArgs();
    if (CONTAINER.test(name)) return args.length === 0 ? undefined : wrap(n, "_t_::made(", visitArgs);
    const cost = COSTS[`call.${name}`];
    if (cost === undefined) unknown.add(name);
    if (cost === "made") return wrap(n, "_t_::made(", visitArgs);
    if (cost === "back") return wrap(n, "_t_::back(", visitArgs);
    if (cost === "bytes" && args.length === 3) {
      const [to] = args;
      const written = text(to).replace(/\s+/g, " ");
      const left = dimensionsOf(to);
      visit(to);
      visit(args[1]);
      return wrap(args[2], "_t_::bytes(", () => visit(args[2]), `, sizeof(${left > 0 ? written + "[0]".repeat(left) : `remove_all_extents_t<remove_reference_t<decltype(*(${written}))>>`}))`);
    }
    if (cost === "arg" && args[0]) return wrap(args[0], "_t_::sized(", () => visit(args[0]));
    if (((cost === "n" || cost === "sort" || cost === "log") && args.length > 0) || (cost === "step" && args.length > 1)) {
      const priced = MIDDLE.test(name) && args.length > 2 ? "wide" : PAIRED.test(name) && args.length > 3 ? "both" : "algo";
      edits.insert(n.from, `_t_::${priced}("${cost}", [](auto&&... _a_) -> decltype(auto) { return `);
      edits.insert(list.from + 1, "std::forward<decltype(_a_)>(_a_)...); }, ");
      // An array sized at run time has no type to pass on; a pointer to its start always does.
      if (args.length > 1 && !/\branges\b/.test(text(callee))) return args.forEach((a) => (isArray(a) ? wrap(a, "(", () => visit(a), " + 0)") : visit(a)));
    }
    visitArgs();
  }

  function visit(n: SyntaxNode): void {
    const kids = childrenOf(n);
    switch (n.name) {
      case "CallExpression":
        return visitCall(n);
      case "LambdaExpression":
        return lambda(n, null);
      case "NewExpression":
        if (kids.some((c) => c.name === "NewDeclarator")) unknown.add("new[]");
        else return wrap(n, "_t_::fresh(", () => kids.forEach((c) => visit(c)));
        break;
      case "DeleteExpression":
        if (!acts(n)) edits.insert(n.from, `_t_::freed(${text(kids.at(-1)!)}), `);
        return;
      case "PointerExpression":
        if (code[n.from] === "&" && kids.at(-1)!.name !== "ScopedIdentifier") return wrap(n, "_t_::addr(", () => kids.forEach((c) => visit(c)));
        break;
      case "BinaryExpression": {
        // `a + b + c` is one new text, and only the compiler knows whether it is text at all.
        const plus = (x: SyntaxNode) => x.name === "BinaryExpression" && text(childrenOf(x)[1]) === "+";
        if (joins && plus(n) && !(n.parent && plus(n.parent) && n.parent.firstChild!.from === n.from) && !kids.every((c) => c.name !== "Identifier" && /^[\s\d+*/'-]*$/.test(text(c)))) return wrap(n, "_t_::joined(", () => kids.forEach((c) => visit(c)));
        break;
      }
      case "SubscriptExpression": {
        const [array, , index] = kids;
        if (index?.name === "Identifier") {
          if (array.name === "Identifier" && !about(array)?.ordered) pointers.add(text(array), text(index));
          else if (array.name === "SubscriptExpression" && childrenOf(array)[0].name === "Identifier") pointers.add(`${text(childrenOf(array)[0])}[]`, text(index));
        }
        if (array.name === "Identifier" && about(array)?.ordered) edits.insert(array.from, '_t_::on("[]", '), edits.insert(array.to, ")");
        break;
      }
      case "AssignmentExpression": {
        const target = kids[0];
        const value = kids.at(-1)!;
        const op = code.slice(target.to, value.from).trim();
        if (target.name === "Identifier") assigned.add(text(target));
        visit(target);
        if (op === "=") return initial(value, target, text(target));
        if (op === "+=" && joins && !about(value)?.fixed && !/^(BinaryExpression|Number|CharLiteral|InitializerList)$/.test(value.name)) return wrap(value, "_t_::added(", () => visit(value));
        return visit(value);
      }
    }
    kids.forEach((c) => visit(c));
  }

  const outside: string[] = [];
  function top(n: SyntaxNode): void {
    if (TYPES.has(n.name)) visitType(n);
    else if (n.name === "FunctionDefinition") visitFunction(n, "", false);
    else if (n.name === "TemplateDeclaration" || n.name === "NamespaceDefinition" || (n.name === "CompoundStatement" && n.parent?.name === "NamespaceDefinition")) childrenOf(n).forEach(top);
    else if (n.name === "Declaration") {
      childrenOf(n).filter((c) => TYPES.has(c.name)).forEach(visitType);
      for (const d of declarators(n)) {
        if (isFunction(d)) continue;
        const value = d.name === "InitDeclarator" ? child(d, "LambdaExpression") : null;
        if (value) lambda(value, declared(d)[0]);
        else outside.push(...declared(d));
      }
    }
  }
  childrenOf(tree.topNode).forEach(top);
  const watched = outside.map((v) => ` static bool _t_${v}_ = (_t_::outside("${v}", _t_::ref(${v})), true);`).join("");
  return ok({ code: edits.apply() + (watched ? `\n${watched}` : ""), unknown: [...unknown].sort(), pointers: pointers.list() });
}
