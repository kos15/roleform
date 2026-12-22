"use client";

import { useEffect, useRef } from "react";
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { HighlightStyle, bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { EditorState, Prec } from "@codemirror/state";
import { EditorView, drawSelection, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import type { ProblemLanguage } from "@/lib/domain/problems";

/**
 * CodeMirror 6, loaded only when a problem page opens (workbench.tsx). Rapid
 * prep keeps its plain textarea: that is one timed challenge, this is a page
 * people come back to write code on.
 *
 * Every colour is a token (N9). Particle has one hue, so the code is told
 * apart by the spark, by weight and by grey rather than by a rainbow.
 */
const theme = EditorView.theme({
  "&": { color: "var(--color-text)", backgroundColor: "transparent" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.65", overflow: "auto" },
  ".cm-content": { padding: "14px 0", caretColor: "var(--color-accent-500)" },
  ".cm-cursor": { borderLeftColor: "var(--color-accent-500)", borderLeftWidth: "2px" },
  ".cm-gutters": { backgroundColor: "var(--color-bg-raised)", color: "var(--color-text-faint)", border: "none", paddingLeft: "6px" },
  ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "var(--color-hover)" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground": { backgroundColor: "var(--color-bg-high)" },
  ".cm-matchingBracket, &.cm-focused .cm-matchingBracket": { backgroundColor: "var(--color-chip)", outline: "1px solid var(--color-line-strong)" },
  ".cm-tooltip": { backgroundColor: "var(--color-bg-raised)", border: "1px solid var(--color-line-strong)", borderRadius: "var(--radius-sm)", overflow: "hidden" },
  ".cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "var(--color-bg-high)", color: "var(--color-text)" },
});

const highlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword, tags.modifier, tags.controlKeyword], color: "var(--color-accent-600)" },
  { tag: [tags.function(tags.variableName), tags.function(tags.definition(tags.variableName)), tags.className], fontWeight: "700" },
  { tag: [tags.string, tags.special(tags.string), tags.regexp], color: "var(--color-accent-800)" },
  { tag: [tags.number, tags.bool, tags.null], color: "var(--color-accent-700)" },
  { tag: tags.comment, color: "var(--color-text-faint)", fontStyle: "italic" },
  { tag: [tags.punctuation, tags.operator], color: "var(--color-text-muted)" },
]);

export default function CodeEditor({
  value,
  language,
  onChange,
  onRun,
}: {
  value: string;
  language: ProblemLanguage;
  onChange: (value: string) => void;
  onRun: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  // The editor outlives renders, so it reads the latest props through a ref.
  const latest = useRef({ value, onChange, onRun });
  latest.current = { value, onChange, onRun };

  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: latest.current.value,
        extensions: [
          Prec.highest(keymap.of([{ key: "Mod-Enter", run: () => (latest.current.onRun(), true) }])),
          lineNumbers(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          autocompletion(),
          keymap.of([...closeBracketsKeymap, ...completionKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          indentUnit.of(language === "python" ? "    " : "  "),
          language === "python" ? python() : javascript(),
          syntaxHighlighting(highlight),
          theme,
          EditorView.contentAttributes.of({ "aria-label": "Your solution. Press Escape, then Tab, to leave the editor." }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) latest.current.onChange(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = editor;
    // Line heights are measured once; the mono face can arrive after that.
    void document.fonts.ready.then(() => editor.requestMeasure());
    return () => editor.destroy();
  }, [language]);

  // A reset or a loaded submission arrives as a new value from outside.
  useEffect(() => {
    const editor = view.current;
    if (editor && editor.state.doc.toString() !== value) {
      editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } });
    }
  }, [value]);

  return <div ref={host} className="h-full" />;
}
