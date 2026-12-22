"use client";

import { SpeedInsights } from "@vercel/speed-insights/next";
import { scrubInsightsUrl } from "@/lib/shared/insights-url";

/**
 * Real page-load times, by route, in Vercel's Speed Insights tab. The free tier
 * takes 10,000 events in 30 days across the team and pauses at the limit; it
 * never bills. A client file because `beforeSend` is a function.
 */
export function PageSpeed() {
  return (
    <SpeedInsights
      beforeSend={(event) => {
        const url = scrubInsightsUrl(event.url);
        return url ? { ...event, url } : null;
      }}
    />
  );
}
