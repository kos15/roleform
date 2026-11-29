import { describe, expect, it } from "vitest";
import { checkFabrication } from "@/lib/domain/fabrication";

const kinds = (source: string, rewritten: string) =>
  checkFabrication({ source, rewritten, profileTerms: [] }).map((f) => f.kind);

describe("fabrication guard — tenure (career facts are frozen)", () => {
  it("flags a rewrite that claims experience length the bullet never stated", () => {
    expect(kinds("Built ETL jobs in Python", "Seasoned engineer who built ETL jobs in Python")).toContain("tenure");
    expect(kinds("Built ETL jobs in Python", "Brings a decade of ETL work in Python")).toContain("tenure");
    expect(kinds("Built ETL jobs in Python", "Built ETL jobs in Python, years of experience in data")).toContain("tenure");
  });

  it("flags a year count written as a word, and other experience claims", () => {
    expect(kinds("Built ETL jobs in Python", "Eight years building Python data pipelines")).toContain("tenure");
    expect(kinds("Built ETL jobs in Python", "Built ETL jobs, five years in data")).toContain("tenure");
    expect(kinds("Built ETL jobs in Python", "Built ETL jobs in Python with years' experience")).toContain("tenure");
    expect(kinds("Built ETL jobs in Python", "Extensive ETL work in Python")).toContain("tenure");
    expect(kinds("Built ETL jobs in Python", "Experienced in building ETL jobs in Python")).toContain("tenure");
  });

  it("allows tenure wording the source already carries", () => {
    expect(kinds("Over a decade building ETL jobs in Python", "Over a decade building Python data pipelines")).not.toContain("tenure");
  });

  it("still flags a new year count as a metric", () => {
    expect(kinds("Built ETL jobs in Python", "Built ETL jobs in Python for 8 years")).toContain("metric");
  });

  it("a plain rephrase is clean", () => {
    expect(kinds("Built Python ETL jobs that cut report time 40%", "Built Python data pipelines that cut report time 40%")).toEqual([]);
  });
});
