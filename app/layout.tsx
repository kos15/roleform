import type { Metadata, Viewport } from "next";
import { Roboto, Caveat, Roboto_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { AgentTools } from "@/components/agent-tools";
import { PageSpeed } from "@/components/page-speed";
import { PwaRegister } from "@/components/pwa-register";
import { RfWaitDefine } from "@/components/wait-overlay";
import { PushSession } from "@/components/push-session";
import { INTRO_SCRIPT } from "@/components/landing-intro";
import { RoleformGuide } from "@/components/roleform-guide";
import { THEME_SCRIPT } from "@/components/theme-toggle";
import { PointerSpot } from "@/components/pointer-spot";
import { AuthStateSync } from "@/components/auth-state-sync";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/seo/site";
import { ICON_VERSION } from "@/lib/seo/icons";

/**
 * Particle type (CLAUDE.md §9): Roboto for everything you read and click,
 * Caveat for the handwritten asides, Roboto Mono for code. Each is wired to
 * the token names the DS classes read.
 */
// Variable fonts: one file per face rather than one per weight, so a build
// fetches three files from Google Fonts, not ten.
const roboto = Roboto({
  subsets: ["latin"],
  variable: "--font-roboto",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-caveat",
  display: "swap",
});

const robotoMono = Roboto_Mono({
  subsets: ["latin"],
  variable: "--font-roboto-mono",
  display: "swap",
});

/**
 * Site-wide search and share metadata. Pages set their own title (joined by
 * the template), description and canonical; everything else inherits. The
 * values come from lib/seo/site so JSON-LD, llms.txt and these tags agree.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  category: "Career",
  keywords: [
    "tailor resume to job description",
    "ATS friendly resume",
    "resume templates",
    "resume keywords",
    "AI resume builder",
    "interview questions from job description",
    "skill gap analysis",
  ],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  alternates: {
    canonical: "/",
    types: { "text/markdown": "/index.md", "text/plain": "/llms.txt" },
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
  robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  formatDetection: { telephone: false },
  // F29: installable on iPhone. iOS ignores the manifest's icons and reads
  // apple-touch-icon instead, and only a Home Screen app can receive pushes.
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
  // `?v=` busts the icon caches phones keep from the moment a site is added to
  // the Home Screen; bump ICON_VERSION whenever the mark changes. PNG and ICO
  // sit beside the SVG because launchers that fall back to a page's favicon
  // (Android shortcuts, older iOS) cannot use an SVG.
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: `/icons/favicon-32.png?v=${ICON_VERSION}`, type: "image/png", sizes: "32x32" },
      { url: `/icons/icon-192.png?v=${ICON_VERSION}`, type: "image/png", sizes: "192x192" },
    ],
    shortcut: [{ url: "/favicon.ico" }],
    apple: [{ url: `/apple-touch-icon.png?v=${ICON_VERSION}`, sizes: "180x180", type: "image/png" }],
  },
  // Search Console / Bing Webmaster ownership, set per deployment.
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
      : undefined,
  },
};

// viewport-fit=cover lets the installed app paint under the iPhone notch and
// home indicator; the bottom tab bar already pads by env(safe-area-inset-*).
export const viewport: Viewport = { themeColor: "#000000", viewportFit: "cover", colorScheme: "dark light" };

/**
 * Clerk's own screens (the sign-in modal, the routed pages, the user menu),
 * dressed in the house style. Clerk derives its hover and border shades from
 * the `variables` block, so those have to be literal colours — they are the
 * same values as the tokens in globals.css. Everything under `elements` is
 * plain CSS and reads the tokens directly.
 */
const clerkAppearance = {
  variables: {
    colorPrimary: "#d97757",
    colorText: "#ffffff",
    colorTextSecondary: "#a3a3a3",
    colorBackground: "#0a0a0a",
    colorInputBackground: "#171717",
    colorInputText: "#ffffff",
    colorNeutral: "#ffffff",
    colorTextOnPrimaryBackground: "#000000",
    borderRadius: "12px",
    fontFamily: "var(--font-roboto), Helvetica Neue, Arial, sans-serif",
  },
  elements: {
    card: { boxShadow: "none", borderRadius: "28px", border: "1px solid var(--color-line)" },
    cardBox: { boxShadow: "none", borderRadius: "28px" },
    headerTitle: { fontWeight: 700, fontSize: "24px" },
    formButtonPrimary: {
      minHeight: "44px",
      borderRadius: "12px",
      background: "var(--color-accent-500)",
      color: "var(--color-on-accent)",
      fontWeight: 500,
      fontSize: "15px",
      boxShadow: "none",
      textTransform: "none" as const,
    },
    socialButtonsBlockButton: {
      minHeight: "44px",
      borderRadius: "12px",
      border: "1px solid var(--color-line-strong)",
      fontWeight: 500,
    },
    formFieldInput: { minHeight: "44px", border: "1px solid var(--color-line-strong)" },
    footerActionLink: { fontWeight: 500, color: "var(--color-accent-700)" },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      appearance={clerkAppearance}
      // Where a session lands when nothing asked for somewhere specific —
      // set once here so the modal, the routed pages and Clerk's own hosted
      // steps (verification, SSO callback) all agree.
      signInFallbackRedirectUrl="/analyze"
      signUpFallbackRedirectUrl="/analyze"
      afterSignOutUrl="/"
    >
      {/* The head script may set data-intro on <html> before hydration, so
          React is told not to expect the server's attributes there. */}
      <html
        lang="en"
        data-theme="dark"
        className={`${roboto.variable} ${caveat.variable} ${robotoMono.variable}`}
        suppressHydrationWarning
      >
        <head>
          {/* Dark is the default; a stored light choice applies before paint. */}
          <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
          {/* Decides the landing intro before first paint (landing-intro.tsx). */}
          <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
        </head>
        <body>
          {children}
          <AuthStateSync />
          <AgentTools />
          <PwaRegister />
          <RfWaitDefine />
          <PushSession />
          <RoleformGuide />
          <PointerSpot />
          <PageSpeed />
          <Analytics />
        </body>
      </html>
    </ClerkProvider>
  );
}
