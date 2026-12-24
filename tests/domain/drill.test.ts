/** F26 — which languages run, and what a run may say about the code. */
import { describe, expect, it } from "vitest";
import { CODE_LANGUAGES, RUNNABLE, clampCorrectness, overallVerdict, parseTestCase, type Signature } from "@/lib/domain/drill";

describe("where a language runs", () => {
  it("runs every language offered: JavaScript on the server, the rest in the member's browser", () => {
    expect(CODE_LANGUAGES.map((l) => [l, RUNNABLE[l]])).toEqual([["javascript", "server"], ["python", "browser"], ["java", "browser"], ["cpp", "browser"]]);
  });
});

describe("a test case in a language with 32-bit ints", () => {
  const sig: Signature = { functionName: "total", params: [{ name: "rows", type: "int[][]" }, { name: "scale", type: "float" }], returnType: "int" };
  const test = (rows: unknown, expected: number) => ({ args: JSON.stringify([rows, 5e9]), expected: String(expected) });

  it.each(["java", "cpp"] as const)("is dropped in %s when an int goes past them, going in or coming back", (language) => {
    expect(parseTestCase(test([[1], [2 ** 31]], 1), sig, language)).toBeNull();
    expect(parseTestCase(test([[1]], -(2 ** 31) - 1), sig, language)).toBeNull();
    expect(parseTestCase(test([[2 ** 31 - 1], []], -(2 ** 31)), sig, language)).not.toBeNull();
  });
  it("stands where an int has no such limit", () => {
    expect(parseTestCase(test([[2 ** 40]], 2 ** 40), sig, "python")).not.toBeNull();
    expect(parseTestCase(test([[2 ** 40]], 2 ** 40), sig)).not.toBeNull();
  });
});

describe("a test case in C++, where a string is bytes", () => {
  const sig: Signature = { functionName: "join", params: [{ name: "words", type: "string[]" }], returnType: "string" };
  const accented = { args: '[["caf\u00e9"]]', expected: '"caf\u00e9"' };
  it("is dropped when it holds a letter that takes more than one", () => {
    expect(parseTestCase(accented, sig, "cpp")).toBeNull();
    expect(parseTestCase({ args: '[["a b", ""]]', expected: '"a b\\n"' }, sig, "cpp")).not.toBeNull();
  });
  it.each(["java", "python", "javascript"] as const)("stands in %s", (language) => {
    expect(parseTestCase(accented, sig, language)).not.toBeNull();
  });
});

describe("code that didn't run", () => {
  const stopped = { error: "Line 3: ';' expected\nLine 9: missing return statement" };
  const facts = { timeVerdict: "optimal", spaceVerdict: "optimal", secondsUsed: 300, minutes: 15, hintsUsed: 0, solutionSeen: false } as const;

  it("can't be called correct by a reading", () => {
    expect(clampCorrectness("correct", stopped)).toBe("partially_correct");
    expect(clampCorrectness("likely_correct", stopped)).toBe("partially_correct");
    expect(clampCorrectness("incorrect", stopped)).toBe("incorrect");
  });
  it("is not interview-ready, and the verdict says what stopped it", () => {
    const v = overallVerdict({ ...facts, correctness: clampCorrectness("correct", stopped), tests: stopped });
    expect(v.label).toBe("Solid, with gaps");
    expect(v.reasons[0]).toBe("No tests counted. Line 3: ';' expected");
  });
  it("is told apart from code nothing could run, which a reading may still judge", () => {
    expect(clampCorrectness("correct", null)).toBe("correct");
    expect(overallVerdict({ ...facts, correctness: "correct", tests: null }).reasons[0]).toBe("Not executed, so its correctness comes from reading it.");
  });
});
