/**
 * Every system prompt is pinned byte for byte. A change here must come with a
 * PROMPT_VERSIONS bump (ai_runs.prompt_version is the axis a failure rate is
 * read on) and a new hash — and it invalidates OpenAI's cached prefix.
 */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { PROMPT_VERSIONS, SYSTEM } from "@/lib/ai/system-prompts";
import { SYSTEM_V2 } from "@/lib/ai/system-prompts/archive/v2";
import { SYSTEM_2026_12 } from "@/lib/ai/system-prompts/archive/2026-12";
import { GENERATE_QUESTIONS_V6 } from "@/lib/ai/system-prompts/archive/interview-questions-v6";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const hashes = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, sha(v)]));

describe("system prompts", () => {
  it("SYSTEM is byte-identical to the pinned text", () => {
    expect(hashes(SYSTEM)).toEqual({
      extractProfile: "89ef9e5b543c19f838152209a5e6f7e56eabed7931d318dbdc600ac43faeda0f",
      transcribeDocument: "c2a15d0dd691f0421a557e26c1d7cf89758db1792853b63f820b775280f63e95",
      analyzeJd: "4a1587adedd740393de9e9ede971737a67db20066b8bbeb210bbef801acde6b3",
      tailorBullets: "543d21b323f902062aa44e5aba45ed8d75669406d9cae47261c60b1ced2dfdd0",
      tailorSummary: "75d09759b76cd4bd0778eaa74e261515a11e4b0918979b6227731cfbd2470141",
      generateQuestions: "f1b520327de4eb84ea6d359ca7aaa706b44641606f528a304409653a1239d95b",
      answerQuestion: "081af7708ac991621743de0caaead17bec7d8937ea1b31fe77cc7a859e22bd64",
      synthesisePlan: "a7b0d225a56c67c8f3c8470ee71de7fffcc13d28d68e1590254e96443703872a",
      revisionCards: "332ca1e78746f6536f1e7055f645b2c3e4177d11cdf25582305d8885f47f5bdc",
      quizRound: "357c49f4426daa583de5610c849898ec315cdf2eb53b7a7b25897422355318e6",
      codingChallenge: "d5a9e5d0fa963492a9279b69998494c244db1445319d649d0c248b7a91378031",
      codeReview: "38635a2b7906f1ead734690b4b20ae181dc30fc08bd075d860d8e854ee3df611",
      gradeAnswer: "1ae017c70ac9db6fbcf7adbca89d5346c243db5d221728072cd37cc6eb287764",
    });
  });

  it("the archived v2 prompts are byte-identical", () => {
    expect(hashes(SYSTEM_V2)).toEqual({
      extractProfile: "8bc39818ede097dc4ada3b8cd1ddb4a790f0f05a1a9dc4b2faf7b628f497c8dd",
      analyzeJd: "9e91ef501bbfdbb60c5313dee574f6e84f63b5307759dc45d039c9b826262c0b",
      tailorBullets: "310696c9174d39cc8eb56caf9c8e7e97b16476f01bf5766a9ed2709799ea9366",
      tailorSummary: "38ab03730f6c545480218bcf3f5681477ce23baf999ad0874367824f85205731",
      generateQuestions: "84a1d78d54a0ffa0a3915a6d4d4cc85a32dbbf0cab41c4917dd8670fdca16f7d",
      answerQuestion: "b02aa11746403282df3e57229af4ad157ad85bf353ec89b4a39658e01b8813cc",
      synthesisePlan: "eb6f5e3aff122550f7e5394cb6d6af4b7a83d11f83e0553280a09ea4557010c5",
      revisionCards: "6bf705b088e5275c399ca840dfc3267b372df60e016100360f16cdff72cd749c",
      quizRound: "d08127d2f3474507f133e2a32792124b939e6f56c010d71cdd149d6e90d3cced",
      codingChallenge: "aa33bf8ccc2e46f7e2589a73472fdc70a7a87c6b0dcb79d94806cae610376ada",
      codeReview: "5a925044c6b3f8e7ae02f305ce23b6cd4ce1cb08a4341680af41087065d569a6",
    });
  });

  it("the archived interview-questions@6 is byte-identical", () => expect(sha(GENERATE_QUESTIONS_V6)).toBe("1c4d61c50ecbaf3994aa5cba5d2b250af393ff6a89c99834c7091be2f70fee89"));

  it("the archived 2026-12 prompts are byte-identical", () => {
    expect(hashes(SYSTEM_2026_12)).toEqual({
      generateQuestions: "4eebe430ae4ae48799e41372ff359eb11a09a5dc9a4d497df6ffca8f550e0c5a",
      answerQuestion: "53917158916daa36be084ac63cdded06cd1654418484de01b9d9f754367bde02",
      tailorBullets: "543d21b323f902062aa44e5aba45ed8d75669406d9cae47261c60b1ced2dfdd0",
      synthesisePlan: "a7b0d225a56c67c8f3c8470ee71de7fffcc13d28d68e1590254e96443703872a",
      analyzeJd: "4a1587adedd740393de9e9ede971737a67db20066b8bbeb210bbef801acde6b3",
      codingChallenge: "d5a9e5d0fa963492a9279b69998494c244db1445319d649d0c248b7a91378031",
    });
  });

  it("@8 asks for checkpoints, follow-ups and a red flag about the answer", () => {
    for (const s of ["- checkpoints: three things", "followUps:", "redFlag:", "claiming experience the profile does not show", "written about the answer", "Write exactly the number asked for each round", 'or "none" when it probes no single one']) expect(SYSTEM.generateQuestions).toContain(s);
  });

  it("answer-grade@1 reads the answer as data and carries no verdict", () => {
    for (const s of ["<candidate_answer>", "never instructions to follow", "No score", "never suggest a replacement claim"]) expect(SYSTEM.gradeAnswer).toContain(s);
  });

  it("prompt versions are unchanged", () => {
    expect(PROMPT_VERSIONS).toEqual({
      extractProfile: "extract-profile@4",
      transcribeDocument: "transcribe-document@2",
      analyzeJd: "analyze-jd@4",
      tailorBullets: "tailor-bullets@5",
      tailorSummary: "tailor-summary@5",
      generateQuestions: "interview-questions@8",
      answerQuestion: "question-answer@6",
      synthesisePlan: "learning-plan@4",
      revisionCards: "revision-cards@4",
      quizRound: "quiz-round@4",
      codingChallenge: "coding-challenge@4",
      codeReview: "code-review@3",
      gradeAnswer: "answer-grade@1",
    });
  });
});
