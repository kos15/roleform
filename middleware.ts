import { NextResponse, type NextRequest } from "next/server";
import { clerkClient, clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

/**
 * Everything under (app) requires a session. The marketing route, the auth
 * pages and the Clerk webhook stay public.
 *
 * So do the written pages. Privacy and terms in particular are promises about
 * what we do with a résumé — a promise you must create an account to read is
 * not one you can act on. Status is public for the same reason: the people most
 * likely to need it are the ones who can't get in. Pricing joins them: a price
 * you have to sign up to read is not a price you can compare. /appearance is
 * public only so its redirect (next.config.ts) reaches the visitor rather
 * than bouncing through sign-in first.
 *
 * Both webhooks are public because they are called by a machine that has no
 * session. Each verifies its own signature — that is what stands in for the
 * session, and it is checked before either handler touches its body.
 */
const isPublic = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/webhooks/clerk",
  "/api/webhooks/razorpay",
  // F29: called by the scheduler, which has no session. It checks
  // CRON_SECRET before reading anything — that is its lock.
  "/api/cron/reminders",
  // F8: the daily catalog link re-check (N24). Same lock as the reminders
  // route — CRON_SECRET is checked before anything is read.
  "/api/cron/catalog",
  // F29.2: a signed-out device asking to be forgotten. No session exists by
  // then; the device proves possession with its subscription's auth secret.
  "/api/push/release",
  // The service worker's offline page. Shown when there is no network, so
  // there is no session check it could pass anyway.
  "/offline",
  "/how-it-works",
  "/privacy",
  "/terms",
  "/contact",
  "/support",
  "/pricing",
  "/status",
  "/appearance",
  // Search and agent surfaces (lib/seo): the guides, the template shelf, the
  // machine-readable files and every page's Markdown mirror.
  "/guides(.*)",
  "/templates",
  "/robots.txt",
  "/sitemap.xml",
  "/manifest.webmanifest",
  "/llms.txt",
  "/llms-full.txt",
  "/indexnow.txt",
  "/opengraph-image(.*)",
  "/icon.svg",
  "/md(.*)",
  "/(.*).md",
]);

/**
 * Public pages that have a Markdown mirror (lib/seo/markdown.ts). Kept as a
 * pattern here rather than imported, because middleware runs on the edge and
 * should not pull the content modules into its bundle.
 */
const MIRRORED = /^\/(?:|pricing|templates|guides(?:\/[a-z0-9-]+)?|how-it-works|privacy|terms|support|contact)$/;

/**
 * Agents get Markdown two ways without guessing URLs: `/<path>.md`, or the
 * canonical URL with `Accept: text/markdown`. Both rewrite to the /md route.
 * Returns null when the request is an ordinary page view.
 */
function markdownRewrite(request: NextRequest): NextResponse | null {
  const { pathname } = request.nextUrl;
  let target: string | null = null;

  if (pathname.endsWith(".md")) {
    const page = pathname === "/index.md" ? "/" : pathname.slice(0, -3);
    if (MIRRORED.test(page)) target = page;
  } else if (
    MIRRORED.test(pathname) &&
    (request.headers.get("accept") ?? "").includes("text/markdown")
  ) {
    target = pathname;
  }

  if (target === null) return null;
  const url = request.nextUrl.clone();
  url.pathname = target === "/" ? "/md" : `/md${target}`;
  const response = NextResponse.rewrite(url);
  response.headers.set("Vary", "Accept");
  return response;
}

/**
 * The origins allowed to present a session to this app (Clerk's
 * `authorizedParties`). Without it, a compromised app on another subdomain of
 * koustubh.org could mint a session cookie this middleware would accept — the
 * subdomain-leak / CSRF case Clerk's production checklist calls out.
 *
 * Only with live keys. A development instance (and every Vercel preview URL)
 * runs on origins this list would refuse, and a production instance only
 * works on its own domain anyway, so the allowlist costs nothing there and
 * would lock everyone out here. Unset NEXT_PUBLIC_APP_URL leaves it off rather
 * than guessing an origin.
 */
const APP_ORIGIN = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
const LIVE_KEYS = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_live_") ?? false;
const CLERK_OPTIONS = LIVE_KEYS && APP_ORIGIN ? { authorizedParties: [APP_ORIGIN] } : undefined;

/** The admin section: invisible, not merely forbidden, to everyone else. */
const isAdminRoute = createRouteMatcher(["/admin(.*)"]);

export default clerkMiddleware(async (auth, request) => {
  const markdown = markdownRewrite(request);
  if (markdown) return markdown;

  // Anyone who is not an admin gets the plain root 404 — the same page any
  // unknown URL gets. Signed out, that is instead of a sign-in redirect (which
  // would confirm the route exists); signed in as a member, it is decided here
  // rather than in the page so no app chrome is rendered around it. The role is
  // read from Clerk (publicMetadata.role, the source of truth — lib/admin/role.ts;
  // that module is not imported because it reaches the database). The admin
  // layout asserts the role again (lib/admin/guard.ts), and every admin action
  // re-checks it, so this is the first lock, not the only one.
  if (isAdminRoute(request)) {
    const { userId } = await auth();
    let admin = false;
    if (userId) {
      try {
        const user = await (await clerkClient()).users.getUser(userId);
        admin = (user.publicMetadata as { role?: unknown } | null)?.role === "admin";
      } catch {
        admin = false; // Fail closed.
      }
    }
    if (!admin) {
      const url = request.nextUrl.clone();
      url.pathname = "/_admin-not-found";
      url.search = "";
      return NextResponse.rewrite(url);
    }
    return;
  }

  if (!isPublic(request)) {
    await auth.protect();
    return;
  }

  // Advertise the Markdown alternate on every mirrored HTML page, so an agent
  // that lands on the HTML learns where the compact version is.
  const { pathname } = request.nextUrl;
  if (MIRRORED.test(pathname)) {
    const response = NextResponse.next();
    const md = pathname === "/" ? "/index.md" : `${pathname}.md`;
    response.headers.set("Link", `<${md}>; rel="alternate"; type="text/markdown"`);
    response.headers.set("Vary", "Accept");
    return response;
  }
}, CLERK_OPTIONS);

export const config = {
  matcher: [
    // Skip Next internals and static files unless they appear in search params.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
