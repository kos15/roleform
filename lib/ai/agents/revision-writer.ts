import "server-only";
import { revisionDeckSchema } from "../schemas/drill";
import { PROMPT_VERSIONS, SYSTEM } from "../system-prompts";
import type { DrillTopic } from "@/lib/domain/drill";
import { scriptsCandidateClaim } from "@/lib/domain/guardrails";
import { defineAgent } from "./define";
import * as prompt from "../prompts/revision-writer";
import { enumOf, type DrillRole } from "../prompts/drill";

export interface RevisionWriterInput {
  role: DrillRole;
  topics: DrillTopic[];
  count: number;
  minutes: number;
}

/** RevisionWriter — a deck of revision cards over the posting's topics (F26). */
export const revisionWriter = defineAgent({
  name: "revision_cards",
  promptVersion: PROMPT_VERSIONS.revisionCards,
  model: "writer-fast",
  schema: (i: RevisionWriterInput) => revisionDeckSchema(enumOf(i.topics), i.count),
  system: SYSTEM.revisionCards,
  staticContext: prompt.staticContext,
  dynamicContext: prompt.dynamicContext,
  reasoningEffort: "low",
  maxOutputTokens: (i) => (300 + i.count * 230) * 2,
  retries: 1,
  inputGuards: ["pii"],
  // Prep scope: odds and comparison banned; teaching about weaknesses is not.
  outputGuards: ["no_urls", "tone_prep"],
  verify: (value, i) => {
    const claim = value.cards.find((c) => scriptsCandidateClaim([c.answer, c.pitfall, ...c.keyPoints].join(" ")));
    if (claim) {
      return `Card "${claim.title}" talks about the candidate's own experience. Cards teach the subject only; rewrite it without mentioning the candidate.`;
    }
    const topicSet = new Set(i.topics.map((t) => t.label));
    const covered = new Set(value.cards.map((c) => c.topic));
    const missing = [...topicSet].filter((t) => !covered.has(t));
    if (missing.length > 0 && i.count >= topicSet.size) {
      return `No card covers: ${missing.join("; ")}. Every topic needs at least one card.`;
    }
    const titles = value.cards.map((c) => c.title.toLowerCase().trim());
    if (new Set(titles).size !== titles.length) return "Two cards share a title. Each card covers a distinct concept.";
    return null;
  },
});
