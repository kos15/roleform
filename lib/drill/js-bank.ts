import type { Difficulty } from "@/lib/domain/drill";
import type { ProblemScript } from "./problem-runner";

/**
 * F35 — the JavaScript set: the utilities, closures, async and state problems
 * front-end interviews ask for, which the typed DSA bank cannot express.
 *
 * Statements, tests, hints and answers are our own wording of well-known
 * exercises; no text is copied from any practice site. Every reference passes
 * every test below and every starter fails at least one
 * (`tests/drill/library.test.ts`).
 *
 * In a test, `wait(ms)` moves a virtual clock (see problem-runner.ts), so
 * timer problems are exact and take no real time.
 */
export interface JsProblem {
  slug: string;
  title: string;
  difficulty: Difficulty;
  topic: string;
  blurb: string;
  statement: string;
  constraints: string[];
  examples: { input: string; output: string; explanation: string }[];
  starter: string;
  hints: [string, string, string];
  approach: string;
  optimalTime: string;
  optimalSpace: string;
  solution: string;
  tests: ProblemScript[];
}

const t = (name: string, run: string, expected: unknown): ProblemScript => ({ name, run, expected });

export const JS_BANK: JsProblem[] = [
  /* ------------------------------------------------------------------ easy */
  {
    slug: "private-counter",
    title: "Private Counter",
    difficulty: "easy",
    topic: "Closures",
    blurb: "Build a counter whose value can only be changed through its own methods.",
    statement:
      "Write `createCounter(start = 0)`. It returns an object with `up()`, `down()`, `reset()` and `value()`. The first three change the count and return the new value. The count itself must not be readable or writable from outside.",
    constraints: ["Two counters never share a count", "reset() goes back to the starting value, not to 0"],
    examples: [{ input: "const c = createCounter(5); c.up(); c.up()", output: "7", explanation: "Two steps up from 5." }],
    starter: "function createCounter(start = 0) {\n  // Return { up, down, reset, value }\n  return {};\n}\n",
    hints: [
      "Where can a value live so that only a few functions can see it?",
      "Variables declared inside createCounter stay alive as long as a returned function uses them.",
      "Keep `let count = start` in the outer function, and let each method read or change it.",
    ],
    approach:
      "The count is a local variable of `createCounter`. Each method is a closure over it, so they share one count, and nothing outside can reach it. Every call creates a new scope, which is why two counters stay separate.",
    optimalTime: "O(1) per call",
    optimalSpace: "O(1)",
    solution: `function createCounter(start = 0) {
  let count = start;
  return {
    up: () => ++count,
    down: () => --count,
    reset: () => (count = start),
    value: () => count,
  };
}`,
    tests: [
      t("Counts up and down", "const c = createCounter(5); return [c.up(), c.up(), c.down()]", [6, 7, 6]),
      t("Starts at 0 by default", "const c = createCounter(); return [c.value(), c.up()]", [0, 1]),
      t("Resets to the start", "const c = createCounter(3); c.up(); c.up(); return [c.reset(), c.value()]", [3, 3]),
      t("Two counters are separate", "const a = createCounter(1), b = createCounter(10); a.up(); b.down(); return [a.value(), b.value()]", [2, 9]),
      t("The count is not exposed", "const c = createCounter(4); return Object.values(c).every((v) => typeof v === 'function') && c.value() === 4", true),
    ],
  },
  {
    slug: "run-once",
    title: "Run Once",
    difficulty: "easy",
    topic: "Closures",
    blurb: "Wrap a function so it runs a single time and remembers its answer.",
    statement:
      "Write `once(fn)`. It returns a function that calls `fn` the first time, and gives back that first result every time after. Arguments and `this` reach `fn` on the first call.",
    constraints: ["fn runs at most once, even if it returned undefined"],
    examples: [{ input: "const f = once((x) => x * 2); f(4); f(100)", output: "8", explanation: "The second call returns the first answer." }],
    starter: "function once(fn) {\n  // Return the wrapped function\n}\n",
    hints: [
      "You need to remember two things between calls. Which two?",
      "Checking `if (result)` breaks when the result is undefined, 0 or false. Track 'has it run' separately.",
      "Use fn.apply(this, args) inside a normal function so `this` is passed on.",
    ],
    approach:
      "Two closed-over variables: a `called` flag and the `result`. A separate flag matters because the result may itself be falsy. The wrapper is a `function`, not an arrow, so it has its own `this` to hand over.",
    optimalTime: "O(1) per repeat call",
    optimalSpace: "O(1)",
    solution: `function once(fn) {
  let called = false;
  let result;
  return function (...args) {
    if (!called) {
      called = true;
      result = fn.apply(this, args);
    }
    return result;
  };
}`,
    tests: [
      t("Returns the first result", "const f = once((x) => x * 2); return [f(4), f(100)]", [8, 8]),
      t("Calls the function one time", "let n = 0; const f = once(() => { n++; }); f(); f(); f(); return n", 1),
      t("Passes every argument", "return once((a, b, c) => a + b + c)(1, 2, 3)", 6),
      t("Remembers a falsy result", "let n = 0; const f = once(() => { n++; return 0; }); return [f(), f(), n]", [0, 0, 1]),
      t("Keeps this", "const o = { k: 7, get: once(function () { return this.k; }) }; return o.get()", 7),
    ],
  },
  {
    slug: "chunk-array",
    title: "Chunk an Array",
    difficulty: "easy",
    topic: "Arrays",
    blurb: "Split a list into groups of a given size, with the leftovers last.",
    statement:
      "Write `chunk(items, size)`. It returns a new array of arrays, each holding `size` items in order. The last group holds whatever is left. The input must not change.",
    constraints: ["size is an integer of 1 or more", "An empty list gives an empty list"],
    examples: [{ input: "chunk([1,2,3,4,5], 2)", output: "[[1,2],[3,4],[5]]", explanation: "One item is left for the last group." }],
    starter: "function chunk(items, size) {\n  // Your code here\n}\n",
    hints: [
      "How far should the loop counter move each time?",
      "slice() is happy to be asked for more items than exist.",
      "for (let i = 0; i < items.length; i += size), push items.slice(i, i + size).",
    ],
    approach: "Step through the list `size` items at a time and `slice` a group at each step. `slice` stops at the end of the array, so the short last group needs no special case.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    solution: `function chunk(items, size) {
  const groups = [];
  for (let i = 0; i < items.length; i += size) {
    groups.push(items.slice(i, i + size));
  }
  return groups;
}`,
    tests: [
      t("Leaves a short last group", "return chunk([1, 2, 3, 4, 5], 2)", [[1, 2], [3, 4], [5]]),
      t("Divides evenly", "return chunk(['a', 'b', 'c', 'd'], 2)", [["a", "b"], ["c", "d"]]),
      t("Size larger than the list", "return chunk([1, 2], 10)", [[1, 2]]),
      t("Empty list", "return chunk([], 3)", []),
      t("Input is untouched", "const a = [1, 2, 3]; chunk(a, 2); return a", [1, 2, 3]),
    ],
  },
  {
    slug: "group-items",
    title: "Group Items by Key",
    difficulty: "easy",
    topic: "Objects",
    blurb: "Collect a list into buckets, using a property name or a function as the key.",
    statement:
      "Write `groupItems(items, key)`. `key` is either a property name or a function that gets an item and returns its group. Return a plain object that maps each group to its items, in their original order.",
    constraints: ["Do not use Object.groupBy", "A group named \"constructor\" must work like any other"],
    examples: [{ input: "groupItems([1,2,3], (n) => n % 2 ? \"odd\" : \"even\")", output: "{ odd: [1,3], even: [2] }", explanation: "Order inside a group is kept." }],
    starter: "function groupItems(items, key) {\n  // Your code here\n}\n",
    hints: [
      "Turn both kinds of key into one function before you loop.",
      "Looking up a missing group on {} can find inherited things such as `constructor`.",
      "Object.hasOwn(groups, k) tells you whether the group is really yours.",
    ],
    approach:
      "Normalise `key` into a function first, then make one pass: create the bucket if it is new, and push. Checking with `Object.hasOwn` instead of truthiness avoids tripping over properties every object inherits.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    solution: `function groupItems(items, key) {
  const keyOf = typeof key === "function" ? key : (item) => item[key];
  const groups = {};
  for (const item of items) {
    const k = keyOf(item);
    if (!Object.hasOwn(groups, k)) groups[k] = [];
    groups[k].push(item);
  }
  return groups;
}`,
    tests: [
      t("Groups by a function", "return groupItems([1, 2, 3, 4], (n) => (n % 2 ? 'odd' : 'even'))", { odd: [1, 3], even: [2, 4] }),
      t("Groups by a property", "return groupItems([{ t: 'a', n: 1 }, { t: 'b', n: 2 }, { t: 'a', n: 3 }], 't')", { a: [{ t: "a", n: 1 }, { t: "a", n: 3 }], b: [{ t: "b", n: 2 }] }),
      t("Empty list", "return groupItems([], 'x')", {}),
      t("Awkward group names", "return groupItems(['constructor', 'toString'], (s) => s)", { constructor: ["constructor"], toString: ["toString"] }),
    ],
  },
  {
    slug: "join-classes",
    title: "Join Class Names",
    difficulty: "easy",
    topic: "Strings",
    blurb: "Turn strings, objects and nested lists into one className string.",
    statement:
      "Write `joinClasses(...parts)`. A string is used as it is. An object adds each key whose value is truthy. An array is handled the same way, to any depth. Anything falsy is skipped. Join the result with single spaces.",
    constraints: ["Numbers other than 0 are kept", "No leading, trailing or double spaces"],
    examples: [{ input: 'joinClasses("btn", { active: true, big: false }, ["wide"])', output: '"btn active wide"', explanation: "`big` is off, so it is left out." }],
    starter: "function joinClasses(...parts) {\n  // Your code here\n}\n",
    hints: [
      "List the kinds of input. What does each one turn into?",
      "An array is just more parts, so the function can call itself.",
      "Collect names in an array and join(\" \") at the end, skipping empty strings.",
    ],
    approach: "Handle one kind of value at a time and collect names in a list. Arrays recurse. Joining at the end, after dropping empty results, is what keeps the spacing clean.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    solution: `function joinClasses(...parts) {
  const names = [];
  for (const part of parts) {
    if (!part) continue;
    if (Array.isArray(part)) {
      const inner = joinClasses(...part);
      if (inner) names.push(inner);
    } else if (typeof part === "object") {
      for (const [name, on] of Object.entries(part)) if (on) names.push(name);
    } else {
      names.push(String(part));
    }
  }
  return names.join(" ");
}`,
    tests: [
      t("Strings and objects", "return joinClasses('btn', { active: true, big: false }, ['wide'])", "btn active wide"),
      t("Skips falsy parts", "return joinClasses('a', null, undefined, false, '', 0, 'b')", "a b"),
      t("Nested arrays", "return joinClasses(['a', ['b', [{ c: 1 }]]])", "a b c"),
      t("Empty nested parts leave no gap", "return joinClasses('a', [], [null, [{}]], 'b')", "a b"),
      t("Keeps numbers", "return joinClasses('col', 12)", "col 12"),
    ],
  },
  {
    slug: "delayed-value",
    title: "Delayed Value",
    difficulty: "easy",
    topic: "Promises",
    blurb: "Resolve with a value after a delay, and let the caller cancel it.",
    statement:
      "Write `delay(ms, value)`. It returns `{ promise, cancel }`. The promise resolves with `value` after `ms` milliseconds. If `cancel()` is called first, the promise rejects with an `Error` whose message is `\"cancelled\"`.",
    constraints: ["Calling cancel() after the promise has settled does nothing", "A cancelled delay leaves no timer running"],
    examples: [{ input: 'await delay(100, "hi").promise', output: '"hi"', explanation: "Resolves after 100 ms." }],
    starter: "function delay(ms, value) {\n  // Return { promise, cancel }\n  return { promise: Promise.resolve(), cancel() {} };\n}\n",
    hints: [
      "cancel() has to reject a promise it did not create. How can it reach reject?",
      "The function passed to new Promise runs right away, so you can save its arguments outside.",
      "cancel = () => { clearTimeout(id); reject(new Error(\"cancelled\")) }. Rejecting a settled promise is ignored.",
    ],
    approach: "Lift `reject` out of the promise executor so `cancel` can call it, and clear the timer at the same time. No guard is needed for a late cancel, because a promise only settles once.",
    optimalTime: "O(1)",
    optimalSpace: "O(1)",
    solution: `function delay(ms, value) {
  let cancel;
  const promise = new Promise((resolve, reject) => {
    const id = setTimeout(() => resolve(value), ms);
    cancel = () => {
      clearTimeout(id);
      reject(new Error("cancelled"));
    };
  });
  return { promise, cancel };
}`,
    tests: [
      t("Resolves with the value", "return await delay(100, 'hi').promise", "hi"),
      t("Takes the time it was given", "const s = Date.now(); await delay(250, 1).promise; return Date.now() - s", 250),
      t("Cancel rejects", "const d = delay(100, 1); d.cancel(); return await d.promise.catch((e) => e.message)", "cancelled"),
      t("A late cancel is ignored", "const d = delay(10, 'ok'); const v = await d.promise; d.cancel(); return [v, await d.promise]", ["ok", "ok"]),
    ],
  },
  {
    slug: "unique-by",
    title: "Unique by a Key",
    difficulty: "easy",
    topic: "Arrays",
    blurb: "Drop repeated items, judging sameness by whatever a function returns.",
    statement:
      "Write `uniqueBy(items, getKey)`. Keep the first item for each key and drop the rest, in order. When `getKey` is left out, the item is its own key.",
    constraints: ["Keys are compared like Set does: 1 and \"1\" differ, NaN equals NaN", "Aim for one pass"],
    examples: [{ input: "uniqueBy([{id:1},{id:2},{id:1}], (x) => x.id)", output: "[{id:1},{id:2}]", explanation: "The second item with id 1 is dropped." }],
    starter: "function uniqueBy(items, getKey) {\n  // Your code here\n}\n",
    hints: [
      "Which structure answers 'have I seen this?' in constant time?",
      "A plain object would turn the keys into strings, so 1 and \"1\" would clash.",
      "filter() with a Set outside it: skip if seen.has(key), otherwise add it and keep the item.",
    ],
    approach: "One pass with a `Set` of seen keys. A `Set` keeps the type of each key and already treats `NaN` as equal to itself, which an object or `indexOf` would get wrong.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    solution: `function uniqueBy(items, getKey = (item) => item) {
  const seen = new Set();
  return items.filter((item) => {
    const key = getKey(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}`,
    tests: [
      t("Keeps the first of each", "return uniqueBy([{ id: 1, v: 'a' }, { id: 2, v: 'b' }, { id: 1, v: 'c' }], (x) => x.id)", [{ id: 1, v: "a" }, { id: 2, v: "b" }]),
      t("Works without a key function", "return uniqueBy([3, 1, 3, 2, 1])", [3, 1, 2]),
      t("Types matter", "return uniqueBy([1, '1', 1])", [1, "1"]),
      t("NaN is one value", "return uniqueBy([NaN, NaN, 1]).length", 2),
      t("Empty list", "return uniqueBy([], (x) => x)", []),
    ],
  },
  {
    slug: "array-map-polyfill",
    title: "Write Array map",
    difficulty: "easy",
    topic: "Polyfills",
    blurb: "Rebuild map on the prototype, including the parts people forget.",
    statement:
      "Add `Array.prototype.myMap(callback, thisArg)` so it behaves like the built-in `map`. The callback gets the item, its index and the whole array. Empty slots stay empty, and the callback is not called for them.",
    constraints: ["Do not use the built-in map", "Throw a TypeError when callback is not a function"],
    examples: [{ input: "[1,2,3].myMap((n) => n * 2)", output: "[2,4,6]", explanation: "One result per item." }],
    starter: "Array.prototype.myMap = function (callback, thisArg) {\n  // Your code here\n};\n",
    hints: [
      "Inside a prototype method, what is `this`?",
      "A sparse array such as [1, , 3] has a length of 3 but only two indexes that exist.",
      "Create new Array(this.length), and only fill index i when `i in this`.",
    ],
    approach: "`this` is the array. Allocate a result of the same length and fill only the indexes that exist, using `in`, so holes survive. `callback.call(thisArg, …)` covers the second argument.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    solution: `Array.prototype.myMap = function (callback, thisArg) {
  if (typeof callback !== "function") {
    throw new TypeError("callback is not a function");
  }
  const result = new Array(this.length);
  for (let i = 0; i < this.length; i++) {
    if (i in this) result[i] = callback.call(thisArg, this[i], i, this);
  }
  return result;
};`,
    tests: [
      t("Maps each item", "return [1, 2, 3].myMap((n) => n * 2)", [2, 4, 6]),
      t("Passes the index and the array", "return ['a', 'b'].myMap((v, i, arr) => v + i + arr.length)", ["a02", "b12"]),
      t("Uses thisArg", "return [1, 2].myMap(function (n) { return n * this.by; }, { by: 10 })", [10, 20]),
      t("Leaves holes alone", "let calls = 0; const r = [1, , 3].myMap((n) => { calls++; return n; }); return [calls, r.length, 1 in r]", [2, 3, false]),
      t("Rejects a bad callback", "try { [1].myMap(5); return 'no error'; } catch (e) { return e instanceof TypeError; }", true),
    ],
  },

  /* ---------------------------------------------------------------- medium */
  {
    slug: "debounce",
    title: "Debounce",
    difficulty: "medium",
    topic: "Timers",
    blurb: "Hold a call back until the noise stops, with a way to cancel it.",
    statement:
      "Write `debounce(fn, ms)`. The returned function waits until it has not been called for `ms` milliseconds, then calls `fn` once with the latest arguments and `this`. It also has a `cancel()` method that drops a waiting call.",
    constraints: ["Every call restarts the wait", "cancel() with nothing waiting is safe"],
    examples: [{ input: "type h, he, hel within 100 ms", output: 'search("hel")', explanation: "Only the last call gets through." }],
    starter: "function debounce(fn, ms) {\n  // Return the debounced function, with a cancel() method\n}\n",
    hints: [
      "What must happen to the earlier timer when a new call comes in?",
      "Keep the timer id in the outer function so every call can see it.",
      "clearTimeout(id), then id = setTimeout(() => fn.apply(this, args), ms). An arrow function keeps `this`.",
    ],
    approach: "One closed-over timer id. Each call clears the old timer and sets a new one, so only the last survives. The arrow function inside `setTimeout` keeps the caller's `this` and latest arguments.",
    optimalTime: "O(1) per call",
    optimalSpace: "O(1)",
    solution: `function debounce(fn, ms) {
  let id;
  function debounced(...args) {
    clearTimeout(id);
    id = setTimeout(() => fn.apply(this, args), ms);
  }
  debounced.cancel = () => clearTimeout(id);
  return debounced;
}`,
    tests: [
      t("Calls once, with the latest arguments", "const out = []; const f = debounce((x) => out.push(x), 100); f('h'); await wait(50); f('he'); await wait(50); f('hel'); await wait(100); return out", ["hel"]),
      t("Does not call early", "let n = 0; const f = debounce(() => n++, 100); f(); await wait(99); return n", 0),
      t("Works again after it fires", "let n = 0; const f = debounce(() => n++, 100); f(); await wait(150); f(); await wait(150); return n", 2),
      t("Can be cancelled", "let n = 0; const f = debounce(() => n++, 100); f(); f.cancel(); await wait(200); f.cancel(); return n", 0),
      t("Keeps this", "const o = { k: 3, out: 0, save: debounce(function () { this.out = this.k; }, 10) }; o.save(); await wait(20); return o.out", 3),
    ],
  },
  {
    slug: "throttle",
    title: "Throttle",
    difficulty: "medium",
    topic: "Timers",
    blurb: "Let a call through at most once per window, without losing the last one.",
    statement:
      "Write `throttle(fn, ms)`. The first call runs `fn` at once and opens a window of `ms` milliseconds. Calls inside the window are held back; when it closes, `fn` runs once more with the latest held arguments, and a new window opens. If nothing was held, nothing runs.",
    constraints: ["fn never runs twice within ms", "The last call is never lost"],
    examples: [{ input: "calls at 0, 30, 60 with ms = 100", output: "runs at 0 and at 100", explanation: "The call at 60 is the one that runs at 100." }],
    starter: "function throttle(fn, ms) {\n  // Your code here\n}\n",
    hints: [
      "There are two states: open, and inside a window. What do you remember while inside one?",
      "When the window closes there are two outcomes: something was held, or nothing was.",
      "Write a function that closes the window. If args are held, run fn and start another window with itself.",
    ],
    approach:
      "Keep a `waiting` flag and the latest held arguments. When the window's timer fires, either run the held call and open another window, or go back to open. Reusing one closing function for both keeps the spacing right for long bursts.",
    optimalTime: "O(1) per call",
    optimalSpace: "O(1)",
    solution: `function throttle(fn, ms) {
  let waiting = false;
  let held = null;

  function close() {
    if (held === null) {
      waiting = false;
      return;
    }
    const { self, args } = held;
    held = null;
    fn.apply(self, args);
    setTimeout(close, ms);
  }

  return function (...args) {
    if (waiting) {
      held = { self: this, args };
      return;
    }
    waiting = true;
    fn.apply(this, args);
    setTimeout(close, ms);
  };
}`,
    tests: [
      t("Runs the first call at once", "const out = []; const f = throttle((x) => out.push(x), 100); f('a'); return out", ["a"]),
      t("Holds the latest call until the window closes", "const out = []; const s = Date.now(); const f = throttle((x) => out.push([x, Date.now() - s]), 100); f('a'); await wait(30); f('b'); await wait(30); f('c'); await wait(200); return out", [["a", 0], ["c", 100]]),
      t("Nothing held, nothing runs", "let n = 0; const f = throttle(() => n++, 100); f(); await wait(500); return n", 1),
      t("Keeps its spacing in a long burst", "const at = []; const s = Date.now(); const f = throttle(() => at.push(Date.now() - s), 100); for (let i = 0; i < 25; i++) { f(); await wait(10); } await wait(200); return at", [0, 100, 200, 300]),
      t("Opens again after a quiet spell", "const at = []; const s = Date.now(); const f = throttle(() => at.push(Date.now() - s), 100); f(); await wait(250); f(); return at", [0, 250]),
    ],
  },
  {
    slug: "memoize",
    title: "Memoize with a Limit",
    difficulty: "medium",
    topic: "Caching",
    blurb: "Cache results by argument, and forget the least recently used one.",
    statement:
      "Write `memoize(fn, { max = Infinity, keyOf } = {})`. Repeated calls with the same key return the stored result. `keyOf` gets the arguments and returns the key; without it, use the first argument. When more than `max` results are stored, drop the one used least recently.",
    constraints: ["A cached undefined still counts as cached", "If fn throws, nothing is stored"],
    examples: [{ input: "max = 2; call 1, 2, 1, 3", output: "2 is forgotten", explanation: "1 was used after 2, so 2 is the oldest." }],
    starter: "function memoize(fn, { max = Infinity, keyOf } = {}) {\n  // Your code here\n}\n",
    hints: [
      "A Map remembers the order its keys were added. How does that help?",
      "On a hit, deleting the key and setting it again moves it to the newest place.",
      "The oldest key is cache.keys().next().value.",
    ],
    approach: "A `Map` doubles as a cache and a usage list, because it keeps insertion order. A hit is deleted and re-added to mark it fresh; an overflow drops the first key. `has` rather than `get` tells a stored `undefined` from a miss.",
    optimalTime: "O(1) per call",
    optimalSpace: "O(max)",
    solution: `function memoize(fn, { max = Infinity, keyOf } = {}) {
  const cache = new Map();
  return function (...args) {
    const key = keyOf ? keyOf(...args) : args[0];
    if (cache.has(key)) {
      const hit = cache.get(key);
      cache.delete(key);
      cache.set(key, hit);
      return hit;
    }
    const result = fn.apply(this, args);
    cache.set(key, result);
    if (cache.size > max) cache.delete(cache.keys().next().value);
    return result;
  };
}`,
    tests: [
      t("Runs once per argument", "let n = 0; const f = memoize((x) => { n++; return x * x; }); return [f(4), f(4), f(5), n]", [16, 16, 25, 2]),
      t("Uses keyOf", "let n = 0; const f = memoize((a, b) => { n++; return a + b; }, { keyOf: (a, b) => a + ',' + b }); return [f(1, 2), f(1, 3), f(1, 2), n]", [3, 4, 3, 2]),
      t("Forgets the least recently used", "const seen = []; const f = memoize((x) => { seen.push(x); return x; }, { max: 2 }); f(1); f(2); f(1); f(3); f(1); f(2); return seen", [1, 2, 3, 2]),
      t("Caches undefined", "let n = 0; const f = memoize(() => { n++; }); f('a'); f('a'); return n", 1),
      t("Does not cache an error", "let n = 0; const f = memoize(() => { n++; if (n === 1) throw new Error('x'); return 'ok'; }); try { f(1); } catch {} return [f(1), n]", ["ok", 2]),
    ],
  },
  {
    slug: "curry",
    title: "Curry",
    difficulty: "medium",
    topic: "Functions",
    blurb: "Let a function take its arguments a few at a time.",
    statement:
      "Write `curry(fn)`. The result collects arguments over any number of calls, and runs `fn` once it has as many as `fn` declares. A partly filled function can be reused without mixing up its arguments.",
    constraints: ["Several arguments may come in one call", "Extra arguments are passed through"],
    examples: [{ input: "curry((a, b, c) => a + b + c)(1)(2, 3)", output: "6", explanation: "Two calls filled three places." }],
    starter: "function curry(fn) {\n  // Your code here\n}\n",
    hints: [
      "How many arguments does fn want? The function can tell you.",
      "Do not push into one shared array: two branches of the same partial would see each other.",
      "Return a function that calls fn if args.length >= fn.length, otherwise one that calls itself with both lists joined.",
    ],
    approach: "`fn.length` gives the number of declared parameters. Each step either has enough and calls `fn`, or returns a function that joins the old and new arguments into a new list. Building a new list each time is what makes partials reusable.",
    optimalTime: "O(n) in the argument count",
    optimalSpace: "O(n)",
    solution: `function curry(fn) {
  return function curried(...args) {
    if (args.length >= fn.length) return fn.apply(this, args);
    return function (...more) {
      return curried.apply(this, [...args, ...more]);
    };
  };
}`,
    tests: [
      t("One at a time", "return curry((a, b, c) => a + b + c)(1)(2)(3)", 6),
      t("In any grouping", "const f = curry((a, b, c) => [a, b, c]); return [f(1, 2)(3), f(1)(2, 3), f(1, 2, 3)]", [[1, 2, 3], [1, 2, 3], [1, 2, 3]]),
      t("Partials do not interfere", "const add = curry((a, b, c) => a + b + c)(10); const x = add(1), y = add(2); return [x(1), y(2), x(5)]", [12, 14, 16]),
      t("No arguments declared", "return curry(() => 'now')()", "now"),
      t("Passes extras through", "return curry((a, b) => a + b)(1)(2, 99)", 3),
    ],
  },
  {
    slug: "event-emitter",
    title: "Event Emitter",
    difficulty: "medium",
    topic: "State",
    blurb: "Subscribe, unsubscribe and emit, even while listeners are changing.",
    statement:
      "Write a class `Emitter` with `on(name, fn)`, `once(name, fn)` and `emit(name, ...args)`. `on` and `once` return a function that unsubscribes. `emit` calls the listeners in the order they were added, and returns how many it called.",
    constraints: [
      "The same function may be added twice, and each has its own unsubscribe",
      "A listener removed or added during an emit does not change who that emit calls",
    ],
    examples: [{ input: 'const off = e.on("x", f); off(); e.emit("x")', output: "0", explanation: "Nobody is listening any more." }],
    starter: "class Emitter {\n  on(name, fn) {\n    // Return an unsubscribe function\n    return () => {};\n  }\n\n  once(name, fn) {\n    return () => {};\n  }\n\n  emit(name, ...args) {\n    return 0;\n  }\n}\n",
    hints: [
      "If you store the bare function twice, how would you know which one to remove?",
      "Wrap each subscription in its own object. Removing that object is exact.",
      "Loop over a copy of the list in emit, so changes made by a listener wait until next time.",
    ],
    approach:
      "A `Map` from name to a `Set` of entry objects. A fresh object per subscription keeps duplicates apart. `emit` copies the set first, so listeners can subscribe and unsubscribe freely while it runs. `once` removes itself before calling, so an emit from inside the listener cannot run it again.",
    optimalTime: "O(k) to emit to k listeners",
    optimalSpace: "O(n)",
    solution: `class Emitter {
  #events = new Map();

  on(name, fn) {
    if (!this.#events.has(name)) this.#events.set(name, new Set());
    const entry = { fn };
    this.#events.get(name).add(entry);
    return () => this.#events.get(name).delete(entry);
  }

  once(name, fn) {
    const off = this.on(name, (...args) => {
      off();
      fn(...args);
    });
    return off;
  }

  emit(name, ...args) {
    const entries = [...(this.#events.get(name) ?? [])];
    for (const entry of entries) entry.fn(...args);
    return entries.length;
  }
}`,
    tests: [
      t("Calls listeners in order", "const e = new Emitter(), out = []; e.on('x', (v) => out.push('a' + v)); e.on('x', (v) => out.push('b' + v)); const n = e.emit('x', 1); return [out, n]", [["a1", "b1"], 2]),
      t("Unsubscribes", "const e = new Emitter(); let n = 0; const off = e.on('x', () => n++); e.emit('x'); off(); return [e.emit('x'), n]", [0, 1]),
      t("once runs once", "const e = new Emitter(); let n = 0; e.once('x', () => n++); e.emit('x'); e.emit('x'); return n", 1),
      t("Duplicates are separate", "const e = new Emitter(); let n = 0; const f = () => n++; const off = e.on('x', f); e.on('x', f); off(); off(); e.emit('x'); return n", 1),
      t("Safe to change during an emit", "const e = new Emitter(), out = []; let offB; e.on('x', () => { out.push('a'); offB(); e.on('x', () => out.push('late')); }); offB = e.on('x', () => out.push('b')); e.emit('x'); return out", ["a", "b"]),
      t("Unknown event", "return new Emitter().emit('nothing')", 0),
    ],
  },
  {
    slug: "promise-all",
    title: "Write Promise.all",
    difficulty: "medium",
    topic: "Promises",
    blurb: "Wait for every promise, keep the order, and fail as soon as one fails.",
    statement:
      "Write `promiseAll(items)`. `items` is any iterable of promises or plain values. Resolve with the results in input order once all are done. Reject with the first error as soon as it happens.",
    constraints: ["Do not use Promise.all, allSettled, any or race", "An empty iterable resolves with []"],
    examples: [{ input: "promiseAll([1, Promise.resolve(2)])", output: "[1, 2]", explanation: "Plain values count as done." }],
    starter: "function promiseAll(items) {\n  // Return a promise\n  return Promise.resolve();\n}\n",
    hints: [
      "Results arrive in any order. How do you know where each one belongs?",
      "results.length is not a count of finished items: setting index 2 first makes the length 3.",
      "Keep a separate `left` counter. Promise.resolve(item) turns plain values into promises.",
    ],
    approach: "Write each result to its own index and count down the ones still running. Counting separately matters, because an array's length jumps when a later index is filled first. `Promise.resolve` treats values and promises alike.",
    optimalTime: "O(n) plus the slowest item",
    optimalSpace: "O(n)",
    solution: `function promiseAll(items) {
  return new Promise((resolve, reject) => {
    const list = [...items];
    const results = new Array(list.length);
    let left = list.length;
    if (left === 0) resolve(results);
    list.forEach((item, i) => {
      Promise.resolve(item).then((value) => {
        results[i] = value;
        if (--left === 0) resolve(results);
      }, reject);
    });
  });
}`,
    tests: [
      t("Keeps the input order", "const after = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms)); return await promiseAll([after(30, 'a'), after(10, 'b'), after(20, 'c')])", ["a", "b", "c"]),
      t("Runs side by side", "const s = Date.now(); await promiseAll([wait(100), wait(100), wait(50)]); return Date.now() - s", 100),
      t("Accepts plain values", "return await promiseAll([1, Promise.resolve(2), 3])", [1, 2, 3]),
      t("Rejects early", "const s = Date.now(); const bad = new Promise((_, r) => setTimeout(() => r(new Error('no')), 10)); const m = await promiseAll([wait(500), bad]).catch((e) => e.message); return [m, Date.now() - s]", ["no", 10]),
      t("Empty and other iterables", "return [await promiseAll([]), await promiseAll(new Set([1, 2]))]", [[], [1, 2]]),
    ],
  },
  {
    slug: "retry-backoff",
    title: "Retry with Backoff",
    difficulty: "medium",
    topic: "Async control",
    blurb: "Try a flaky call again, waiting twice as long each time.",
    statement:
      "Write `retry(fn, { times, delay, shouldRetry })`. Call the async `fn` with the attempt number, starting at 1. If it fails, wait `delay` ms and try again, doubling the wait each time, for at most `times` attempts in all. If `shouldRetry(error)` returns false, stop at once. When you give up, reject with the last error.",
    constraints: ["shouldRetry is optional; without it every error is retried", "Do not wait after the last attempt"],
    examples: [{ input: "times = 3, delay = 100", output: "attempts at 0, 100 and 300 ms", explanation: "Waits of 100 and then 200." }],
    starter: "async function retry(fn, { times, delay, shouldRetry }) {\n  // Your code here\n}\n",
    hints: [
      "A loop with await inside reads much like the description.",
      "There are two reasons to stop: no attempts left, or an error not worth retrying.",
      "In catch: if (attempt === times || !shouldRetry(error)) throw error, otherwise wait delay * 2 ** (attempt - 1).",
    ],
    approach: "An `async` function with a plain loop. Success returns out of it. In the `catch`, check both reasons to stop before waiting, so there is no pointless wait at the end. The wait is `delay × 2^(attempt − 1)`.",
    optimalTime: "O(times)",
    optimalSpace: "O(1)",
    solution: `async function retry(fn, { times, delay, shouldRetry = () => true }) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (error) {
      if (attempt >= times || !shouldRetry(error)) throw error;
      await new Promise((r) => setTimeout(r, delay * 2 ** (attempt - 1)));
    }
  }
}`,
    tests: [
      t("Returns the first success", "return await retry(async (n) => { if (n < 3) throw new Error('x'); return 'ok' + n; }, { times: 5, delay: 10 })", "ok3"),
      t("Doubles the wait", "const at = [], s = Date.now(); await retry(async () => { at.push(Date.now() - s); throw new Error('x'); }, { times: 4, delay: 100 }).catch(() => {}); return at", [0, 100, 300, 700]),
      t("Gives up with the last error", "return await retry(async (n) => { throw new Error('e' + n); }, { times: 3, delay: 1 }).catch((e) => e.message)", "e3"),
      t("Does not wait at the end", "const s = Date.now(); await retry(async () => { throw new Error('x'); }, { times: 2, delay: 100 }).catch(() => {}); return Date.now() - s", 100),
      t("Stops on a hopeless error", "let n = 0; const m = await retry(async () => { n++; throw new Error('404'); }, { times: 5, delay: 10, shouldRetry: (e) => e.message !== '404' }).catch((e) => e.message); return [m, n]", ["404", 1]),
    ],
  },
  {
    slug: "deep-equal",
    title: "Deep Equal",
    difficulty: "medium",
    topic: "Objects",
    blurb: "Decide whether two values hold the same data, all the way down.",
    statement:
      "Write `deepEqual(a, b)`. Primitives are equal when `Object.is` says so. Arrays and plain objects are equal when they have the same keys with equal values, whatever the key order. Two `Date` objects are equal when they mark the same moment.",
    constraints: ["An array never equals a plain object", "{ a: undefined } does not equal {}", "No circular references"],
    examples: [{ input: "deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })", output: "true", explanation: "Different objects, same data." }],
    starter: "function deepEqual(a, b) {\n  // Your code here\n}\n",
    hints: [
      "Settle the quick cases first: identical values, then anything that is not an object.",
      "Comparing the number of keys catches extra keys on either side.",
      "{ a: undefined } and { b: 1 } both have one key. Check that the key exists in b, not only that the values match.",
    ],
    approach: "Leave early for identical values and non-objects, then compare the kind of object, the key count, and each key in turn. Checking that the key exists in `b` is what separates a missing key from one set to `undefined`.",
    optimalTime: "O(n) in the total number of keys",
    optimalSpace: "O(depth)",
    solution: `function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((k) => Object.hasOwn(b, k) && deepEqual(a[k], b[k]));
}`,
    tests: [
      t("Nested data", "return deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })", true),
      t("Key order does not matter", "return deepEqual({ x: 1, y: 2 }, { y: 2, x: 1 })", true),
      t("Spots a deep difference", "return deepEqual({ a: { b: [1, 2] } }, { a: { b: [1, 3] } })", false),
      t("Array against object", "return [deepEqual([], {}), deepEqual([1], { 0: 1 }), deepEqual(null, {})]", [false, false, false]),
      t("Missing is not undefined", "return [deepEqual({ a: undefined }, {}), deepEqual({ a: undefined }, { b: 1 })]", [false, false]),
      t("NaN and dates", "return [deepEqual(NaN, NaN), deepEqual(new Date(5), new Date(5)), deepEqual(new Date(5), new Date(6))]", [true, true, false]),
    ],
  },
  {
    slug: "get-by-path",
    title: "Read a Value by Path",
    difficulty: "medium",
    topic: "Objects",
    blurb: "Follow a string such as items[0].name through nested data, safely.",
    statement:
      "Write `getByPath(source, path, fallback)`. `path` uses dots and square brackets, such as `\"items[0].name\"`. Return the value found there. If any step is missing, or the value is `undefined`, return `fallback`.",
    constraints: ["Never throw for a missing step", "null, 0, false and \"\" are real values, not missing ones", "An empty path returns source"],
    examples: [{ input: 'getByPath({ a: [{ b: 5 }] }, "a[0].b")', output: "5", explanation: "Into a, its first item, then b." }],
    starter: "function getByPath(source, path, fallback) {\n  // Your code here\n}\n",
    hints: [
      "Turn the path into a flat list of keys before touching the data.",
      "\"a[0].b\" splits cleanly if you break on any run of dots and brackets.",
      "path.split(/[.[\\]]+/).filter(Boolean), then stop when the current value is null or undefined.",
    ],
    approach: "Parsing and walking are separate jobs. Split on dots and brackets to get plain keys, then step through them, stopping as soon as there is nothing to step into. Only `undefined` triggers the fallback, so other falsy values get through.",
    optimalTime: "O(k) for k steps",
    optimalSpace: "O(k)",
    solution: `function getByPath(source, path, fallback) {
  const keys = path.split(/[.[\\]]+/).filter(Boolean);
  let current = source;
  for (const key of keys) {
    if (current === null || current === undefined) return fallback;
    current = current[key];
  }
  return current === undefined ? fallback : current;
}`,
    tests: [
      t("Dots and brackets", "return getByPath({ a: [{ b: 5 }] }, 'a[0].b')", 5),
      t("Missing step gives the fallback", "return [getByPath({ a: {} }, 'a.b.c.d', 'none'), getByPath(null, 'x', 'none')]", ["none", "none"]),
      t("Falsy values are kept", "const o = { z: 0, f: false, n: null, s: '' }; return ['z', 'f', 'n', 's'].map((k) => getByPath(o, k, 'x'))", [0, false, null, ""]),
      t("Nested brackets", "return getByPath([[1, 2], [3, 4]], '[1][0]')", 3),
      t("Empty path", "return getByPath({ a: 1 }, '')", { a: 1 }),
      t("Stops at null", "return getByPath({ a: null }, 'a.b', 'fb')", "fb"),
    ],
  },
  {
    slug: "flatten-depth",
    title: "Flatten to a Depth",
    difficulty: "medium",
    topic: "Recursion",
    blurb: "Unwrap nested arrays a chosen number of levels, without using flat.",
    statement: "Write `flatten(items, depth = 1)`. Unwrap nested arrays up to `depth` levels and return a new array. `Infinity` flattens everything.",
    constraints: ["Do not use flat or flatMap", "It must cope with nesting 10,000 levels deep"],
    examples: [{ input: "flatten([1, [2, [3]]], 1)", output: "[1, 2, [3]]", explanation: "One level is unwrapped." }],
    starter: "function flatten(items, depth = 1) {\n  // Your code here\n}\n",
    hints: [
      "Recursion is the natural first answer. What happens to it at 10,000 levels?",
      "Use your own stack. Each entry needs to know how many levels it may still unwrap.",
      "Pop [value, left]. If it is an array and left > 0, push its items with left - 1. Popping works from the end, so reverse once at the finish.",
    ],
    approach:
      "An explicit stack of values with the levels each may still be unwrapped. An array with levels left puts its items back on the stack; anything else goes to the output. Items leave the stack last-first, so one reverse at the end restores the order. No recursion means no stack overflow.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    solution: `function flatten(items, depth = 1) {
  const stack = items.map((item) => [item, depth]);
  const out = [];
  while (stack.length > 0) {
    const [value, left] = stack.pop();
    if (Array.isArray(value) && left > 0) {
      for (const inner of value) stack.push([inner, left - 1]);
    } else {
      out.push(value);
    }
  }
  return out.reverse();
}`,
    tests: [
      t("One level by default", "return flatten([1, [2, [3]]])", [1, 2, [3]]),
      t("Two levels", "return flatten([1, [2, [3, [4]]]], 2)", [1, 2, 3, [4]]),
      t("All the way", "return flatten([[[1]], [2, [[3]]], 4], Infinity)", [1, 2, 3, 4]),
      t("Depth 0 copies", "const a = [1, [2]]; const b = flatten(a, 0); return [b, a === b]", [[1, [2]], false]),
      t("Very deep nesting", "let a = [7]; for (let i = 0; i < 10000; i++) a = [a]; return flatten(a, Infinity)", [7]),
    ],
  },
  {
    slug: "function-bind",
    title: "Write Function bind",
    difficulty: "medium",
    topic: "Polyfills",
    blurb: "Fix this and some arguments, and still behave under new.",
    statement:
      "Add `Function.prototype.myBind(thisArg, ...preset)`. It returns a function that calls the original with `thisArg` and the preset arguments first. When the result is called with `new`, `thisArg` is ignored and the original acts as the constructor.",
    constraints: ["Do not use the built-in bind", "An object made with new is an instance of the original"],
    examples: [{ input: "add.myBind(null, 1)(2)", output: "3", explanation: "1 is preset, 2 comes later." }],
    starter: "Function.prototype.myBind = function (thisArg, ...preset) {\n  // Your code here\n};\n",
    hints: [
      "Save the original function first: inside the returned one, `this` means something else.",
      "new.target tells you whether a function was called with new.",
      "For the new case, `return new original(...preset, ...args)` gives the right prototype for free.",
    ],
    approach: "The returned function forwards both lists of arguments with `apply`. `new.target` detects a constructor call; there it builds the original directly, which also gets the prototype right.",
    optimalTime: "O(n) in the argument count",
    optimalSpace: "O(n)",
    solution: `Function.prototype.myBind = function (thisArg, ...preset) {
  const original = this;
  return function (...args) {
    if (new.target) return new original(...preset, ...args);
    return original.apply(thisArg, [...preset, ...args]);
  };
};`,
    tests: [
      t("Fixes this", "const f = function () { return this.k; }.myBind({ k: 4 }); return f()", 4),
      t("Presets arguments", "const add = (a, b, c) => a + b + c; return add.myBind(null, 1, 2)(3)", 6),
      t("this cannot be changed later", "const f = function () { return this.k; }.myBind({ k: 1 }); return [f.call({ k: 2 }), ({ k: 3, f }).f()]", [1, 1]),
      t("Works with new", "function P(x, y) { this.x = x; this.y = y; } const B = P.myBind({ no: 1 }, 1); const p = new B(2); return [p.x, p.y, p instanceof P]", [1, 2, true]),
    ],
  },
  {
    slug: "query-string",
    title: "Parse a Query String",
    difficulty: "medium",
    topic: "Strings",
    blurb: "Read ?a=1&b=2 into an object, with repeats and odd input handled.",
    statement:
      "Write `parseQuery(query)`. It returns an object of strings. A leading `?` is optional. A key that repeats becomes an array of its values. A key with no `=` has the value `\"\"`. Decode percent codes, and read `+` as a space.",
    constraints: ["Only the first = splits a pair", "Do not use URLSearchParams", "Skip empty pairs, as in a=1&&b=2"],
    examples: [{ input: 'parseQuery("?tag=a&tag=b&q=hi+there")', output: '{ tag: ["a","b"], q: "hi there" }', explanation: "`tag` repeats, so it is a list." }],
    starter: "function parseQuery(query) {\n  // Your code here\n}\n",
    hints: [
      "Break it into steps: drop the ?, split into pairs, split each pair.",
      "split(\"=\") breaks a value such as x==. indexOf gives you the first one only.",
      "Replace + before decoding: a real plus sign arrives as %2B and must survive.",
    ],
    approach: "Split into pairs, cut each at its first `=`, and decode both halves. Replacing `+` before `decodeURIComponent` keeps an encoded plus sign intact. A repeated key turns its value into a list the second time it appears.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    solution: `function parseQuery(query) {
  const decode = (s) => decodeURIComponent(s.replace(/\\+/g, " "));
  const out = {};
  for (const pair of query.replace(/^\\?/, "").split("&")) {
    if (pair === "") continue;
    const cut = pair.indexOf("=");
    const key = decode(cut === -1 ? pair : pair.slice(0, cut));
    const value = cut === -1 ? "" : decode(pair.slice(cut + 1));
    if (!Object.hasOwn(out, key)) out[key] = value;
    else out[key] = [].concat(out[key], value);
  }
  return out;
}`,
    tests: [
      t("Basic pairs", "return parseQuery('?a=1&b=two')", { a: "1", b: "two" }),
      t("Repeats become a list", "return parseQuery('t=a&t=b&t=c')", { t: ["a", "b", "c"] }),
      t("Decodes", "return parseQuery('q=hi+there&s=1%2B1&n=caf%C3%A9')", { q: "hi there", s: "1+1", n: "café" }),
      t("Only the first = counts", "return parseQuery('x=a=b==')", { x: "a=b==" }),
      t("Missing values and empty pairs", "return [parseQuery('a&b='), parseQuery('a=1&&b=2'), parseQuery(''), parseQuery('?')]", [{ a: "", b: "" }, { a: "1", b: "2" }, {}, {}]),
    ],
  },
  {
    slug: "async-pipe",
    title: "Async Pipe",
    difficulty: "medium",
    topic: "Async control",
    blurb: "Pass a value through a chain of sync and async steps.",
    statement:
      "Write `pipe(...steps)`. It returns an async function. Its arguments go to the first step; each result goes to the next, waiting whenever a step returns a promise. It resolves with the last result. With no steps, it resolves with the first argument.",
    constraints: ["A failing step stops the chain, and later steps never run", "The same pipe can run many times at once"],
    examples: [{ input: "await pipe((a, b) => a + b, async (n) => n * 2)(1, 2)", output: "6", explanation: "3, then doubled." }],
    starter: "function pipe(...steps) {\n  // Your code here\n}\n",
    hints: [
      "Only the first step takes several arguments. Handle it apart from the rest.",
      "await works on plain values too, so you do not need to check for a promise.",
      "let value = await first(...args), then for...of the rest: value = await step(value).",
    ],
    approach: "Take the first step apart from the rest, then loop with `await`. `await` accepts plain values as well, so sync and async steps look the same, and a throw leaves the loop by itself. The running value is local to each call, so runs cannot mix.",
    optimalTime: "O(n) steps",
    optimalSpace: "O(1)",
    solution: `function pipe(...steps) {
  const [first = (value) => value, ...rest] = steps;
  return async function (...args) {
    let value = await first(...args);
    for (const step of rest) value = await step(value);
    return value;
  };
}`,
    tests: [
      t("Mixes sync and async", "return await pipe((a, b) => a + b, async (n) => n * 2, (n) => 'n' + n)(1, 2)", "n6"),
      t("Waits for each step in turn", "const log = []; await pipe(async () => { await wait(20); log.push(1); }, () => log.push(2))(); return log", [1, 2]),
      t("Stops on a failure", "let ran = false; const m = await pipe(() => { throw new Error('bad'); }, () => { ran = true; })().catch((e) => e.message); return [m, ran]", ["bad", false]),
      t("No steps", "return await pipe()('same')", "same"),
      t("Overlapping runs stay apart", "const p = pipe(async (n) => { await wait(n); return n; }, (n) => n + 1); const a = p(30), b = p(10); return [await a, await b]", [31, 11]),
    ],
  },

  /* ------------------------------------------------------------------ hard */
  {
    slug: "deep-clone",
    title: "Deep Clone with Cycles",
    difficulty: "hard",
    topic: "Objects",
    blurb: "Copy nested data, including maps, sets, dates and objects that loop back.",
    statement:
      "Write `deepClone(value)`. Copy plain objects, arrays, `Map`, `Set` and `Date`, to any depth. Functions are kept as they are. If the same object appears twice, or an object contains itself, the copy has the same shape.",
    constraints: ["Do not use structuredClone or JSON", "Changing the copy never changes the original", "Copy symbol keys too"],
    examples: [{ input: "const a = { n: 1 }; a.self = a; deepClone(a)", output: "a copy whose self is the copy", explanation: "The loop points at the new object, not the old one." }],
    starter: "function deepClone(value) {\n  // Your code here\n}\n",
    hints: [
      "To survive a loop, you must notice you have met this object before.",
      "Keep a Map from each original to its copy. When do you add to it: before or after copying the children?",
      "Before. A child that points back must find its parent's copy, even while it is half built.",
    ],
    approach:
      "Recurse with a `Map` of original → copy. Creating the empty copy and recording it before visiting its children is the whole trick: a reference back finds the unfinished copy instead of starting again. It also keeps shared objects shared. `Reflect.ownKeys` brings symbol keys along.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    solution: `function deepClone(value, seen = new Map()) {
  if (typeof value !== "object" || value === null) return value;
  if (seen.has(value)) return seen.get(value);
  if (value instanceof Date) return new Date(value.getTime());

  if (value instanceof Map) {
    const copy = new Map();
    seen.set(value, copy);
    for (const [k, v] of value) copy.set(deepClone(k, seen), deepClone(v, seen));
    return copy;
  }
  if (value instanceof Set) {
    const copy = new Set();
    seen.set(value, copy);
    for (const v of value) copy.add(deepClone(v, seen));
    return copy;
  }

  const copy = Array.isArray(value) ? new Array(value.length) : Object.create(Object.getPrototypeOf(value));
  seen.set(value, copy);
  for (const key of Reflect.ownKeys(value)) {
    if (key === "length" && Array.isArray(value)) continue;
    copy[key] = deepClone(value[key], seen);
  }
  return copy;
}`,
    tests: [
      t("Nested data is separate", "const a = { x: [1, { y: 2 }] }; const b = deepClone(a); b.x[1].y = 9; return [a, b]", [{ x: [1, { y: 2 }] }, { x: [1, { y: 9 }] }]),
      t("Survives a loop", "const a = { n: 1 }; a.self = a; const b = deepClone(a); return [b.self === b, b !== a, b.n]", [true, true, 1]),
      t("Shared objects stay shared", "const s = {}; const b = deepClone({ p: s, q: s }); return [b.p === b.q, b.p !== s]", [true, true]),
      t("Maps, sets and dates", "const d = new Date(5), k = { id: 1 }; const b = deepClone({ m: new Map([[k, [1]]]), s: new Set([1, 2]), d }); const [bk, bv] = [...b.m][0]; return [bk.id, bk !== k, bv, [...b.s], b.d instanceof Date, b.d.getTime(), b.d !== d]", [1, true, [1], [1, 2], true, 5, true]),
      t("Symbol keys and functions", "const s = Symbol(), f = () => 1; const b = deepClone({ [s]: 3, f }); return [b[s], b.f === f]", [3, true]),
      t("Primitives and null", "return [deepClone(null), deepClone(4), deepClone('x')]", [null, 4, "x"]),
    ],
  },
  {
    slug: "async-pool",
    title: "Limit Concurrent Work",
    difficulty: "hard",
    topic: "Async control",
    blurb: "Run many async jobs, never more than a few at a time, in order.",
    statement:
      "Write `mapLimit(items, limit, worker)`. Call the async `worker(item, index)` for every item, with at most `limit` running at once. A new one starts the moment one finishes. Resolve with the results in input order. If one rejects, reject at once and start no more.",
    constraints: ["Do not run in fixed batches", "An empty list resolves with []"],
    examples: [{ input: "jobs of 30, 10, 10 and 10 ms, limit 2", output: "done at 30 ms", explanation: "The short ones share the second lane." }],
    starter: "async function mapLimit(items, limit, worker) {\n  // Your code here\n}\n",
    hints: [
      "Batches of `limit` waste time: one slow job holds up its whole batch.",
      "Think of `limit` lanes. Each lane takes the next item, waits for it, then takes another.",
      "Share one `next` index between the lanes, and use Promise.all over the lanes. A failure flag stops the others.",
    ],
    approach:
      "Start `limit` lanes that all pull from one shared index. JavaScript runs one thing at a time between awaits, so `next++` needs no lock. `Promise.all` over the lanes finishes when the work does and rejects on the first error; a `failed` flag keeps the other lanes from starting more.",
    optimalTime: "O(n) jobs, spread over limit lanes",
    optimalSpace: "O(n)",
    solution: `async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  let failed = false;

  async function lane() {
    while (next < items.length && !failed) {
      const i = next++;
      try {
        results[i] = await worker(items[i], i);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
  return results;
}`,
    tests: [
      t("Keeps the input order", "return await mapLimit([30, 10, 20], 2, async (ms, i) => { await wait(ms); return i + ':' + ms; })", ["0:30", "1:10", "2:20"]),
      t("Never goes over the limit", "let now = 0, most = 0; await mapLimit([5, 9, 3, 7, 4, 8], 3, async (ms) => { most = Math.max(most, ++now); await wait(ms); now--; }); return most", 3),
      t("Does not run in batches", "const s = Date.now(); await mapLimit([30, 10, 10, 10], 2, (ms) => wait(ms)); return Date.now() - s", 30),
      t("Stops after a failure", "const began = []; const m = await mapLimit([1, 2, 3, 4, 5], 2, async (n) => { began.push(n); await wait(10); if (n === 1) throw new Error('no'); }).catch((e) => e.message); await wait(100); return [m, began.includes(4), began.includes(5)]", ["no", false, false]),
      t("Empty list", "return await mapLimit([], 3, async () => 1)", []),
    ],
  },
  {
    slug: "lru-cache",
    title: "LRU Cache with Expiry",
    difficulty: "hard",
    topic: "Caching",
    blurb: "A fixed-size cache that drops stale entries and the least recently used.",
    statement:
      "Write a class `LRUCache` made with `new LRUCache(capacity, ttl)`. `get(key)` returns the value, or `undefined`. `set(key, value)` stores it. An entry expires `ttl` ms after it was last set; reading does not extend it. When full, first remove expired entries; if it is still full, remove the least recently used. `size` counts only live entries.",
    constraints: ["Both get and set count as use", "Setting an existing key never removes another", "Use Date.now() for the time"],
    examples: [{ input: "capacity 2: set a, set b, get a, set c", output: "b is gone", explanation: "a was used after b." }],
    starter: "class LRUCache {\n  constructor(capacity, ttl = Infinity) {\n    // Your code here\n  }\n\n  get(key) {}\n\n  set(key, value) {}\n\n  get size() {\n    return 0;\n  }\n}\n",
    hints: [
      "A Map keeps insertion order. Re-adding a key makes it the newest.",
      "Store { value, expires }. A get moves the entry but must keep the same expires.",
      "In set: delete the key first, then make room (expired ones, then the first key), then add.",
    ],
    approach:
      "One `Map`, oldest first. Reading re-inserts the same entry, so its place changes but its expiry does not. `set` removes its own key before making room, so an update never pushes out a neighbour. Expired entries go first, so a dead entry never costs a live one its place.",
    optimalTime: "O(1) for get; O(n) at worst for a set that sweeps",
    optimalSpace: "O(capacity)",
    solution: `class LRUCache {
  #entries = new Map();

  constructor(capacity, ttl = Infinity) {
    this.capacity = capacity;
    this.ttl = ttl;
  }

  get(key) {
    const entry = this.#entries.get(key);
    if (!entry) return undefined;
    this.#entries.delete(key);
    if (entry.expires <= Date.now()) return undefined;
    this.#entries.set(key, entry);
    return entry.value;
  }

  set(key, value) {
    this.#entries.delete(key);
    if (this.#entries.size >= this.capacity) this.#sweep();
    if (this.#entries.size >= this.capacity) {
      this.#entries.delete(this.#entries.keys().next().value);
    }
    this.#entries.set(key, { value, expires: Date.now() + this.ttl });
  }

  get size() {
    this.#sweep();
    return this.#entries.size;
  }

  #sweep() {
    const now = Date.now();
    for (const [key, entry] of this.#entries) {
      if (entry.expires <= now) this.#entries.delete(key);
    }
  }
}`,
    tests: [
      t("Drops the least recently used", "const c = new LRUCache(2); c.set('a', 1); c.set('b', 2); c.get('a'); c.set('c', 3); return [c.get('a'), c.get('b') === undefined, c.get('c')]", [1, true, 3]),
      t("Updating never pushes one out", "const c = new LRUCache(2); c.set('a', 1); c.set('b', 2); c.set('a', 9); return [c.get('a'), c.get('b'), c.size]", [9, 2, 2]),
      t("Entries expire", "const c = new LRUCache(5, 100); c.set('a', 1); await wait(99); const before = c.get('a'); await wait(1); return [before, c.get('a') === undefined, c.size]", [1, true, 0]),
      t("Reading does not extend the time", "const c = new LRUCache(5, 100); c.set('a', 1); await wait(60); c.get('a'); await wait(60); return c.get('a') === undefined", true),
      t("Expired entries go before live ones", "const c = new LRUCache(2, 100); c.set('old', 1); await wait(50); c.set('live', 2); c.get('old'); await wait(60); c.set('new', 3); return [c.get('live'), c.get('new')]", [2, 3]),
      t("Falsy values are values", "const c = new LRUCache(2); c.set('z', 0); c.set('n', null); return [c.get('z'), c.get('n'), c.size]", [0, null, 2]),
    ],
  },
  {
    slug: "json-stringify",
    title: "Write JSON.stringify",
    difficulty: "hard",
    topic: "Recursion",
    blurb: "Turn values into JSON by hand, including everything JSON leaves out.",
    statement:
      "Write `stringify(value)` so it matches `JSON.stringify(value)` for one argument. Cover strings with escapes, numbers, booleans, `null`, arrays, plain objects, and objects with a `toJSON` method. `undefined`, functions and symbols are left out of objects, become `null` in arrays, and give `undefined` on their own.",
    constraints: ["Do not use JSON.stringify", "NaN and Infinity become null", "Throw a TypeError on a circular reference"],
    examples: [{ input: 'stringify({ a: [1, undefined], b: undefined })', output: '{"a":[1,null]}', explanation: "Dropped from the object, null in the array." }],
    starter: "function stringify(value) {\n  // Your code here\n}\n",
    hints: [
      "Make the function return undefined for things JSON cannot hold, and let the caller decide what that means.",
      "Strings need \\\", \\\\ and every control character below a space escaped.",
      "For cycles, track only the objects you are currently inside. The same object twice side by side is allowed.",
    ],
    approach:
      "One function that returns `undefined` for anything JSON cannot hold; an array turns that into `null`, an object drops the key. Cycle checks use the current path, not everything seen, so siblings may share an object: add before going in, remove on the way out.",
    optimalTime: "O(n)",
    optimalSpace: "O(depth) plus the output",
    solution: `function stringify(value, path = new Set()) {
  if (value !== null && typeof value === "object" && typeof value.toJSON === "function") {
    value = value.toJSON();
  }
  if (value === null) return "null";
  if (typeof value === "string") return quote(value);
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "null";
  if (typeof value === "boolean") return String(value);
  if (typeof value !== "object") return undefined;

  if (path.has(value)) throw new TypeError("Converting circular structure to JSON");
  path.add(value);
  let out;
  if (Array.isArray(value)) {
    out = "[" + Array.from(value, (v) => stringify(v, path) ?? "null").join(",") + "]";
  } else {
    const parts = [];
    for (const key of Object.keys(value)) {
      const inner = stringify(value[key], path);
      if (inner !== undefined) parts.push(quote(key) + ":" + inner);
    }
    out = "{" + parts.join(",") + "}";
  }
  path.delete(value);
  return out;
}

function quote(text) {
  const short = { '"': '\\\\"', "\\\\": "\\\\\\\\", "\\n": "\\\\n", "\\r": "\\\\r", "\\t": "\\\\t", "\\b": "\\\\b", "\\f": "\\\\f" };
  let out = '"';
  for (const ch of text) {
    if (short[ch]) out += short[ch];
    else if (ch < " ") out += "\\\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0");
    else out += ch;
  }
  return out + '"';
}`,
    tests: [
      t("Nested data", "return stringify({ a: [1, true, null], b: { c: 'x' } })", '{"a":[1,true,null],"b":{"c":"x"}}'),
      t("What JSON leaves out", "return [stringify({ a: undefined, f() {}, s: Symbol(), k: 1 }), stringify([undefined, () => 1]), stringify(undefined) === undefined]", ['{"k":1}', "[null,null]", true]),
      t("Escapes", "const s = 'a\"b\\\\c\\nd\\te\\u0001'; return stringify(s) === JSON.stringify(s)", true),
      t("Odd numbers", "return [stringify(NaN), stringify(-Infinity), stringify(-0), stringify(1.5)]", ["null", "null", "0", "1.5"]),
      t("Uses toJSON", "return [stringify({ d: new Date(0) }), stringify({ x: { toJSON: () => 7 } })]", ['{"d":"1970-01-01T00:00:00.000Z"}', '{"x":7}']),
      t("Circular throws, shared does not", "const a = {}; a.a = a; let threw = false; try { stringify(a); } catch (e) { threw = e instanceof TypeError; } const s = { n: 1 }; return [threw, stringify([s, s])]", [true, '[{"n":1},{"n":1}]']),
    ],
  },
  {
    slug: "tiny-store",
    title: "State Store with Selectors",
    difficulty: "hard",
    topic: "State",
    blurb: "A small store that only wakes the subscribers whose data changed.",
    statement:
      "Write `createStore(initial)`. It returns `get()`, `set(update)` and `subscribe(select, listener)`. `update` is an object to merge in, or a function that gets the state and returns one. A listener is called with `(next, previous)` only when its selected value changed. Several `set` calls in a row notify once, in a microtask. `subscribe` returns an unsubscribe function.",
    constraints: ["Compare with Object.is", "get() shows a set at once, before anyone is notified", "Never change the old state object"],
    examples: [{ input: "set({n:1}); set({n:2})", output: "listener(2, 0), once", explanation: "Both changes land in one notice." }],
    starter: "function createStore(initial) {\n  // Return { get, set, subscribe }\n  return { get() {}, set() {}, subscribe() { return () => {}; } };\n}\n",
    hints: [
      "Each subscriber needs to remember the value it last saw.",
      "A `scheduled` flag stops the second set from queuing another round.",
      "Reset the flag before calling listeners, so a set from inside one is not lost.",
    ],
    approach:
      "State is replaced, never changed. The first `set` queues one microtask; the rest find the flag already up. The flush compares each subscriber's new selection with the last one it saw, so a value that changed and changed back wakes nobody. Clearing the flag before the listeners run lets them call `set` safely.",
    optimalTime: "O(s) per flush for s subscribers",
    optimalSpace: "O(s)",
    solution: `function createStore(initial) {
  let state = initial;
  let scheduled = false;
  const subscribers = new Set();

  function flush() {
    scheduled = false;
    for (const sub of [...subscribers]) {
      if (!subscribers.has(sub)) continue;
      const next = sub.select(state);
      if (Object.is(next, sub.last)) continue;
      const previous = sub.last;
      sub.last = next;
      sub.listener(next, previous);
    }
  }

  return {
    get: () => state,
    set(update) {
      const patch = typeof update === "function" ? update(state) : update;
      state = { ...state, ...patch };
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(flush);
    },
    subscribe(select, listener) {
      const sub = { select, listener, last: select(state) };
      subscribers.add(sub);
      return () => subscribers.delete(sub);
    },
  };
}`,
    tests: [
      t("Merges, and reads at once", "const s = createStore({ a: 1, b: 2 }); const old = s.get(); s.set({ a: 5 }); s.set((x) => ({ b: x.a + 1 })); return [s.get(), old]", [{ a: 5, b: 6 }, { a: 1, b: 2 }]),
      t("Notifies once for a batch", "const s = createStore({ n: 0 }), out = []; s.subscribe((x) => x.n, (a, b) => out.push([a, b])); s.set({ n: 1 }); s.set({ n: 2 }); const early = out.length; await wait(0); return [early, out]", [0, [[2, 0]]]),
      t("Only wakes who changed", "const s = createStore({ a: 1, b: 1 }), out = []; s.subscribe((x) => x.a, () => out.push('a')); s.subscribe((x) => x.b, () => out.push('b')); s.set({ b: 2 }); await wait(0); return out", ["b"]),
      t("There and back is no change", "const s = createStore({ n: 1 }); let n = 0; s.subscribe((x) => x.n, () => n++); s.set({ n: 2 }); s.set({ n: 1 }); await wait(0); return n", 0),
      t("Unsubscribe works", "const s = createStore({ n: 1 }); let n = 0; const off = s.subscribe((x) => x.n, () => n++); s.set({ n: 2 }); off(); await wait(0); return n", 0),
      t("A listener may set again", "const s = createStore({ n: 0, twice: 0 }), out = []; s.subscribe((x) => x.n, (n) => s.set({ twice: n * 2 })); s.subscribe((x) => x.twice, (v) => out.push(v)); s.set({ n: 4 }); await wait(0); return out", [8]),
    ],
  },
  {
    slug: "render-to-string",
    title: "Render a Virtual DOM",
    difficulty: "hard",
    topic: "UI internals",
    blurb: "Turn a tree of elements and components into safe HTML text.",
    statement:
      "Write `render(node)`. A node is a string, a number, an array of nodes, a value to skip (`null`, `undefined`, `true` or `false`), or an element `{ type, props }`. If `type` is a string, it is an HTML tag. If it is a function, it is a component: call it with `props` and render what it returns. `props.children` holds the content.",
    constraints: [
      "Escape & < > \" in text and in attribute values",
      "className becomes class; a true attribute is written by name only; false, null and undefined are left out",
      "br, img, input and hr have no closing tag or children",
      "Leave out attributes that start with \"on\" and hold a function, and leave out key",
    ],
    examples: [{ input: '{ type: "p", props: { className: "x", children: "a < b" } }', output: '<p class="x">a &lt; b</p>', explanation: "Text is escaped." }],
    starter: "function render(node) {\n  // Your code here\n  return \"\";\n}\n",
    hints: [
      "Write one branch for each kind of node. Most are one line.",
      "0 is content, but false is not. A plain truthiness check gets one of them wrong.",
      "Escape & first. If you do it last, it breaks the escapes you just added.",
    ],
    approach:
      "One branch per kind of node, calling itself for arrays, children and whatever a component returns. A component adds no HTML of its own. Escaping with a single regex and a lookup table avoids the double-escape trap. The skip check is explicit, so `0` still renders.",
    optimalTime: "O(n)",
    optimalSpace: "O(depth) plus the output",
    solution: `const VOID = new Set(["br", "img", "input", "hr"]);
const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escape = (text) => String(text).replace(/[&<>"]/g, (ch) => ESCAPES[ch]);

function render(node) {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (Array.isArray(node)) return node.map(render).join("");
  if (typeof node !== "object") return escape(node);

  const { type, props = {} } = node;
  if (typeof type === "function") return render(type(props));

  let attrs = "";
  for (const [name, value] of Object.entries(props ?? {})) {
    if (name === "children" || name === "key") continue;
    if (value === null || value === undefined || value === false) continue;
    if (name.startsWith("on") && typeof value === "function") continue;
    const html = name === "className" ? "class" : name;
    attrs += value === true ? " " + html : " " + html + '="' + escape(value) + '"';
  }
  if (VOID.has(type)) return "<" + type + attrs + ">";
  return "<" + type + attrs + ">" + render(props?.children) + "</" + type + ">";
}`,
    tests: [
      t("Tags, text and escapes", "return render({ type: 'p', props: { className: 'x', children: 'a < b & \"c\"' } })", '<p class="x">a &lt; b &amp; &quot;c&quot;</p>'),
      t("Skips empties but keeps 0", "return render({ type: 'b', props: { children: [0, null, false, true, undefined, 'z'] } })", "<b>0z</b>"),
      t("Components", "const Li = ({ n, children }) => ({ type: 'li', props: { id: n, children } }); return render({ type: 'ul', props: { children: [1, 2].map((n) => ({ type: Li, props: { key: n, n, children: 'i' + n } })) } })", '<ul><li id="1">i1</li><li id="2">i2</li></ul>'),
      t("Attributes", "return render({ type: 'input', props: { disabled: true, checked: false, value: '\"hi\"', onClick: () => {}, title: null } })", '<input disabled value="&quot;hi&quot;">'),
      t("A component may return a list or nothing", "const Two = () => ['a', { type: 'br', props: {} }], None = () => null; return render([{ type: Two, props: {} }, { type: None, props: {} }])", "a<br>"),
      t("Nesting", "return render({ type: 'div', props: { children: { type: 'span', props: { children: ['x', ['y', ['z']]] } } } })", "<div><span>xyz</span></div>"),
    ],
  },
];
