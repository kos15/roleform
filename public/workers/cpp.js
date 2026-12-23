/*
 * F36 — compiles C++ in the browser with clang.
 *
 * The compiled program does not run here; see wasm-run.js for why.
 *
 * In:  { id, files: { name: source }, args: [flag] } — `main.cc` is built
 * Out: any number of { id, progress }, then
 *      { id, wasm } | { id, problems: [{ file, line, message }] } | { id, error }
 */
// First, before anything of a member's can run: no storage that our own pages, or sw.js, would read back.
for (const scope of [self, WorkerGlobalScope.prototype, WorkerNavigator.prototype]) for (const name of ["caches", "indexedDB", "BroadcastChannel", "storage"]) delete scope[name];

const BASE = "https://cdn.jsdelivr.net/npm/@yowasp/clang@22.0.0-git20695-13/gen/";

let clang = null;
let loaded = false;

self.onmessage = async ({ data: { id, files, args } }) => {
  const progress = (p) => self.postMessage({ id, progress: p });
  const told = [];
  const decoder = new TextDecoder();
  const asked = { stderr: (b) => b && told.push(decoder.decode(b, { stream: true })), fetchProgress: ({ doneLength, totalLength }) => progress({ phase: "loading", done: doneLength, total: totalLength }) };
  try {
    if (!clang) {
      progress({ phase: "loading" });
      clang = import(BASE + "bundle.js");
    }
    const { runClang } = await clang;
    if (!loaded) {
      // Asks for nothing but the files, so "compiling" starts when it means it.
      await runClang(null, {}, asked);
      loaded = true;
    }
    progress({ phase: "compiling" });
    let out;
    try {
      out = await runClang(["clang++", ...args, "main.cc", "-o", "a.wasm"], files, asked);
    } catch (e) {
      const problems = read(told.join(""));
      if (problems.length === 0) throw e;
      return self.postMessage({ id, problems });
    }
    const wasm = new Uint8Array(out["a.wasm"]).slice().buffer;
    self.postMessage({ id, wasm }, [wasm]);
  } catch (e) {
    clang = loaded ? clang : null;
    const why = String((e && e.message) || e).slice(0, 200);
    self.postMessage({ id, error: loaded ? "The C++ compiler stopped: " + why : /memory/i.test(why) ? "The C++ compiler needs more memory than this device gives a page. Try it on a computer." : "The C++ compiler couldn't load. Check your connection and try again." });
  }
};

function read(text) {
  const out = [];
  for (const m of text.matchAll(/^(?:(\S+?):(\d+):\d+: (?:fatal )?error: (.*)|wasm-ld: error: (.*))$/gm)) {
    if (out.length < 20) out.push({ file: m[1] || "", line: Number(m[2]) || 0, message: (m[3] || m[4]).slice(0, 400) });
  }
  return out;
}
