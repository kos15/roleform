/**
 * View shapes for the Practice screens (F34). Type-only imports: the client
 * components can use these without pulling any server module into the bundle.
 */
import type { CapWall } from "@/lib/domain/quotas";
import type { PracticeRating, PracticeType } from "@/lib/domain/practice";
import type { StoredGrade } from "@/lib/ai/schemas/answer-grade";
import type { QuestionView } from "../types";

export interface PracticeQuestionView extends QuestionView {
  checkpoints: string[];
  followUps: string[];
  redFlag: string | null;
  starred: boolean;
  notes: string;
}

export interface AttemptView {
  id: string;
  questionId: string;
  rating: PracticeRating | null;
  createdAt: string;
}

export interface RecentGradeView {
  attemptId: string;
  questionId: string;
  gradedAt: string;
  grade: StoredGrade;
}

export type GradingState =
  | { kind: "off" }
  | { kind: "on" }
  | { kind: "refused"; message: string; capWall: CapWall | null };

export const TYPE_LABEL: Record<PracticeType, string> = {
  behavioral: "Behavioural",
  technical: "Technical",
  situational: "Situational",
  gap: "Gap",
  culture: "Culture",
  system_design: "System design",
};
