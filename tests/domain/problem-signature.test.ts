import { describe, expect, it } from "vitest";
import { VALUE_TYPES } from "@/lib/domain/drill";
import {
  PROBLEM_VALUE_TYPES, fitsType, judgeResult, shownCase, starterFor, type ProblemSignature,
} from "@/lib/domain/problem-signature";

const reverse: ProblemSignature = { kind: "function", name: "reverseList", params: [{ name: "head", type: "ListNode" }], returns: "ListNode" };
const stack: ProblemSignature = {
  kind: "class", name: "MinStack", init: [],
  methods: [{ name: "push", params: [{ name: "val", type: "int" }], returns: "void" }, { name: "getMin", params: [], returns: "int" }],
};

describe("problem value types", () => {
  it("extend rapid prep's, which are an AI contract and must not move", () => {
    expect(PROBLEM_VALUE_TYPES.slice(0, VALUE_TYPES.length)).toEqual([...VALUE_TYPES]);
    expect([...VALUE_TYPES]).toEqual(["int", "float", "bool", "string", "int[]", "string[]", "int[][]"]);
  });
  it("accept a list as values, or with a cycle or a shared tail", () => {
    expect(fitsType([1, 2], "ListNode")).toBe(true);
    expect(fitsType({ values: [1, 2], cycle: 0 }, "ListNode")).toBe(true);
    expect(fitsType({ values: [9], joins: 1 }, "ListNode")).toBe(true);
    expect(fitsType({ values: [1], cycle: 4 }, "ListNode")).toBe(false);
    expect(fitsType([1, null], "ListNode")).toBe(false);
  });
  it("accept a tree in level order with gaps", () => {
    expect(fitsType([1, null, 2], "TreeNode")).toBe(true);
    expect(fitsType([null, 1], "TreeNode")).toBe(false);
    expect(fitsType(["a"], "char[]")).toBe(true);
    expect(fitsType(["ab"], "char[]")).toBe(false);
  });
});

describe("judgeResult", () => {
  const go = (match: Parameters<typeof judgeResult>[0], args: unknown[], actual: unknown, expected: unknown) => judgeResult(match, args, actual, expected);
  it("exact keeps order; any-order drops the outer one; any-order-inside drops both", () => {
    expect(go("exact", [], [[1], [2]], [[2], [1]])).toBe(false);
    expect(go("any-order", [], [[1, 2], [3]], [[3], [1, 2]])).toBe(true);
    expect(go("any-order", [], [[2, 1], [3]], [[3], [1, 2]])).toBe(false);
    expect(go("any-order-inside", [], [[2, 1], [3]], [[3], [1, 2]])).toBe(true);
    expect(go("any-order", [], [1, 1, 2], [1, 2, 2])).toBe(false);
    expect(go("any-order", [], null, [1])).toBe(false);
  });
  it("topological: any order that respects every edge", () => {
    const args = [4, [[0, 1], [0, 2], [1, 3], [2, 3]]];
    expect(go("topological", args, [0, 2, 1, 3], [0, 1, 2, 3])).toBe(true);
    expect(go("topological", args, [0, 3, 1, 2], [0, 1, 2, 3])).toBe(false);
    expect(go("topological", args, [0, 1, 1, 3], [0, 1, 2, 3])).toBe(false);
    expect(go("topological", args, [], [0, 1, 2, 3])).toBe(false);
    expect(go("topological", [2, [[0, 1], [1, 0]]], [], [])).toBe(true);
  });
  it("palindrome: any palindrome of that length that is in the text", () => {
    expect(go("palindrome", ["babad"], "aba", "bab")).toBe(true);
    expect(go("palindrome", ["babad"], "ada", "bab")).toBe(false);
    expect(go("palindrome", ["babad"], "b", "bab")).toBe(false);
  });
  it("rearranged: the same letters, no two neighbours alike", () => {
    expect(go("rearranged", ["aab"], "aba", "aba")).toBe(true);
    expect(go("rearranged", ["aabb"], "baba", "abab")).toBe(true);
    expect(go("rearranged", ["aabb"], "abba", "abab")).toBe(false);
    expect(go("rearranged", ["aab"], "abc", "aba")).toBe(false);
    expect(go("rearranged", ["aaab"], "", "")).toBe(true);
  });
  it("peak: any index higher than its neighbours", () => {
    expect(go("peak", [[1, 2, 1, 3, 5, 6, 4]], 1, 5)).toBe(true);
    expect(go("peak", [[1, 2, 1, 3, 5, 6, 4]], 4, 5)).toBe(false);
    expect(go("peak", [[1, 2]], 2, 1)).toBe(false);
  });
});

describe("starters", () => {
  it("name the function, its types and the node it is given, in every language", () => {
    expect(starterFor(reverse, "javascript")).toContain("function reverseList(head) {");
    expect(starterFor(reverse, "javascript")).toContain("this.next");
    expect(starterFor(reverse, "python")).toContain("def reverse_list(head: ListNode | None) -> ListNode | None:");
    expect(starterFor(reverse, "java")).toContain("public ListNode reverseList(ListNode head) {");
    expect(starterFor(reverse, "cpp")).toContain("ListNode* reverseList(ListNode* head) {");
  });
  it("lay out a class with every method", () => {
    expect(starterFor(stack, "python")).toContain("def get_min(self) -> int:");
    expect(starterFor(stack, "java")).toContain("public void push(int val) {");
    expect(starterFor(stack, "cpp")).toContain("MinStack() {");
    expect(starterFor(stack, "javascript")).toContain("push(val) {");
  });
  it("Java returns nested lists unless told otherwise", () => {
    const s: ProblemSignature = { kind: "function", name: "subsets", params: [{ name: "nums", type: "int[]" }], returns: "int[][]" };
    expect(starterFor(s, "java")).toContain("public List<List<Integer>> subsets(int[] nums)");
    expect(starterFor({ ...s, javaReturns: "int[][]" }, "java")).toContain("public int[][] subsets(int[] nums)");
  });
});

describe("shownCase", () => {
  it("reads as an input line for a function, and as calls for a class", () => {
    expect(shownCase(reverse, [[1, 2]])).toBe("head = [1,2]");
    expect(shownCase(stack, [[], [["push", 3], ["getMin"]]])).toBe("MinStack() · push(3) · getMin()");
    expect(shownCase({ ...reverse, params: [{ name: "n", type: "int" }], returns: "int", oracle: { name: "guess", param: "num", returns: "int", body: "", python: "" } }, [10, 6])).toBe("n = 10, hidden = 6");
  });
});
