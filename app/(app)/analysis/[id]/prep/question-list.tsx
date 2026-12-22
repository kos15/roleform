"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import * as Accordion from "@radix-ui/react-accordion";
import { ChevronDown, CircleCheck } from "lucide-react";
import { Card, Tag } from "@/components/ui";
import { AnswerPanel } from "./answer-panel";
import { PushOn } from "./push-on";
import type { QuestionType, QuestionView } from "./types";

/**
 * The Prep list (F7).
 *
 * Tabs are per family rather than one flat list: "technical" and
 * "system_design" are what a candidate actually rehearses in a block, and
 * hunting them out of twelve mixed questions was the real friction. Both are
 * always offered even at zero — a posting that asks for no system design should
 * say so plainly, not quietly hide the surface.
 */

interface Tab {
  key: string;
  label: string;
  match: (q: QuestionView) => boolean;
  /** Shown even when empty, because its absence would itself be information. */
  always?: boolean;
  empty: string;
}

const TABS: Tab[] = [
  {
    key: "all",
    label: "All",
    match: () => true,
    always: true,
    empty: "No questions match that filter.",
  },
  {
    key: "likely",
    label: "Most likely",
    match: (q) => q.likely,
    always: true,
    empty: "Nothing is flagged as highly likely for this posting.",
  },
  {
    key: "technical",
    label: "Technical",
    match: (q) => q.type === "technical",
    always: true,
    empty:
      "This posting doesn't lean on a specific tool or practice deeply enough to produce a technical round. We'd rather show you that than pad the tab.",
  },
  {
    key: "system_design",
    label: "System design",
    match: (q) => q.type === "system_design",
    always: true,
    empty:
      "Nothing in this posting involves designing or operating a system, so there's no design round to prepare for.",
  },
  {
    key: "behavioral",
    label: "Behavioural",
    match: (q) => q.type === "behavioral",
    empty: "No behavioural questions for this posting.",
  },
  {
    key: "situational",
    label: "Situational",
    match: (q) => q.type === "situational",
    empty: "No situational questions for this posting.",
  },
  {
    key: "culture",
    label: "Culture",
    match: (q) => q.type === "culture",
    empty: "No culture questions for this posting.",
  },
  {
    key: "gap",
    label: "Gaps",
    match: (q) => q.type === "gap",
    empty: "Nothing here probes something your profile can't evidence.",
  },
];

export function QuestionList({
  questions,
  answeredIds,
  initialTab,
}: {
  questions: QuestionView[];
  answeredIds: string[];
  /** F29.1: the family a round reminder points at. Unknown keys fall back to All. */
  initialTab?: string;
}) {
  const [tabKey, setTabKey] = useState(() =>
    initialTab && TABS.some((t) => t.key === initialTab) ? initialTab : "all",
  );
  const [open, setOpen] = useState<string[]>([]);
  // Seeded from the server, then extended in place — drafting an answer should
  // flip its badge immediately rather than waiting for a navigation.
  const [answered, setAnswered] = useState(() => new Set(answeredIds));

  // Arriving from the Learning tab's "the question it answers" (#q-<id>).
  //
  // The anchor alone only ever scrolled to a collapsed card — and if the reader
  // had left a family tab selected, to nothing at all. The loop is only worth
  // binding if the user can walk it, so landing on the link opens the question
  // it points at, on the tab that can show it.
  useEffect(() => {
    const id = window.location.hash.replace(/^#q-/, "");
    if (!id || id === window.location.hash) return;
    if (!questions.some((q) => q.id === id)) return;

    setTabKey("all");
    setOpen((prev) => (prev.includes(id) ? prev : [...prev, id]));
    // After the state above has painted the open panel, so the scroll lands on
    // the answer rather than on the header it used to sit under.
    requestAnimationFrame(() => {
      document.getElementById(`q-${id}`)?.scrollIntoView({ block: "center" });
    });
  }, [questions]);

  const markAnswered = useCallback((id: string) => {
    setAnswered((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  }, []);

  const counts = useMemo(
    () => new Map(TABS.map((t) => [t.key, questions.filter(t.match).length])),
    [questions],
  );

  const visibleTabs = TABS.filter((t) => t.always || (counts.get(t.key) ?? 0) > 0);
  const tab = visibleTabs.find((t) => t.key === tabKey) ?? visibleTabs[0];
  const shown = questions.filter(tab.match);

  return (
    <section>
      <div className="mb-6 max-w-[760px]">
        <h2 className="mb-2.5">{questions.length} questions this posting suggests</h2>
        <p className="more-copy max-w-[62ch] text-base leading-relaxed text-[var(--color-text-muted)]">
          Frameworks for your own answer, not scripts. Open one to draft the full answer.
        </p>
      </div>

      <div data-help="q-tabs" className="seg seg-wrap mb-[26px]" role="tablist" aria-label="Question families">
        {visibleTabs.map((t) => {
          const selected = t.key === tab.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setTabKey(t.key)}
            >
              {t.label}
              <span className="seg-count">{counts.get(t.key) ?? 0}</span>
            </button>
          );
        })}
      </div>

      {shown.length === 0 ? (
        <Card flat>
          <p className="max-w-[62ch] text-[var(--color-text-muted)]">{tab.empty}</p>
        </Card>
      ) : (
        <Accordion.Root type="multiple" value={open} onValueChange={setOpen} className="space-y-3">
          {shown.map((q, i) => {
            const isOpen = open.includes(q.id);
            return (
              <Accordion.Item key={q.id} value={q.id} asChild>
                <Card
                  // Anchor target for the Learning tab's "the question it
                  // answers" link (RLE spec §1). The proof-of-learning loop is
                  // only worth binding if the user can actually walk it.
                  id={`q-${q.id}`}
                  className={`rounded-[22px] px-4 py-4 sm:px-[22px] sm:py-5 ${isOpen ? "shadow-[var(--shadow-md)]" : ""}`}
                >
                  <Accordion.Header>
                    <Accordion.Trigger className="group flex w-full items-start gap-3 text-left sm:gap-4">
                      <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-bg-tint)] text-[13px] font-extrabold tabular-nums group-data-[state=open]:bg-[var(--color-sage-500)]">
                        {i + 1}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="q-text block [text-wrap:pretty]">{q.text}</span>
                        <span className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <Tag tone={q.type === "gap" ? "pink" : "default"}>{LABEL[q.type]}</Tag>
                          {q.likely ? <Tag tone="accent">Most likely</Tag> : null}
                          {answered.has(q.id) ? (
                            <Tag tone="outline" className="font-extrabold">
                              <CircleCheck className="lucide h-3 w-3" />
                              Answer ready
                            </Tag>
                          ) : null}
                        </span>
                      </span>

                      <ChevronDown className="lucide mt-1.5 h-[18px] w-[18px] shrink-0 text-[var(--color-text-muted)] transition-transform group-data-[state=open]:rotate-180" />
                    </Accordion.Trigger>
                  </Accordion.Header>

                  <Accordion.Content className="accordion-content overflow-hidden">
                    <div className="mt-4 space-y-4 sm:mt-5 sm:space-y-5 sm:pl-[50px]">
                      <div>
                        <p className="eyebrow mb-1.5">Why they ask</p>
                        <p className="answer-prose text-[var(--color-text-muted)]">{q.whyTheyAsk}</p>
                      </div>

                      <div>
                        <p className="eyebrow mb-1.5">Answer framework</p>
                        <ol className="space-y-2">
                          {q.frame.map((point, n) => (
                            <li key={n} className="flex gap-3">
                              <span className="mt-2 h-2 w-2 shrink-0 rounded-[var(--radius-pill)] bg-[var(--color-accent-500)]" />
                              <span className="answer-prose">{point}</span>
                            </li>
                          ))}
                        </ol>
                      </div>

                      {q.type === "gap" ? (
                        <p className="max-w-[62ch] rounded-[var(--radius-sm)] bg-[var(--color-sage-200)] px-3.5 py-3 text-[14.5px] leading-relaxed">
                          Your profile can&rsquo;t evidence this. Position honestly: what you lean
                          on instead, and what you&rsquo;re doing about it.
                        </p>
                      ) : (
                        <div>
                          {/* N2: this can never be empty — the CHECK constraint refuses the row. */}
                          <p className="eyebrow mb-1.5">Pull from</p>
                          <ul className="space-y-1.5">
                            {q.evidence.map((text, n) => (
                              <li key={n} className="flex gap-3">
                                <span className="mt-2 h-2 w-2 shrink-0 rounded-[var(--radius-pill)] bg-[var(--color-sage-500)]" />
                                <span className="answer-prose text-[var(--color-text-muted)]">
                                  {text}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <PushOn followUps={q.followUps} redFlag={q.redFlag} />

                      <AnswerPanel
                        questionId={q.id}
                        isOpen={isOpen}
                        hasStored={answered.has(q.id)}
                        isGap={q.type === "gap"}
                        showFollowUps={q.followUps.length === 0}
                        onDrafted={markAnswered}
                      />
                    </div>
                  </Accordion.Content>
                </Card>
              </Accordion.Item>
            );
          })}
        </Accordion.Root>
      )}
    </section>
  );
}

const LABEL: Record<QuestionType, string> = {
  behavioral: "Behavioural",
  technical: "Technical",
  situational: "Situational",
  gap: "Gap",
  culture: "Culture",
  system_design: "System design",
};
