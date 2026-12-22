"use client";

import Link from "next/link";
import { Show, useAuth } from "@clerk/nextjs";
import { NavLinks } from "@/components/nav-links";
import { ThemeToggle } from "@/components/theme-toggle";

/**
 * The public pages' header. A client component because it is the one part of a
 * page that is the same for everybody else: the page arrives from the edge
 * dressed for a visitor, and the member's version follows once the browser
 * knows who they are.
 */
export function MarketingHeader({ mark }: { mark: React.ReactNode }) {
  const { isSignedIn } = useAuth();

  return (
    // intro-item: the first thing to rise after the landing intro (globals.css).
    <header className="nav intro-item">
      {/* Signed in, the mark goes back to the work rather than to the pitch:
          landing on the marketing page from inside a session — with its
          "Get started" and its explanation of what Roleform is — reads as
          having been logged out. */}
      <Link href={isSignedIn ? "/analyze" : "/"} className="nav-logo" aria-label="Roleform">
        {mark}
      </Link>

      {/* A member has the phone tab bar for these; a visitor keeps them. */}
      <NavLinks
        className={isSignedIn ? "wide-only" : undefined}
        links={[
          { href: "/how-it-works", label: "How it works" },
          { href: "/templates", label: "Templates" },
          { href: "/guides", label: "Guides" },
          { href: "/pricing", label: "Pricing" },
          { href: "/status", label: "Status" },
        ]}
      />

      <div className="ml-auto flex flex-none items-center gap-1.5">
        <ThemeToggle />
        <Show when="signed-out">
          {/* The routed page, not the modal: after a modal sign-in the page
              underneath stayed rendered for a signed-out visitor until a
              reload. The route lands on a fresh server render. */}
          <Link href="/sign-in" className="chip wide-only no-underline">
            Sign in
          </Link>
        </Show>
        <Link href="/analyze" className="btn btn-primary no-underline">
          Open Roleform
        </Link>
      </div>
    </header>
  );
}
