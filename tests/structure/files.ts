/**
 * Repo-walking helpers for the structure tests. Paths are repo-relative.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

export const ROOT = join(__dirname, "../..");
const SKIP_DIRS = new Set(["node_modules", ".next", "generated", ".git", ".superpowers"]);

/** Every .ts/.tsx/.mjs file under `dir`, skipping node_modules and generated code. */
export function filesUnder(dir: string): string[] {
  const abs = join(ROOT, dir);
  if (statSync(abs).isFile()) return [dir];
  return readdirSync(abs).flatMap((name) => {
    if (SKIP_DIRS.has(name)) return [];
    const rel = `${dir}/${name}`;
    if (statSync(join(ROOT, rel)).isDirectory()) return filesUnder(rel);
    return /\.(ts|tsx|mjs)$/.test(name) ? [rel] : [];
  });
}

export function sourceOf(file: string): string {
  return readFileSync(join(ROOT, file), "utf8");
}

/** Every module specifier a file names: static, type-only, re-export, side-effect, dynamic and require() imports. */
export function importsOf(file: string): string[] {
  const src = sourceOf(file);
  const forms = [/\bfrom\s*["']([^"'\n]+)["']/g, /\bimport\s*["']([^"'\n]+)["']/g, /\bimport\s*\(\s*["']([^"'\n]+)["']/g, /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g];
  return forms.flatMap((re) => [...src.matchAll(re)].map((m) => m[1]));
}

/** Like importsOf, minus `import type` / `export type` statements, which erase at build time. */
export function valueImportsOf(file: string): string[] {
  const src = sourceOf(file).replace(/^\s*(import|export)\s+type\b[^;]*;/gm, "");
  const forms = [/\bfrom\s*["']([^"'\n]+)["']/g, /\bimport\s*["']([^"'\n]+)["']/g, /\bimport\s*\(\s*["']([^"'\n]+)["']/g, /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g];
  return forms.flatMap((re) => [...src.matchAll(re)].map((m) => m[1]));
}

/** Every repo file that `file` pulls in when it is bundled, itself left out. Server actions stop the walk: only their names travel. */
export function filesReachedFrom(file: string): string[] {
  const seen = new Set<string>([file]);
  for (const f of seen) {
    if (f !== file && /^\s*["']use server/.test(sourceOf(f))) continue;
    for (const spec of valueImportsOf(f)) {
      const base = spec.startsWith("@/") ? spec.slice(2) : spec.startsWith(".") ? normalize(join(dirname(f), spec)) : null;
      if (base === null) continue;
      const hit = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find((p) => /\.(tsx?|mjs)$/.test(p) && existsSync(join(ROOT, p)));
      if (hit) seen.add(hit);
    }
  }
  seen.delete(file);
  return [...seen];
}

export const APP_SOURCES = () => ["app", "components", "lib", "scripts", "tests", "middleware.ts"].flatMap(filesUnder);

/** Entries of a directory, ignoring OS litter. */
export function entriesOf(dir: string): { name: string; isDir: boolean }[] {
  return readdirSync(join(ROOT, dir))
    .filter((n) => n !== ".DS_Store")
    .map((name) => ({ name, isDir: statSync(join(ROOT, dir, name)).isDirectory() }));
}
