import type { ChallengeWriterInput } from "../agents/challenge-writer";
import { LANGUAGE_LABEL } from "@/lib/domain/drill";
import { roleLine, topicBlock } from "./drill";

export function staticContext(i: ChallengeWriterInput): string {
  return roleLine(i.role);
}

export function dynamicContext(i: ChallengeWriterInput): string {
  // A JavaScript problem has no `solution` field: the reference is the solution.
  const language = i.language === "javascript" ? "" : ` Language for \`solution\`: ${LANGUAGE_LABEL[i.language]}.`;
  return [`Difficulty: ${i.difficulty}.${language}`, topicBlock(i.topics)].join("\n");
}
