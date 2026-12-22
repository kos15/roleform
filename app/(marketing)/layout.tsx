import { BrandMark } from "@/components/brand";
import { SiteFooter } from "@/components/site-footer";
import { MarketingHeader } from "@/components/marketing-header";
import { MemberBar } from "@/components/member-bar";

/**
 * Chrome for the public surfaces: the landing page and everything a person
 * should be able to read before signing in — how it works, privacy, terms,
 * contact, support and status.
 *
 * Privacy and terms in particular are behind no session on purpose. A promise
 * you have to create an account to read is not a promise you can rely on.
 *
 * Nothing here reads the session, so these pages are built once and served from
 * the edge near the visitor. The parts that depend on who is looking — the
 * header's links and the phone tab bar — fill in from the browser's session.
 */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <MarketingHeader mark={<BrandMark size={28} />} />

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-[clamp(14px,3vw,40px)] pb-16 pt-6">
        {children}
      </main>

      <SiteFooter />

      <MemberBar />
    </div>
  );
}
