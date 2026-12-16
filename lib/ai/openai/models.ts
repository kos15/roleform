import { openai } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

/**
 * Model roles (specs §10; docs/superpowers/specs/2026-10-21-agent-architecture-design.md).
 *
 * Writers are GPT-6 Luna, the cheapest GPT-6 tier ($0.10 in / $0.50 out per
 * 1M tokens, owner decision 2026-11-29 — "the one which uses less token").
 * Both writer roles point at it; they stay separate so one can move up a tier
 * (gpt-6-sol) without touching an agent. The checker is TypeSafe's Jev, called
 * through lib/ai/typesafe/jev.ts rather than the AI SDK. Every model id lives
 * here and nowhere else.
 *
 * Cost target is <$0.35 per full analysis (specs §11) — `ai_runs` makes the
 * real number observable rather than assumed. Reasoning tokens arrive as
 * output tokens and are metered like any other (owner decision, 2026-10-21).
 */

export type ModelRole = "writer" | "writer-fast" | "writer-deep" | "checker";
export type WriterRole = Exclude<ModelRole, "checker">;

export const MODELS: Record<ModelRole, string> = {
  writer: "gpt-6-luna",
  "writer-fast": "gpt-6-luna",
  // Interview questions only. The owner allowed a more capable model for them
  // on 2026-12-15 because Luna's scenarios were generic, especially technical
  // and system-design. Cost per run must be watched via `ai_runs.model`
  // against specs §11's <$0.35 target; no price is recorded here until it has
  // been measured.
  "writer-deep": "gpt-6-sol",
  // TypeSafe's alias for its current Jev release. Confirm against
  // `GET https://api.typesafe.ai/v1/models` when the key is provisioned.
  checker: "jev-latest",
};

export function modelFor(role: WriterRole): LanguageModel {
  return openai(MODELS[role]);
}

/**
 * GPT-6 models reason before answering, so an agent declares how hard to
 * think instead of a temperature. GPT-6 has no "minimal"; "none" is the floor.
 * Low for extraction and rephrasing, medium where the model has to reconcile a
 * whole document or write material hard enough to prepare a senior candidate.
 */
export type ReasoningEffort = "none" | "low" | "medium";

/**
 * Provider options for one call. `promptCacheKey` routes requests for the same
 * agent and prompt version to the same cache, so the static prefix every
 * agent puts first is actually reused (OpenAI caches identical prefixes past
 * ~1,024 tokens).
 */
export function openaiOptions(effort: ReasoningEffort, cacheKey: string) {
  return { openai: { reasoningEffort: effort, promptCacheKey: cacheKey } };
}
