/**
 * PURE. The shared posting-reading cache (F2): key, TTL and who may enter it.
 * The key is the analysis `content_hash` + the prompt version + the model, so a
 * prompt or model change invalidates every entry without a sweep.
 */

export const JD_CACHE_TTL_MS = 30 * 86_400_000;

export interface JdCacheKey {
  textHash: string;
  promptVersion: string;
  model: string;
}

const HEX64 = /^[0-9a-f]{64}$/;

/** Null when the hash is not 64 lowercase hex (mirrors the DB CHECK) or either string is empty. */
export function jdCacheKey(textHash: string | null, promptVersion: string, model: string): JdCacheKey | null {
  if (textHash === null || !HEX64.test(textHash)) return null;
  if (promptVersion === "" || model === "") return null;
  return { textHash, promptVersion, model };
}

/** now − writtenAt < TTL. */
export function isFresh(writtenAt: Date, now: Date): boolean {
  return now.getTime() - writtenAt.getTime() < JD_CACHE_TTL_MS;
}

/** Only an English job posting may enter a table other members read. */
export function isShareable(meta: { isJobPosting: boolean; language: string }): boolean {
  return meta.isJobPosting && meta.language === "en";
}
