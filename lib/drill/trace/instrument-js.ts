import { parser } from "@lezer/javascript";
import type { SyntaxNode } from "@lezer/common";
import { appError, err, ok, type Result } from "@/lib/domain/types";
import { JS_CONSTRUCTORS, JS_FREE, JS_FUNCTIONS } from "./costs";
import { child, childrenOf, Edits, firstError, lineCounter, Pointers, unreadable, type Instrumented } from "./edits";

const FUNCTIONS = new Set(["ArrowFunction", "FunctionExpression", "FunctionDeclaration", "MethodDeclaration"]);
const isFunctionValue = (n: SyntaxNode | undefined) => n !== undefined && (n.name === "ArrowFunction" || n.name === "FunctionExpression");

/**
 * The grammar we have can't read `[a[i], a[j]] = [a[j], a[i]]`: a pattern whose
 * targets are not plain names. It reads a copy, equal in length, with a `+` for
 * that `=`; `targets` is where each such pattern starts.
 */
function readable(code: string): { copy: string; targets: Set<number> } {
  const targets = new Set<number>();
  if (firstError(parser.parse(code)) === null) return { copy: code, targets };
  const bare = code.split("");
  parser.parse(code).iterate({
    enter: (n) => {
      if (/^(LineComment|BlockComment|String|TemplateString|RegExp)$/.test(n.name)) bare.fill(" ", n.from, n.to);
    },
  });
  const seen = bare.join("");
  const copy = code.split("");
  /** Whether what ends here ends in a header's `)`, as in `if (a) [x, y] = [y, x]`. */
  const afterHeader = (before: string): boolean => {
    if (!before.endsWith(")")) return false;
    let i = before.length - 1;
    for (let depth = 0; i >= 0; i--) if (before[i] === ")") depth++;
    else if (before[i] === "(" && --depth === 0) break;
    return /\b(if|while|for)\s*$/.test(before.slice(0, Math.max(0, i)));
  };
  for (const end of seen.matchAll(/([\]}])\s*=(?![=>])/g)) {
    let from = end.index;
    for (let depth = 0; from >= 0; from--) {
      if (end[1] === "]" ? seen[from] === "]" : seen[from] === "}") depth++;
      else if (end[1] === "]" ? seen[from] === "[" : seen[from] === "{") if (--depth === 0) break;
    }
    const before = seen.slice(0, Math.max(0, from)).trimEnd();
    // After a value, `[` is an index; after `const` it is a pattern the grammar can read.
    if (from < 0 || (end[1] === "}" ? !before.endsWith("(") : /[\w$)\]]$/.test(before) && !/\b(return|else|do)$/.test(before) && !afterHeader(before))) continue;
    targets.add(from);
    copy[end.index + end[0].length - 1] = "+";
  }
  return { copy: copy.join(""), targets };
}

/**
 * F36 — puts `__t` calls into a JavaScript file (see `runtime-js.ts` for what
 * they do). `known` are names the judge defines, like `isBadVersion`.
 */
export function instrumentJs(code: string, known: string[] = []): Result<Instrumented> {
  const { copy, targets } = readable(code);
  const tree = parser.parse(copy);
  const line = lineCounter(code);
  const wrong = firstError(tree);
  if (wrong !== null) return err(appError("invalid_input", unreadable(line(wrong))));

  const edits = new Edits(code);
  const pointers = new Pointers();
  const unknown = new Set<string>();
  const declared = new Set<string>(known);
  let unsupported: string | null = null;
  const text = (n: SyntaxNode) => code.slice(n.from, n.to);

  tree.iterate({
    enter: (n) => {
      if (n.name === "VariableDefinition") declared.add(code.slice(n.from, n.to));
      if (n.name === "Star" || n.name === "YieldExpression" || n.name === "yield") unsupported ??= "generators";
      if (n.name === "async" || n.name === "await" || n.name === "AwaitExpression") unsupported ??= "async code";
    },
  });
  if (unsupported) return err(appError("invalid_input", `The visualiser can't follow ${unsupported} yet. Everything else in the editor works as usual.`));

  /** Names one function can see, block by block. Only what is declared above a line is ever read there. */
  type Scope = { names: string[]; self: boolean };
  const vars = (s: Scope): string => `() => [${[...(s.self ? [`["this", this]`] : []), ...[...new Set(s.names)].map((n) => `["${n}", ${n}]`)].join(", ")}]`;
  const at = (n: SyntaxNode, s: Scope) => `__t.at(${line(n.from)}, ${vars(s)});`;
  /** `own`: names a block declares itself. Until it does, the outer ones of that name can't be read there. */
  const inBlock = (s: Scope, own: string[] = []): Scope => ({ names: s.names.filter((n) => !own.includes(n)), self: s.self });
  const lexical = (nodes: SyntaxNode[]) => nodes.flatMap((c) => (c.name === "VariableDeclaration" && childrenOf(c)[0].name !== "var" ? namesOf(c) : []));

  /** The names a pattern or a parameter list defines, not those of functions in its defaults. */
  function definedIn(n: SyntaxNode): string[] {
    if (n.name === "VariableDefinition") return [text(n)];
    return FUNCTIONS.has(n.name) || n.name === "ClassExpression" ? [] : childrenOf(n).flatMap(definedIn);
  }

  const namesOf = (declaration: SyntaxNode): string[] => {
    const kids = childrenOf(declaration);
    return kids.filter((_, i) => kids[i - 1]?.name !== "Equals").flatMap(definedIn);
  };

  /** `t` in `[h, ...t]`: a copy of what is left. In a parameter list of its own, `...xs` is only the arguments. */
  const restsIn = (n: SyntaxNode): string[] =>
    FUNCTIONS.has(n.name) || n.name === "ClassExpression"
      ? []
      : childrenOf(n).flatMap((c, i, all) => (all[i - 1]?.name === "Spread" && c.name === "VariableDefinition" && n.name !== "ParamList" ? [text(c)] : restsIn(c)));
  const copied = (names: string[]) => names.map((v) => `__t.made(${v});`).join("");

  /** Whether a function's own `this` is used, looking through arrows but not into other functions. */
  const usesThis = (n: SyntaxNode): boolean =>
    childrenOf(n).some((c) => c.name === "this" || (!/^(FunctionExpression|FunctionDeclaration|ClassBody)$/.test(c.name) && !(c.name === "Property" && child(c, "ParamList")) && usesThis(c)));

  function visitFunction(n: SyntaxNode, name: string, self: boolean, traceExpression: boolean): void {
    const params = child(n, "ParamList");
    if (params) childrenOf(params).forEach((c) => visit(c));
    const scope: Scope = { names: params ? definedIn(params) : [], self };
    const rests = params ? restsIn(params) : [];
    const block = child(n, "Block");
    if (block) {
      edits.insert(block.from + 1, `__t.in(${JSON.stringify(name)}, ${line(n.from)}, ${vars(scope)}); try {${copied(rests)}`);
      visitStatements(block, scope);
      edits.insert(block.to - 1, "} finally { __t.out(); }");
      return;
    }
    const body = childrenOf(n).at(-1)!;
    const first = rests.map((v) => `__t.made(${v}), `).join("");
    if (!traceExpression) {
      if (first) edits.insert(body.from, `(${first}`);
      visit(body);
      return first ? edits.insert(body.to, ")") : undefined;
    }
    edits.insert(body.from, `__t.fn(${JSON.stringify(name)}, ${line(body.from)}, ${vars(scope)}, () => (${first}`);
    visit(body);
    edits.insert(body.to, "))");
  }

  function visitStatements(block: SyntaxNode, scope: Scope): void {
    childrenOf(block).forEach((c) => statement(c, scope));
  }

  const visitBlock = (n: SyntaxNode, scope: Scope) => visitStatements(n, inBlock(scope, lexical(childrenOf(n))));

  /** What to run first in a body, written for what can be seen from there. */
  type First = (s: Scope) => string;

  /** The body of an if or a loop, in braces if it has none. */
  function body(n: SyntaxNode, scope: Scope, first: First = () => ""): void {
    if (n.name === "Block") {
      edits.insert(n.from + 1, first(inBlock(scope, lexical(childrenOf(n)))));
      return visitBlock(n, scope);
    }
    edits.insert(n.from, `{${first(scope)}`);
    if (n.name !== ";") statement(n, inBlock(scope));
    edits.insert(n.to, "}");
  }

  /** Counts each check. A condition that is always true has none, so the body counts it. */
  function check(from: SyntaxNode | null, to: SyntaxNode | null, header: SyntaxNode, scope: Scope): First | undefined {
    if (!from || !to || /^(true|1)$/.test(code.slice(from.from, to.to).trim())) return (s) => at(header, s);
    edits.insert(from.from, `__t.on(${line(header.from)}, ${vars(scope)}) && (`);
    for (let c: SyntaxNode | null = from; c; c = c.to >= to.to ? null : c.nextSibling) visit(c);
    edits.insert(to.to, ")");
    return undefined;
  }

  function statement(n: SyntaxNode, scope: Scope, start = n.from): void {
    const kids = childrenOf(n);
    switch (n.name) {
      case "Block":
        return visitBlock(n, scope);
      case "FunctionDeclaration":
        return visitFunction(n, text(child(n, "VariableDefinition")!), usesThis(n), true);
      case "ClassDeclaration":
        return visitClass(n);
      case "VariableDeclaration": {
        const values = kids.filter((_, i) => kids[i - 1]?.name === "Equals");
        if (values.some((v) => !isFunctionValue(v))) edits.insert(start, at(n, scope));
        declaration(n);
        scope.names.push(...namesOf(n));
        const rests = restsIn(n);
        if (rests.length > 0) edits.insert(n.to, `;${copied(rests)}`);
        return;
      }
      case "IfStatement": {
        edits.insert(start, at(n, scope));
        visit(kids[1]);
        body(kids[2], scope);
        if (kids[4]) body(kids[4], scope);
        return;
      }
      case "WhileStatement": {
        const inside = childrenOf(kids[1]);
        return body(kids[2], scope, check(inside[1], inside.at(-2)!, n, scope));
      }
      case "DoStatement": {
        const inside = childrenOf(kids[3]);
        // The check comes after the body, and its insertions must too: the body goes first.
        const always = /^(true|1)$/.test(code.slice(inside[1].from, inside.at(-2)!.to).trim());
        body(kids[1], scope, always ? (s) => at(n, s) : undefined);
        if (!always) check(inside[1], inside.at(-2)!, n, scope);
        return;
      }
      case "ForStatement":
        return forStatement(n, kids, scope);
      case "SwitchStatement": {
        edits.insert(start, at(n, scope));
        visit(kids[1]);
        // The braces are one block, whichever label a name is declared under.
        const all = inBlock(scope, lexical(childrenOf(kids[2])));
        let block = inBlock(all);
        for (const c of childrenOf(kids[2])) {
          if (c.name === "CaseLabel" || c.name === "DefaultLabel") {
            block = inBlock(all); // a name declared under one label may not exist under the next
            childrenOf(c).forEach((x) => visit(x));
          } else if (c.name !== "{" && c.name !== "}") statement(c, block);
        }
        return;
      }
      case "TryStatement":
        for (const c of kids) {
          if (c.name === "Block") visitBlock(c, scope);
          else if (c.name === "CatchClause" || c.name === "FinallyClause") {
            const inner = inBlock(scope);
            inner.names.push(...childrenOf(c).filter((x) => x.name !== "Block").flatMap(definedIn));
            visitBlock(child(c, "Block")!, inner);
          }
        }
        return;
      case "LabeledStatement":
        return statement(kids.at(-1)!, scope, start);
      case "ExpressionStatement":
      case "ReturnStatement":
      case "ThrowStatement":
      case "BreakStatement":
      case "ContinueStatement":
        if (kids.length === 1 && kids[0].name === ";") return;
        edits.insert(start, at(n, scope));
        kids.forEach((c) => visit(c));
        if (kids[0].name === "AssignmentExpression" && restsIn(childrenOf(kids[0])[0]).length > 0) edits.insert(n.to, `;${copied(restsIn(childrenOf(kids[0])[0]))}`);
        return;
      default:
        return kids.forEach((c) => visit(c));
    }
  }

  function declaration(n: SyntaxNode): void {
    const kids = childrenOf(n);
    kids.forEach((c, i) => visit(c, kids[i - 1]?.name === "Equals" && kids[i - 2] ? text(kids[i - 2]) : undefined));
  }

  function forStatement(n: SyntaxNode, kids: SyntaxNode[], outer: Scope): void {
    const spec = kids[1];
    const inside = childrenOf(spec);
    if (spec.name === "ForOfSpec" || spec.name === "ForInSpec") {
      const i = inside.findIndex((c) => c.name === "of" || c.name === "in");
      const items = inside[i + 1];
      const over = inside[i].name === "in";
      const names = inside.slice(0, i).flatMap(definedIn);
      const scope = inBlock(outer, names);
      if (over) edits.replace(inside[i].from, inside[i].to, "of");
      edits.insert(items.from, `__t.each(${line(n.from)}, ${vars(scope)}, ${over ? "__t.keys(" : ""}`);
      visit(items);
      edits.insert(items.to, over ? "))" : ")");
      scope.names.push(...names);
      const rests = inside.slice(0, i).flatMap(restsIn);
      return body(kids[2], scope, () => copied(rests));
    }
    const scope = inBlock(outer);
    let i = 1;
    if (inside[i].name === "VariableDeclaration") {
      declaration(inside[i]);
      scope.names.push(...namesOf(inside[i]));
      i++;
    } else {
      for (; inside[i].name !== ";"; i++) visit(inside[i]);
      i++;
    }
    const from = i;
    while (inside[i].name !== ";") i++;
    const first = check(from < i ? inside[from] : null, from < i ? inside[i - 1] : null, n, scope);
    for (i++; i < inside.length - 1; i++) visit(inside[i]);
    body(kids[2], scope, first);
  }

  function visitClass(n: SyntaxNode): void {
    const name = child(n, "VariableDefinition");
    const parent = childrenOf(n).some((c) => c.name === "extends");
    const block = child(n, "ClassBody")!;
    const hidden: string[] = [];
    for (const c of childrenOf(block)) {
      if (c.name === "MethodDeclaration") {
        const method = childrenOf(c).find((x) => x.name === "PropertyDefinition" || x.name === "PrivatePropertyDefinition");
        const isNew = method !== undefined && text(method) === "constructor";
        const isStatic = child(c, "static") !== null;
        visitFunction(c, isNew ? `new ${name ? text(name) : "object"}` : method ? text(method) : "method", !isStatic && !(isNew && parent), true);
      } else if (c.name === "PropertyDeclaration") {
        const secret = child(c, "PrivatePropertyDefinition");
        if (secret && !child(c, "static")) hidden.push(text(secret));
        const kids = childrenOf(c);
        kids.forEach((x, i) => visit(x, kids[i - 1]?.name === "Equals" && kids[i - 2] ? text(kids[i - 2]) : undefined));
      }
    }
    // `Object.keys` can't see a private field, so the class says what is in them.
    if (hidden.length > 0) edits.insert(block.to - 1, `;__fields() { return [${hidden.map((h) => `["${h}", this.${h}]`).join(", ")}]; }`);
  }

  /** The `?.` in `a?.b().c()`: when a is missing, all that follows is skipped too, which a wrapper would undo. */
  function skips(n: SyntaxNode): SyntaxNode | null {
    const isLink = (x: SyntaxNode) => x.name === "MemberExpression" || x.name === "CallExpression";
    const [below] = childrenOf(n);
    let c = n.name === "CallExpression" && below.name === "MemberExpression" ? childrenOf(below)[0] : below;
    for (; isLink(c); c = childrenOf(c)[0]) if (childrenOf(c).some((x) => x.name === "?.")) return c;
    return null;
  }

  /** Leaves everything after that `?.` as it is, and names the calls it can't price there. */
  function chain(n: SyntaxNode, from: SyntaxNode): void {
    for (let c = n; ; c = childrenOf(c)[0]) {
      const [first, ...rest] = childrenOf(c);
      rest.forEach((x) => visit(x));
      if (c.name === "CallExpression") unknown.add(text(first.name === "MemberExpression" ? childrenOf(first).at(-1)! : first));
      if (c.from === from.from && c.to === from.to) return visit(first);
    }
  }

  function visitCall(n: SyntaxNode): void {
    const [callee] = childrenOf(n);
    let wrapped = false;
    if (callee.name === "VariableName") {
      const name = text(callee);
      if (!declared.has(name)) {
        if (JS_FUNCTIONS.made.includes(name)) wrapped = true;
        else if (!JS_FUNCTIONS.free.includes(name)) unknown.add(name);
      }
    }
    if (wrapped) edits.insert(n.from, "__t.made(");
    const given = childrenOf(childrenOf(n)[1])[1];
    if (callee.name === "VariableName" && text(callee) === "String" && !declared.has("String") && given.name !== ")") {
      edits.insert(given.from, "__t.str(");
      visit(given);
      return edits.insert(given.to, ")");
    }
    if (callee.name === "MemberExpression") visitMethod(callee);
    else visit(callee);
    childrenOf(n).slice(1).forEach((c) => visit(c));
    if (wrapped) edits.insert(n.to, ")");
  }

  /** `list.push` in `list.push(x)` becomes `__t.m(list, "push")`, which charges what the call costs. */
  function visitMethod(n: SyntaxNode): void {
    const kids = childrenOf(n);
    const prop = kids.at(-1)!;
    const object = kids[0];
    const index = kids.length === 3 && prop.name === "PropertyName" ? prop : null;
    const free = object.name === "super" || object.name === "this" || (object.name === "VariableName" && JS_FREE.includes(text(object)) && !declared.has(text(object)));
    if (!index || free) return visit(n);
    // 1: `a?.b()`, where a may be missing. 2: `a.b?.()`, where b may be.
    const optional = (code.slice(object.to, prop.from).includes("?.") ? 1 : 0) + (/^\s*\?\./.test(code.slice(prop.to, n.parent!.to)) ? 2 : 0);
    edits.insert(object.from, "__t.m(");
    visit(object);
    edits.replace(object.to, prop.to, `, "${text(prop)}"${optional ? `, ${optional}` : ""})`);
    const arg = n.nextSibling && childrenOf(n.nextSibling)[1];
    if (object.name === "VariableName" && arg?.name === "VariableName" && ["charAt", "charCodeAt", "at"].includes(text(prop))) pointers.add(text(object), text(arg));
  }

  function spread(n: SyntaxNode): void {
    edits.insert(n.from, "__t.sp(");
    visit(n);
    edits.insert(n.to, ")");
  }

  function visit(n: SyntaxNode, name?: string): void {
    switch (n.name) {
      case "ArrowFunction":
      case "FunctionExpression":
        // An arrow handed straight to a call, like a comparator, is part of that call's statement.
        return visitFunction(n, name ?? "function", n.name === "FunctionExpression" && usesThis(n), name !== undefined);
      case "ClassExpression":
      case "ClassDeclaration":
        return visitClass(n);
      case "Property":
        if (child(n, "ParamList")) return visitFunction(n, text(child(n, "PropertyDefinition") ?? childrenOf(n)[0]), childrenOf(n).some(usesThis), true);
        if (childrenOf(n)[0].name === "Spread" && !targets.has(n.parent!.from)) return spread(childrenOf(n)[1]);
        break;
      case "AssignmentExpression": {
        const [target, , value] = childrenOf(n);
        visit(target);
        return visit(value, isFunctionValue(value) ? text(target).split(".").at(-1) : undefined);
      }
      case "CallExpression": {
        const from = skips(n);
        return from ? chain(n, from) : visitCall(n);
      }
      case "NewExpression": {
        const what = childrenOf(n)[1];
        const type = text(what);
        const makes = !declared.has(type) && JS_CONSTRUCTORS.made.test(type);
        if (what.name === "VariableName" && !declared.has(type) && !makes && !JS_CONSTRUCTORS.free.test(type)) unknown.add(type);
        if (makes) edits.insert(n.from, "__t.made(");
        childrenOf(n).slice(2).forEach((c) => visit(c));
        if (makes) edits.insert(n.to, ")");
        return;
      }
      case "MemberExpression": {
        const from = skips(n);
        if (from) return chain(n, from);
        const [object, open, index] = childrenOf(n);
        if (open?.name === "[" && index?.name === "VariableName") {
          if (object.name === "VariableName") pointers.add(text(object), text(index));
          else if (object.name === "MemberExpression" && childrenOf(object)[1]?.name === "[" && childrenOf(object)[0].name === "VariableName") pointers.add(`${text(childrenOf(object)[0])}[]`, text(index));
        }
        break;
      }
      case "Interpolation": {
        const inner = childrenOf(n).slice(1, -1);
        edits.insert(inner[0].from, "__t.str(");
        inner.forEach((c) => visit(c));
        return edits.insert(inner.at(-1)!.to, ")");
      }
      case "ArrayExpression":
      case "ArgList":
      case "ObjectExpression": {
        const kids = childrenOf(n);
        kids.forEach((c, i) => {
          if (kids[i - 1]?.name === "Spread" && !targets.has(n.from)) spread(c);
          else visit(c);
        });
        return;
      }
    }
    childrenOf(n).forEach((c) => visit(c));
  }

  // The top level runs once, before the call that is measured: nothing there is a step.
  const outside: string[] = [];
  for (const n of childrenOf(tree.topNode)) {
    if (n.name === "FunctionDeclaration" || n.name === "ClassDeclaration") statement(n, { names: [], self: false });
    else if (n.name === "VariableDeclaration") {
      declaration(n);
      const kids = childrenOf(n);
      outside.push(...kids.filter((_, i) => kids[i - 1]?.name !== "Equals" && !isFunctionValue(kids[i + 2])).flatMap(definedIn));
    } else visit(n);
  }
  edits.insert(code.length, `\n;__t.globals(() => [${[...new Set(outside)].map((n) => `["${n}", ${n}]`).join(", ")}]);`);
  return ok({ code: edits.apply(), unknown: [...unknown].sort(), pointers: pointers.list() });
}
