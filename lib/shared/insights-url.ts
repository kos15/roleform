const ROW_ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** An address fit to send to Speed Insights: no query, no fragment, no row ids (N7). Null when it isn't one. */
export function scrubInsightsUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    return url.origin + url.pathname.replace(ROW_ID, "[id]");
  } catch {
    return null;
  }
}
