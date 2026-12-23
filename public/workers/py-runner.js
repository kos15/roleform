/*
 * F26 — runs a Python submission's tests in the browser.
 *
 * Pyodide (CPython compiled to WebAssembly, MPL-2.0), loaded from jsDelivr the
 * first time someone runs Python. The code never leaves the browser for this
 * step, and a Web Worker means an infinite loop freezes this thread only —
 * the page terminates the worker on a timeout and starts a fresh one.
 *
 * In:  { id, code, entry, cases: [args[]] }                       rapid prep
 * Out: { id, ok: true, results: [{ ok, value }], logs: [line] } | { id, ok: false, error }
 *
 * In:  { id, program, stdin } — a whole program that reads `__stdin`   practice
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

const HARNESS = `
import json
__out = []
for __a in json.loads(__cases):
    try:
        __out.append({"ok": True, "value": json.dumps(__entry(*__a))})
    except Exception as __e:
        __out.append({"ok": False, "value": (type(__e).__name__ + ": " + str(__e))[:200]})
json.dumps(__out)
`;

self.onmessage = async (event) => {
  if (event.data.program !== undefined) return runProgram(event.data);
  const { id, code, entry, cases } = event.data;
  try {
    if (failed) throw new Error(NOT_LOADED);
    ready = ready || loadPyodide({ indexURL: PYODIDE });
    const py = await ready;
    const ns = py.globals.get("dict")();
    const logs = [];
    py.setStdout({ batched: (line) => logs.length < 100 && logs.push(String(line).slice(0, 500)) });
    try {
      py.runPython(code, { globals: ns });
      const fn = ns.get(entry);
      if (!fn) throw new Error("Function " + entry + " is not defined");
      ns.set("__entry", fn);
      ns.set("__cases", JSON.stringify(cases));
      const out = py.runPython(HARNESS, { globals: ns });
      self.postMessage({ id, ok: true, results: JSON.parse(out), logs });
    } finally {
      ns.destroy();
    }
  } catch (error) {
    const message = String((error && error.message) || error);
    // A Python traceback's last line is the useful one.
    const last = message.trim().split("\n").pop();
    self.postMessage({ id, ok: false, error: last.slice(0, 300) });
  }
};
