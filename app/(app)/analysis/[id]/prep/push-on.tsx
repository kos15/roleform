/** What the interviewer does next (F7): the follow-ups and the red flag, each only when the question has one. */
export function PushOn({ followUps, redFlag }: { followUps: string[]; redFlag: string | null }) {
  return (
    <>
      {followUps.length > 0 ? (
        <div>
          <p className="eyebrow mb-1.5">They&rsquo;ll push on</p>
          <ul className="space-y-1.5">
            {followUps.map((text, n) => (
              <li key={n} className="answer-prose text-[var(--color-text-muted)]">
                {text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {redFlag ? (
        <div>
          <p className="eyebrow mb-1.5">What sinks it</p>
          <p className="answer-prose text-[var(--color-text-muted)]">{redFlag}</p>
        </div>
      ) : null}
    </>
  );
}
