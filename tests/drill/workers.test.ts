/** F36 — the worker files: their addresses, what they may reach, and the C++ program's stdin and stdout. */
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";
import { RUNTIMES, workerCsp } from "@/lib/shared/runtimes";
import { filesUnder, sourceOf } from "../structure/files";

const worker = (name: string) => sourceOf(`public/workers/${name}.js`);

describe("worker files", () => {
  it("each names the exact runtime the app does", () => {
    expect(worker("py-runner")).toContain(`"${RUNTIMES.python.base}"`);
    expect(worker("java")).toContain(`"${RUNTIMES.java.base}"`);
    expect(worker("cpp")).toContain(`"${RUNTIMES.cpp.base}"`);
    expect(worker("wasm-run")).toContain(`"${RUNTIMES.java.base}compiler.wasm-runtime.js"`);
  });
  it("names an exact version of each", () => {
    for (const { base } of Object.values(RUNTIMES)) expect(base).toMatch(/(@|v)\d+\.\d+\.\d+/);
  });
  it("may reach the runtimes and nothing of ours", async () => {
    const csp = workerCsp();
    expect(csp).toContain("default-src 'none'");
    expect(csp).not.toContain("'self'");
    expect(csp).not.toContain("*");
    expect(csp).toContain("worker-src 'none'");
    const rule = (await nextConfig.headers!()).find((h) => h.source === "/workers/:path*");
    expect(rule?.headers).toContainEqual({ key: "Content-Security-Policy", value: csp });
  });
  it.each(["py-runner", "java", "cpp", "wasm-run", "js-trace"])("%s gives up every shared store before anything else", (name) => {
    class Global { get caches() { return 1; } get indexedDB() { return 1; } get fetch() { return 1; } }
    class Navigator { get storage() { return 1; } }
    const self = { BroadcastChannel: 1 };
    runInNewContext(worker(name), { self, WorkerGlobalScope: Global, WorkerNavigator: Navigator, importScripts: () => {}, WebAssembly, TextDecoder, Error });
    expect([...Object.getOwnPropertyNames(Global.prototype), ...Object.getOwnPropertyNames(Navigator.prototype)].sort()).toEqual(["constructor", "constructor", "fetch"]);
    expect(self).not.toHaveProperty("BroadcastChannel");
    // Nothing runs before it: the first statement after the comments is the one that deletes.
    expect(worker(name).replace(/^\/\*[\s\S]*?\*\/\s*/, "").replace(/^(\/\/.*\n)+/, "")).toMatch(/^for \(const scope of \[self/);
  });
  it("only files under /workers are started as workers, so the header binds them all", () => {
    for (const f of [...filesUnder("components"), ...filesUnder("app")]) {
      if (f.includes("/rapid/db/") || f.includes("db-")) continue; // F26.4: its own bundled worker
      for (const [, url] of sourceOf(f).matchAll(/new Worker\(\s*["']([^"']+)["']/g)) expect(url, f).toMatch(/^\/workers\//);
    }
  });
});

describe("C++ stdin and stdout", () => {
  const scope: Record<string, unknown> = { self: {}, WorkerGlobalScope: class {}, WorkerNavigator: class {}, TextDecoder, TextEncoder, Uint8Array, DataView, BigInt, Error, Array };
  runInNewContext(`${worker("wasm-run")}\nself.sink = sink; self.makeWasi = makeWasi;`, scope);
  const { sink, makeWasi } = scope.self as {
    sink(): { write(b: Uint8Array): void; text(): string };
    makeWasi(o: object): Record<"fd_read" | "fd_write", (fd: number, ptr: number, count: number, out: number) => number>;
  };
  const setup = (input: string) => {
    const memory = new Uint8Array(256);
    const view = new DataView(memory.buffer);
    view.setUint32(0, 100, true); // one buffer, at 100, of 4 bytes
    view.setUint32(4, 4, true);
    const out = sink();
    return { memory, view, out, wasi: makeWasi({ stdin: new TextEncoder().encode(input), out, memory: () => memory }) };
  };

  it("reads stdin in pieces and then says it is empty", () => {
    const { memory, view, wasi } = setup("abcdef");
    const read = () => (wasi.fd_read(0, 0, 1, 8), new TextDecoder().decode(memory.slice(100, 100 + view.getUint32(8, true))));
    expect([read(), read(), read()]).toEqual(["abcd", "ef", ""]);
  });
  it("keeps stdout and drops stderr", () => {
    const { memory, out, wasi } = setup("");
    memory.set(new TextEncoder().encode("héy"), 100);
    wasi.fd_write(1, 0, 1, 8);
    wasi.fd_write(2, 0, 1, 8);
    expect(out.text()).toBe("héy");
  });
  it("stops a program that prints without end", () => {
    const out = sink();
    expect(() => {
      for (let i = 0; i < 20; i++) out.write(new Uint8Array(1_000_000));
    }).toThrow(/printed too much/);
  });
});
