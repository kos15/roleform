import Link from "next/link";
import { EmptyState } from "@/components/ui";

/**
 * A surface that waits on Prep or Learning. It only links to their tabs — the
 * tabs start the work, from a client effect. This is a server component and
 * must stay inert: a Link prefetch renders it, and a prefetch must never bill
 * the member (tests/structure/lazy-stage.test.ts).
 */
export function StageNotDrawn({
  title,
  children,
  links,
}: {
  title: string;
  children: React.ReactNode;
  links: { href: string; label: string }[];
}) {
  return (
    <div>
      <EmptyState title={title}>{children}</EmptyState>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="btn btn-secondary btn-sm no-underline">
            {l.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
