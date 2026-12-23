/*
 * F36 — compiles Java in the browser: javac, then TeaVM to WebAssembly.
 *
 * The compiled program does not run here. It runs in wasm-run.js, so an endless
 * loop ends that worker and this one, with its compiler loaded, lives on.
 *
 * In:  { id, files: { name: source } }
 * Out: any number of { id, progress }, then
 *      { id, wasm } | { id, problems: [{ file, line, message }] } | { id, error }
 */
// First, before anything of a member's can run: no storage that our own pages, or sw.js, would read back.
for (const scope of [self, WorkerGlobalScope.prototype, WorkerNavigator.prototype]) for (const name of ["caches", "indexedDB", "BroadcastChannel", "storage"]) delete scope[name];

const BASE = "https://cdn.jsdelivr.net/npm/@live-codes/java-wasm@0.1.0/dist/teavm/";
const NO_GC = "This browser can't run Java yet: it needs WebAssembly garbage collection. Chrome 119, Firefox 120 and Safari 18.2 or later have it.";

/** A module of one empty struct type: valid only where the garbage collector is supported. */
const hasGc = () => WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 3, 1, 95, 0]));

async function bytes(name) {
  const r = await fetch(BASE + name);
  if (!r.ok) throw new Error(name + " answered " + r.status);
  return new Int8Array(await r.arrayBuffer());
}

let ready = null;
let diagnostics = [];

async function load() {
  const { load } = await import(BASE + "compiler.wasm-runtime.js");
  const [teavm, sdk, classlib] = await Promise.all([load(BASE + "compiler.wasm"), bytes("compile-classlib-teavm.bin"), bytes("runtime-classlib-teavm.bin")]);
  const compiler = teavm.exports.createCompiler();
  compiler.setSdk(sdk);
  compiler.setTeaVMClasslib(classlib);
  compiler.onDiagnostic((d) => {
    if (String(d.severity).toLowerCase() === "error") diagnostics.push({ file: String(d.fileName || ""), line: Number(d.lineNumber) || 0, message: String(d.message).slice(0, 400) });
  });
  return compiler;
}

self.onmessage = async ({ data: { id, files } }) => {
  if (!hasGc()) return self.postMessage({ id, error: NO_GC });
  let compiler;
  try {
    if (!ready) self.postMessage({ id, progress: { phase: "loading" } });
    ready = ready || load();
    compiler = await ready;
  } catch {
    ready = null;
    return self.postMessage({ id, error: "The Java compiler couldn't load. Check your connection and try again." });
  }
  self.postMessage({ id, progress: { phase: "compiling" } });
  try {
    diagnostics = [];
    compiler.clearSourceFiles();
    for (const [name, source] of Object.entries(files)) compiler.addSourceFile(name, source);
    const built = compiler.compile() && compiler.generateWebAssembly({ outputName: "app", mainClass: "Main", optimizationLevel: "SIMPLE" });
    if (!built) return self.postMessage({ id, problems: diagnostics.slice(0, 20) });
    const wasm = new Uint8Array(compiler.getWebAssemblyOutputFile("app.wasm")).slice().buffer;
    self.postMessage({ id, wasm }, [wasm]);
  } catch (e) {
    ready = null;
    self.postMessage({ id, error: "The Java compiler stopped: " + String((e && e.message) || e).slice(0, 200) });
  }
};
