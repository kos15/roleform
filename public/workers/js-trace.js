/*
 * F36 — runs a JavaScript program for the visualiser, off the page.
 *
 * The program is ours with the member's traced code inside it. Being a worker
 * under /workers/, it has no page, no storage and no way to our own origin
 * (see next.config.ts), and the page can end it.
 *
 * In:  { id, program, stdin } — the body of a function of (print, stdin)
 * Out: { id, stdout, trap }
 */
// First, before anything of a member's can run: no storage that our own pages, or sw.js, would read back.
for (const scope of [self, WorkerGlobalScope.prototype, WorkerNavigator.prototype]) for (const name of ["caches", "indexedDB", "BroadcastChannel", "storage"]) delete scope[name];

const MAX_OUT = 16000000;

self.onmessage = ({ data: { id, program, stdin } }) => {
  const lines = [];
  let size = 0;
  const print = (line) => {
    size += line.length + 1;
    if (size > MAX_OUT) throw new Error("it printed too much");
    lines.push(line);
  };
  let trap = null;
  try {
    new Function("print", "stdin", program)(print, stdin);
  } catch (e) {
    trap = String((e && e.message) || e).slice(0, 300);
  }
  self.postMessage({ id, stdout: lines.join("\n") + "\n", trap });
};
