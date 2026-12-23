"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { Bookmark, CheckCircle2, Circle, CircleDot, Clock3, Flame, RotateCcw, Search } from "lucide-react";
import { setProblemProgress } from "@/app/actions/problems";
import { Button, EmptyState, ErrorRegion, Tag } from "@/components/ui";
import { DIFFICULTIES } from "@/lib/domain/drill";
import {
  DEFAULT_PROBLEM_FILTER,
  PROBLEM_TRACKS,
  TRACK_LABEL,
  dayStreaks,
  filterProblems,
  filterToQuery,
  groupByTopic,
  topicCounts,
  type LibraryState,
  type ProblemCard,
  type ProblemFilter,
  type ProblemStatus,
} from "@/lib/domain/problems";
import { LIST_QUERY_KEY } from "./list-query";

const STATUS_OPTIONS: { value: ProblemFilter["status"]; label: string }[] = [
  { value: "all", label: "Any status" },
  { value: "new", label: "Not started" },
  { value: "attempted", label: "Attempted" },
  { value: "solved", label: "Solved" },
  { value: "saved", label: "Bookmarked" },
];
const SORT_OPTIONS: { value: ProblemFilter["sort"]; label: string }[] = [
  { value: "default", label: "Suggested order" },
  { value: "topic", label: "By topic" },
  { value: "easiest", label: "Easiest first" },
  { value: "hardest", label: "Hardest first" },
];
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

export function ProblemList({
  cards,
  state,
  initialFilter,
}: {
  cards: ProblemCard[];
  state: LibraryState;
  initialFilter: ProblemFilter;
}) {
  const [filter, setFilter] = useState(initialFilter);
  const [bookmarked, setBookmarked] = useState(() => new Set(state.bookmarked));
  const [error, setError] = useState<string | null>(null);
  const [, startSaving] = useTransition();
  const status = useMemo(() => new Map(Object.entries(state.status)), [state.status]);
  const topics = useMemo(() => topicCounts(cards), [cards]);
  const shown = filterProblems(cards, { status, bookmarked }, filter);
  const query = filterToQuery(filter);
  const row = (card: ProblemCard) => (
    <Row
      key={card.slug}
      card={card}
      status={status.get(card.slug)}
      saved={bookmarked.has(card.slug)}
      onBookmark={() => toggleBookmark(card.slug)}
    />
  );

  // The address keeps the filter, so a reload or a shared link opens the same
  // list. Session storage lets "All problems" on a problem page come back to it.
  useEffect(() => {
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
    try {
      sessionStorage.setItem(LIST_QUERY_KEY, query);
    } catch {
      /* a convenience, not storage */
    }
  }, [query]);

  const change = (patch: Partial<ProblemFilter>) => setFilter((f) => ({ ...f, ...patch }));

  const toggleBookmark = (slug: string) => {
    const on = !bookmarked.has(slug);
    const flip = (to: boolean) =>
      setBookmarked((prev) => {
        const next = new Set(prev);
        if (to) next.add(slug);
        else next.delete(slug);
        return next;
      });
    setError(null);
    flip(on);
    startSaving(async () => {
      const saved = await setProblemProgress({ slug, bookmarked: on }).catch(() => null);
      if (saved?.ok) return;
      flip(!on);
      setError(saved?.error.message ?? "We couldn't save that bookmark. Check your connection and try again.");
    });
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <Link href="/practice/complexity" className="card card-flat card-link block no-underline lg:col-span-2">
        <span className="block text-base font-bold">Time and space complexity</span>
        <span className="mt-1 block text-sm text-[var(--color-text-muted)]">
          Learn to read what code costs, with figures you can move.
        </span>
      </Link>
      <section aria-label="Problems" className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <div className="seg" role="group" aria-label="Kind of problem">
            {(["all", ...PROBLEM_TRACKS] as const).map((track) => (
              <button key={track} type="button" aria-pressed={filter.track === track} onClick={() => change({ track })}>
                {track === "all" ? "All" : TRACK_LABEL[track]}
              </button>
            ))}
          </div>
          <Select
            label="Difficulty"
            value={filter.difficulty}
            onChange={(difficulty) => change({ difficulty })}
            options={[{ value: "all", label: "Any difficulty" }, ...DIFFICULTIES.map((d) => ({ value: d, label: capital(d) }))]}
          />
          <Select label="Status" value={filter.status} onChange={(s) => change({ status: s })} options={STATUS_OPTIONS} />
          <Select label="Order" value={filter.sort} onChange={(sort) => change({ sort })} options={SORT_OPTIONS} />
          {/* The side panel's topics, for screens where the panel is far below. */}
          <Select
            className="lg:hidden"
            label="Topic"
            value={filter.topics.length === 1 ? filter.topics[0] : ""}
            onChange={(topic) => change({ topics: topic ? [topic] : [] })}
            options={[{ value: "", label: filter.topics.length > 1 ? `${filter.topics.length} topics` : "Any topic" }, ...topics.map((x) => ({ value: x.topic, label: x.topic }))]}
          />
        </div>

        <div className="relative mb-4">
          <Search className="lucide pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" aria-hidden />
          <input
            type="search"
            className="input"
            style={{ paddingLeft: "2.6rem" }}
            aria-label="Search problems"
            placeholder="Search problems"
            value={filter.q}
            onChange={(e) => change({ q: e.target.value })}
          />
        </div>

        <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
          <p className="text-sm text-[var(--color-text-muted)]" role="status">
            {shown.length === cards.length ? `${cards.length} problems` : `${shown.length} of ${cards.length} problems`}
          </p>
          {query ? (
            <Button variant="ghost" size="sm" onClick={() => setFilter(DEFAULT_PROBLEM_FILTER)}>
              <RotateCcw className="lucide h-4 w-4" /> Clear filters
            </Button>
          ) : null}
        </div>

        {error ? (
          <div className="mb-3">
            <ErrorRegion title="Not saved">{error}</ErrorRegion>
          </div>
        ) : null}

        {shown.length === 0 ? (
          <EmptyState title="Nothing matches">Try fewer filters, or a shorter search.</EmptyState>
        ) : filter.sort === "topic" ? (
          <div className="space-y-6">
            {/* Totals come from the whole list, so a filter never changes "n of m". */}
            {groupByTopic(cards, status).map((group) => {
              const rows = group.cards.filter((c) => shown.includes(c));
              if (rows.length === 0) return null;
              return (
                <div key={group.topic}>
                  <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3">
                    <h2 className="text-lg font-bold">{group.topic}</h2>
                    <p className="text-sm tabular-nums text-[var(--color-text-muted)]">
                      {group.solved} of {group.cards.length} solved
                    </p>
                  </div>
                  <ul className="space-y-2.5">{rows.map(row)}</ul>
                </div>
              );
            })}
          </div>
        ) : (
          <ul className="space-y-2.5">{shown.map(row)}</ul>
        )}
      </section>

      <aside className="space-y-4 lg:sticky lg:top-24" aria-label="Your progress and topics">
        <Streak activity={state.activity} />
        <Solved cards={cards} status={status} />
        <div className="card card-flat hidden lg:block">
          <h2 className="mb-3 text-base font-bold">Filter by topic</h2>
          <div className="flex flex-wrap gap-2">
            {topics.map(({ topic, count }) => {
              const on = filter.topics.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  aria-pressed={on}
                  className={`tag cursor-pointer ${on ? "tag-ink" : ""}`}
                  onClick={() => change({ topics: on ? filter.topics.filter((x) => x !== topic) : [...filter.topics, topic] })}
                >
                  {topic} <span className="opacity-70">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
}

const STATUS_ICON = { solved: CheckCircle2, attempted: CircleDot } as const;
const STATUS_WORD = { solved: "Solved", attempted: "Attempted" } as const;

function Row({ card, status, saved, onBookmark }: { card: ProblemCard; status?: ProblemStatus; saved: boolean; onBookmark: () => void }) {
  const Icon = status ? STATUS_ICON[status] : Circle;
  return (
    <li className="problem-row">
      <Icon
        aria-hidden
        className={`lucide mt-0.5 h-5 w-5 flex-none ${status === "solved" ? "text-[var(--color-accent-600)]" : status ? "" : "text-[var(--color-line-strong)]"}`}
      />
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-bold leading-snug">
          <Link href={`/practice/${card.slug}`}>{card.title}</Link>
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-[var(--color-text-muted)]">{card.blurb}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <Tag tone="outline">{capital(card.difficulty)}</Tag>
          <Tag tone="muted">{TRACK_LABEL[card.track]}</Tag>
          <Tag tone="muted">{card.topic}</Tag>
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
            <Clock3 className="lucide h-3.5 w-3.5" aria-hidden /> {card.minutes} min
          </span>
          {status ? <span className="text-xs font-semibold">{STATUS_WORD[status]}</span> : null}
        </div>
      </div>
      <button type="button" className="icon-btn" aria-pressed={saved} aria-label={`Bookmark ${card.title}`} onClick={onBookmark}>
        <Bookmark className="lucide h-[18px] w-[18px]" />
      </button>
    </li>
  );
}

function Select<T extends string>({
  label,
  value,
  onChange,
  options,
  className = "",
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}) {
  return (
    <span className={`field-inline ${className}`}>
      <select className="input input-inline cursor-pointer" aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </span>
  );
}

function Streak({ activity }: { activity: string[] }) {
  // The server does not know the member's midnight, so the days are counted here.
  const [streak, setStreak] = useState<{ current: number; longest: number } | null>(null);
  useEffect(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    setStreak(dayStreaks(activity.map((a) => new Date(a)), zone, new Date()));
  }, [activity]);

  return (
    <div className="card card-flat">
      <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
        <Flame className="lucide h-5 w-5 text-[var(--color-accent-600)]" aria-hidden /> Your streak
      </h2>
      <dl className="grid grid-cols-2 gap-2.5">
        {(["current", "longest"] as const).map((k) => (
          <div key={k} className="tile">
            <dt className="text-xs text-[var(--color-text-muted)]">{capital(k)}</dt>
            <dd className="text-xl font-bold tabular-nums">
              {streak ? `${streak[k]} ${streak[k] === 1 ? "day" : "days"}` : "–"}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-[var(--color-text-muted)]">Submit a solution on a day to count it.</p>
    </div>
  );
}

function Solved({ cards, status }: { cards: ProblemCard[]; status: Map<string, ProblemStatus> }) {
  const count = (list: ProblemCard[]) => list.filter((c) => status.get(c.slug) === "solved").length;
  return (
    <div className="card card-flat">
      <h2 className="mb-3 text-base font-bold">
        {count(cards)} of {cards.length} solved
      </h2>
      <ul className="space-y-2.5">
        {DIFFICULTIES.map((d) => {
          const all = cards.filter((c) => c.difficulty === d);
          return (
            <li key={d}>
              <div className="mb-1 flex justify-between text-sm">
                <span>{capital(d)}</span>
                <span className="tabular-nums text-[var(--color-text-muted)]">
                  {count(all)} of {all.length}
                </span>
              </div>
              <div className="progress" aria-hidden>
                <span style={{ width: `${(100 * count(all)) / all.length}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
