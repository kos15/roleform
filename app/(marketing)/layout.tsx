import Link from "next/link";
import { Suspense } from "react";
// Clerk v7 replaced <SignedIn>/<SignedOut> with <Show when="signed-in" | "signed-out">.
import { Show } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { BrandMark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { SiteFooter } from "@/components/site-footer";
import { NavLinks } from "@/components/nav-links";
import { MobileTabBar } from "@/components/mobile-tabbar";
import { SheetAccount } from "@/components/sheet-account";
import { currentRole } from "@/lib/admin/role";
import { featureEnabled } from "@/lib/services/features";

/**
 * Chrome for the public surfaces: the landing page and everything a person
 * should be able to read before signing in — how it works, privacy, terms,
 * contact, support and status.
 *
 * Privacy and terms in particular are behind no session on purpose. A promise
 * you have to create an account to read is not a promise you can rely on.
 */
export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  // The bottom bar is navigation for a session, so it appears here only once
  // there is one. A signed-out visitor keeps the wrapping header links instead
  // — four of them fit, and a tab bar offering Profile and Tokens to someone
  // with neither would be chrome writing cheques the account can't cash.
  const { userId } = await auth();
  const signedIn = Boolean(userId);
  const account = (
    <Suspense fallback={null}>
      <SheetAccount />
    </Suspense>
  );

  return (
    <div className="flex min-h-screen flex-col">
      {/* intro-item: the first thing to rise after the landing intro (globals.css). */}
      <header className="nav intro-item">
        {/* Signed in, the mark goes back to the work rather than to the pitch:
            landing on the marketing page from inside a session — with its
            "Get started" and its explanation of what Roleform is — reads as
            having been logged out. */}
        <Link href={signedIn ? "/analyze" : "/"} className="nav-logo" aria-label="Roleform">
          <BrandMark size={28} />
        </Link>

        <NavLinks
          className={signedIn ? "wide-only" : undefined}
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

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-[clamp(14px,3vw,40px)] pb-16 pt-6">
        {children}
      </main>

      <SiteFooter />

      {/* The admin row waits on a Clerk directory fetch; the page doesn't
          (see the (app) layout's `viewerIsAdmin`). */}
      {signedIn && userId ? (
        <Suspense fallback={<MobileTabBar account={account} />}>
          <TabBar clerkUserId={userId} account={account} />
        </Suspense>
      ) : null}
    </div>
  );
}

async function TabBar({ clerkUserId, account }: { clerkUserId: string; account: React.ReactNode }) {
  const [isAdmin, jobs] = await Promise.all([
    currentRole(clerkUserId).then((r) => r === "admin"),
    featureEnabled("jobs"),
  ]);
  return (
    <MobileTabBar
      jobs={jobs}
      extraLinks={
        isAdmin ? [{ href: "/admin", label: "Admin", hint: "Members, caps and the support inbox" }] : []
      }
      account={account}
    />
  );
}
