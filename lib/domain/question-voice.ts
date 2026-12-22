/**
 * Does a question sound like a person asking it? PURE.
 *
 * A soft check: the question writer asks for one rewrite when several are
 * flagged, and never fails a run over it. At most one reason per question.
 */
const STOCK =
  /how (?:would|do) you ensure|what strategies|describe your approach to|in the context of|(?:can|could) you elaborate|given our focus on/i;
const MAX_WORDS = 45;

export type VoiceReason = "stock" | "stacked" | "long" | "opening";

const opening = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").trim().split(/\s+/).slice(0, 3).join(" ");

export function voiceProblems(texts: string[]): { index: number; reason: VoiceReason }[] {
  const openings = texts.map(opening);
  const seen = new Map<string, number>();
  for (const o of openings) seen.set(o, (seen.get(o) ?? 0) + 1);
  return texts.flatMap((text, index) => {
    const reason: VoiceReason | null = STOCK.test(text)
      ? "stock"
      : (text.match(/\?/g)?.length ?? 0) > 1
        ? "stacked"
        : text.trim().split(/\s+/).length > MAX_WORDS
          ? "long"
          : (seen.get(openings[index]) ?? 0) >= 3
            ? "opening"
            : null;
    return reason ? [{ index, reason }] : [];
  });
}
