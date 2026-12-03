import {
  CalendarClock,
  CalendarDays,
  FileText,
  GraduationCap,
  Globe,
  ListChecks,
  MessageSquareText,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { SectionSlug } from "@/lib/domain/analysis-nav";

/** One icon per section, shared by the sidebar and the chip strip. */
export const SECTION_ICONS: Record<SectionSlug, LucideIcon> = {
  resumes: FileText,
  portfolio: Globe,
  prep: MessageSquareText,
  learning: GraduationCap,
  schedule: CalendarDays,
  roadmap: ListChecks,
  rapid: Zap,
  rounds: CalendarClock,
};
