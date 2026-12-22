import Link from "next/link";

export interface AccountSummary {
  name: string;
  initials: string;
  /** "Member · 4 analyses left". */
  line: string;
}

/** The account row's markup. No server imports: a cached public page draws it from data. */
export function AccountRow({ name, initials, line }: AccountSummary) {
  return (
    <div className="mb-3.5 flex items-center gap-3 rounded-[var(--radius-lg)] bg-[var(--color-bg-tint)] px-3.5 py-3">
      <div className="grid h-10 w-10 flex-none place-items-center rounded-[var(--radius-pill)] bg-[var(--color-sage-500)] text-[13px] font-extrabold text-[var(--color-text)]">
        {initials}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate display text-[19px] leading-tight">
          {name}
        </div>
        <div className="truncate text-xs text-[var(--color-text-muted)]">{line}</div>
      </div>
      <Link href="/profile" className="btn btn-secondary btn-sm flex-none no-underline">
        Open
      </Link>
    </div>
  );
}
