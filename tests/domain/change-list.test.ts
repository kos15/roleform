import { describe, expect, it } from "vitest";
import { buildChangeList, isGuardBlock } from "@/lib/domain/change-list";
import { FABRICATION_KINDS } from "@/lib/domain/fabrication";

const t = (id: string, rewritten: string, blockedBy: string[] = [], transform = "rephrase") => ({
  originalText: `Original ${id}`,
  rewrittenText: rewritten,
  transform,
  blockedBy,
});
const rejected = (out: string[]) => out.find((l) => /rejected/.test(l));

describe("buildChangeList", () => {
  it.each([["guard"], ["checker"], ["metric:40"], ["tool:Kubernetes"], ["tenure:5 years"]])(
    "counts a %s block as a rejection",
    (token) => expect(rejected(buildChangeList([t("a", "Original a", [token], "verbatim")]))).toMatch(/^1 rewrite/),
  );
  it.each([["token_ceiling"], ["model_failed"], ["schema_invalid"]])(
    "does not describe %s as a rejection",
    (token) => expect(rejected(buildChangeList([t("a", "Original a", [token], "verbatim")]))).toBeUndefined(),
  );
  it("counts only the guard-blocked bullets when both kinds are present", () =>
    expect(
      rejected(buildChangeList([t("a", "Original a", ["guard"], "verbatim"), t("b", "Original b", ["model_failed"], "verbatim"), t("c", "Original c", ["token_ceiling"], "verbatim")])),
    ).toMatch(/^1 rewrite/));
});

describe("isGuardBlock", () => {
  it("every fabrication kind is a guard block, derived from the one list", () => {
    expect([...FABRICATION_KINDS].sort()).toEqual(["metric", "scale", "seniority", "tenure", "tool"]);
    for (const kind of FABRICATION_KINDS) expect(isGuardBlock(`${kind}:x`)).toBe(true);
  });
  it("operational codes are not guard blocks", () => {
    for (const code of ["token_ceiling", "model_failed", "schema_invalid", "metricish:x"]) expect(isGuardBlock(code)).toBe(false);
  });
});
