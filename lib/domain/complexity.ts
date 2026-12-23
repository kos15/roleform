/**
 * F36 — growth classes, and which one a set of measurements fits.
 *
 * Pure (CLAUDE.md §10). A measurement is a trend on the inputs that were
 * tried, never a proof, so an unclear fit returns null and the page says so.
 */

export const GROWTH_CLASSES = ["1", "log n", "sqrt n", "n", "n log n", "n^2", "n^2 log n", "n^3", "2^n", "n!"] as const;
export type GrowthClass = (typeof GROWTH_CLASSES)[number];

const log2 = (n: number) => Math.log2(Math.max(1, n));

function factorial(n: number): number {
  let out = 1;
  for (let i = 2; i <= Math.min(170, Math.floor(n)); i++) out *= i;
  return out;
}

const GROWTH: Record<GrowthClass, (n: number) => number> = {
  "1": () => 1,
  "log n": log2,
  "sqrt n": Math.sqrt,
  n: (n) => n,
  "n log n": (n) => n * log2(n),
  "n^2": (n) => n * n,
  "n^2 log n": (n) => n * n * log2(n),
  "n^3": (n) => n ** 3,
  "2^n": (n) => 2 ** n,
  "n!": factorial,
};

/** The size of a class at n, with no constant in front. */
export function growthAt(cls: GrowthClass, n: number): number {
  return GROWTH[cls](n);
}

const LABEL: Record<GrowthClass, string> = {
  "1": "O(1)",
  "log n": "O(log n)",
  "sqrt n": "O(√n)",
  n: "O(n)",
  "n log n": "O(n log n)",
  "n^2": "O(n²)",
  "n^2 log n": "O(n² log n)",
  "n^3": "O(n³)",
  "2^n": "O(2ⁿ)",
  "n!": "O(n!)",
};
export const growthLabel = (cls: GrowthClass): string => LABEL[cls];

const NAME: Record<GrowthClass, string> = {
  "1": "constant",
  "log n": "logarithmic",
  "sqrt n": "square root",
  n: "linear",
  "n log n": "linearithmic",
  "n^2": "quadratic",
  "n^2 log n": "quadratic, with a log",
  "n^3": "cubic",
  "2^n": "exponential",
  "n!": "factorial",
};
export const growthName = (cls: GrowthClass): string => NAME[cls];

export interface Sample {
  n: number;
  y: number;
}

/** Flat enough to call constant: the last value is within a tenth of the first, or a couple of units. */
function isFlat(samples: Sample[]): boolean {
  const ys = samples.map((s) => s.y);
  const spread = Math.max(...ys) - Math.min(...ys);
  return spread <= Math.max(2, 0.1 * Math.max(...ys));
}

/** Bases tried for an exponential: naive Fibonacci grows by 1.6 a step, four choices a step by 4. */
const BASES = [1.3, 1.6, 2, 2.5, 3, 3.5, 4, 4.5];

/**
 * How badly the best sum of the given curves, none of them negative, misses the
 * samples: as a share of each value, or of how far the values move, whichever
 * is worse. The second matters when a big fixed cost hides the growth.
 */
function misfit(samples: Sample[], curves: ((n: number) => number)[]): number {
  const last = samples[samples.length - 1].n;
  // Rows are divided by y and columns by their last value, so no size and no curve drowns another.
  const columns = curves.map((f) => samples.map(({ n, y }) => f(n) / f(last) / Math.max(1, y)));
  const weights = columns.map(() => 0);
  const rest = samples.map(({ y }) => y / Math.max(1, y));
  for (let round = 0; round < 400; round++) {
    let moved = 0;
    columns.forEach((column, k) => {
      const size = column.reduce((t, x) => t + x * x, 0);
      const next = Math.max(0, weights[k] + column.reduce((t, x, i) => t + x * rest[i], 0) / size);
      const step = next - weights[k];
      if (!Number.isFinite(step) || step === 0) return;
      weights[k] = next;
      column.forEach((x, i) => { rest[i] -= x * step; });
      moved = Math.max(moved, (Math.abs(step) * Math.sqrt(size)) / Math.sqrt(samples.length));
    });
    if (moved < 1e-6) break;
  }
  const ys = samples.map((s) => s.y);
  const spread = Math.max(...ys) - Math.min(...ys);
  const rms = (xs: number[]) => Math.sqrt(xs.reduce((t, x) => t + x * x, 0) / xs.length);
  return Math.max(rms(rest), rms(rest.map((e, i) => (e * Math.max(1, ys[i])) / spread)));
}

/** Within this share, a curve is taken to explain the samples. The jumpier fast-growing classes get a little more. */
const CLEAR = 0.08;
const CLEAR_FAST = 0.1;
/** Seldom the true class, and easily mistaken for the one after: they must fit about as well as it does. */
const RARE: ReadonlySet<GrowthClass> = new Set(["sqrt n", "n^2 log n"]);

/**
 * The class the samples fit, or null when it is not clear. Needs four sizes.
 *
 * A cost is a sum of parts, none of them negative: some constant work, some
 * per item, some per pair. So this looks for the slowest-growing class that,
 * with every slower one to help, explains what was measured. With six sizes or
 * more the smallest is left out, since start-up costs weigh most there.
 */
export function fitGrowth(samples: Sample[]): GrowthClass | null {
  if (samples.length < 4 || samples.some((s) => !Number.isFinite(s.y))) return null;
  const sorted = [...samples].sort((a, b) => a.n - b.n);
  if (isFlat(sorted)) return "1";
  const used = sorted.length >= 6 ? sorted.slice(1) : sorted;

  const sums = POLYNOMIAL.map((_, i) => misfit(used, POLYNOMIAL.slice(0, i + 1).map((c) => GROWTH[c])));
  for (let i = 1; i < POLYNOMIAL.length; i++) {
    if (sums[i] > CLEAR) continue;
    if (RARE.has(POLYNOMIAL[i]) && sums[i + 1] < sums[i] / 2) continue;
    return POLYNOMIAL[i];
  }
  // Each of these is often multiplied by n, for copying out what was found.
  const fast = (f: (n: number) => number) => misfit(used, [GROWTH["1"], GROWTH.n, f, (n) => n * f(n)]);
  const power = Math.min(...BASES.map((base) => fast((n) => base ** n)));
  const factorials = fast(factorial);
  if (Math.min(power, factorials) > CLEAR_FAST) return null;
  return factorials < power ? "n!" : "2^n";
}

const POLYNOMIAL = GROWTH_CLASSES.filter((c) => c !== "2^n" && c !== "n!");

/** Whether one class grows slower than, as fast as, or faster than another. */
export function compareGrowth(mine: GrowthClass, reference: GrowthClass): "slower" | "same" | "faster" {
  const d = GROWTH_CLASSES.indexOf(mine) - GROWTH_CLASSES.indexOf(reference);
  return d === 0 ? "same" : d < 0 ? "slower" : "faster";
}
