import { describe, expect, it } from "vitest";
import { shownDecks, sliceDeck, withDeckSlices } from "@/lib/domain/drill";

const deck = (n: number) => Array.from({ length: n }, (_, i) => ({ topic: `t${i % 4}`, i }));
const shape = (built: { minutes: number; cards: { topic: string }[] }[]) =>
  withDeckSlices(built).map((d) => [d.minutes, d.cards.length, d.slicedFrom]);

describe("sliceDeck", () => {
  const cards = [..."AAABBCD"].map((topic, i) => ({ topic, i }));
  it("takes one card of each topic before a second of any, keeping priority order", () => {
    expect(sliceDeck(cards, 5).map((c) => c.i)).toEqual([0, 1, 3, 5, 6]);
    expect(sliceDeck(cards, 2).map((c) => c.i)).toEqual([0, 3]);
    expect(cards.map((c) => c.i)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe("withDeckSlices", () => {
  it("cuts every shorter budget from the one longer deck", () => {
    expect(shape([{ minutes: 45, cards: deck(20) }])).toEqual([[10, 5, 45], [20, 10, 45], [30, 14, 45], [45, 20, null]]);
  });
  it("cuts from the nearest longer deck", () => {
    expect(shape([{ minutes: 20, cards: deck(10) }, { minutes: 45, cards: deck(20) }])).toEqual([
      [10, 5, 20], [20, 10, null], [30, 14, 45], [45, 20, null],
    ]);
  });
  it("never stretches a shorter deck", () => {
    expect(shape([{ minutes: 10, cards: deck(5) }])).toEqual([[10, 5, null]]);
  });
  it("does not mutate its input", () => {
    const built = [{ minutes: 45, cards: deck(20) }];
    const before = JSON.stringify(built);
    withDeckSlices(built);
    expect(JSON.stringify(built)).toBe(before);
  });
});

describe("shownDecks", () => {
  const sizes = (held: Parameters<typeof shownDecks>[0]) =>
    [...shownDecks(held)].map(([m, cards]) => [m, cards.length]).sort((a, b) => a[0] - b[0]);
  it("shows a returned slice without cutting shorter decks from it", () => {
    expect(sizes([{ minutes: 30, cards: deck(14), slicedFrom: 45 }])).toEqual([[30, 14]]);
  });
  it("cuts from built decks only", () => {
    expect(sizes([{ minutes: 20, cards: deck(10), slicedFrom: null }, { minutes: 30, cards: deck(14), slicedFrom: 45 }])).toEqual([[10, 5], [20, 10], [30, 14]]);
  });
});
