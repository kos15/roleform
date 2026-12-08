"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/shared/utils";

/**
 * The header's pill tab bar (Particle). The page you are on is the white pill;
 * a `spark` link is set in the accent and turns orange when it is the one you
 * are on — at most one per bar. A client component only because it needs the
 * pathname.
 *
 * `match` lets one link claim several routes: "New analysis" is where you are
 * both while starting a run and while reading one.
 */
export function NavLinks({
  links,
  className,
}: {
  links: { href: string; label: string; match?: string[]; spark?: boolean }[];
  className?: string;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className={cn("ptabs", className)}>
      {links.map((link) => {
        const prefixes = link.match ?? [link.href];
        const on = prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
        return (
          <Link
            key={link.href}
            href={link.href}
            className="ptab"
            data-spark={link.spark ? "true" : undefined}
            aria-current={on ? "page" : undefined}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
