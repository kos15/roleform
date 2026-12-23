import type { SHEET_TOPICS } from "@/lib/domain/problems";
import type { Growth } from "./sheet/types";

/**
 * F36 — what the twelve F26 problems need to sit among the sheet's: a topic
 * from the sheet and an input that grows. `BANK` itself is rapid prep's and
 * does not change.
 */
const letters = (n: number, at: (i: number) => number) => Array.from({ length: n }, (_, i) => String.fromCharCode(97 + (at(i) % 26))).join("");
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i);

export const BANK_EXTRAS: Record<string, { topic: (typeof SHEET_TOPICS)[number]; growth: Growth }> = {
  "two-sum": {
    topic: "Arrays",
    growth: { size: "numbers in nums (the pair sits at the end)", time: "n", space: "n", input: (n) => [upTo(n).map((i) => i * 3 + 1), (n - 2) * 3 + 1 + ((n - 1) * 3 + 1)] },
  },
  "valid-parentheses": {
    topic: "Stacks and queues",
    growth: { size: "characters in s (all opened, then all closed)", time: "n", space: "n", input: (n) => ["(".repeat(n >> 1) + ")".repeat(n >> 1)] },
  },
  "best-time-stock": {
    topic: "Arrays",
    growth: { size: "days in prices", time: "n", space: "1", input: (n, rand) => [upTo(n).map(() => 1 + Math.floor(rand() * 100))] },
  },
  "binary-search": {
    topic: "Binary search",
    growth: { size: "numbers in nums (the target is missing)", time: "log n", space: "1", sizes: [16, 64, 256, 1024, 4096], input: (n) => [upTo(n).map((i) => i * 2), n * 2 - 1] },
  },
  "longest-substring": {
    topic: "Two pointers and sliding window",
    growth: { size: "characters in s", time: "n", space: "1", sizes: [32, 64, 128, 256, 512], input: (n) => [letters(n, (i) => i)] },
  },
  "coin-change": {
    topic: "Dynamic programming",
    growth: { size: "the amount (three coins)", time: "n", space: "n", input: (n) => [[1, 5, 7], n] },
  },
  "product-except-self": {
    topic: "Arrays",
    growth: { size: "numbers in nums", time: "n", space: "n", input: (n) => [upTo(n).map((i) => (i % 2 ? 1 : -1))] },
  },
  "number-of-islands": {
    topic: "Graphs",
    growth: { size: "side of the grid (all land)", time: "n^2", space: "n^2", sizes: [3, 4, 6, 8, 12, 16, 20], input: (n) => [upTo(n).map(() => upTo(n).map(() => 1))] },
  },
  "trapping-rain-water": {
    topic: "Two pointers and sliding window",
    growth: { size: "bars in height", time: "n", space: "1", input: (n, rand) => [upTo(n).map(() => Math.floor(rand() * 20))] },
  },
  "edit-distance": {
    topic: "Dynamic programming",
    growth: { size: "letters in each word", time: "n^2", space: "n", sizes: [4, 8, 16, 24, 32, 48], input: (n) => [letters(n, (i) => i), letters(n, (i) => i * 7 + 3)] },
  },
  "largest-rectangle": {
    topic: "Stacks and queues",
    growth: { size: "bars in heights (each taller than the last)", time: "n", space: "n", input: (n) => [upTo(n).map((i) => i + 1)] },
  },
  "median-two-sorted": {
    topic: "Binary search",
    growth: { size: "numbers in each array", time: "log n", space: "1", sizes: [16, 64, 256, 1024, 4096], input: (n) => [upTo(n).map((i) => i + n), upTo(n)] },
  },
};
