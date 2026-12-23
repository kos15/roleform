import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import type { LanguageSupport } from "@codemirror/language";
import type { ProblemLanguage } from "@/lib/domain/problems";

/** What the editor needs to know about each language. */
export const EDITOR_LANGUAGE: Record<ProblemLanguage, { support(): LanguageSupport; indent: string }> = {
  javascript: { support: () => javascript(), indent: "  " },
  python: { support: python, indent: "    " },
  java: { support: java, indent: "    " },
  cpp: { support: cpp, indent: "    " },
};
