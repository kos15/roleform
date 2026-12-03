import { describe, it, expect } from "vitest";
import { rankByOverlap } from "@/lib/domain/ordering";

describe("rankByOverlap", () => {
const b = (id: string, text: string) => ({ id, text });
it("ranks by shared words with the query and keeps at most max", () =>
  expect(rankByOverlap("How did you shard the Postgres cluster?", [b("1","Wrote onboarding docs for new hires"), b("2","Sharded the Postgres cluster across three regions"), b("3","Tuned Postgres autovacuum settings for the reporting replica")], 2).map((x) => x.id)).toEqual(["2","3"]));
it("with no usable query terms keeps input order", () =>
  expect(rankByOverlap("Why?", [b("1","a b"), b("2","c d"), b("3","e f")], 2).map((x) => x.id)).toEqual(["1","2"]));
});
