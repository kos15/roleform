// A change here must bump PROMPT_VERSIONS.analyzeJd (it invalidates the shared JD cache).
import type { PostingReaderInput } from "../agents/posting-reader";

export function staticContext(): string {
  return "Extract the requirements from this posting.";
}

export function dynamicContext(i: PostingReaderInput): string {
  return `<posting>\n${i.text}\n</posting>`;
}
