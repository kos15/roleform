import Link from "next/link";
import { TEMPLATES } from "@/lib/render/templates";
import { JsonLd } from "@/components/json-ld";
import { FaqList } from "@/components/faq-list";
import { GUIDES, HOME_FAQS } from "@/lib/content/guides";
import { faqSchema, graph, organizationSchema, softwareSchema, websiteSchema } from "@/lib/seo/schema";
import { loadPlans } from "@/lib/services/plans/catalog";
import { PromoMarquee } from "@/components/promo-marquee";
import { pageMetadata } from "@/lib/seo/metadata";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/seo/site";
import type { Metadata } from "next";
import { LandingIntro } from "@/components/landing-intro";
import { LandingHome, type LandingHrefs } from "@/components/landing-home";

export const metadata: Metadata = {
  ...pageMetadata({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: "/" }),
  // The home title stands alone rather than going through "%s | Roleform".
  title: { absolute: SITE_TITLE },
};

/**
 * The landing page is the design's hero and tool tour (components/landing-home).
 * Guides and the FAQ follow for search, unchanged.
 *
 * The same page for everyone, so it is served from the edge. Where a button
 * goes depends on the visitor, and `/open/…` works that out when it is pressed.
 */
const HREFS: LandingHrefs = {
  start: "/sign-in?redirect_url=/open/start",
  jobs: "/jobs",
  analyze: "/analyze",
  resumes: "/open/resumes",
  prep: "/open/prep",
  rapid: "/open/rapid",
  learning: "/open/learning",
  roadmap: "/open/roadmap",
  portfolio: "/open/portfolio",
  history: "/history",
};

/** Prices and promos: an admin save refreshes them at once, the clock catches an offer that ends by itself. */
export const revalidate = 300;

export default async function MarketingPage() {
  return (
    <div>
      <LandingIntro drafts={TEMPLATES.length} />
      <JsonLd
        data={graph(organizationSchema(), websiteSchema(), softwareSchema(await loadPlans()), faqSchema(HOME_FAQS))}
      />
      {/* F32: renders nothing unless an admin has a live, advertised code. */}
      <PromoMarquee className="intro-item" />
      <LandingHome hrefs={HREFS} />

      <section aria-labelledby="guides-heading" className="mt-[clamp(3rem,6vw,4.5rem)]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <h2 id="guides-heading" className="text-[clamp(2rem,4vw,3rem)] leading-none">
            Tailoring, explained
          </h2>
          <Link href="/guides" className="btn btn-secondary btn-sm no-underline">
            All guides
          </Link>
        </div>
        <ul className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))]">
          {GUIDES.slice(0, 3).map((g) => (
            <li key={g.slug}>
              <Link
                href={`/guides/${g.slug}`}
                className="card card-link flex h-full flex-col gap-2 rounded-[22px] no-underline"
              >
                <span className="eyebrow">{g.kicker}</span>
                <span className="text-lg font-extrabold leading-snug">{g.title}</span>
                <span className="text-sm leading-relaxed text-[var(--color-text-muted)]">
                  {g.description}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <FaqList faqs={HOME_FAQS} />
    </div>
  );
}
