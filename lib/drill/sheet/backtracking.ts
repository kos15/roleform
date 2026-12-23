import type { SheetProblem } from "./types";

export const BACKTRACKING: SheetProblem[] = [
  {
    slug: "subsets",
    title: "Subsets",
    difficulty: "medium",
    topic: "Backtracking",
    statement: "`nums` holds distinct integers. Return every subset of it, including the empty one and the whole set. The subsets may come in any order, and so may the numbers inside each one.",
    constraints: ["1 ≤ nums.length ≤ 10", "-10 ≤ nums[i] ≤ 10", "All values are distinct"],
    examples: [
      { input: "nums = [1,2]", output: "[[],[1],[2],[1,2]]", explanation: "Each number is either in or out, so there are 2 × 2 subsets." },
      { input: "nums = [0]", output: "[[],[0]]", explanation: "" },
    ],
    signature: { kind: "function", name: "subsets", params: [{ name: "nums", type: "int[]" }], returns: "int[][]" },
    match: "any-order-inside",
    tests: [
      { args: [[1, 2]], expected: [[], [1], [2], [1, 2]] },
      { args: [[0]], expected: [[], [0]] },
      { args: [[1, 2, 3]], expected: [[], [1], [2], [3], [1, 2], [1, 3], [2, 3], [1, 2, 3]] },
      { args: [[-1, 5]], expected: [[], [-1], [5], [-1, 5]] },
      { args: [[4, -4, 7]], expected: [[], [4], [-4], [7], [4, -4], [4, 7], [-4, 7], [4, -4, 7]] },
    ],
    hints: [
      "Look at the first number alone. In how many ways can it take part?",
      "For each number, make two choices: leave it out, or put it in, then move on to the next number.",
      "When you have decided about every number, record a copy of what you picked. Undo your last pick before you try the other choice.",
    ],
    approach:
      "Walk through the numbers, choosing for each whether it is in. One shared `picked` list grows and shrinks as the recursion goes down and comes back, and a copy of it is saved at the end of every path.",
    optimalTime: "O(n · 2ⁿ)",
    optimalSpace: "O(n · 2ⁿ) for the answer, O(n) besides it",
    growth: { size: "numbers in nums", time: "2^n", space: "2^n", sizes: [2, 3, 4, 5, 6, 7, 8], input: (n) => [Array.from({ length: n }, (_, i) => i - 5)] },
    solutions: {
      javascript: `function subsets(nums) {
  const all = [];
  const picked = [];
  function choose(i) {
    if (i === nums.length) {
      all.push([...picked]);
      return;
    }
    choose(i + 1);
    picked.push(nums[i]);
    choose(i + 1);
    picked.pop();
  }
  choose(0);
  return all;
}`,
      python: `def subsets(nums: list[int]) -> list[list[int]]:
    found = []
    picked = []

    def choose(i: int) -> None:
        if i == len(nums):
            found.append(picked[:])
            return
        choose(i + 1)
        picked.append(nums[i])
        choose(i + 1)
        picked.pop()

    choose(0)
    return found`,
      java: `class Solution {
    private final List<List<Integer>> all = new ArrayList<>();
    private final List<Integer> picked = new ArrayList<>();

    public List<List<Integer>> subsets(int[] nums) {
        choose(nums, 0);
        return all;
    }

    private void choose(int[] nums, int i) {
        if (i == nums.length) {
            all.add(new ArrayList<>(picked));
            return;
        }
        choose(nums, i + 1);
        picked.add(nums[i]);
        choose(nums, i + 1);
        picked.remove(picked.size() - 1);
    }
}`,
      cpp: `class Solution {
    vector<vector<int>> all;
    vector<int> picked;

    void choose(vector<int>& nums, int i) {
        if (i == (int)nums.size()) {
            all.push_back(picked);
            return;
        }
        choose(nums, i + 1);
        picked.push_back(nums[i]);
        choose(nums, i + 1);
        picked.pop_back();
    }

public:
    vector<vector<int>> subsets(vector<int>& nums) {
        choose(nums, 0);
        return all;
    }
};`,
    },
  },
  {
    slug: "combinations",
    title: "Combinations",
    difficulty: "medium",
    topic: "Backtracking",
    statement: "Take the whole numbers from 1 to `n`. Return every way of choosing `k` of them, where the order of choosing does not matter. The choices may come in any order, and so may the numbers inside each one.",
    constraints: ["1 ≤ k ≤ n ≤ 10"],
    examples: [
      { input: "n = 3, k = 2", output: "[[1,2],[1,3],[2,3]]", explanation: "These are the three pairs that can be made from 1, 2 and 3." },
      { input: "n = 1, k = 1", output: "[[1]]", explanation: "" },
    ],
    signature: { kind: "function", name: "combine", params: [{ name: "n", type: "int" }, { name: "k", type: "int" }], returns: "int[][]" },
    match: "any-order-inside",
    tests: [
      { args: [3, 2], expected: [[1, 2], [1, 3], [2, 3]] },
      { args: [1, 1], expected: [[1]] },
      { args: [4, 2], expected: [[1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]] },
      { args: [4, 1], expected: [[1], [2], [3], [4]] },
      { args: [4, 4], expected: [[1, 2, 3, 4]] },
      { args: [4, 3], expected: [[1, 2, 3], [1, 2, 4], [1, 3, 4], [2, 3, 4]] },
      { args: [5, 4], expected: [[1, 2, 3, 4], [1, 2, 3, 5], [1, 2, 4, 5], [1, 3, 4, 5], [2, 3, 4, 5]] },
    ],
    hints: [
      "Order does not matter, so agree on one order for every choice and you will never make the same one twice.",
      "Pick numbers in rising order: after picking `x`, only look at numbers larger than `x`.",
      "Stop when you hold `k` numbers and save a copy. You can also stop early when too few numbers are left to fill the gap.",
    ],
    approach:
      "Build each choice in rising order, so every set appears exactly once. Each call tries every possible next number, goes deeper, then removes it. The loop ends early once the numbers left cannot fill the remaining places.",
    optimalTime: "O(k · C(n, k))",
    optimalSpace: "O(k · C(n, k)) for the answer, O(k) besides it",
    growth: { size: "n (k is half of n)", time: "2^n", space: "2^n", sizes: [2, 4, 6, 8, 10], input: (n) => [n, n / 2] },
    solutions: {
      javascript: `function combine(n, k) {
  const all = [];
  const picked = [];
  function choose(from) {
    if (picked.length === k) {
      all.push([...picked]);
      return;
    }
    const last = n - (k - picked.length) + 1;
    for (let x = from; x <= last; x++) {
      picked.push(x);
      choose(x + 1);
      picked.pop();
    }
  }
  choose(1);
  return all;
}`,
      python: `def combine(n: int, k: int) -> list[list[int]]:
    found = []
    picked = []

    def choose(start: int) -> None:
        if len(picked) == k:
            found.append(picked[:])
            return
        last = n - (k - len(picked)) + 1
        for x in range(start, last + 1):
            picked.append(x)
            choose(x + 1)
            picked.pop()

    choose(1)
    return found`,
      java: `class Solution {
    private final List<List<Integer>> all = new ArrayList<>();
    private final List<Integer> picked = new ArrayList<>();

    public List<List<Integer>> combine(int n, int k) {
        choose(n, k, 1);
        return all;
    }

    private void choose(int n, int k, int from) {
        if (picked.size() == k) {
            all.add(new ArrayList<>(picked));
            return;
        }
        int last = n - (k - picked.size()) + 1;
        for (int x = from; x <= last; x++) {
            picked.add(x);
            choose(n, k, x + 1);
            picked.remove(picked.size() - 1);
        }
    }
}`,
      cpp: `class Solution {
    vector<vector<int>> all;
    vector<int> picked;

    void choose(int n, int k, int from) {
        if ((int)picked.size() == k) {
            all.push_back(picked);
            return;
        }
        int last = n - (k - (int)picked.size()) + 1;
        for (int x = from; x <= last; x++) {
            picked.push_back(x);
            choose(n, k, x + 1);
            picked.pop_back();
        }
    }

public:
    vector<vector<int>> combine(int n, int k) {
        choose(n, k, 1);
        return all;
    }
};`,
    },
  },
  {
    slug: "permutations",
    title: "Permutations",
    difficulty: "medium",
    topic: "Backtracking",
    statement: "`nums` holds distinct integers. Return every order in which all of them can be arranged. The arrangements may be listed in any order.",
    constraints: ["1 ≤ nums.length ≤ 6", "-10 ≤ nums[i] ≤ 10", "All values are distinct"],
    examples: [
      { input: "nums = [1,2]", output: "[[1,2],[2,1]]", explanation: "Either number can go first." },
      { input: "nums = [7]", output: "[[7]]", explanation: "" },
    ],
    signature: { kind: "function", name: "permute", params: [{ name: "nums", type: "int[]" }], returns: "int[][]" },
    match: "any-order",
    tests: [
      { args: [[1, 2]], expected: [[1, 2], [2, 1]] },
      { args: [[7]], expected: [[7]] },
      { args: [[1, 2, 3]], expected: [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]] },
      { args: [[0, -1]], expected: [[0, -1], [-1, 0]] },
      { args: [[9, -3, 4]], expected: [[9, -3, 4], [9, 4, -3], [-3, 9, 4], [-3, 4, 9], [4, 9, -3], [4, -3, 9]] },
      {
        args: [[1, 2, 3, 4]],
        expected: [
          [1, 2, 3, 4], [1, 2, 4, 3], [1, 3, 2, 4], [1, 3, 4, 2], [1, 4, 2, 3], [1, 4, 3, 2],
          [2, 1, 3, 4], [2, 1, 4, 3], [2, 3, 1, 4], [2, 3, 4, 1], [2, 4, 1, 3], [2, 4, 3, 1],
          [3, 1, 2, 4], [3, 1, 4, 2], [3, 2, 1, 4], [3, 2, 4, 1], [3, 4, 1, 2], [3, 4, 2, 1],
          [4, 1, 2, 3], [4, 1, 3, 2], [4, 2, 1, 3], [4, 2, 3, 1], [4, 3, 1, 2], [4, 3, 2, 1],
        ],
      },
    ],
    hints: [
      "How many choices are there for the first place? And for the second, once the first is taken?",
      "Fill one place at a time, and remember which numbers are already in use.",
      "Try every unused number in the next place, recurse, then free it again. Save a copy when every place is filled.",
    ],
    approach:
      "Fill the places from left to right. Each call tries every number not yet used, marks it, fills the rest, and unmarks it. Every full path through these choices is a different arrangement, and every arrangement is one such path.",
    optimalTime: "O(n · n!)",
    optimalSpace: "O(n · n!) for the answer, O(n) besides it",
    growth: { size: "numbers in nums", time: "n!", space: "n!", sizes: [1, 2, 3, 4, 5, 6], input: (n) => [Array.from({ length: n }, (_, i) => i - 3)] },
    solutions: {
      javascript: `function permute(nums) {
  const all = [];
  const order = [];
  const used = new Array(nums.length).fill(false);
  function fill() {
    if (order.length === nums.length) {
      all.push([...order]);
      return;
    }
    for (let i = 0; i < nums.length; i++) {
      if (used[i]) continue;
      used[i] = true;
      order.push(nums[i]);
      fill();
      order.pop();
      used[i] = false;
    }
  }
  fill();
  return all;
}`,
      python: `def permute(nums: list[int]) -> list[list[int]]:
    found = []
    order = []
    used = [False] * len(nums)

    def fill() -> None:
        if len(order) == len(nums):
            found.append(order[:])
            return
        for i, value in enumerate(nums):
            if used[i]:
                continue
            used[i] = True
            order.append(value)
            fill()
            order.pop()
            used[i] = False

    fill()
    return found`,
      java: `class Solution {
    private final List<List<Integer>> all = new ArrayList<>();
    private final List<Integer> order = new ArrayList<>();

    public List<List<Integer>> permute(int[] nums) {
        fill(nums, new boolean[nums.length]);
        return all;
    }

    private void fill(int[] nums, boolean[] used) {
        if (order.size() == nums.length) {
            all.add(new ArrayList<>(order));
            return;
        }
        for (int i = 0; i < nums.length; i++) {
            if (used[i]) continue;
            used[i] = true;
            order.add(nums[i]);
            fill(nums, used);
            order.remove(order.size() - 1);
            used[i] = false;
        }
    }
}`,
      cpp: `class Solution {
    vector<vector<int>> all;
    vector<int> order;

    void fill(vector<int>& nums, vector<bool>& used) {
        if (order.size() == nums.size()) {
            all.push_back(order);
            return;
        }
        for (int i = 0; i < (int)nums.size(); i++) {
            if (used[i]) continue;
            used[i] = true;
            order.push_back(nums[i]);
            fill(nums, used);
            order.pop_back();
            used[i] = false;
        }
    }

public:
    vector<vector<int>> permute(vector<int>& nums) {
        vector<bool> used(nums.size(), false);
        fill(nums, used);
        return all;
    }
};`,
    },
  },
  {
    slug: "subsets-ii",
    title: "Subsets II",
    difficulty: "medium",
    topic: "Backtracking",
    statement: "`nums` may hold the same value more than once. Return every different subset of it, including the empty one. Two subsets with the same values the same number of times count as one. The subsets may come in any order, and so may the numbers inside each one.",
    constraints: ["1 ≤ nums.length ≤ 10", "-10 ≤ nums[i] ≤ 10"],
    examples: [{ input: "nums = [2,2]", output: "[[],[2],[2,2]]", explanation: "Taking the first 2 or the second 2 gives the same subset, listed once." }],
    signature: { kind: "function", name: "subsetsWithDup", params: [{ name: "nums", type: "int[]" }], returns: "int[][]" },
    match: "any-order-inside",
    tests: [
      { args: [[2, 2]], expected: [[], [2], [2, 2]] },
      { args: [[0]], expected: [[], [0]] },
      { args: [[1, 2, 2]], expected: [[], [1], [2], [1, 2], [2, 2], [1, 2, 2]] },
      { args: [[1, 2]], expected: [[], [1], [2], [1, 2]] },
      { args: [[4, 4, 4]], expected: [[], [4], [4, 4], [4, 4, 4]] },
      { args: [[2, 1, 2]], expected: [[], [1], [2], [1, 2], [2, 2], [1, 2, 2]] },
      { args: [[-1, 3, -1, 3]], expected: [[], [-1], [3], [-1, -1], [-1, 3], [3, 3], [-1, -1, 3], [-1, 3, 3], [-1, -1, 3, 3]] },
    ],
    hints: [
      "Where do the repeated subsets come from when you treat equal values as different?",
      "Sort first, so equal values sit next to each other.",
      "Within one call, when choosing the next value to add, skip a value equal to the one you just tried at the same position.",
    ],
    approach:
      "Sort the numbers and grow subsets by choosing the next element from left to right, saving the current pick at every call. At one depth, a value equal to the one just tried would only rebuild the same subsets, so it is skipped.",
    optimalTime: "O(n · 2ⁿ)",
    optimalSpace: "O(n · 2ⁿ) for the answer, O(n) besides it",
    growth: { size: "numbers in nums", time: "2^n", space: "2^n", sizes: [2, 3, 4, 5, 6, 7, 8, 9], input: (n) => [Array.from({ length: n }, (_, i) => i - 4)] },
    solutions: {
      javascript: `function subsetsWithDup(nums) {
  const sorted = [...nums].sort((a, b) => a - b);
  const all = [];
  const picked = [];
  function grow(from) {
    all.push([...picked]);
    for (let i = from; i < sorted.length; i++) {
      if (i > from && sorted[i] === sorted[i - 1]) continue;
      picked.push(sorted[i]);
      grow(i + 1);
      picked.pop();
    }
  }
  grow(0);
  return all;
}`,
      python: `def subsets_with_dup(nums: list[int]) -> list[list[int]]:
    ordered = sorted(nums)
    found = []
    picked = []

    def grow(start: int) -> None:
        found.append(picked[:])
        for i in range(start, len(ordered)):
            if i > start and ordered[i] == ordered[i - 1]:
                continue
            picked.append(ordered[i])
            grow(i + 1)
            picked.pop()

    grow(0)
    return found`,
      java: `class Solution {
    private final List<List<Integer>> all = new ArrayList<>();
    private final List<Integer> picked = new ArrayList<>();

    public List<List<Integer>> subsetsWithDup(int[] nums) {
        Arrays.sort(nums);
        grow(nums, 0);
        return all;
    }

    private void grow(int[] nums, int from) {
        all.add(new ArrayList<>(picked));
        for (int i = from; i < nums.length; i++) {
            if (i > from && nums[i] == nums[i - 1]) continue;
            picked.add(nums[i]);
            grow(nums, i + 1);
            picked.remove(picked.size() - 1);
        }
    }
}`,
      cpp: `class Solution {
    vector<vector<int>> all;
    vector<int> picked;

    void grow(vector<int>& nums, int from) {
        all.push_back(picked);
        for (int i = from; i < (int)nums.size(); i++) {
            if (i > from && nums[i] == nums[i - 1]) continue;
            picked.push_back(nums[i]);
            grow(nums, i + 1);
            picked.pop_back();
        }
    }

public:
    vector<vector<int>> subsetsWithDup(vector<int>& nums) {
        sort(nums.begin(), nums.end());
        grow(nums, 0);
        return all;
    }
};`,
    },
  },
  {
    slug: "combination-sum",
    title: "Combination Sum",
    difficulty: "medium",
    topic: "Backtracking",
    statement: "`candidates` holds distinct positive integers. Return every combination of them that adds up to `target`, where each candidate may be used any number of times. Two combinations are the same when they use each value equally often. The list and the numbers inside each combination may be in any order; return an empty list when none exists.",
    constraints: ["1 ≤ candidates.length ≤ 20", "1 ≤ candidates[i] ≤ 200", "All candidates are distinct", "1 ≤ target ≤ 200", "In the tests there are fewer than 1000 combinations"],
    examples: [
      { input: "candidates = [2,3], target = 6", output: "[[2,2,2],[3,3]]", explanation: "Three 2s or two 3s make 6." },
      { input: "candidates = [5], target = 3", output: "[]", explanation: "5 is already too big." },
    ],
    signature: { kind: "function", name: "combinationSum", params: [{ name: "candidates", type: "int[]" }, { name: "target", type: "int" }], returns: "int[][]" },
    match: "any-order-inside",
    tests: [
      { args: [[2, 3], 6], expected: [[2, 2, 2], [3, 3]] },
      { args: [[2], 4], expected: [[2, 2]] },
      { args: [[2, 3, 5], 8], expected: [[2, 2, 2, 2], [2, 3, 3], [3, 5]] },
      { args: [[5], 3], expected: [] },
      { args: [[1], 3], expected: [[1, 1, 1]] },
      { args: [[7, 3, 2], 7], expected: [[7], [3, 2, 2]] },
      { args: [[4, 6], 7], expected: [] },
      { args: [[3, 4, 7], 14], expected: [[7, 7], [7, 4, 3], [4, 4, 3, 3]] },
    ],
    hints: [
      "If you may pick in any order, `2,3` and `3,2` both show up. How do you allow only one of them?",
      "Never go back to an earlier candidate: after choosing one, the next choice is that one or a later one.",
      "Carry the amount still needed. At zero, save a copy; skip any candidate bigger than what is left.",
    ],
    approach:
      "Search with the amount still needed, choosing candidates only from the current position onwards so each combination is built once. Staying on the same position allows reuse. A candidate larger than what remains is skipped, so every path ends.",
    optimalTime: "Exponential in target / smallest candidate",
    optimalSpace: "O(target / smallest candidate) besides the answer",
    growth: {
      size: "target (the candidates are 2, 3 and 5)",
      time: "n^3",
      space: "n^3",
      sizes: [8, 16, 24, 32, 48, 64],
      input: (n) => [[2, 3, 5], n],
    },
    solutions: {
      javascript: `function combinationSum(candidates, target) {
  const all = [];
  const picked = [];
  function search(from, left) {
    if (left === 0) {
      all.push([...picked]);
      return;
    }
    for (let i = from; i < candidates.length; i++) {
      if (candidates[i] > left) continue;
      picked.push(candidates[i]);
      search(i, left - candidates[i]);
      picked.pop();
    }
  }
  search(0, target);
  return all;
}`,
      python: `def combination_sum(candidates: list[int], target: int) -> list[list[int]]:
    found = []
    picked = []

    def search(start: int, left: int) -> None:
        if left == 0:
            found.append(picked[:])
            return
        for i in range(start, len(candidates)):
            if candidates[i] > left:
                continue
            picked.append(candidates[i])
            search(i, left - candidates[i])
            picked.pop()

    search(0, target)
    return found`,
      java: `class Solution {
    private final List<List<Integer>> all = new ArrayList<>();
    private final List<Integer> picked = new ArrayList<>();

    public List<List<Integer>> combinationSum(int[] candidates, int target) {
        search(candidates, 0, target);
        return all;
    }

    private void search(int[] candidates, int from, int left) {
        if (left == 0) {
            all.add(new ArrayList<>(picked));
            return;
        }
        for (int i = from; i < candidates.length; i++) {
            if (candidates[i] > left) continue;
            picked.add(candidates[i]);
            search(candidates, i, left - candidates[i]);
            picked.remove(picked.size() - 1);
        }
    }
}`,
      cpp: `class Solution {
    vector<vector<int>> all;
    vector<int> picked;

    void search(vector<int>& candidates, int from, int left) {
        if (left == 0) {
            all.push_back(picked);
            return;
        }
        for (int i = from; i < (int)candidates.size(); i++) {
            if (candidates[i] > left) continue;
            picked.push_back(candidates[i]);
            search(candidates, i, left - candidates[i]);
            picked.pop_back();
        }
    }

public:
    vector<vector<int>> combinationSum(vector<int>& candidates, int target) {
        search(candidates, 0, target);
        return all;
    }
};`,
    },
  },
  {
    slug: "combination-sum-ii",
    title: "Combination Sum II",
    difficulty: "medium",
    topic: "Backtracking",
    statement: "`candidates` holds positive integers, possibly with repeats. Return every different combination that adds up to `target`, using each entry of the array at most once. Combinations with the same values count as one. The list and the numbers inside each combination may be in any order; return an empty list when none exists.",
    constraints: ["1 ≤ candidates.length ≤ 30", "1 ≤ candidates[i] ≤ 50", "1 ≤ target ≤ 500"],
    examples: [{ input: "candidates = [1,1,2], target = 3", output: "[[1,2]]", explanation: "Either 1 can join the 2, but that is one combination." }],
    signature: { kind: "function", name: "combinationSum2", params: [{ name: "candidates", type: "int[]" }, { name: "target", type: "int" }], returns: "int[][]" },
    match: "any-order-inside",
    tests: [
      { args: [[1, 1, 2], 3], expected: [[1, 2]] },
      { args: [[2, 3], 5], expected: [[2, 3]] },
      { args: [[1, 2, 3, 4], 5], expected: [[1, 4], [2, 3]] },
      { args: [[2], 4], expected: [] },
      { args: [[2, 2, 2], 4], expected: [[2, 2]] },
      { args: [[3, 1, 3, 5, 1, 1], 6], expected: [[1, 5], [3, 3], [1, 1, 1, 3]] },
      { args: [[9, 8], 7], expected: [] },
      { args: [[4, 1, 1, 4, 2], 6], expected: [[2, 4], [1, 1, 4]] },
    ],
    hints: [
      "Each entry is used once, so after taking one, where may the next one come from?",
      "Sort the array. Equal values become neighbours, and you can stop a loop once a value is too big.",
      "In one loop, skip a value equal to the previous one tried in that same loop; deeper calls may still use it.",
    ],
    approach:
      "Sort, then search from left to right, moving past each entry once it is taken. Skipping equal neighbours at the same depth stops the same combination being built twice. Because the values are sorted, the loop ends as soon as one exceeds what is left.",
    optimalTime: "O(n · 2ⁿ)",
    optimalSpace: "O(n) besides the answer",
    growth: {
      size: "entries in candidates (1 to n, target half their total)",
      time: "2^n",
      space: "2^n",
      sizes: [4, 5, 6, 7, 8, 9, 10, 11, 12],
      input: (n) => [Array.from({ length: n }, (_, i) => i + 1), Math.floor((n * (n + 1)) / 4)],
    },
    solutions: {
      javascript: `function combinationSum2(candidates, target) {
  const sorted = [...candidates].sort((a, b) => a - b);
  const all = [];
  const picked = [];
  function search(from, left) {
    if (left === 0) {
      all.push([...picked]);
      return;
    }
    for (let i = from; i < sorted.length && sorted[i] <= left; i++) {
      if (i > from && sorted[i] === sorted[i - 1]) continue;
      picked.push(sorted[i]);
      search(i + 1, left - sorted[i]);
      picked.pop();
    }
  }
  search(0, target);
  return all;
}`,
      python: `def combination_sum2(candidates: list[int], target: int) -> list[list[int]]:
    ordered = sorted(candidates)
    found = []
    picked = []

    def search(start: int, left: int) -> None:
        if left == 0:
            found.append(picked[:])
            return
        for i in range(start, len(ordered)):
            if ordered[i] > left:
                break
            if i > start and ordered[i] == ordered[i - 1]:
                continue
            picked.append(ordered[i])
            search(i + 1, left - ordered[i])
            picked.pop()

    search(0, target)
    return found`,
      java: `class Solution {
    private final List<List<Integer>> all = new ArrayList<>();
    private final List<Integer> picked = new ArrayList<>();

    public List<List<Integer>> combinationSum2(int[] candidates, int target) {
        Arrays.sort(candidates);
        search(candidates, 0, target);
        return all;
    }

    private void search(int[] candidates, int from, int left) {
        if (left == 0) {
            all.add(new ArrayList<>(picked));
            return;
        }
        for (int i = from; i < candidates.length && candidates[i] <= left; i++) {
            if (i > from && candidates[i] == candidates[i - 1]) continue;
            picked.add(candidates[i]);
            search(candidates, i + 1, left - candidates[i]);
            picked.remove(picked.size() - 1);
        }
    }
}`,
      cpp: `class Solution {
    vector<vector<int>> all;
    vector<int> picked;

    void search(vector<int>& candidates, int from, int left) {
        if (left == 0) {
            all.push_back(picked);
            return;
        }
        for (int i = from; i < (int)candidates.size() && candidates[i] <= left; i++) {
            if (i > from && candidates[i] == candidates[i - 1]) continue;
            picked.push_back(candidates[i]);
            search(candidates, i + 1, left - candidates[i]);
            picked.pop_back();
        }
    }

public:
    vector<vector<int>> combinationSum2(vector<int>& candidates, int target) {
        sort(candidates.begin(), candidates.end());
        search(candidates, 0, target);
        return all;
    }
};`,
    },
  },
  {
    slug: "combination-sum-iii",
    title: "Combination Sum III",
    difficulty: "medium",
    topic: "Backtracking",
    statement: "Using only the digits 1 to 9, each at most once, return every set of exactly `k` digits that adds up to `n`. The sets may come in any order, and so may the digits inside each one. Return an empty list when there is none.",
    constraints: ["1 ≤ k ≤ 9", "1 ≤ n ≤ 1000"],
    examples: [
      { input: "k = 3, n = 7", output: "[[1,2,4]]", explanation: "1 + 2 + 4 is the only way with three different digits." },
      { input: "k = 2, n = 1", output: "[]", explanation: "" },
    ],
    signature: { kind: "function", name: "combinationSum3", params: [{ name: "k", type: "int" }, { name: "n", type: "int" }], returns: "int[][]" },
    match: "any-order-inside",
    tests: [
      { args: [3, 7], expected: [[1, 2, 4]] },
      { args: [2, 5], expected: [[1, 4], [2, 3]] },
      { args: [3, 9], expected: [[1, 2, 6], [1, 3, 5], [2, 3, 4]] },
      { args: [2, 1], expected: [] },
      { args: [1, 9], expected: [[9]] },
      { args: [9, 45], expected: [[1, 2, 3, 4, 5, 6, 7, 8, 9]] },
      { args: [4, 100], expected: [] },
      { args: [2, 18], expected: [] },
      { args: [2, 17], expected: [[8, 9]] },
    ],
    hints: [
      "There are only nine digits. You can afford to look at every set of the right size.",
      "Choose digits in rising order so that no set repeats.",
      "Keep the count and the amount still needed. Save a set only when it has `k` digits and nothing is left.",
    ],
    approach:
      "Try the digits in rising order, each next one larger than the last, so every set is built once. A path is saved when it holds `k` digits and the amount left is zero. With nine digits there are at most 512 sets to visit.",
    optimalTime: "O(2⁹), a constant",
    optimalSpace: "O(k) besides the answer",
    growth: { size: "the sum n (k is 4, the sum beyond reach)", time: "1", space: "1", input: (n) => [4, 100 + n] },
    solutions: {
      javascript: `function combinationSum3(k, n) {
  const all = [];
  const picked = [];
  function search(from, left) {
    if (picked.length === k) {
      if (left === 0) all.push([...picked]);
      return;
    }
    for (let d = from; d <= 9 && d <= left; d++) {
      picked.push(d);
      search(d + 1, left - d);
      picked.pop();
    }
  }
  search(1, n);
  return all;
}`,
      python: `def combination_sum3(k: int, n: int) -> list[list[int]]:
    found = []
    picked = []

    def search(start: int, left: int) -> None:
        if len(picked) == k:
            if left == 0:
                found.append(picked[:])
            return
        for d in range(start, min(9, left) + 1):
            picked.append(d)
            search(d + 1, left - d)
            picked.pop()

    search(1, n)
    return found`,
      java: `class Solution {
    private final List<List<Integer>> all = new ArrayList<>();
    private final List<Integer> picked = new ArrayList<>();

    public List<List<Integer>> combinationSum3(int k, int n) {
        search(k, 1, n);
        return all;
    }

    private void search(int k, int from, int left) {
        if (picked.size() == k) {
            if (left == 0) all.add(new ArrayList<>(picked));
            return;
        }
        for (int d = from; d <= 9 && d <= left; d++) {
            picked.add(d);
            search(k, d + 1, left - d);
            picked.remove(picked.size() - 1);
        }
    }
}`,
      cpp: `class Solution {
    vector<vector<int>> all;
    vector<int> picked;

    void search(int k, int from, int left) {
        if ((int)picked.size() == k) {
            if (left == 0) all.push_back(picked);
            return;
        }
        for (int d = from; d <= 9 && d <= left; d++) {
            picked.push_back(d);
            search(k, d + 1, left - d);
            picked.pop_back();
        }
    }

public:
    vector<vector<int>> combinationSum3(int k, int n) {
        search(k, 1, n);
        return all;
    }
};`,
    },
  },
  {
    slug: "letter-combinations",
    title: "Letter Combinations of a Phone Number",
    difficulty: "medium",
    topic: "Backtracking",
    statement: "On a phone keypad 2 carries `abc`, 3 `def`, 4 `ghi`, 5 `jkl`, 6 `mno`, 7 `pqrs`, 8 `tuv` and 9 `wxyz`. Given a string `digits`, return every string you get by taking one letter for each digit, in order. The strings may be listed in any order, and an empty `digits` gives an empty list.",
    constraints: ["0 ≤ digits.length ≤ 6", "Each character is a digit from 2 to 9"],
    examples: [{ input: "digits = \"2\"", output: "[\"a\",\"b\",\"c\"]", explanation: "One letter for the one digit." }],
    signature: { kind: "function", name: "letterCombinations", params: [{ name: "digits", type: "string" }], returns: "string[]" },
    match: "any-order",
    tests: [
      { args: ["2"], expected: ["a", "b", "c"] },
      { args: ["7"], expected: ["p", "q", "r", "s"] },
      { args: ["23"], expected: ["ad", "ae", "af", "bd", "be", "bf", "cd", "ce", "cf"] },
      { args: [""], expected: [] },
      { args: ["9"], expected: ["w", "x", "y", "z"] },
      { args: ["56"], expected: ["jm", "jn", "jo", "km", "kn", "ko", "lm", "ln", "lo"] },
      { args: ["22"], expected: ["aa", "ab", "ac", "ba", "bb", "bc", "ca", "cb", "cc"] },
      {
        args: ["482"],
        expected: [
          "gta", "gtb", "gtc", "gua", "gub", "guc", "gva", "gvb", "gvc",
          "hta", "htb", "htc", "hua", "hub", "huc", "hva", "hvb", "hvc",
          "ita", "itb", "itc", "iua", "iub", "iuc", "iva", "ivb", "ivc",
        ],
      },
    ],
    hints: [
      "Solve one digit first. What changes when a second digit is added?",
      "Each digit is one level of choice: try each of its letters, then move to the next digit.",
      "When there is a letter for every digit, record the string. Handle the empty input before you start.",
    ],
    approach:
      "Treat each digit as a level of a tree whose branches are its letters. A depth-first walk builds the string one letter at a time and records it at the bottom. Every path is a different result.",
    optimalTime: "O(n · 4ⁿ)",
    optimalSpace: "O(n · 4ⁿ) for the answer, O(n) besides it",
    growth: { size: "digits (all 7s, four letters each)", time: "2^n", space: "2^n", sizes: [1, 2, 3, 4, 5, 6], input: (n) => ["7".repeat(n)] },
    solutions: {
      javascript: `function letterCombinations(digits) {
  if (digits === "") return [];
  const keys = ["", "", "abc", "def", "ghi", "jkl", "mno", "pqrs", "tuv", "wxyz"];
  const all = [];
  function build(i, text) {
    if (i === digits.length) {
      all.push(text);
      return;
    }
    for (const letter of keys[Number(digits[i])]) build(i + 1, text + letter);
  }
  build(0, "");
  return all;
}`,
      python: `def letter_combinations(digits: str) -> list[str]:
    if not digits:
        return []
    keys = ["", "", "abc", "def", "ghi", "jkl", "mno", "pqrs", "tuv", "wxyz"]
    found = []

    def build(i: int, text: str) -> None:
        if i == len(digits):
            found.append(text)
            return
        for letter in keys[int(digits[i])]:
            build(i + 1, text + letter)

    build(0, "")
    return found`,
      java: `class Solution {
    private static final String[] KEYS = {"", "", "abc", "def", "ghi", "jkl", "mno", "pqrs", "tuv", "wxyz"};
    private final List<String> all = new ArrayList<>();

    public List<String> letterCombinations(String digits) {
        if (!digits.isEmpty()) build(digits, 0, "");
        return all;
    }

    private void build(String digits, int i, String text) {
        if (i == digits.length()) {
            all.add(text);
            return;
        }
        for (char letter : KEYS[digits.charAt(i) - '0'].toCharArray()) build(digits, i + 1, text + letter);
    }
}`,
      cpp: `class Solution {
    vector<string> keys = {"", "", "abc", "def", "ghi", "jkl", "mno", "pqrs", "tuv", "wxyz"};
    vector<string> all;

    void build(const string& digits, int i, string text) {
        if (i == (int)digits.size()) {
            all.push_back(text);
            return;
        }
        for (char letter : keys[digits[i] - '0']) build(digits, i + 1, text + letter);
    }

public:
    vector<string> letterCombinations(string& digits) {
        if (!digits.empty()) build(digits, 0, "");
        return all;
    }
};`,
    },
  },
  {
    slug: "permutations-ii",
    title: "Permutations II",
    difficulty: "medium",
    topic: "Backtracking",
    statement: "`nums` may hold the same value more than once. Return every different order in which all of its entries can be arranged, listing each order once. The orders may be listed in any order.",
    constraints: ["1 ≤ nums.length ≤ 6", "-10 ≤ nums[i] ≤ 10"],
    examples: [{ input: "nums = [1,1,2]", output: "[[1,1,2],[1,2,1],[2,1,1]]", explanation: "Swapping the two 1s changes nothing, so there are three orders, not six." }],
    signature: { kind: "function", name: "permuteUnique", params: [{ name: "nums", type: "int[]" }], returns: "int[][]" },
    match: "any-order",
    tests: [
      { args: [[1, 1, 2]], expected: [[1, 1, 2], [1, 2, 1], [2, 1, 1]] },
      { args: [[5]], expected: [[5]] },
      { args: [[1, 2]], expected: [[1, 2], [2, 1]] },
      { args: [[3, 3, 3]], expected: [[3, 3, 3]] },
      { args: [[2, 1, 1]], expected: [[1, 1, 2], [1, 2, 1], [2, 1, 1]] },
      { args: [[0, -1, 0, -1]], expected: [[-1, -1, 0, 0], [-1, 0, -1, 0], [-1, 0, 0, -1], [0, -1, -1, 0], [0, -1, 0, -1], [0, 0, -1, -1]] },
      { args: [[1, 2, 3]], expected: [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]] },
    ],
    hints: [
      "Building every order and removing repeats afterwards wastes work. Can a repeat be avoided before it is built?",
      "Sort, then fill the places one at a time, marking the entries in use.",
      "Among equal values, insist they are used left to right: skip one whose equal left neighbour is still unused.",
    ],
    approach:
      "Sort the values, then fill places from left to right. Equal entries are only taken in their sorted order, so each distinct arrangement is reached by exactly one path.",
    optimalTime: "O(n · n!)",
    optimalSpace: "O(n · n!) for the answer, O(n) besides it",
    growth: { size: "numbers in nums (all different)", time: "n!", space: "n!", sizes: [1, 2, 3, 4, 5, 6], input: (n) => [Array.from({ length: n }, (_, i) => i - 3)] },
    solutions: {
      javascript: `function permuteUnique(nums) {
  const sorted = [...nums].sort((a, b) => a - b);
  const all = [];
  const order = [];
  const used = new Array(sorted.length).fill(false);
  function fill() {
    if (order.length === sorted.length) {
      all.push([...order]);
      return;
    }
    for (let i = 0; i < sorted.length; i++) {
      if (used[i] || (i > 0 && sorted[i] === sorted[i - 1] && !used[i - 1])) continue;
      used[i] = true;
      order.push(sorted[i]);
      fill();
      order.pop();
      used[i] = false;
    }
  }
  fill();
  return all;
}`,
      python: `def permute_unique(nums: list[int]) -> list[list[int]]:
    ordered = sorted(nums)
    found = []
    order = []
    used = [False] * len(ordered)

    def fill() -> None:
        if len(order) == len(ordered):
            found.append(order[:])
            return
        for i, value in enumerate(ordered):
            if used[i] or (i > 0 and value == ordered[i - 1] and not used[i - 1]):
                continue
            used[i] = True
            order.append(value)
            fill()
            order.pop()
            used[i] = False

    fill()
    return found`,
      java: `class Solution {
    private final List<List<Integer>> all = new ArrayList<>();
    private final List<Integer> order = new ArrayList<>();

    public List<List<Integer>> permuteUnique(int[] nums) {
        Arrays.sort(nums);
        fill(nums, new boolean[nums.length]);
        return all;
    }

    private void fill(int[] nums, boolean[] used) {
        if (order.size() == nums.length) {
            all.add(new ArrayList<>(order));
            return;
        }
        for (int i = 0; i < nums.length; i++) {
            if (used[i] || (i > 0 && nums[i] == nums[i - 1] && !used[i - 1])) continue;
            used[i] = true;
            order.add(nums[i]);
            fill(nums, used);
            order.remove(order.size() - 1);
            used[i] = false;
        }
    }
}`,
      cpp: `class Solution {
    vector<vector<int>> all;
    vector<int> order;

    void fill(vector<int>& nums, vector<bool>& used) {
        if (order.size() == nums.size()) {
            all.push_back(order);
            return;
        }
        for (int i = 0; i < (int)nums.size(); i++) {
            if (used[i] || (i > 0 && nums[i] == nums[i - 1] && !used[i - 1])) continue;
            used[i] = true;
            order.push_back(nums[i]);
            fill(nums, used);
            order.pop_back();
            used[i] = false;
        }
    }

public:
    vector<vector<int>> permuteUnique(vector<int>& nums) {
        sort(nums.begin(), nums.end());
        vector<bool> used(nums.size(), false);
        fill(nums, used);
        return all;
    }
};`,
    },
  },
  {
    slug: "palindrome-partitioning",
    title: "Palindrome Partitioning",
    difficulty: "medium",
    topic: "Backtracking",
    statement: "Cut the string `s` into pieces so that every piece reads the same forwards and backwards. Return every way of doing it, each as the list of pieces from left to right. The ways may be listed in any order.",
    constraints: ["1 ≤ s.length ≤ 10", "s holds lowercase English letters"],
    examples: [{ input: "s = \"aab\"", output: "[[\"a\",\"a\",\"b\"],[\"aa\",\"b\"]]", explanation: "`ab` and `aab` are not palindromes, so no other cut works." }],
    signature: { kind: "function", name: "partition", params: [{ name: "s", type: "string" }], returns: "string[][]" },
    match: "any-order",
    tests: [
      { args: ["aab"], expected: [["a", "a", "b"], ["aa", "b"]] },
      { args: ["a"], expected: [["a"]] },
      { args: ["aba"], expected: [["a", "b", "a"], ["aba"]] },
      { args: ["ab"], expected: [["a", "b"]] },
      { args: ["aaa"], expected: [["a", "a", "a"], ["a", "aa"], ["aa", "a"], ["aaa"]] },
      { args: ["abba"], expected: [["a", "b", "b", "a"], ["a", "bb", "a"], ["abba"]] },
      { args: ["abc"], expected: [["a", "b", "c"]] },
      { args: ["efe"], expected: [["e", "f", "e"], ["efe"]] },
    ],
    hints: [
      "Think about the first piece only. Which prefixes of `s` could it be?",
      "For each prefix that is a palindrome, the rest of the string is the same problem again.",
      "Recurse from a start position, keeping the pieces so far; when the start reaches the end, save a copy.",
    ],
    approach:
      "From a start position, try every end and keep the pieces that are palindromes. Recurse on what follows, then remove the piece. Reaching the end of the string means the pieces form one valid cut.",
    optimalTime: "O(n · 2ⁿ)",
    optimalSpace: "O(n · 2ⁿ) for the answer, O(n) besides it",
    growth: { size: "letters in s (all the same)", time: "2^n", space: "2^n", sizes: [2, 3, 4, 5, 6, 7, 8, 9], input: (n) => ["a".repeat(n)] },
    solutions: {
      javascript: `function partition(s) {
  const all = [];
  const pieces = [];
  function isPalindrome(i, j) {
    while (i < j) if (s[i++] !== s[j--]) return false;
    return true;
  }
  function cut(start) {
    if (start === s.length) {
      all.push([...pieces]);
      return;
    }
    for (let end = start; end < s.length; end++) {
      if (!isPalindrome(start, end)) continue;
      pieces.push(s.slice(start, end + 1));
      cut(end + 1);
      pieces.pop();
    }
  }
  cut(0);
  return all;
}`,
      python: `def partition(s: str) -> list[list[str]]:
    found = []
    pieces = []

    def cut(start: int) -> None:
        if start == len(s):
            found.append(pieces[:])
            return
        for end in range(start + 1, len(s) + 1):
            piece = s[start:end]
            if piece != piece[::-1]:
                continue
            pieces.append(piece)
            cut(end)
            pieces.pop()

    cut(0)
    return found`,
      java: `class Solution {
    private final List<List<String>> all = new ArrayList<>();
    private final List<String> pieces = new ArrayList<>();

    public List<List<String>> partition(String s) {
        cut(s, 0);
        return all;
    }

    private void cut(String s, int start) {
        if (start == s.length()) {
            all.add(new ArrayList<>(pieces));
            return;
        }
        for (int end = start; end < s.length(); end++) {
            if (!isPalindrome(s, start, end)) continue;
            pieces.add(s.substring(start, end + 1));
            cut(s, end + 1);
            pieces.remove(pieces.size() - 1);
        }
    }

    private boolean isPalindrome(String s, int i, int j) {
        while (i < j) if (s.charAt(i++) != s.charAt(j--)) return false;
        return true;
    }
}`,
      cpp: `class Solution {
    vector<vector<string>> all;
    vector<string> pieces;

    bool isPalindrome(const string& s, int i, int j) {
        while (i < j) if (s[i++] != s[j--]) return false;
        return true;
    }

    void cut(const string& s, int start) {
        if (start == (int)s.size()) {
            all.push_back(pieces);
            return;
        }
        for (int end = start; end < (int)s.size(); end++) {
            if (!isPalindrome(s, start, end)) continue;
            pieces.push_back(s.substr(start, end - start + 1));
            cut(s, end + 1);
            pieces.pop_back();
        }
    }

public:
    vector<vector<string>> partition(string& s) {
        cut(s, 0);
        return all;
    }
};`,
    },
  },
  {
    slug: "word-search",
    title: "Word Search",
    difficulty: "medium",
    topic: "Backtracking",
    statement: "`board` is a grid of letters. Return `true` if `word` can be spelled by a path that starts at any cell and steps up, down, left or right, using no cell more than once, and `false` otherwise.",
    constraints: ["1 ≤ rows, columns ≤ 6", "1 ≤ word.length ≤ 15", "The board and the word hold English letters; capitals differ from small letters"],
    examples: [{ input: "board = [[\"c\",\"a\"],[\"x\",\"t\"]], word = \"cat\"", output: "true", explanation: "Go from c right to a, then down to t." }],
    signature: { kind: "function", name: "exist", params: [{ name: "board", type: "char[][]" }, { name: "word", type: "string" }], returns: "bool" },
    tests: [
      { args: [[["c", "a"], ["x", "t"]], "cat"], expected: true },
      { args: [[["a"]], "a"], expected: true },
      { args: [[["a", "b"], ["c", "d"]], "ad"], expected: false },
      { args: [[["a"]], "aa"], expected: false },
      { args: [[["a", "b"]], "aba"], expected: false },
      { args: [[["a", "a", "a"], ["a", "a", "a"]], "aaaaaa"], expected: true },
      { args: [[["a", "b", "c"], ["h", "i", "d"], ["g", "f", "e"]], "abcdefghi"], expected: true },
      { args: [[["a", "b", "c", "e"], ["s", "f", "c", "s"], ["a", "d", "e", "e"]], "abcb"], expected: false },
      { args: [[["A", "b"]], "ab"], expected: false },
    ],
    hints: [
      "Try every cell as the first letter. From there, what must the next step look like?",
      "Search from a cell for the rest of the word, going to the four neighbours.",
      "Mark a cell while it is on the current path and restore it when you back out.",
    ],
    approach:
      "Start a depth-first search at every cell, matching one letter of the word per step. A cell on the current path is overwritten with a marker so it cannot be used again, and restored on the way back.",
    optimalTime: "O(m · n · 3ᴸ) for a word of length L",
    optimalSpace: "O(L)",
    growth: {
      size: "letters in word (a 6 × 6 board of one letter)",
      time: "2^n",
      space: "n",
      sizes: [2, 3, 4, 5, 6, 7, 8],
      input: (n) => [Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => "a")), "a".repeat(n - 1) + "b"],
    },
    solutions: {
      javascript: `function exist(board, word) {
  function search(r, c, i) {
    if (r < 0 || c < 0 || r >= board.length || c >= board[0].length || board[r][c] !== word[i]) return false;
    if (i === word.length - 1) return true;
    board[r][c] = "#";
    const found = search(r + 1, c, i + 1) || search(r - 1, c, i + 1) || search(r, c + 1, i + 1) || search(r, c - 1, i + 1);
    board[r][c] = word[i];
    return found;
  }
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[0].length; c++) {
      if (search(r, c, 0)) return true;
    }
  }
  return false;
}`,
      python: `def exist(board: list[list[str]], word: str) -> bool:
    rows, cols = len(board), len(board[0])

    def search(r: int, c: int, i: int) -> bool:
        if r < 0 or c < 0 or r >= rows or c >= cols or board[r][c] != word[i]:
            return False
        if i == len(word) - 1:
            return True
        board[r][c] = "#"
        found = search(r + 1, c, i + 1) or search(r - 1, c, i + 1) or search(r, c + 1, i + 1) or search(r, c - 1, i + 1)
        board[r][c] = word[i]
        return found

    return any(search(r, c, 0) for r in range(rows) for c in range(cols))`,
      java: `class Solution {
    public boolean exist(char[][] board, String word) {
        for (int r = 0; r < board.length; r++) {
            for (int c = 0; c < board[0].length; c++) {
                if (search(board, word, r, c, 0)) return true;
            }
        }
        return false;
    }

    private boolean search(char[][] board, String word, int r, int c, int i) {
        if (r < 0 || c < 0 || r >= board.length || c >= board[0].length || board[r][c] != word.charAt(i)) return false;
        if (i == word.length() - 1) return true;
        board[r][c] = '#';
        boolean found = search(board, word, r + 1, c, i + 1) || search(board, word, r - 1, c, i + 1)
            || search(board, word, r, c + 1, i + 1) || search(board, word, r, c - 1, i + 1);
        board[r][c] = word.charAt(i);
        return found;
    }
}`,
      cpp: `class Solution {
    bool search(vector<vector<char>>& board, const string& word, int r, int c, int i) {
        if (r < 0 || c < 0 || r >= (int)board.size() || c >= (int)board[0].size() || board[r][c] != word[i]) return false;
        if (i == (int)word.size() - 1) return true;
        board[r][c] = '#';
        bool found = search(board, word, r + 1, c, i + 1) || search(board, word, r - 1, c, i + 1)
            || search(board, word, r, c + 1, i + 1) || search(board, word, r, c - 1, i + 1);
        board[r][c] = word[i];
        return found;
    }

public:
    bool exist(vector<vector<char>>& board, string& word) {
        for (int r = 0; r < (int)board.size(); r++) {
            for (int c = 0; c < (int)board[0].size(); c++) {
                if (search(board, word, r, c, 0)) return true;
            }
        }
        return false;
    }
};`,
    },
  },
  {
    slug: "n-queens",
    title: "N-Queens",
    difficulty: "hard",
    topic: "Backtracking",
    statement: "Place `n` queens on an `n × n` board so that no two share a row, a column or a diagonal. Return every such placement as a list of `n` strings, one per row, with `Q` for a queen and `.` for an empty square. The placements may be listed in any order, and there may be none.",
    constraints: ["1 ≤ n ≤ 7"],
    examples: [
      { input: "n = 4", output: "[[\".Q..\",\"...Q\",\"Q...\",\"..Q.\"],[\"..Q.\",\"Q...\",\"...Q\",\".Q..\"]]", explanation: "A board of side 4 has two solutions, mirror images of each other." },
      { input: "n = 1", output: "[[\"Q\"]]", explanation: "" },
    ],
    signature: { kind: "function", name: "solveNQueens", params: [{ name: "n", type: "int" }], returns: "string[][]" },
    match: "any-order",
    tests: [
      { args: [1], expected: [["Q"]] },
      { args: [2], expected: [] },
      { args: [4], expected: [[".Q..", "...Q", "Q...", "..Q."], ["..Q.", "Q...", "...Q", ".Q.."]] },
      { args: [3], expected: [] },
      {
        args: [5],
        expected: [
          ["Q....", "..Q..", "....Q", ".Q...", "...Q."],
          ["Q....", "...Q.", ".Q...", "....Q", "..Q.."],
          [".Q...", "...Q.", "Q....", "..Q..", "....Q"],
          [".Q...", "....Q", "..Q..", "Q....", "...Q."],
          ["..Q..", "Q....", "...Q.", ".Q...", "....Q"],
          ["..Q..", "....Q", ".Q...", "...Q.", "Q...."],
          ["...Q.", "Q....", "..Q..", "....Q", ".Q..."],
          ["...Q.", ".Q...", "....Q", "..Q..", "Q...."],
          ["....Q", ".Q...", "...Q.", "Q....", "..Q.."],
          ["....Q", "..Q..", "Q....", "...Q.", ".Q..."],
        ],
      },
      {
        args: [6],
        expected: [
          [".Q....", "...Q..", ".....Q", "Q.....", "..Q...", "....Q."],
          ["..Q...", ".....Q", ".Q....", "....Q.", "Q.....", "...Q.."],
          ["...Q..", "Q.....", "....Q.", ".Q....", ".....Q", "..Q..."],
          ["....Q.", "..Q...", "Q.....", ".....Q", "...Q..", ".Q...."],
        ],
      },
    ],
    hints: [
      "Each row takes exactly one queen, so decide row by row.",
      "For a square, note which column and which two diagonals it sits on. What stays the same along a diagonal?",
      "Row minus column is fixed on one kind of diagonal and row plus column on the other. Keep sets of those in use.",
    ],
    approach:
      "Place one queen per row, trying each column that is free along with both diagonals. Sets of used columns, row + column and row − column make each check instant. A dead row backs up to the previous one.",
    optimalTime: "O(n!)",
    optimalSpace: "O(n) besides the answer",
    growth: { size: "n, the side of the board", time: "2^n", space: "2^n", sizes: [2, 4, 5, 7, 8], input: (n) => [n] },
    solutions: {
      javascript: `function solveNQueens(n) {
  const all = [];
  const columns = [];
  const used = new Set();
  const rising = new Set();
  const falling = new Set();
  function place(row) {
    if (row === n) {
      all.push(columns.map((c) => ".".repeat(c) + "Q" + ".".repeat(n - c - 1)));
      return;
    }
    for (let c = 0; c < n; c++) {
      if (used.has(c) || rising.has(row + c) || falling.has(row - c)) continue;
      used.add(c);
      rising.add(row + c);
      falling.add(row - c);
      columns.push(c);
      place(row + 1);
      columns.pop();
      used.delete(c);
      rising.delete(row + c);
      falling.delete(row - c);
    }
  }
  place(0);
  return all;
}`,
      python: `def solve_nqueens(n: int) -> list[list[str]]:
    found = []
    columns = []
    used, rising, falling = set(), set(), set()

    def place(row: int) -> None:
        if row == n:
            found.append(["." * c + "Q" + "." * (n - c - 1) for c in columns])
            return
        for c in range(n):
            if c in used or row + c in rising or row - c in falling:
                continue
            used.add(c)
            rising.add(row + c)
            falling.add(row - c)
            columns.append(c)
            place(row + 1)
            columns.pop()
            used.remove(c)
            rising.remove(row + c)
            falling.remove(row - c)

    place(0)
    return found`,
      java: `class Solution {
    private final List<List<String>> all = new ArrayList<>();
    private final List<String> rows = new ArrayList<>();
    private final Set<Integer> used = new HashSet<>();
    private final Set<Integer> rising = new HashSet<>();
    private final Set<Integer> falling = new HashSet<>();

    public List<List<String>> solveNQueens(int n) {
        place(n, 0);
        return all;
    }

    private void place(int n, int row) {
        if (row == n) {
            all.add(new ArrayList<>(rows));
            return;
        }
        for (int c = 0; c < n; c++) {
            if (used.contains(c) || rising.contains(row + c) || falling.contains(row - c)) continue;
            used.add(c);
            rising.add(row + c);
            falling.add(row - c);
            char[] line = new char[n];
            Arrays.fill(line, '.');
            line[c] = 'Q';
            rows.add(new String(line));
            place(n, row + 1);
            rows.remove(rows.size() - 1);
            used.remove(c);
            rising.remove(row + c);
            falling.remove(row - c);
        }
    }
}`,
      cpp: `class Solution {
    vector<vector<string>> all;
    vector<string> rows;
    set<int> used, rising, falling;

    void place(int n, int row) {
        if (row == n) {
            all.push_back(rows);
            return;
        }
        for (int c = 0; c < n; c++) {
            if (used.count(c) || rising.count(row + c) || falling.count(row - c)) continue;
            used.insert(c);
            rising.insert(row + c);
            falling.insert(row - c);
            string line(n, '.');
            line[c] = 'Q';
            rows.push_back(line);
            place(n, row + 1);
            rows.pop_back();
            used.erase(c);
            rising.erase(row + c);
            falling.erase(row - c);
        }
    }

public:
    vector<vector<string>> solveNQueens(int n) {
        place(n, 0);
        return all;
    }
};`,
    },
  },
];
