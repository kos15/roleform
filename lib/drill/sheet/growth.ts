import type { Growth } from "./types";

/** Sizes the visualiser measures at, unless a problem names its own. */
export const DEFAULT_SIZES = [8, 16, 32, 64, 128, 256];

/** Seeded (mulberry32), so an input of one size is the same for everyone, every time. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bigger than this and the page would wait on the download, not the run. */
export const MAX_CASE_BYTES = 40_000;

export const growthInput = (growth: Growth, n: number): unknown[] => growth.input(n, seeded(n));

export function growthCases(growth: Growth): { n: number; args: unknown[] }[] {
  return (growth.sizes ?? DEFAULT_SIZES)
    .map((n) => ({ n, args: growthInput(growth, n) }))
    .filter((c) => JSON.stringify(c.args).length <= MAX_CASE_BYTES);
}
