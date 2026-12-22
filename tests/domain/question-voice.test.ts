import { describe, expect, it } from "vitest";
import { voiceProblems } from "@/lib/domain/question-voice";

const words = (n: number) => `${Array.from({ length: n }, (_, i) => `w${i}`).join(" ")}?`;

describe("voiceProblems", () => {
  it("passes the system prompt's own example questions", () => {
    expect(voiceProblems([
      "Consumer lag spikes every Monday at nine. Where do you look first?",
      "Design the service that sends our order notifications.",
      "You cut invoice delays from six hours to four minutes. What did you try first that didn't work?",
      "Tell me about a time a senior engineer disagreed with your design.",
      "Release is tomorrow and QA finds a bug one customer can hit. What do you do?",
      "We run everything on Kubernetes. How much of that have you touched?",
    ])).toEqual([]);
  });

  it("flags stock phrasing and stacked questions", () => {
    expect(voiceProblems(["How would you ensure data quality?"])).toEqual([{ index: 0, reason: "stock" }]);
    expect(voiceProblems(["Why Kafka? Why not SQS?"])).toEqual([{ index: 0, reason: "stacked" }]);
  });

  it("flags over 45 words, not 45", () => {
    expect(voiceProblems([words(46)])).toEqual([{ index: 0, reason: "long" }]);
    expect(voiceProblems([words(45)])).toEqual([]);
  });

  it("flags three questions opening the same way, not two", () => {
    const three = ["Tell me about a launch.", "Tell me about a bug.", "Tell me, about your team."];
    expect(voiceProblems(three).map((p) => p.reason)).toEqual(["opening", "opening", "opening"]);
    expect(voiceProblems(three.slice(0, 2))).toEqual([]);
  });
});
