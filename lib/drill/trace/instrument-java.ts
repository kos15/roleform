import { parser } from "@lezer/java";
import type { SyntaxNode } from "@lezer/common";
import { appError, err, ok, type Result } from "@/lib/domain/types";
import { flatCosts, JAVA_CONTAINERS, JAVA_COSTS, JAVA_FREE, JAVA_OBJECTS, type Cost } from "./costs";
import { child, childrenOf, Declared, Edits, firstError, lineCounter, Pointers, unreadable, type Instrumented } from "./edits";

/**
 * The grammar we have trips over a few plain things: `>>` closing two generics,
 * names like `to` that are words only in module files, a third `[]` in a type,
 * and a second size in `new int[m][n]`. It reads a copy, equal in length, where
 * those are out of its way. Everything written or shown comes from the member's
 * own text.
 */
function readable(code: string): { copy: string; joints: Set<number> } {
  const joints = new Set<number>();
  const copy = code
    .replace(/(?<=[A-Z]\w*\s*)<(?:[\w\s,.?[\]<>]|&(?!&))*>/g, (all) => all.replace(/\S/g, " "))
    .replace(/(\[\s*\]\s*\[\s*\])((?:\s*\[\s*\])+)/g, (_, two: string, rest: string) => two + rest.replace(/\S/g, " "))
    .replace(/\b(to|with|open|opens|module|requires|exports|uses|provides|transitive)\b/g, (word) => word[0] + "_".repeat(word.length - 1))
    .split("");
  for (const made of code.matchAll(/\bnew\s+[\w.]+(?:\s*<[\w\s,.?<>]*>)?\s*\[(?!\s*\])/g)) {
    let depth = 1;
    for (let i = made.index + made[0].length; i < copy.length; i++) {
      if (code[i] === "[") depth++;
      else if (code[i] === "]" && --depth === 0) {
        // Sizes left out come last, and say nothing about the ones that are there.
        const open = i + 1 + /^\s*/.exec(code.slice(i + 1))![0].length;
        const empty = /^(\[\s*\]\s*)+/.exec(code.slice(open));
        if (empty) copy.fill(" ", open, open + empty[0].trimEnd().length);
        if (empty || code[open] !== "[") break;
        copy[open] = " ";
        copy[i] = copy[i + 1] = "|";
        joints.add(i);
        i = open;
        depth = 1;
      }
    }
  }
  return { copy: copy.join(""), joints };
}

/** What we know of a variable from how it is written. `text`: a String. `row`: an array of them. `items`: a collection of them. `constant`: known to the compiler, as `case B:` needs. */
type JavaType = { text: boolean; row: boolean; items: boolean; constant: boolean };
const SCOPES = new Set(["Block", "ConstructorBody", "ClassBody", "InterfaceBody", "EnumBody", "RecordDeclaration", "MethodDeclaration", "ConstructorDeclaration", "LambdaExpression", "ForStatement", "EnhancedForStatement", "CatchClause", "TryWithResourcesStatement", "SwitchBlock", "Program"]);
const ASKS_FOR_ITEM = /^(get|getOrDefault|poll\w*|peek\w*|pop|remove\w*|getFirst|getLast|element|first|last|next)$/;

const COSTS = flatCosts(JAVA_COSTS);
const named = (cost: Cost) => new Set(Object.entries(COSTS).filter(([k, c]) => c === cost && !k.startsWith("static.")).map(([k]) => k.split(".")[1]));
const MADE = named("made");
const BY_ARG = named("arg");
const TYPES = new Set(["ClassDeclaration", "RecordDeclaration", "EnumDeclaration", "InterfaceDeclaration"]);
const ALWAYS = /^true$/;

/**
 * F36 — puts `Trace` calls into a Java file (see `runtime-java.ts`).
 *
 * Java has no way to look inside a running method, so each step passes the
 * values of the variables it can see. A variable is named only once it surely
 * has a value, or javac would refuse the file. Lambdas pass only their own.
 */
export function instrumentJava(code: string, known: string[] = []): Result<Instrumented> {
  const { copy, joints } = readable(code);
  const tree = parser.parse(copy);
  const line = lineCounter(code);
  const wrong = firstError(tree);
  if (wrong !== null) return err(appError("invalid_input", unreadable(line(wrong))));

  const edits = new Edits(code);
  const pointers = new Pointers();
  const unknown = new Set<string>();
  const text = (n: SyntaxNode) => code.slice(n.from, n.to);
  const types = new Set<string>(known);
  const methods = new Set<string>(known);
  const variables = new Set<string>();
  const names = new Declared<JavaType>();
  const members = new Declared<JavaType>();
  /** Whether each method called that gives a String back. */
  const gives = new Declared<JavaType>();
  function declare(n: SyntaxNode): void {
    const parent = n.parent!;
    const holder = parent.name === "VariableDeclarator" ? parent.parent! : parent;
    const type = code.slice(holder.from, (parent.name === "VariableDeclarator" ? child(holder, "VariableDeclarator")! : n).from).replace(/\b(final|static|private|public|protected|volatile|transient)\b|@\w+/g, "").replace(/^[\s(]+/, "").trim();
    let scope = holder;
    while (scope.parent && !SCOPES.has(scope.name)) scope = scope.parent;
    const what = { text: type === "String", row: /^String\s*(\[|\.\.\.)/.test(type), items: /[<,]\s*String\s*>$/.test(type), constant: false };
    if (parent.name === "VariableDeclarator") {
      const kids = childrenOf(parent);
      const value = child(parent, "AssignOp") ? kids[kids.findIndex((k) => k.name === "AssignOp") + 1] : null;
      const modifiers = child(holder, "Modifiers");
      if (value && type === "var") what.text = terms(value).some(isText);
      if (value && (holder.name === "ConstantDeclaration" || (modifiers !== null && /\bfinal\b/.test(text(modifiers))))) what.constant = terms(value).every(isConstant);
    }
    if (holder.name === "MethodDeclaration") return gives.add(text(n), tree.topNode, what);
    names.add(text(n), scope, what);
    if (/^(FieldDeclaration|ConstantDeclaration|RecordComponent)$/.test(holder.name)) members.add(text(n), scope, what);
  }
  tree.iterate({
    enter: (n) => {
      if (n.name !== "Definition") return;
      const parent = n.node.parent!.name;
      if (!TYPES.has(parent) && parent !== "TypeParameter") declare(n.node);
      (TYPES.has(parent) || parent === "TypeParameter" ? types : parent === "MethodDeclaration" ? methods : variables).add(code.slice(n.from, n.to));
    },
  });

  /** `self`: whether there is a `this` with something in it. `waiting`: declared, but not surely assigned yet. */
  type Scope = { names: string[]; waiting: Set<string>; self: boolean };
  const values = (s: Scope): string => {
    const names = [...new Set(s.names)];
    return `"${[...(s.self ? ["this"] : []), ...names].join(",")}", new Object[]{${[...(s.self ? ["this"] : []), ...names].join(", ")}}`;
  };
  const at = (n: SyntaxNode, s: Scope) => `Trace.at(${line(n.from)}, ${values(s)});`;
  const inBlock = (s: Scope): Scope => ({ names: [...s.names], waiting: new Set(s.waiting), self: s.self });
  const defined = (n: SyntaxNode): string[] => (n.name === "Definition" ? [text(n)] : n.name === "LambdaExpression" || n.name === "ClassBody" ? [] : childrenOf(n).flatMap(defined));

  function visitBody(block: SyntaxNode, name: string, scope: Scope, header: SyntaxNode): void {
    const first = childrenOf(block)[1];
    const start = first?.name === "ExplicitConstructorInvocation" ? first.to : block.from + 1;
    if (start !== block.from + 1) childrenOf(first).forEach(visit);
    edits.insert(start, `Trace.in("${name}", ${line(header.from)}, ${values(scope)}); try {`);
    childrenOf(block).filter((c) => c !== first || start === block.from + 1).forEach((c) => statement(c, scope));
    edits.insert(block.to - 1, "} finally { Trace.out(); }");
  }

  function statements(block: SyntaxNode, scope: Scope): void {
    childrenOf(block).forEach((c) => statement(c, scope));
  }

  function body(n: SyntaxNode, scope: Scope, first = ""): void {
    if (n.name === "Block") {
      if (first) edits.insert(n.from + 1, first);
      return statements(n, inBlock(scope));
    }
    edits.insert(n.from, `{${first}`);
    statement(n, inBlock(scope));
    edits.insert(n.to, "}");
  }

  /** Counts each check. A literal `true` must stay bare, or javac wants a return after the loop: the body counts it. */
  function check(parts: SyntaxNode[], header: SyntaxNode, scope: Scope): string {
    if (parts.length === 0 || ALWAYS.test(code.slice(parts[0].from, parts.at(-1)!.to).trim())) return at(header, scope);
    edits.insert(parts[0].from, `Trace.at(${line(header.from)}, ${values(scope)}) && (`);
    parts.forEach(visit);
    edits.insert(parts.at(-1)!.to, ")");
    return "";
  }
  const inside = (n: SyntaxNode) => childrenOf(n).slice(1, -1);

  function declaration(n: SyntaxNode, scope: Scope): boolean {
    let runs = false;
    for (const d of childrenOf(n).filter((c) => c.name === "VariableDeclarator")) {
      const kids = childrenOf(d);
      const value = kids.findIndex((k) => k.name === "AssignOp");
      if (value >= 0) {
        runs = true;
        visit(kids[value + 1]);
        scope.names.push(text(kids[0]));
      } else scope.waiting.add(text(kids[0]));
    }
    return runs;
  }

  function statement(n: SyntaxNode, scope: Scope, start = n.from): void {
    const kids = childrenOf(n);
    switch (n.name) {
      case "Block":
        return statements(n, inBlock(scope));
      case "ClassDeclaration":
      case "RecordDeclaration":
      case "EnumDeclaration":
      case "InterfaceDeclaration":
        return visitType(n);
      case "LocalVariableDeclaration": {
        const step = at(n, scope);
        if (childrenOf(n).some((d) => d.name === "VariableDeclarator" && child(d, "AssignOp"))) edits.insert(start, step);
        declaration(n, scope);
        return;
      }
      case "IfStatement":
        edits.insert(start, at(n, scope));
        visit(kids[1]);
        body(kids[2], scope);
        if (kids[4]) body(kids[4], scope);
        return;
      case "WhileStatement":
        return body(kids[2], scope, check(inside(kids[1]), n, scope));
      case "DoStatement": {
        const parts = inside(kids[3]);
        const always = ALWAYS.test(code.slice(parts[0].from, parts.at(-1)!.to).trim());
        body(kids[1], scope, always ? at(n, scope) : "");
        if (!always) check(parts, n, scope);
        return;
      }
      case "ForStatement": {
        const inner = inBlock(scope);
        const spec = childrenOf(kids[1]);
        let i = 1;
        if (spec[i].name === "LocalVariableDeclaration") declaration(spec[i++], inner);
        else {
          for (; spec[i].name !== ";"; i++) visit(spec[i]);
          i++;
        }
        const parts: SyntaxNode[] = [];
        for (; spec[i].name !== ";"; i++) parts.push(spec[i]);
        const first = check(parts, n, inner);
        spec.slice(i + 1, -1).forEach(visit);
        return body(kids[2], inner, first);
      }
      case "EnhancedForStatement": {
        // One check before the first item, then one after each: n + 1 in all.
        const spec = childrenOf(kids[1]);
        edits.insert(start, at(n, scope));
        visit(spec.at(-2)!);
        const inner = inBlock(scope);
        inner.names.push(text(spec.find((c) => c.name === "Definition")!));
        return body(kids[2], inner, at(n, inner));
      }
      case "SwitchStatement": {
        edits.insert(start, at(n, scope));
        visit(kids[1]);
        let block = inBlock(scope);
        for (const c of inside(kids[2])) {
          if (c.name === "SwitchLabel") block = inBlock(scope);
          else if (c.name === "SwitchRule") body(childrenOf(c).at(-1)!, scope);
          else if (c.name !== ":") statement(c, block);
        }
        return;
      }
      case "TryStatement":
      case "TryWithResourcesStatement":
        for (const c of kids) {
          if (c.name === "Block") statements(c, inBlock(scope));
          else if (c.name === "CatchClause" || c.name === "FinallyClause") {
            const inner = inBlock(scope);
            const param = child(c, "CatchFormalParameter");
            if (param) inner.names.push(...defined(param));
            statements(child(c, "Block")!, inner);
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
      case "YieldStatement":
      case "AssertStatement": {
        edits.insert(start, at(n, scope));
        kids.forEach(visit);
        const target = kids[0].name === "AssignmentExpression" ? childrenOf(kids[0])[0] : null;
        if (target?.name === "Identifier" && scope.waiting.delete(text(target))) scope.names.push(text(target));
        return;
      }
      default:
        return kids.forEach(visit);
    }
  }

  function visitType(n: SyntaxNode): void {
    const name = text(child(n, "Definition")!);
    const block = childrenOf(n).at(-1)!;
    const isRecord = n.name === "RecordDeclaration";
    const fields: string[] = [];
    const statics: string[] = [];
    if (isRecord) fields.push(...childrenOf(child(n, "RecordHeader")!).flatMap((c) => (c.name === "RecordComponent" ? defined(c).slice(-1) : [])));
    for (const f of childrenOf(block).filter((c) => c.name === "FieldDeclaration")) {
      const names = childrenOf(f).filter((d) => d.name === "VariableDeclarator").map((d) => text(childrenOf(d)[0]));
      const modifiers = child(f, "Modifiers");
      (modifiers && /\bstatic\b/.test(text(modifiers)) ? statics : fields).push(...names);
    }
    if (fields.length > 0 && (isRecord || n.name === "ClassDeclaration")) {
      edits.insert(block.from, child(n, "SuperInterfaces") ? ", Trace.Shown " : " implements Trace.Shown ");
    }
    visitMembers(block, name, fields.length > 0);
    const extra = [
      ...(fields.length > 0 && (isRecord || n.name === "ClassDeclaration") ? [`public Object[] traceFields() { return new Object[]{"${name}", ${fields.map((f) => `"${f}", this.${f}`).join(", ")}}; }`] : []),
      ...(statics.length > 0 && n.name !== "InterfaceDeclaration" ? [`static { Trace.statics(() -> new Object[]{${statics.map((f) => `"${f}", ${f}`).join(", ")}}); }`] : []),
    ];
    if (extra.length > 0) edits.insert(block.to - 1, ` ${extra.join(" ")} `);
  }

  function visitMembers(block: SyntaxNode, owner: string, self: boolean): void {
    for (const c of childrenOf(block)) {
      if (TYPES.has(c.name)) visitType(c);
      else if (c.name === "FieldDeclaration") {
        childrenOf(c).filter((d) => d.name === "VariableDeclarator").forEach((d) => childrenOf(d).slice(1).forEach(visit));
      }
      else if (c.name === "MethodDeclaration" || c.name === "ConstructorDeclaration") {
        const inner = child(c, "Block", "ConstructorBody");
        if (!inner) continue;
        const modifiers = child(c, "Modifiers");
        const isStatic = modifiers !== null && /\bstatic\b/.test(text(modifiers));
        const params = child(c, "FormalParameters");
        const isNew = c.name === "ConstructorDeclaration";
        visitBody(inner, isNew ? `new ${owner}` : text(child(c, "Definition")!), { names: params ? defined(params) : [], waiting: new Set(), self: self && !isStatic }, c);
      } else visit(c);
    }
  }

  function isType(n: SyntaxNode): string | null {
    if (n.name === "Identifier" || n.name === "TypeName") return /^[A-Z]/.test(text(n)) && !variables.has(text(n)) ? text(n) : null;
    // Map.Entry, System.out, Integer.MAX_VALUE
    if (n.name === "FieldAccess" || n.name === "ScopedTypeName") return isType(childrenOf(n)[0]) === null ? null : /^System\b/.test(text(n)) ? "System" : text(n).split(".").at(-1)!;
    return null;
  }

  function visitCall(n: SyntaxNode): void {
    const kids = childrenOf(n);
    const args = kids.at(-1)!;
    const given = inside(args).filter((c) => c.name !== ",");
    const name = text(child(n, "MethodName")!);
    const object = kids[0].name === "MethodName" ? null : kids[0];
    const priceArg = (cost: Cost) => {
      if (!given[0] || given[0].name === "LambdaExpression") return given.forEach(visit);
      edits.insert(given[0].from, `Trace.a("${cost}", `);
      visit(given[0]);
      edits.insert(given[0].to, ")");
      given.slice(1).forEach(visit);
    };
    if (!object || object.name === "this" || object.name === "super") {
      if (!object && !methods.has(name)) unknown.add(name);
      return given.forEach(visit);
    }
    const type = isType(object);
    if (type !== null) {
      if (types.has(type)) return given.forEach(visit);
      const cost = COSTS[`static.${type}.${name}`];
      if (cost === "arg" || cost === "sort" || cost === "log") return priceArg(cost);
      if (cost === "made") return holding(n, () => given.forEach(visit));
      if (cost === undefined && !JAVA_FREE.includes(type)) unknown.add(`${type}.${name}`);
      return given.forEach(visit);
    }
    // Taking the last one off the end moves nothing.
    const last = given.length === 1 && /(size|length)\s*\(\s*\)\s*-\s*1$/.test(text(given[0])) && (name === "remove" || name === "deleteCharAt");
    const asked = name === "add" && given.length === 2 ? "insert" : name === "remove" && given.length === 0 ? "take" : name;
    const call = () => {
      if (!last) edits.insert(object.from, `Trace.on("${asked}", `);
      visit(object);
      if (!last) edits.insert(object.to, ")");
      // `append(text, from, to)` takes a part of it. So does `append(chars, from, count)`.
      if (name === "append" && given.length === 3) ["whole", "from", "part"].forEach((how, k) => (edits.insert(given[k].from, `Trace.${how}(`), visit(given[k]), edits.insert(given[k].to, ")")));
      else if (BY_ARG.has(name)) priceArg("arg");
      else given.forEach(visit);
    };
    if (name === "charAt" && object.name === "Identifier" && given[0]?.name === "Identifier") pointers.add(text(object), text(given[0]));
    if (MADE.has(name)) return holding(n, call);
    call();
  }

  /** Wraps a call that makes something new, so what it made is counted. */
  function holding(n: SyntaxNode, visitInside: () => void): void {
    // `replace` and `clone` can be called for their effect alone, where a wrapper has nothing to take.
    edits.insert(n.from, "Trace.made(");
    visitInside();
    edits.insert(n.to, ")");
  }

  /** `a`, `b` and `c` in `a + b + c`. */
  function terms(n: SyntaxNode): SyntaxNode[] {
    if (n.name !== "BinaryExpression") return [n];
    const [left, op, right] = childrenOf(n);
    return text(op) === "+" ? [...terms(left), right] : [n];
  }
  function isConstant(n: SyntaxNode): boolean {
    if (n.name === "ParenthesizedExpression") return terms(childrenOf(n)[1]).every(isConstant);
    if (n.name === "FieldAccess") return members.anywhere(text(childrenOf(n).at(-1)!), (w) => w.constant);
    return /Literal$/.test(n.name) || (n.name === "Identifier" && names.at(text(n), n.from)?.constant === true);
  }
  function isText(n: SyntaxNode): boolean {
    const [first] = childrenOf(n);
    switch (n.name) {
      case "StringLiteral":
      case "TextBlock":
        return true;
      case "Identifier":
        return names.at(text(n), n.from)?.text === true;
      case "ParenthesizedExpression":
        return terms(childrenOf(n)[1]).some(isText);
      case "TernaryExpression":
        return childrenOf(n).slice(-2).some((c) => terms(c).some(isText));
      case "ArrayAccess":
        return first.name === "Identifier" ? names.at(text(first), n.from)?.row === true : first.name === "FieldAccess" && members.anywhere(text(childrenOf(first).at(-1)!), (w) => w.row);
      case "FieldAccess":
        return members.anywhere(text(childrenOf(n).at(-1)!), (w) => w.text);
      case "MethodInvocation": {
        const name = text(child(n, "MethodName")!);
        if (/^(toString|substring|trim|strip|repeat|concat|toLowerCase|toUpperCase|join|format)$/.test(name) || /^String\s*\./.test(text(n))) return true;
        if (first.name === "Identifier" && ASKS_FOR_ITEM.test(name) && names.at(text(first), n.from)?.items) return true;
        return gives.anywhere(name, (w) => w.text) || (first.name !== "MethodName" && members.anywhere(name, (w) => w.text));
      }
    }
    return false;
  }
  const acts = (n: SyntaxNode): boolean => /^(MethodInvocation|UpdateExpression|AssignmentExpression)$/.test(n.name) || childrenOf(n).some(acts);

  function visit(n: SyntaxNode): void {
    switch (n.name) {
      case "BinaryExpression": {
        // Text put together is a new String. A constant has to stay one.
        const parts = terms(n);
        if (parts.length < 2 || !parts.some(isText) || parts.every(isConstant)) break;
        return holding(n, () => parts.forEach(visit));
      }
      case "AssignmentExpression": {
        const [target, op, value] = childrenOf(n);
        if (text(op) !== "+=" || !isText(target)) break;
        visit(target);
        if (acts(target)) unknown.add("+=");
        else edits.insert(value.from, `Trace.added(${text(target)}, `);
        visit(value);
        if (!acts(target)) edits.insert(value.to, ")");
        return;
      }
      case "MethodInvocation":
        return visitCall(n);
      case "LambdaExpression": {
        const kids = childrenOf(n);
        const block = kids.at(-1)!;
        if (block.name !== "Block") return visit(block);
        return visitBody(block, "lambda", { names: defined(kids[0]), waiting: new Set(), self: false }, n);
      }
      case "ObjectCreationExpression": {
        const kids = childrenOf(n);
        const type = kids.find((c) => c.name === "TypeName" || c.name === "GenericType" || c.name === "ScopedTypeName");
        const name = type ? text(type) : "";
        const args = child(n, "ArgumentList");
        const given = args ? inside(args).filter((c) => c.name !== ",") : [];
        const anonymous = child(n, "ClassBody");
        const copies = JAVA_CONTAINERS.test(name) && !anonymous && given.length === 1 && !/->|::|omparator|everseOrder/.test(text(given[0]));
        if (!types.has(name) && !JAVA_CONTAINERS.test(name) && !JAVA_OBJECTS.test(name) && !anonymous) unknown.add(name);
        if (copies) edits.insert(n.from, "Trace.made(");
        given.forEach(visit);
        if (anonymous) visitMembers(anonymous, name, false);
        if (copies) edits.insert(n.to, ")");
        return;
      }
      case "ArrayCreationExpression": {
        const sizes = (e: SyntaxNode): SyntaxNode[] => {
          const parts = childrenOf(e);
          return e.name === "BinaryExpression" && joints.has(parts[1].from) ? [...sizes(parts[0]), parts[2]] : [e];
        };
        childrenOf(n).filter((c) => c.name === "Dimension").flatMap((d) => inside(d).slice(0, 1).flatMap(sizes)).forEach((size, i) => {
          edits.insert(size.from, i === 0 ? "Trace.cells(" : "Trace.each(");
          visit(size);
          edits.insert(size.to, ")");
        });
        childrenOf(n).filter((c) => c.name === "ArrayInitializer").forEach(visit);
        return;
      }
      case "ArrayAccess": {
        const [array, , index] = childrenOf(n);
        if (index?.name === "Identifier") {
          if (array.name === "Identifier") pointers.add(text(array), text(index));
          else if (array.name === "ArrayAccess" && childrenOf(array)[0].name === "Identifier") pointers.add(`${text(childrenOf(array)[0])}[]`, text(index));
        }
        break;
      }
      case "Block":
        return statements(n, { names: [], waiting: new Set(), self: false });
      case "ExpressionStatement":
        // Only inside a switch expression, where it is the value and takes no step.
        break;
    }
    childrenOf(n).forEach(visit);
  }

  childrenOf(tree.topNode).forEach((n) => (TYPES.has(n.name) ? visitType(n) : undefined));
  return ok({ code: edits.apply(), unknown: [...unknown].sort(), pointers: pointers.list() });
}
