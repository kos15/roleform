import { describe, it, expect } from "vitest";
import {
  checkpointsFor, currentRatings, blisterByType, weakestAreas, practiceCounts, nailedLine,
  startableFilter, DEFAULT_FILTER, practiceDays, heatLevel, streak, practicePool, pickNext, dropUnquoted, checkpointsMet, formatClock,
  SaveAttemptInput, GradeAttemptInput, QuestionPracticeInput,
  type PracticeRating, type PracticeType,
} from "@/lib/domain/practice";

describe("practice domain", () => {
const QID = "11111111-1111-4111-8111-111111111111", AID = "22222222-2222-4222-8222-222222222222";
const Q = (id: string, type: PracticeType) => ({ id, type });
const at = (questionId: string, rating: PracticeRating | null, iso: string) => ({ questionId, rating, createdAt: new Date(iso) });

it("checkpointsFor uses the question's own three", () =>
  expect(checkpointsFor({ checkpoints: ["a","b","c"], frame: ["x","y","z"] })).toEqual({ points: ["a","b","c"], source: "checkpoints" }));
it("checkpointsFor falls back to the frame on an old question", () =>
  expect(checkpointsFor({ checkpoints: [], frame: ["x","y","z"] })).toEqual({ points: ["x","y","z"], source: "frame" }));

it("the current rating is the latest rated attempt; a graded-only attempt never changes it", () => {
  const list = [at("q1","weak","2026-12-01T10:00:00Z"), at("q1","nailed","2026-12-02T10:00:00Z"), at("q1",null,"2026-12-03T10:00:00Z"), at("q2","shaky","2026-12-01T09:00:00Z")];
  expect(Object.fromEntries(currentRatings(list))).toEqual({ q1: "nailed", q2: "shaky" });
  expect(Object.fromEntries(currentRatings([...list].reverse()))).toEqual({ q1: "nailed", q2: "shaky" });
});

const qs = [Q("q1","technical"), Q("q2","technical"), Q("q3","gap"), Q("q4","behavioral")];
const r = new Map<string, PracticeRating>([["q1","nailed"],["q2","weak"],["q4","shaky"]]);
it("blister rows follow TYPE_ORDER with n of m nailed", () => expect(blisterByType(qs, r)).toEqual([
  { type: "technical", pills: [{ id: "q1", rating: "nailed" }, { id: "q2", rating: "weak" }], nailed: 1, total: 2 },
  { type: "behavioral", pills: [{ id: "q4", rating: "shaky" }], nailed: 0, total: 1 },
  { type: "gap", pills: [{ id: "q3", rating: null }], nailed: 0, total: 1 },
]));
it("weakest areas rank by weak then shaky; untouched and all-nailed types are not weak areas", () => {
  const rows = blisterByType([Q("a","technical"),Q("b","technical"),Q("c","behavioral"),Q("d","behavioral"),Q("e","gap"),Q("f","culture")],
    new Map([["a","weak"],["b","shaky"],["c","shaky"],["d","shaky"],["f","nailed"]]));
  expect(weakestAreas(rows)).toEqual([{ type: "technical", weak: 1, shaky: 1 }, { type: "behavioral", weak: 0, shaky: 2 }]);
});
it("weakest areas stop at three", () => {
  const types: PracticeType[] = ["technical","system_design","behavioral","situational"];
  expect(weakestAreas(blisterByType(types.map((t, i) => Q(`w${i}`, t)), new Map<string, PracticeRating>(types.map((_, i) => [`w${i}`, "weak"] as [string, PracticeRating]))))).toHaveLength(3);
});
it("counts are counts", () => {
  expect(practiceCounts(["q1","q2","q3","q4"], new Map([["q1","nailed"],["q2","weak"],["q3","nailed"]]))).toEqual({ nailed: 2, shaky: 0, weak: 1, notYet: 1, total: 4 });
  expect(nailedLine(9, 12)).toBe("9 of 12 nailed");
});

it("56 local days ending today, oldest first", () => {
  const d = practiceDays([], "Asia/Kolkata", new Date("2026-12-03T18:40:00Z"));
  expect(d).toHaveLength(56); expect(d[0].day).toBe("2026-10-10"); expect(d[55].day).toBe("2026-12-04");
});
it("buckets at the member's midnight, not UTC's", () => {
  const d = practiceDays([new Date("2026-12-03T18:35:00Z"), new Date("2026-12-03T18:25:00Z")], "Asia/Kolkata", new Date("2026-12-03T18:40:00Z"));
  expect(d[55]).toEqual({ day: "2026-12-04", count: 1 }); expect(d[54]).toEqual({ day: "2026-12-03", count: 1 });
});
it("holds across the end of daylight saving", () => {
  const d = practiceDays([new Date("2026-11-02T03:30:00Z"), new Date("2026-11-01T05:30:00Z"), new Date("2026-11-01T03:59:00Z")], "America/New_York", new Date("2026-11-02T03:30:00Z"));
  expect(d[55]).toEqual({ day: "2026-11-01", count: 2 }); expect(d[54]).toEqual({ day: "2026-10-31", count: 1 }); expect(d[0].day).toBe("2026-09-07");
});
it("ignores attempts outside the window; an unknown zone falls back to UTC", () => {
  const d = practiceDays([new Date("2026-01-01T00:00:00Z")], "Not/AZone", new Date("2026-12-03T12:00:00Z"));
  expect(d.reduce((s, x) => s + x.count, 0)).toBe(0); expect(d[55].day).toBe("2026-12-03");
});
it("heat levels", () => expect([0,1,2,3,4,9].map(heatLevel)).toEqual([0,1,2,2,3,3]));
it("streak counts back from today, or from yesterday if today is empty", () => {
  const mk = (c: number[]) => c.map((count, i) => ({ day: `d${i}`, count }));
  expect(streak(mk([0,1,1,1]))).toBe(3); expect(streak(mk([1,1,1,0]))).toBe(3);
  expect(streak(mk([1,0,1,0,0]))).toBe(0); expect(streak(mk([1,0,2]))).toBe(1);
});

it("pool filters", () => {
  expect(practicePool(qs, r, new Set(), { pool: "all", skipNailed: true, weakShakyOnly: false })).toEqual(["q2","q3","q4"]);
  expect(practicePool(qs, r, new Set(), { pool: "all", skipNailed: false, weakShakyOnly: true })).toEqual(["q2","q4"]);
  expect(practicePool(qs, r, new Set(), { pool: "technical", skipNailed: false, weakShakyOnly: false })).toEqual(["q1","q2"]);
  expect(practicePool(qs, r, new Set(["q3"]), { pool: "starred", skipNailed: false, weakShakyOnly: false })).toEqual(["q3"]);
});
it("pickNext never repeats the current question when another exists", () => {
  expect(pickNext([], null)).toBeNull(); expect(pickNext(["q1"], "q1")).toBe("q1");
  expect(pickNext(["q1","q2","q3"], "q2", () => 0)).toBe("q1"); expect(pickNext(["q1","q2","q3"], "q2", () => 0.99)).toBe("q3");
  for (const x of [0, 0.3, 0.6, 0.99]) expect(pickNext(["q1","q2"], "q1", () => x)).toBe("q2");
});

it("drops a quote the answer does not contain — never repairs it", () => {
  const g = { factCorrections: [{ claim: "Kafka guarantees exactly-once delivery by default", correction: "c" }, { claim: "Redis is a relational database", correction: "c" }],
              unbackedClaims: ["I led a team of twelve", "I ran Kubernetes in production"], tip: "t" };
  const out = dropUnquoted(g, "Honestly, kafka guarantees   exactly-once delivery by default. And “I led a team of twelve.”");
  expect(out.factCorrections.map((c) => c.claim)).toEqual(["Kafka guarantees exactly-once delivery by default"]);
  expect(out.unbackedClaims).toEqual(["I led a team of twelve"]); expect(out.tip).toBe("t");
});
it("quotes of neutralised brackets match the answer and come back with the member's own characters", () => {
  const answer = "I'd use List<String> and x => x + 1 because a < b always holds here.";
  const out = dropUnquoted({ factCorrections: [{ claim: "a ‹ b always holds", correction: "c" }], unbackedClaims: ["I'd use List‹String› and x =› x + 1"] }, answer);
  expect(out.factCorrections.map((c) => c.claim)).toEqual(["a < b always holds"]);
  expect(out.unbackedClaims).toEqual(["I'd use List<String> and x => x + 1"]);
});
it("checkpointsMet and the clock", () => {
  expect(checkpointsMet({ checkpoints: [{ met: true }, { met: false }, { met: true }] })).toBe(2);
  expect([0, 65, 600, -3].map(formatClock)).toEqual(["0:00","1:05","10:00","0:00"]);
});

it("a new attempt needs a rating; ticks are three and come with one", () => {
  expect(SaveAttemptInput.safeParse({ questionId: QID }).success).toBe(false);
  expect(SaveAttemptInput.safeParse({ questionId: QID, rating: "shaky" }).success).toBe(true);
  expect(SaveAttemptInput.safeParse({ questionId: QID, attemptId: AID, checkpointsTicked: [true,false,true] }).success).toBe(false);
  expect(SaveAttemptInput.safeParse({ questionId: QID, rating: "weak", checkpointsTicked: [true,false] }).success).toBe(false);
  expect(SaveAttemptInput.safeParse({ questionId: QID, rating: "weak", checkpointsTicked: [true,false,true], secondsUsed: 3600 }).success).toBe(true);
  expect(SaveAttemptInput.safeParse({ questionId: QID, rating: "weak", secondsUsed: 3601 }).success).toBe(false);
});
it("saveAttempt has no field for the typed answer (N3, N7)", () =>
  expect(SaveAttemptInput.safeParse({ questionId: QID, rating: "nailed", answerText: "x".repeat(60) }).success).toBe(false));
it("a graded answer is 50–4,000 characters after trimming", () => {
  expect(GradeAttemptInput.safeParse({ questionId: QID, answerText: `          ${"x".repeat(49)} ` }).success).toBe(false);
  expect(GradeAttemptInput.safeParse({ questionId: QID, answerText: "x".repeat(50) }).success).toBe(true);
  expect(GradeAttemptInput.safeParse({ questionId: QID, answerText: "x".repeat(4001) }).success).toBe(false);
  expect(GradeAttemptInput.parse({ questionId: QID, answerText: `  ${"y".repeat(60)}  ` }).answerText).toBe("y".repeat(60));
});
it("notes stop at 2,000 characters", () => {
  expect(QuestionPracticeInput.safeParse({ questionId: QID, notes: "n".repeat(2000) }).success).toBe(true);
  expect(QuestionPracticeInput.safeParse({ questionId: QID, notes: "n".repeat(2001) }).success).toBe(false);
});

it("startableFilter keeps a filter that matches something and resets one that matches nothing", () => {
  const qs = [Q("q1","technical"), Q("q2","gap")];
  const none = { pool: "culture" as const, skipNailed: false, weakShakyOnly: false };
  expect(startableFilter(qs, new Map(), new Set(), none)).toEqual(DEFAULT_FILTER);
  const ok = { pool: "gap" as const, skipNailed: false, weakShakyOnly: false };
  expect(startableFilter(qs, new Map(), new Set(), ok)).toEqual(ok);
});
});
