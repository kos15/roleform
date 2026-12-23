import type { ProblemSignature, ResultFrom } from "@/lib/domain/problem-signature";
import { snake } from "@/lib/domain/drill";
import { pythonDriver, pythonSetup } from "@/lib/drill/harness/python";
import { flatCosts, PYTHON_COSTS } from "./costs";
import { MAX_CELLS, MAX_ITEMS, MAX_WALK_BYTES, MAX_WALK_STEPS } from "./limits";

/**
 * F36 — the traced Python program.
 *
 * Python can rewrite itself, so the member's file is parsed with `ast` where it
 * runs and gets the same calls JavaScript's does (see `runtime-js.ts`): one at
 * every statement and loop check, and a price on every library call. `for`
 * counts its last check in the loop's own `else`, which a `break` skips.
 * Names start with one underscore: two would be rewritten inside a class.
 */
const RUNTIME = String.raw`
import ast as _ast, json as _json, sys as _sys, types as _types, traceback as _traceback
from math import log2 as _log2, ceil as _ceil
from functools import _CacheInfo

class _Cut(BaseException):
    pass

class _Unsupported(Exception):
    pass

class _Frame:
    __slots__ = ("name", "line", "vars", "free", "given", "held")

class _Tracer:
    MARK = "\x1e"

    def __init__(self, mode, costs):
        self.walk, self.costs = mode == "walk", costs
        self.live = self.stopped = False
        self.steps = self.peak = self.cells = self.work = self.counted_at = self.printed = self.walked = 0
        self.frames, self.lines, self.unknown = [], {}, set()
        self.given, self.given_text, self.keep = {}, set(), []
        self.ids, self.outside, self.caches = {}, [], []
        self.names = {}

    def say(self, kind, value):
        s = self.MARK + kind + (value if isinstance(value, str) else _json.dumps(value))
        self.printed += len(s)
        print(s)

    # What a value holds, and how much.
    SKIP = (_types.FunctionType, _types.BuiltinFunctionType, _types.MethodType, _types.ModuleType, type, _types.BuiltinMethodType)

    def children(self, o):
        if isinstance(o, (list, tuple, deque)):
            return len(o), o
        if isinstance(o, dict):
            return 2 * len(o), [x for kv in o.items() for x in kv]
        if isinstance(o, (set, frozenset)):
            return len(o), o
        if isinstance(o, bytearray):
            return len(o), ()
        fields = self.fields(o)
        return len(fields), [v for _, v in fields]

    def fields(self, o):
        out = list(getattr(o, "__dict__", {}).items())
        for cls in type(o).__mro__:
            slots = getattr(cls, "__slots__", ())
            for name in (slots,) if isinstance(slots, str) else slots:
                if name not in ("__dict__", "__weakref__") and hasattr(o, name):
                    out.append((name, getattr(o, name)))
        return out

    def holds(self, v):
        return not (v is None or isinstance(v, (int, float, complex, str, bytes, range)) or isinstance(v, self.SKIP) or hasattr(v, "__next__") or type(v).__module__ == "builtins" and not isinstance(v, (list, tuple, dict, set, frozenset, bytearray)))

    def charge(self, k):
        if self.live and k:
            self.steps += k
            line = self.frames[-1].line if self.frames else 0
            self.lines[line] = self.lines.get(line, 0) + k

    def hold(self, k):
        if not self.live or not k:
            return
        if self.steps != self.counted_at and k * 16 >= self.work:
            self.recount()
        self.peak = max(self.peak, self.cells + k)

    def measure(self, roots):
        seen, text, queue = set(), set(), []
        total = items = 0
        def look(v):
            nonlocal total
            if isinstance(v, str):
                if len(v) > 1 and v not in self.given_text and v not in text:
                    text.add(v)
                    total += len(v)
            elif id(v) not in seen and self.holds(v):
                seen.add(id(v))
                queue.append(v)
        for v in roots:
            look(v)
        for o in queue:
            size, inside = self.children(o)
            for v in inside:
                look(v)
            items += size + 1
            before = self.given.get(id(o))
            total += size + 1 if before is None else max(0, size - before)
        return total, items

    def visible(self, f):
        return [(k, v) for k, v in f.vars.items() if k not in f.free and not k.startswith("_") and not isinstance(v, self.SKIP)]

    def outer(self):
        got = [(k, self.names[k]) for k in self.outside if k in self.names and not isinstance(self.names[k], self.SKIP)]
        return got + self.caches

    def recount(self, extra=()):
        roots, count = list(extra), 0
        if self.frames or not extra:
            for _, v in self.outer():
                roots.append(v)
                count += 1
        for i, f in enumerate(self.frames):
            count += 1
            for k, v in self.visible(f):
                roots.append(v)
                if k != "self" and not (i == 0 and k in f.given):
                    count += 1
            roots.extend(f.held)
        total, work = self.measure(roots)
        self.cells, self.work, self.counted_at = count + total, work + count, self.steps
        self.peak = max(self.peak, self.cells)

    def value(self, v):
        if v is None:
            return {"k": "nil", "v": "None"}
        if isinstance(v, bool):
            return {"k": "bool", "v": str(v)}
        if isinstance(v, str):
            return {"k": "str", "v": v if len(v) <= 80 else v[:79] + "…"}
        if isinstance(v, (int, float, complex)):
            return {"k": "num", "v": repr(v)[:40]}
        if self.holds(v):
            if id(v) not in self.ids:
                self.ids[id(v)] = len(self.ids) + 1
                self.keep.append(v)
            return {"k": "ref", "id": self.ids[id(v)]}
        return {"k": "str", "v": "function" if isinstance(v, self.SKIP) else repr(v)[:40] if isinstance(v, (range, bytes)) else type(v).__name__}

    def draw(self, stack):
        heap, seen, queue = [], set(), []
        def look(v):
            if self.holds(v) and id(v) not in seen:
                seen.add(id(v))
                queue.append(v)
            return self.value(v)
        shown = [{"name": name, "vars": [[k, look(v)] for k, v in vars]} for name, vars in stack]
        for i, o in enumerate(queue):
            if i >= ${MAX_CELLS}:
                break
            cell = {"id": self.ids[id(o)]}
            if isinstance(o, dict):
                cell["shape"], every = "map", list(o.items())
                cell["entries"] = [[look(k), look(v)] for k, v in every[:${MAX_ITEMS}]]
            elif isinstance(o, (list, tuple, deque, bytearray, set, frozenset)):
                cell["shape"], every = "set" if isinstance(o, (set, frozenset)) else "array", list(o)
                cell["items"] = [look(v) for v in every[:${MAX_ITEMS}]]
            else:
                cell["shape"], cell["type"], every = "object", type(o).__name__, self.fields(o)
                cell["fields"] = [[k, look(v)] for k, v in every[:${MAX_ITEMS}]]
            cell["more"] = max(0, len(every) - ${MAX_ITEMS})
            heap.append(cell)
        return shown, heap

    # Called from the rewritten code.
    def at(self, line, vars):
        if self.stopped:
            raise _Cut()
        if not self.live or not self.frames:
            return True
        f = self.frames[-1]
        f.line, f.vars = line, vars
        self.steps += 1
        self.lines[line] = self.lines.get(line, 0) + 1
        if self.walk:
            self.recount()
            outer = self.outer()
            shown, heap = self.draw(([("outside the function", outer)] if outer else []) + [(g.name, self.visible(g)) for g in self.frames])
            self.say("T", [line, self.steps, self.cells, shown, heap])
            self.walked += 1
            if self.walked >= ${MAX_WALK_STEPS} or self.printed > ${MAX_WALK_BYTES}:
                self.stopped = True
                self.say("X", "")
                raise _Cut()
        elif self.steps < 200 or self.steps - self.counted_at >= self.work / 16:
            self.recount()
        return True

    def enter(self, name, line, vars, free=None):
        f = _Frame()
        f.name, f.line, f.vars, f.held = name, line, vars, []
        f.free = _sys._getframe(1).f_code.co_freevars if free is None else free
        f.given = ()
        if self.live and not self.frames:
            self.given, self.given_text = {}, set()
            f.given = [k for k in vars if k != "self"]
            queue = [vars[k] for k in f.given]
            self.keep_given = queue
            for v in queue:
                if isinstance(v, str):
                    self.given_text.add(v)
                elif self.holds(v) and id(v) not in self.given:
                    size, inside = self.children(v)
                    self.given[id(v)] = size
                    queue.extend(x for x in inside if isinstance(x, str) or self.holds(x))
        self.frames.append(f)

    def leave(self):
        if self.frames:
            self.frames.pop()

    def fn(self, name, line, vars, body):
        self.enter(name, line, vars, ())
        try:
            self.at(line, vars)
            return body()
        finally:
            self.leave()

    def size(self, v):
        try:
            return len(v)
        except TypeError:
            return 0

    def counted(self, items):
        for x in items:
            self.charge(1)
            yield x

    def sp(self, v):
        if hasattr(v, "__len__"):
            self.charge(len(v))
            return v
        return self.counted(v)

    def each(self, items):
        f = self.frames[-1] if self.frames else None
        if f:
            f.held.append(items)
        try:
            yield from items
        finally:
            if f:
                f.held = [x for x in f.held if x is not items]

    def held(self, v):
        self.hold(self.size(v))
        return v

    def made(self, v):
        if not isinstance(v, (int, float)):
            self.charge(self.size(v))
            self.hold(self.size(v))
        return v

    def joined(self, v):
        return self.made(v) if isinstance(v, (list, tuple, str)) else v

    def lists_joined(self, v):
        return self.made(v) if isinstance(v, (list, tuple)) else v

    # An iterator is walked by whoever asks for its items. A generator's own loop is counted where it is written.
    def lazy(self, v):
        return self.counted(v) if hasattr(v, "__next__") and not isinstance(v, _types.GeneratorType) else v

    VALUES = type({}.values())

    def walked_by_in(self, v):
        if isinstance(v, (list, tuple, str, deque, self.VALUES)):
            self.charge(len(v))
        return self.lazy(v)

    def walked_by_set(self, v):
        if isinstance(v, (set, frozenset, dict)):
            self.charge(len(v))
        return v

    def list_only(self, v):
        if isinstance(v, (list, deque)):
            self.charge(len(v))
        return self.lazy(v)

    # What "+=" copies from its right side.
    def appended(self, v):
        if isinstance(v, str):
            self.charge(len(v))
        return self.list_only(v)

    KINDS = ((dict, "dict"), (list, "list"), (str, "str"), (set, "set"), (frozenset, "set"), (deque, "deque"), (tuple, "tuple"), (bytearray, "bytearray"), (int, "number"), (float, "number"))

    def priced(self, f, cost, size, name):
        def call(*a, **k):
            at = 1 if name in ("reduce", "nlargest", "nsmallest") and len(a) > 1 else 0
            if cost == "arg":
                a, k = tuple(self.lazy(v) for v in a), {key: self.lazy(v) for key, v in k.items()}
            n = size if size is not None else self.size(a[at] if a else k.get("iterable", ()))
            if name in ("min", "max") and len(a) > 1:
                n = 0
            if cost in ("n", "build") or (cost == "arg" and size is None):
                self.charge(n)
            elif cost == "arg":
                self.charge(self.size(a[0]) if a else 0)
            elif cost == "log":
                self.charge(_ceil(_log2(n + 1)))
            elif cost == "sort":
                if n == 0 and len(a) > at and not hasattr(a[at], "__len__"):
                    a = a[:at] + (list(a[at]),) + a[at + 1:]
                    n = len(a[at])
                self.charge(n * _ceil(_log2(max(1, n))))
            out = f(*a, **k)
            if cost == "made":
                self.made(out)
            elif cost == "build" or cost == "sort":
                self.held(out)
            return out
        return call

    def f(self, name, f):
        cost = self.costs.get("call." + name)
        if name == "filter":
            # It looks at every item, and hands on only some.
            return lambda keep, items: f(keep, self.counted(items))
        return self.priced(f, cost, None, name)

    def m(self, r, name):
        f = getattr(r, name)
        if isinstance(r, _types.ModuleType):
            cost = self.costs.get("call." + name)
            if cost is None:
                self.unknown.add(name)
            return f if cost is None or cost == "0" else self.priced(f, cost, None, name)
        kind = next((k for t, k in self.KINDS if isinstance(r, t)), None)
        if kind is None or isinstance(f, _types.MethodType):
            if isinstance(f, _types.BuiltinMethodType) and kind is None and type(r).__module__ not in ("builtins", "solution"):
                self.unknown.add(name)
            return f
        if kind == "list" and name == "pop":
            def pop(i=-1):
                self.charge(len(r) - 1 - i if i >= 0 else -1 - i)
                return f(i)
            return pop
        cost = self.costs.get(kind + "." + name)
        if cost is None:
            self.unknown.add(name)
        return f if cost is None or cost == "0" else self.priced(f, cost, len(r) if hasattr(r, "__len__") else 0, name)

    def cache(self, f):
        memo, asked = {}, [0, 0]
        self.caches.append((f.__name__ + " cache", memo))
        def inner(*a, **k):
            key = a + tuple(sorted(k.items())) if k else a
            asked[key not in memo] += 1
            if key not in memo:
                memo[key] = f(*a, **k)
            return memo[key]
        def clear():
            memo.clear()
            asked[:] = 0, 0
        inner.cache_clear = clear
        inner.cache_info = lambda: _CacheInfo(asked[0], asked[1], None, len(memo))
        inner.__name__, inner.__wrapped__ = f.__name__, f
        return inner

    def lru_cache(self, maxsize=128, typed=False):
        return self.cache(maxsize) if callable(maxsize) else self.cache

MODULES = {"math", "heapq", "collections", "itertools", "functools", "bisect", "string", "copy", "operator"}

class _Rewrite(_ast.NodeTransformer):
    def __init__(self, tree, costs, known):
        self.costs, self.pairs = costs, {}
        self.owner = None
        self.known = set(known)
        self.unknown = set()
        for n in _ast.walk(tree):
            if isinstance(n, (_ast.FunctionDef, _ast.ClassDef)):
                self.known.add(n.name)
            elif isinstance(n, _ast.Name) and isinstance(n.ctx, _ast.Store):
                self.known.add(n.id)
            elif isinstance(n, _ast.arg):
                self.known.add(n.arg)
            elif isinstance(n, (_ast.Yield, _ast.YieldFrom)):
                raise _Unsupported("generators")
            elif isinstance(n, (_ast.AsyncFunctionDef, _ast.Await)):
                raise _Unsupported("async code")

    def call(self, name, *args):
        return _ast.Call(_ast.Attribute(_ast.Name("_t_", _ast.Load()), name, _ast.Load()), list(args), [])

    def now(self):
        return _ast.Call(_ast.Name("locals", _ast.Load()), [], [])

    def at(self, n):
        return _ast.Expr(self.call("at", _ast.Constant(n.lineno), self.now()))

    def body(self, stmts):
        out = []
        for s in stmts:
            out.extend(self.stmt(s))
        return out or [_ast.Pass()]

    def stmt(self, s):
        if isinstance(s, _ast.FunctionDef):
            return [self.function(s, s.name)]
        if isinstance(s, _ast.ClassDef):
            before, self.owner = self.owner, s.name
            s.body = [self.function(x, "new " + s.name if x.name == "__init__" else x.name) if isinstance(x, _ast.FunctionDef) else self.stmt(x)[0] if isinstance(x, _ast.ClassDef) else self.visit(x) for x in s.body]
            self.owner = before
            return [s]
        if isinstance(s, (_ast.Pass, _ast.Global, _ast.Nonlocal, _ast.Import, _ast.ImportFrom)) or (isinstance(s, _ast.Expr) and isinstance(s.value, _ast.Constant)):
            return [s]
        at = self.at(s)
        if isinstance(s, (_ast.For, _ast.While)):
            if isinstance(s, _ast.For):
                plain = isinstance(s.iter, (_ast.Name, _ast.Attribute)) or (isinstance(s.iter, _ast.Call) and isinstance(s.iter.func, _ast.Name) and s.iter.func.id in ("range", "enumerate", "zip", "reversed"))
                s.iter = self.visit(s.iter) if plain else self.call("each", self.visit(s.iter))
                s.target = self.visit(s.target)
                s.body = [at] + self.rests(s.target) + self.body(s.body)
                s.orelse = [self.at(s)] + (self.body(s.orelse) if s.orelse else [])
            elif isinstance(s.test, _ast.Constant) and s.test.value:
                s.body = [at] + self.body(s.body)
            else:
                s.test = _ast.BoolOp(_ast.And(), [self.call("at", _ast.Constant(s.lineno), self.now()), self.visit(s.test)])
                s.body = self.body(s.body)
                s.orelse = self.body(s.orelse) if s.orelse else []
            return [s]
        if isinstance(s, _ast.If):
            s.test, s.body = self.visit(s.test), self.body(s.body)
            s.orelse = self.body(s.orelse) if s.orelse else []
            return [at, s]
        if isinstance(s, _ast.Try):
            s.body, s.finalbody, s.orelse = self.body(s.body), self.body(s.finalbody) if s.finalbody else [], self.body(s.orelse) if s.orelse else []
            for h in s.handlers:
                h.body = self.body(h.body)
            return [s]
        if isinstance(s, _ast.With):
            s.body = self.body(s.body)
            return [at, s]
        if isinstance(s, _ast.Match):
            s.subject = self.visit(s.subject)
            for c in s.cases:
                c.body = self.body(c.body)
            return [at, s]
        out = [at]
        if isinstance(s, _ast.Assign) and isinstance(s.value, _ast.Lambda) and isinstance(s.targets[0], _ast.Name):
            s.value = self.named(s.value, s.targets[0].id)
            return [s]
        if isinstance(s, _ast.Assign) and any(isinstance(t, _ast.Subscript) and isinstance(t.slice, _ast.Slice) for t in s.targets):
            s.value = self.call("made", s.value)
        if isinstance(s, _ast.AugAssign) and isinstance(s.op, _ast.Add):
            s.target, s.value = self.visit(s.target), self.visit(s.value) if isinstance(s.value, _ast.Constant) else self.call("appended", self.visit(s.value))
            return out + [s]
        if isinstance(s, _ast.AugAssign) and isinstance(s.op, (_ast.BitOr, _ast.BitAnd, _ast.BitXor, _ast.Sub)) and not isinstance(s.value, _ast.Constant):
            s.target, s.value = self.visit(s.target), self.call("walked_by_set", self.visit(s.value))
            return out + [s]
        if isinstance(s, _ast.Assign) and self.grows_in_place(s):
            self.in_place = s.value
        if isinstance(s, _ast.Assign):
            return out + [self.generic_visit(s)] + self.rests(*s.targets)
        if isinstance(s, _ast.Delete):
            out += [_ast.Expr(self.call("list_only", self.visit(t.value))) for t in s.targets if isinstance(t, _ast.Subscript)]
        return out + [self.generic_visit(s)]

    in_place = None

    def grows_in_place(self, s):
        # "s = s + x" adds to the end of the text it has, like "s += x". Any other order copies it, and so does a second plus.
        v, t = s.value, s.targets[0]
        return isinstance(v, _ast.BinOp) and isinstance(v.op, _ast.Add) and isinstance(v.left, _ast.Name) and len(s.targets) == 1 and isinstance(t, _ast.Name) and t.id == v.left.id

    def rests(self, *targets):
        # What the starred name in "first, *rest = items" copied, counted once it is there.
        return [_ast.Expr(self.call("made", _ast.Name(x.value.id, _ast.Load()))) for t in targets for x in _ast.walk(t) if isinstance(x, _ast.Starred) and isinstance(x.value, _ast.Name)]

    def function(self, s, name):
        s.args = self.visit(s.args)
        s.decorator_list = [self.visit(d) for d in s.decorator_list]
        enter = _ast.Expr(self.call("enter", _ast.Constant(name), _ast.Constant(s.lineno), self.now()))
        s.body = [enter, _ast.Try(self.body(s.body), [], [], [_ast.Expr(self.call("leave"))])]
        return s

    def named(self, n, name):
        params = [a.arg for a in n.args.args]
        vars = _ast.Dict([_ast.Constant(p) for p in params], [_ast.Name(p, _ast.Load()) for p in params])
        none = _ast.arguments([], [], None, [], [], None, [])
        n.body = self.call("fn", _ast.Constant(name), _ast.Constant(n.lineno), vars, _ast.Lambda(none, self.visit(n.body)))
        return n

    def visit_FunctionDef(self, n):
        return self.function(n, n.name)

    def visit_Attribute(self, n):
        if isinstance(n.value, _ast.Name) and n.value.id == "functools" and n.attr in ("cache", "lru_cache"):
            return _ast.Attribute(_ast.Name("_t_", _ast.Load()), n.attr, _ast.Load())
        return self.generic_visit(n)

    def visit_Name(self, n):
        if n.id in ("cache", "lru_cache") and n.id not in self.known and isinstance(n.ctx, _ast.Load):
            return _ast.Attribute(_ast.Name("_t_", _ast.Load()), n.id, _ast.Load())
        return n

    def visit_Call(self, n):
        f = n.func
        n.args = [self.visit(a) for a in n.args]
        n.keywords = [self.visit(k) for k in n.keywords]
        if isinstance(f, _ast.Name):
            if f.id in self.known:
                return n
            cost = self.costs.get("call." + f.id)
            if f.id in ("cache", "lru_cache"):
                n.func = self.visit(f)
            elif cost is None:
                self.unknown.add(f.id)
            elif cost != "0":
                n.func = self.call("f", _ast.Constant(f.id), f)
            return n
        if isinstance(f, _ast.Attribute):
            root = f.value
            if isinstance(root, _ast.Name) and root.id in MODULES and root.id not in self.known:
                cost = self.costs.get("call." + f.attr)
                if f.attr in ("cache", "lru_cache"):
                    n.func = self.visit(f)
                elif cost is None:
                    self.unknown.add(f.attr)
                elif cost != "0":
                    n.func = self.call("f", _ast.Constant(f.attr), f)
                return n
            if isinstance(root, _ast.Name) and root.id in ("self", "cls") or isinstance(root, _ast.Call) and isinstance(root.func, _ast.Name) and root.func.id == "super":
                return n
            n.func = self.call("m", self.visit(root), _ast.Constant(f.attr))
            return n
        n.func = self.visit(f)
        return n

    def visit_Compare(self, n):
        n.left = self.visit(n.left)
        n.comparators = [self.call("walked_by_in", self.visit(c)) if isinstance(op, (_ast.In, _ast.NotIn)) else self.visit(c) for op, c in zip(n.ops, n.comparators)]
        return n

    def visit_Subscript(self, n):
        if isinstance(n.slice, _ast.Name):
            if isinstance(n.value, _ast.Name):
                self.pairs[(n.value.id, n.slice.id)] = 1
            elif isinstance(n.value, _ast.Subscript) and isinstance(n.value.value, _ast.Name):
                self.pairs[(n.value.value.id + "[]", n.slice.id)] = 1
        self.generic_visit(n)
        return self.call("made", n) if isinstance(n.slice, _ast.Slice) and isinstance(n.ctx, _ast.Load) else n

    def visit_Dict(self, n):
        n.values = [self.visit(v) if k is not None else self.call("made", self.visit(v)) for k, v in zip(n.keys, n.values)]
        n.keys = [self.visit(k) if k is not None else None for k in n.keys]
        return n

    def visit_JoinedStr(self, n):
        self.generic_visit(n)
        return self.call("joined", n) if any(isinstance(v, _ast.FormattedValue) for v in n.values) else n

    def visit_FormattedValue(self, n):
        n.value = self.visit(n.value)
        return n

    def visit_BinOp(self, n):
        in_place, self.in_place = self.in_place is n, None
        self.generic_visit(n)
        if isinstance(n.op, (_ast.BitOr, _ast.BitAnd, _ast.BitXor, _ast.Sub)):
            if isinstance(n.left, _ast.Constant) or isinstance(n.right, _ast.Constant):
                return n
            # A set or a dict: the left one is walked, and for | and ^ the right one too.
            n.left = self.call("walked_by_set", n.left)
            if isinstance(n.op, (_ast.BitOr, _ast.BitXor)):
                n.right = self.call("walked_by_set", n.right)
            return self.call("held", n)
        sides = (n.left, n.right)
        number = any(isinstance(x, _ast.Constant) and isinstance(x.value, (int, float)) for x in sides)
        if isinstance(n.op, _ast.Mod):
            # "'%s' % x" is text. Any other % we take for a number's.
            return self.call("joined", n) if isinstance(n.left, _ast.Constant) and isinstance(n.left.value, str) else n
        if not isinstance(n.op, (_ast.Add, _ast.Mult)) or number and isinstance(n.op, _ast.Add) or all(isinstance(x, _ast.Constant) for x in sides):
            return n
        if in_place:
            n.right = self.call("appended", n.right)
            return self.call("lists_joined", n)
        return self.call("joined", n)

    def visit_Starred(self, n):
        self.generic_visit(n)
        if isinstance(n.ctx, _ast.Load):
            n.value = self.call("made", self.call("sized", n.value))
        return n

    def comprehension(self, n):
        for g in n.generators:
            g.iter = self.call("sp", self.visit(g.iter))
            g.ifs = [self.visit(i) for i in g.ifs]
        if isinstance(n, _ast.DictComp):
            n.key, n.value = self.visit(n.key), self.visit(n.value)
        else:
            n.elt = self.visit(n.elt)
        return n if isinstance(n, _ast.GeneratorExp) else self.call("held", n)

    visit_ListComp = visit_SetComp = visit_DictComp = visit_GeneratorExp = comprehension

_Tracer.sized = lambda self, v: v if hasattr(v, "__len__") else list(v)

def _told(e):
    line = e.lineno if isinstance(e, SyntaxError) else None
    for frame in _traceback.extract_tb(e.__traceback__):
        if frame.filename == "solution.py":
            line = frame.lineno
    said = f"{type(e).__name__}: {e.msg if isinstance(e, SyntaxError) else e}".replace("\n", " ")[:300]
    return f"Line {line}: {said}" if line else said

def _run(code, driver, known, shown):
    try:
        tree = _ast.parse(code, "solution.py")
        rewrite = _Rewrite(tree, _t_.costs, known)
        for n in tree.body:
            if isinstance(n, _ast.Assign) and not isinstance(n.value, _ast.Lambda):
                _t_.outside += [x.id for t in n.targets for x in _ast.walk(t) if isinstance(x, _ast.Name)]
            elif isinstance(n, _ast.AnnAssign) and isinstance(n.target, _ast.Name):
                _t_.outside.append(n.target.id)
        body = []
        for n in tree.body:
            if isinstance(n, (_ast.FunctionDef, _ast.ClassDef)):
                body += rewrite.stmt(n)
            elif isinstance(n, _ast.Assign) and isinstance(n.value, _ast.Lambda) and isinstance(n.targets[0], _ast.Name):
                n.value = rewrite.named(n.value, n.targets[0].id)
                body.append(n)
            else:
                body.append(rewrite.visit(n))
        tree.body = body
        _ast.fix_missing_locations(tree)
        exec(compile(tree, "solution.py", "exec"), globals())
        exec(compile(driver, "driver.py", "exec"), globals())
    except _Unsupported as e:
        _t_.say("L", f"The visualiser can't follow {e} yet. Everything else in the editor works as usual.")
        return
    except BaseException as e:
        _t_.say("L", _told(e))
        return
    _t_.names = globals()
    _t_.unknown |= rewrite.unknown
    _t_.say("P", [list(p) for p in rewrite.pairs][:40])
    job = _json.loads(__stdin)
    given, invoke, _ = __prepare(job["cases"][job["from"]])
    failed = back = None
    _t_.live = True
    try:
        back = invoke()
    except _Cut:
        pass
    except BaseException as e:
        failed = e
    _t_.live = False
    _t_.frames.clear()
    if _t_.stopped:
        return
    if failed is not None:
        _t_.say("E", _told(failed))
        return
    vars = [(name, back if at < 0 else given[at]) for name, at in shown]
    if _t_.walk:
        total, _ = _t_.measure([v for _, v in vars])
        _t_.say("T", [0, _t_.steps, total, *_t_.draw([("returned", vars)])])
    else:
        _t_.recount([v for _, v in vars])
        _t_.say("U", sorted(_t_.unknown))
        _t_.say("G", [_t_.steps, _t_.peak, _t_.lines])
`;

export function pythonTrace(sig: ProblemSignature, from: ResultFrom, code: string): Record<string, string> {
  const first = sig.kind === "function" && sig.params[0] ? snake(sig.params[0].name) : "";
  const shown: [string, number][] =
    sig.kind === "class" ? [["results", -1]] : from === "return" ? [["result", -1]] : from === "first-arg" ? [[first, 0]] : [["result", -1], [first, 0]];
  const known = ["ListNode", "TreeNode", "NextNode", "GraphNode", ...(sig.kind === "function" && sig.oracle ? [snake(sig.oracle.name)] : [])];
  const py = (v: unknown) => JSON.stringify(v);
  return {
    "main.py": `${pythonSetup(sig)}\n${RUNTIME}\n_t_ = _Tracer(_json.loads(__stdin)["mode"], ${py(flatCosts(PYTHON_COSTS))})\n_run(${py(code)}, ${py(pythonDriver(sig, from))}, ${py(known)}, ${py(shown)})\n`,
  };
}
