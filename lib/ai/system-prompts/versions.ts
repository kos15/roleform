/**
 * One version per system prompt. A text change bumps the version here so
 * `ai_runs.prompt_version` stays a usable axis when a failure rate moves.
 */
export const PROMPT_VERSIONS = {
  extractProfile: "extract-profile@4",
  transcribeDocument: "transcribe-document@2",
  analyzeJd: "analyze-jd@5",
  tailorBullets: "tailor-bullets@6",
  tailorSummary: "tailor-summary@5",
  generateQuestions: "interview-questions@8",
  answerQuestion: "question-answer@6",
  synthesisePlan: "learning-plan@5",
  revisionCards: "revision-cards@4",
  quizRound: "quiz-round@4",
  codingChallenge: "coding-challenge@5",
  codeReview: "code-review@3",
  gradeAnswer: "answer-grade@1",
} as const;
