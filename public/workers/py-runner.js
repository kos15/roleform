/*
 * F26, F36 — runs a Python program in the browser, for rapid prep and Practice.
 *
 * Pyodide (CPython compiled to WebAssembly, MPL-2.0), loaded from jsDelivr the
 * first time someone runs Python. The code never leaves the browser for this
 * step, and a Web Worker means an infinite loop freezes this thread only —
 * the page terminates the worker on a timeout and starts a fresh one.
 *
 * In:  { id, program, stdin } — a whole program that reads `__stdin`
 * Out: { id, progress }, then { id, stdout, trap } | { id, error }
 */
// First, before anything of a member's can run: no storage that our own pages, or sw.js, would read back.
for (const scope of [self, WorkerGlobalScope.prototype, WorkerNavigator.prototype]) for (const name of ["caches", "indexedDB", "BroadcastChannel", "storage"]) delete scope[name];

const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
let ready = null;
let failed = false;
try {
  importScripts(PYODIDE + "pyodide.js");
} catch {
  failed = true;
}
const NOT_LOADED = "Python couldn't load. Check your connection and try again.";
const MAX_OUT = 16000000;

async function runProgram({ id, program, stdin }) {
  let py;
  try {
    if (failed) throw new Error(NOT_LOADED);
    if (!ready) self.postMessage({ id, progress: { phase: "loading" } });
    ready = ready || loadPyodide({ indexURL: PYODIDE });
    py = await ready;
  } catch {
    ready = null;
    self.postMessage({ id, error: NOT_LOADED });
    return;
  }
  self.postMessage({ id, progress: { phase: "running" } });
  const out = [];
  let size = 0;
  let trap = null;
  const ns = py.globals.get("dict")();
  py.setStdout({
    batched: (line) => {
      size += line.length + 1;
      if (size <= MAX_OUT) out.push(line);
    },
  });
  try {
    ns.set("__stdin", stdin);
    ns.set("__name__", "__main__");
    py.runPython(program, { globals: ns });
  } catch (e) {
    trap = String((e && e.message) || e).trim().split("\n").pop().slice(0, 300);
  }
  try {
    ns.destroy();
  } catch {
    // Python itself is broken, not only this run: the next one gets a new copy.
    ready = null;
  }
  self.postMessage({ id, stdout: out.join("\n") + "\n", trap });
}

self.onmessage = (event) => runProgram(event.data);
