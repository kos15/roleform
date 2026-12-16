import Link from "next/link";
import { BookOpen, CalendarClock, FileText, ListChecks, MessagesSquare, Zap } from "lucide-react";
import { getRailData, type RailData, type RailSwitches } from "@/lib/db/queries/context-rail";
import { ATS_CHECKS } from "@/lib/render/ats-rules";
import { KIND_LABEL, LEAD_LABEL, countdownPhrase, whenPhrase } from "@/lib/domain/reminders";
import { RailSwitch, RailUnless } from "./rail-switch";

/**
 * The context rail (Dec 2026): a third column at 1440px and wider that keeps
 * what this analysis already knows beside the section you are working in.
 * Every line is a row the user or the pipeline already wrote — no model call
 * (N12/N13), counts as "n of m" and never a percentage (N4/N16), no tips.
 */
export async function ContextRail({
  clerkUserId,
  analysisId,
  on,
}: {
  clerkUserId: string;
  analysisId: string;
  on: RailSwitches;
}) {
  // The rail is an aside: a failed read drops it, never the section beside it.
  let data: RailData;
  try {
    data = await getRailData(clerkUserId, analysisId, on);
  } catch (err) {
    console.error("context rail: read failed", err instanceof Error ? err.name : "unknown");
    return null;
  }
  return <ContextRailView data={data} analysisId={analysisId} on={on} now={new Date()} />;
}

/** The rail drawn from its data — no reads, so it renders the same anywhere. */
export function ContextRailView({
  data,
  analysisId,
  on,
  now,
}: {
  data: RailData;
  analysisId: string;
  on: RailSwitches;
  now: Date;
}) {
  const base = `/analysis/${analysisId}`;

  const round = data.round ? <RoundBlock round={data.round} base={base} now={now} /> : null;

  return (
    <aside className="context-rail" aria-label="Context for this analysis">
      {on.roadmap ? <NextStep roadmap={data.roadmap} base={base} /> : null}
      <RailSwitch
        blocks={{
          resumes: data.resumes ? <ResumesBlock resumes={data.resumes} /> : null,
          prep: data.prep ? (
            <PrepBlock prep={data.prep} base={base} />
          ) : !data.drawn.prep ? (
            <NotDrawnBlock icon={MessagesSquare} title="Answers" href={`${base}/prep`} link="Open Interview prep" failed={data.failed.prep} what="Prep">
              {" "}
              {data.failed.prep ? "to try again." : "to draw this posting’s questions."}
            </NotDrawnBlock>
          ) : null,
          learning:
            !data.drawn.learning && !data.learning ? (
              <NotDrawnBlock icon={BookOpen} title="Next course" href={`${base}/learning`} link="Open Learning" failed={data.failed.learning} what="Learning">
                {" "}
                {data.failed.learning ? "to try again." : "to match this posting’s gaps to courses."}
              </NotDrawnBlock>
            ) : (
              <LearningBlock learning={data.learning} planned={data.planned} base={base} />
            ),
          rapid: data.rapid ? <RapidBlock rapid={data.rapid} base={base} /> : null,
          rounds: on.rounds ? round ?? <NoRound /> : null,
        }}
      />
      {round ? <RailUnless tab="rounds">{round}</RailUnless> : null}
    </aside>
  );
}

function Block({
  icon: Icon,
  title,
  lead,
  children,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  lead?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="rail-block" data-lead={lead ? "" : undefined}>
      <h2 className="rail-title">
        <Icon className="lucide" aria-hidden />
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Prep and Learning are drawn when their tab opens; the rail only links there. */
function NotDrawnBlock({
  icon,
  title,
  href,
  link,
  failed,
  what,
  children,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  href: string;
  link: string;
  /** Tried and did not generate. */
  failed: boolean;
  what: string;
  children: React.ReactNode;
}) {
  return (
    <Block icon={icon} title={title}>
      <p className="m-0 text-[var(--color-text-muted)]">
        {failed ? `${what} didn't generate.` : "Not drawn yet."}{" "}
        <Link className="rail-link" href={href}>
          {link}
        </Link>
        {children}
      </p>
    </Block>
  );
}

function NextStep({ roadmap, base }: { roadmap: RailData["roadmap"]; base: string }) {
  if (!roadmap) {
    return (
      <Block icon={ListChecks} title="Next step" lead>
        <p className="m-0 text-[var(--color-text-muted)]">
          No roadmap yet. <Link className="rail-link" href={`${base}/roadmap`}>Build one</Link> from what
          this analysis already made.
        </p>
      </Block>
    );
  }
  return (
    <Block icon={ListChecks} title="Next step" lead>
      <p className="m-0">
        <span className="rail-count">
          {roadmap.done} of {roadmap.total}
        </span>{" "}
        <span className="text-[var(--color-text-muted)]">done</span>
      </p>
      {roadmap.next ? (
        <p className="mb-0 mt-1.5">
          <Link className="rail-link" href={roadmap.next.href ?? `${base}/roadmap`}>
            {roadmap.next.label}
          </Link>
        </p>
      ) : (
        <p className="mb-0 mt-1.5 text-[var(--color-text-muted)]">Every step is ticked.</p>
      )}
    </Block>
  );
}

function ResumesBlock({ resumes }: { resumes: NonNullable<RailData["resumes"]> }) {
  const { ratings } = resumes;
  return (
    <Block icon={FileText} title="Your drafts">
      <p className="m-0">
        <span className="rail-count">
          {resumes.used} of {resumes.total}
        </span>{" "}
        <span className="text-[var(--color-text-muted)]">profile bullets drawn on</span>
      </p>
      <p className="mb-0 mt-1 text-[var(--color-text-muted)]">
        Every line traces to one you wrote. The rest stay in your profile, only left out here.
      </p>
      <p className="mb-0 mt-3">
        ATS: {ratings.High} High · {ratings.Medium} Medium · {ratings.Low} Low
      </p>
      <p className="mb-0 mt-1 text-[var(--color-text-muted)]">High means all five hold:</p>
      <ul className="rail-list">
        {ATS_CHECKS.map((c) => (
          <li key={c.key}>· {c.label}</li>
        ))}
      </ul>
    </Block>
  );
}

function PrepBlock({ prep, base }: { prep: NonNullable<RailData["prep"]>; base: string }) {
  return (
    <Block icon={MessagesSquare} title="Answers">
      <p className="m-0">
        <span className="rail-count">
          {prep.answered} of {prep.total}
        </span>{" "}
        <span className="text-[var(--color-text-muted)]">questions answered</span>
      </p>
      {prep.next ? (
        <>
          <p className="mb-0 mt-3 text-[var(--color-text-muted)]">Next worth an answer</p>
          <p className="mb-0 mt-1">
            <Link className="rail-link" href={`${base}/prep#q-${prep.next.id}`}>
              {prep.next.text}
            </Link>
          </p>
          {prep.next.evidence.length ? (
            <>
              <p className="mb-0 mt-2 text-[var(--color-text-muted)]">Pull from</p>
              {prep.next.evidence.map((b) => (
                <p key={b.id} className="rail-quote">
                  {b.text}
                </p>
              ))}
            </>
          ) : prep.next.gap ? (
            <p className="mb-0 mt-2 text-[var(--color-text-muted)]">
              A gap question: your profile can&rsquo;t evidence it, so position honestly.
            </p>
          ) : null}
        </>
      ) : null}
    </Block>
  );
}

function LearningBlock({ learning, planned, base }: { learning: RailData["learning"]; planned: boolean; base: string }) {
  if (!learning) {
    return (
      <Block icon={BookOpen} title="Next course">
        <p className="m-0 text-[var(--color-text-muted)]">
          {planned ? "Every course in the plan is ticked on your roadmap." : "No course in the plan for this posting."}
        </p>
      </Block>
    );
  }
  return (
    <Block icon={BookOpen} title="Next course">
      <p className="m-0">
        <Link className="rail-link" href={`${base}/learning`}>
          {learning.course}
        </Link>
      </p>
      <p className="mb-0 mt-1 text-[var(--color-text-muted)]">
        {learning.provider} · {learning.length} · closes {learning.skill}
      </p>
      {learning.unlocks ? (
        <>
          <p className="mb-0 mt-3 text-[var(--color-text-muted)]">Once done, it backs this bullet</p>
          <p className="rail-quote">{learning.unlocks}</p>
        </>
      ) : null}
    </Block>
  );
}

function RapidBlock({ rapid, base }: { rapid: NonNullable<RailData["rapid"]>; base: string }) {
  return (
    <Block icon={Zap} title="Quiz misses">
      {rapid.rounds === 0 ? (
        <p className="m-0 text-[var(--color-text-muted)]">
          Finish a <Link className="rail-link" href={`${base}/rapid/quiz`}>quiz round</Link> and the
          topics you missed gather here.
        </p>
      ) : rapid.weak.length === 0 ? (
        <p className="m-0 text-[var(--color-text-muted)]">
          No misses across your last {rapid.rounds} {rapid.rounds === 1 ? "round" : "rounds"}.
        </p>
      ) : (
        <>
          <p className="m-0 text-[var(--color-text-muted)]">
            Across your last {rapid.rounds} {rapid.rounds === 1 ? "round" : "rounds"}
          </p>
          <ul className="rail-list">
            {rapid.weak.map((t) => (
              <li key={t.topic}>
                <span className="font-semibold">{t.topic}</span>{" "}
                <span className="text-[var(--color-text-muted)]">
                  missed {t.missed} of {t.asked}
                </span>
              </li>
            ))}
          </ul>
          <p className="mb-0 mt-2">
            <Link className="rail-link" href={`${base}/rapid`}>
              Revise these
            </Link>
          </p>
        </>
      )}
    </Block>
  );
}

function RoundBlock({ round, base, now }: { round: NonNullable<RailData["round"]>; base: string; now: Date }) {
  const countdown = countdownPhrase(round.scheduledAt, round.timeZone, now);
  return (
    <Block icon={CalendarClock} title="Next round">
      <p className="m-0">
        <Link className="rail-link" href={`${base}/rounds`}>
          {round.label}
        </Link>
      </p>
      <p className="mb-0 mt-1 text-[var(--color-text-muted)]">
        {round.label !== KIND_LABEL[round.kind] && round.kind !== "other" ? `${KIND_LABEL[round.kind]} · ` : ""}
        {whenPhrase(round.scheduledAt, round.timeZone, now)}
        {countdown ? ` — ${countdown}` : ""}
      </p>
      <p className="mb-0 mt-2">
        {round.leads.length === 0
          ? "No reminders set."
          : `Reminders: ${round.leads.map((l) => LEAD_LABEL[l]).join(" · ")}`}
      </p>
    </Block>
  );
}

function NoRound() {
  return (
    <Block icon={CalendarClock} title="Next round">
      <p className="m-0 text-[var(--color-text-muted)]">No round ahead on this posting.</p>
    </Block>
  );
}
