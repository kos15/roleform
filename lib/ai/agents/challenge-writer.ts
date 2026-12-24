import "server-only";
import { generatedChallengeSchema, type GeneratedChallenge } from "../schemas/drill";
import { PROMPT_VERSIONS, SYSTEM } from "../system-prompts";
import { parseTestCase, type CodeLanguage, type Difficulty, type DrillTopic, type Signature } from "@/lib/domain/drill";
import { runJsCases } from "@/lib/drill/sandbox";
import { defineAgent } from "./define";
import * as prompt from "../prompts/challenge-writer";
import { enumOf, type DrillRole } from "../prompts/drill";

export interface ChallengeWriterInput {
  role: DrillRole;
  topics: DrillTopic[];
  difficulty: Difficulty;
  language: CodeLanguage;
}

/** Below this many self-consistent tests a generated problem is not worth serving. */
export const MIN_VERIFIED_TESTS = 4;

/** Runs every generated test against the model's own reference solution in QuickJS. `language` is what the member will write in. */
export async function verifiedTests(value: GeneratedChallenge, language: CodeLanguage) {
  const sig: Signature = { functionName: value.functionName, params: value.params, returnType: value.returnType };
  const parsed = value.tests
    .map((t) => ({ t, c: parseTestCase(t, sig, language) }))
    .filter((x): x is { t: (typeof value.tests)[number]; c: NonNullable<ReturnType<typeof parseTestCase>> } => x.c !== null);
  // Nobody is watching a spinner for this one, so it can wait far longer for a place. Unchecked counts as wrong.
  const results = (await runJsCases(value.referenceJs, value.functionName, parsed.map((p) => p.c), 60_000)) ?? [];
  return {
    keep: parsed.filter((_, n) => results[n]?.passed).map((p) => p.t),
    malformed: value.tests.length - parsed.length,
    failed: results.filter((r) => !r.passed),
  };
}

/**
 * ChallengeWriter — one coding problem with hidden tests (F26). Its verify is
 * the strongest in the product: every test is executed against the model's
 * reference solution before a member ever sees it.
 */
export const challengeWriter = defineAgent({
  name: "coding_challenge",
  promptVersion: PROMPT_VERSIONS.codingChallenge,
  model: "writer-fast",
  schema: (i: ChallengeWriterInput) => generatedChallengeSchema(enumOf(i.topics), i.language),
  system: SYSTEM.codingChallenge,
  staticContext: prompt.staticContext,
  dynamicContext: prompt.dynamicContext,
  reasoningEffort: "low",
  maxOutputTokens: 9_600,
  retries: 1,
  inputGuards: ["pii"],
  outputGuards: ["no_urls", "tone_prep"],
  verify: async (value, { language }) => {
    const names = value.params.map((p) => p.name);
    if (new Set(names).size !== names.length) return "Two parameters share a name.";
    const { keep, malformed, failed } = await verifiedTests(value, language);
    if (keep.length < MIN_VERIFIED_TESTS) {
      const detail = failed
        .slice(0, 3)
        .map((f) => `args ${f.input}: referenceJs returned ${f.actual}, test expects ${f.expected}`)
        .join("; ");
      return (
        `Only ${keep.length} of ${value.tests.length} tests agree with referenceJs` +
        (malformed ? ` (${malformed} do not match the parameter types${language === "java" || language === "cpp" ? ", or hold an int past 32 bits or text outside ASCII" : ""})` : "") +
        `. ${detail}. Fix referenceJs or the expected values so every test is what referenceJs returns.`
      );
    }
    return null;
  },
});
