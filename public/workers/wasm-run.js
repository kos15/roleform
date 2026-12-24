/*
 * F36 — runs one compiled program, from java.js or cpp.js, over text.
 *
 * Its own worker, so the page can end a program that never stops without
 * losing the compiler.
 *
 * In:  { id, kind: "teavm" | "wasi", wasm, stdin }
 * Out: { id, stdout, trap } — `trap` is null when the program ended by itself
 */
// First, before anything of a member's can run: no storage that our own pages, or sw.js, would read back.
for (const scope of [self, WorkerGlobalScope.prototype, WorkerNavigator.prototype]) for (const name of ["caches", "indexedDB", "BroadcastChannel", "storage"]) delete scope[name];

const TEAVM = "https://cdn.jsdelivr.net/npm/@live-codes/java-wasm@0.1.0/dist/teavm/compiler.wasm-runtime.js";
const MAX_OUT = 16000000;

/** Bytes in, text out, with a limit so a loop that prints cannot fill the memory. */
function sink() {
  const chunks = [];
  let size = 0;
  return {
    write(bytes) {
      size += bytes.length;
      if (size > MAX_OUT) throw new Error("it printed too much");
      chunks.push(bytes);
    },
    text() {
      const all = new Uint8Array(size);
      let at = 0;
      for (const c of chunks) {
        all.set(c, at);
        at += c.length;
      }
      return new TextDecoder().decode(all);
    },
  };
}

class Exit extends Error {
  constructor(code) {
    super("exit " + code);
    this.code = code;
  }
}

/** The six WASI calls our C++ programs make; stdin, stdout and stderr are all there is. */
function makeWasi({ stdin, out, memory, err = () => {} }) {
  let at = 0;
  const view = () => new DataView(memory().buffer);
  const buffers = (ptr, count) =>
    Array.from({ length: count }, (_, i) => new Uint8Array(memory().buffer, view().getUint32(ptr + i * 8, true), view().getUint32(ptr + i * 8 + 4, true)));
  return {
    fd_read(fd, ptr, count, read) {
      if (fd !== 0) return 8;
      let total = 0;
      for (const b of buffers(ptr, count)) {
        const part = stdin.subarray(at, at + b.length);
        b.set(part);
        at += part.length;
        total += part.length;
      }
      view().setUint32(read, total, true);
      return 0;
    },
    fd_write(fd, ptr, count, written) {
      let total = 0;
      for (const b of buffers(ptr, count)) {
        if (fd === 1) out.write(b.slice());
        else err(b.slice());
        total += b.length;
      }
      view().setUint32(written, total, true);
      return 0;
    },
    fd_fdstat_get(fd, ptr) {
      if (fd > 2) return 8;
      // A character device with every right, so stdio treats it as a terminal and never seeks.
      const v = view();
      v.setUint8(ptr, 2);
      v.setUint16(ptr + 2, 0, true);
      v.setBigUint64(ptr + 8, 0xffffffffffffffffn, true);
      v.setBigUint64(ptr + 16, 0xffffffffffffffffn, true);
      return 0;
    },
    fd_seek: () => 70,
    fd_close: () => 0,
    proc_exit(code) {
      throw new Exit(code);
    },
  };
}

async function runWasi(wasm, stdin, out) {
  let instance = null;
  // What the library says as it gives up, such as "bad_alloc was thrown", is the only reason there is.
  let last = "";
  const err = (bytes) => (last = (last + new TextDecoder().decode(bytes)).slice(-200));
  const known = makeWasi({ stdin, out, err, memory: () => instance.exports.memory });
  // A call we did not expect fails like a missing file, not like a broken page.
  const wasi = new Proxy(known, { get: (t, k) => t[k] || (() => 52), has: () => true });
  const module = await WebAssembly.compile(wasm);
  instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: wasi });
  try {
    instance.exports._start();
  } catch (e) {
    if (!(e instanceof Exit) || e.code !== 0) throw new Error(((/\w+ was thrown/.exec(last) || [""])[0] + " " + ((e && e.message) || e)).trim());
  }
}

let teavm = null;
async function runTeavm(wasm, stdin, out) {
  const { load } = await teavm;
  let at = 0;
  let held = [];
  const encoder = new TextEncoder();
  const flush = () => {
    out.write(encoder.encode(String.fromCharCode(...held)));
    held = [];
  };
  const program = await load(wasm, {
    installImports(imports) {
      imports.teavmConsole = {
        readStdin: () => (at < stdin.length ? stdin[at++] : -1),
        putcharStdout: (c) => {
          held.push(c & 65535);
          // Never between the two halves of one character.
          if (held.length > 4096 && (c & 0xfc00) !== 0xd800) flush();
        },
        putcharStderr: () => {},
      };
      imports.teavmFile = new Proxy({}, { get: () => () => null });
    },
  });
  try {
    program.exports.main([], () => {});
  } finally {
    flush();
  }
}

self.onmessage = async ({ data: { id, kind, wasm, stdin } }) => {
  const out = sink();
  const input = new TextEncoder().encode(stdin);
  let trap = null;
  if (kind === "teavm") {
    try {
      await (teavm = teavm || import(TEAVM));
    } catch {
      // Not the program's doing, so it is not a trap.
      teavm = null;
      return self.postMessage({ id, error: "Java couldn't load. Check your connection and try again." });
    }
  }
  try {
    if (kind === "wasi") await runWasi(wasm, input, out);
    else await runTeavm(new Int8Array(wasm), input, out);
  } catch (e) {
    trap = String((e && e.message) || e).slice(0, 300);
  }
  self.postMessage({ id, stdout: out.text(), trap });
};
