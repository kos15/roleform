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

export type ModelRole = "writer" | "writer-fast" | "checker";
export type WriterRole = Exclude<ModelRole, "checker">;

export const MODELS: Record<ModelRole, string> = {
  writer: "gpt-6-luna",
  "writer-fast": "gpt-6-luna",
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
 * Provider options for one call.
 *
 * Caching is "explicit": OpenAI stores only what a call marks. Left implicit,
 * GPT-6 stores the whole prompt of every call over 1,024 tokens and bills that
 * write at 1.25× input, yet ours end in the member's own data, so almost
 * nothing reads it back (a retry of the same call is the exception, and rare). No agent marks anything today: what its calls share (the
 * system prompt, 760 tokens at most) is under the 1,024-token floor. An agent
 * whose shared part passes it should mark it with `promptCacheBreakpoint`.
 */
export function openaiOptions(effort: ReasoningEffort, cacheKey: string) {
  return { openai: { reasoningEffort: effort, promptCacheKey: cacheKey, promptCacheOptions: { mode: "explicit" as const } } };
}
