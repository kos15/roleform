import type { SheetProblem } from "./types";

export const DYNAMIC_PROGRAMMING: SheetProblem[] = [
  {
    slug: "climbing-stairs",
    title: "Climbing Stairs",
    difficulty: "easy",
    topic: "Dynamic programming",
    statement:
      "A staircase has `n` steps. Each move takes you up either 1 step or 2 steps. Return the number of different ways to get from the bottom to the top, where ways differ if the order of moves differs.",
    constraints: ["1 ≤ n ≤ 45"],
    examples: [
      { input: "n = 2", output: "2", explanation: "Two single steps, or one double step." },
      { input: "n = 3", output: "3", explanation: "1+1+1, 1+2 and 2+1." },
    ],
    signature: { kind: "function", name: "climbStairs", params: [{ name: "n", type: "int" }], returns: "int" },
    tests: [
      { args: [2], expected: 2 },
      { args: [3], expected: 3 },
      { args: [5], expected: 8 },
      { args: [1], expected: 1 },
      { args: [4], expected: 5 },
      { args: [10], expected: 89 },
      { args: [45], expected: 1836311903 },
    ],
    hints: [
      "Think about the very last move. Where could you have been just before it?",
      "You arrive at a step from one below or from two below, so its count comes from those two counts.",
      "Build the counts from the bottom up, keeping only the last two.",
    ],
    approach:
      "The ways to reach a step are the ways to reach the step below plus the ways to reach the one two below, because the last move is one or the other. Walking upwards with just those two numbers gives the answer.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "steps", time: "n", space: "1", sizes: [5, 10, 20, 30, 40, 45], input: (n) => [n] },
    solutions: {
      javascript: `function climbStairs(n) {
  let before = 1;
  let ways = 1;
  for (let step = 2; step <= n; step++) {
    const next = before + ways;
    before = ways;
    ways = next;
  }
  return ways;
}`,
      python: `def climb_stairs(n: int) -> int:
    before, ways = 1, 1
    for _ in range(2, n + 1):
        before, ways = ways, before + ways
    return ways`,
      java: `class Solution {
    public int climbStairs(int n) {
        int before = 1, ways = 1;
        for (int step = 2; step <= n; step++) {
            int next = before + ways;
            before = ways;
            ways = next;
        }
        return ways;
    }
}`,
      cpp: `class Solution {
public:
    int climbStairs(int n) {
        int before = 1, ways = 1;
        for (int step = 2; step <= n; step++) {
            int next = before + ways;
            before = ways;
            ways = next;
        }
        return ways;
    }
};`,
    },
  },
  {
    slug: "min-cost-climbing-stairs",
    title: "Min Cost Climbing Stairs",
    difficulty: "easy",
    topic: "Dynamic programming",
    statement:
      "`cost[i]` is the fee you pay when you leave step `i`, after which you climb 1 or 2 steps. You may start on step 0 or step 1 for free. The top is just past the last step. Return the smallest total fee needed to reach the top.",
    constraints: ["2 ≤ cost.length ≤ 1000", "0 ≤ cost[i] ≤ 999"],
    examples: [
      { input: "cost = [10,15,20]", output: "15", explanation: "Start on step 1, pay 15 and climb two steps to the top." },
      { input: "cost = [1,100,1,1]", output: "2", explanation: "Pay for steps 0 and 2 and skip the expensive one." },
    ],
    signature: { kind: "function", name: "minCostClimbingStairs", params: [{ name: "cost", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[10, 15, 20]], expected: 15 },
      { args: [[1, 100, 1, 1]], expected: 2 },
      { args: [[5, 3]], expected: 3 },
      { args: [[0, 0]], expected: 0 },
      { args: [[7, 7, 7, 7]], expected: 14 },
      { args: [[1, 100, 1, 1, 1, 100, 1, 1, 100, 1]], expected: 6 },
      { args: [[0, 2, 2, 1]], expected: 2 },
    ],
    hints: [
      "Ask for the cheapest way to stand on each step, not only the top.",
      "You reach a position from one or two below, and you pay the fee of the step you leave.",
      "The cheapest price of a position is the smaller of those two options. Only the last two prices are needed.",
    ],
    approach:
      "The cheapest way to reach position i is the smaller of reaching i-1 and paying its fee, or reaching i-2 and paying its fee. Positions 0 and 1 are free, and the answer is the price of the position past the end.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "steps", time: "n", space: "1", input: (n, rand) => [Array.from({ length: n }, () => Math.floor(rand() * 1000))] },
    solutions: {
      javascript: `function minCostClimbingStairs(cost) {
  let twoBack = 0;
  let oneBack = 0;
  for (let i = 2; i <= cost.length; i++) {
    const here = Math.min(oneBack + cost[i - 1], twoBack + cost[i - 2]);
    twoBack = oneBack;
    oneBack = here;
  }
  return oneBack;
}`,
      python: `def min_cost_climbing_stairs(cost: list[int]) -> int:
    two_back, one_back = 0, 0
    for i in range(2, len(cost) + 1):
        two_back, one_back = one_back, min(one_back + cost[i - 1], two_back + cost[i - 2])
    return one_back`,
      java: `class Solution {
    public int minCostClimbingStairs(int[] cost) {
        int twoBack = 0, oneBack = 0;
        for (int i = 2; i <= cost.length; i++) {
            int here = Math.min(oneBack + cost[i - 1], twoBack + cost[i - 2]);
            twoBack = oneBack;
            oneBack = here;
        }
        return oneBack;
    }
}`,
      cpp: `class Solution {
public:
    int minCostClimbingStairs(vector<int>& cost) {
        int twoBack = 0, oneBack = 0;
        for (int i = 2; i <= (int)cost.size(); i++) {
            int here = min(oneBack + cost[i - 1], twoBack + cost[i - 2]);
            twoBack = oneBack;
            oneBack = here;
        }
        return oneBack;
    }
};`,
    },
  },
  {
    slug: "house-robber",
    title: "House Robber",
    difficulty: "medium",
    topic: "Dynamic programming",
    statement:
      "Houses stand in a row and `nums[i]` is the money in house `i`. A thief cannot take from two houses that are next to each other. Return the most money the thief can take.",
    constraints: ["1 ≤ nums.length ≤ 1000", "0 ≤ nums[i] ≤ 400"],
    examples: [
      { input: "nums = [1,2,3,1]", output: "4", explanation: "Take houses 0 and 2: 1 + 3." },
      { input: "nums = [2,7,9,3,1]", output: "12", explanation: "Take 2, 9 and 1." },
    ],
    signature: { kind: "function", name: "rob", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[1, 2, 3, 1]], expected: 4 },
      { args: [[2, 7, 9, 3, 1]], expected: 12 },
      { args: [[5]], expected: 5 },
      { args: [[2, 1]], expected: 2 },
      { args: [[0, 0, 0]], expected: 0 },
      { args: [[2, 1, 1, 2]], expected: 4 },
      { args: [[4, 4, 4, 4, 4]], expected: 12 },
    ],
    hints: [
      "For the last house there are only two choices: take it or leave it.",
      "If you take it, the best you can add comes from the houses two or more back.",
      "Walk the row, keeping the best total up to the previous house and up to the one before that.",
    ],
    approach:
      "The best total up to a house is the larger of the best without it, and its money plus the best up to two houses back. Two running numbers are enough.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "houses", time: "n", space: "1", input: (n, rand) => [Array.from({ length: n }, () => Math.floor(rand() * 400))] },
    solutions: {
      javascript: `function rob(nums) {
  let skipped = 0;
  let best = 0;
  for (const money of nums) {
    const next = Math.max(best, skipped + money);
    skipped = best;
    best = next;
  }
  return best;
}`,
      python: `def rob(nums: list[int]) -> int:
    skipped, best = 0, 0
    for money in nums:
        skipped, best = best, max(best, skipped + money)
    return best`,
      java: `class Solution {
    public int rob(int[] nums) {
        int skipped = 0, best = 0;
        for (int money : nums) {
            int next = Math.max(best, skipped + money);
            skipped = best;
            best = next;
        }
        return best;
    }
}`,
      cpp: `class Solution {
public:
    int rob(vector<int>& nums) {
        int skipped = 0, best = 0;
        for (int money : nums) {
            int next = max(best, skipped + money);
            skipped = best;
            best = next;
        }
        return best;
    }
};`,
    },
  },
  {
    slug: "house-robber-ii",
    title: "House Robber II",
    difficulty: "medium",
    topic: "Dynamic programming",
    statement:
      "Houses stand in a circle, so the first and last are neighbours, and `nums[i]` is the money in house `i`. A thief cannot take from two neighbouring houses. Return the most money the thief can take; with a single house, that is its money.",
    constraints: ["1 ≤ nums.length ≤ 1000", "0 ≤ nums[i] ≤ 1000"],
    examples: [
      { input: "nums = [2,3,2]", output: "3", explanation: "The two 2s are neighbours in the circle, so only one of them counts." },
      { input: "nums = [1,2,3,1]", output: "4", explanation: "Take houses 0 and 2." },
    ],
    signature: { kind: "function", name: "rob", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[2, 3, 2]], expected: 3 },
      { args: [[1, 2, 3, 1]], expected: 4 },
      { args: [[1, 2, 3]], expected: 3 },
      { args: [[7]], expected: 7 },
      { args: [[4, 9]], expected: 9 },
      { args: [[200, 3, 140, 20, 10]], expected: 340 },
      { args: [[5, 1, 1, 5]], expected: 6 },
      { args: [[0, 0, 0]], expected: 0 },
    ],
    hints: [
      "The only new rule is that the first and last house cannot both be taken.",
      "So at least one of them is left out. Each case is an ordinary row of houses.",
      "Solve the row without the last house and the row without the first, and keep the larger. Treat one house separately.",
    ],
    approach:
      "Every valid choice leaves out the first house or the last one. Run the straight-row method on each of those two ranges, without copying them, and take the better result.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "houses", time: "n", space: "1", input: (n, rand) => [Array.from({ length: n }, () => Math.floor(rand() * 1000))] },
    solutions: {
      javascript: `function rob(nums) {
  if (nums.length === 1) return nums[0];
  function row(from, to) {
    let skipped = 0;
    let best = 0;
    for (let i = from; i < to; i++) {
      const next = Math.max(best, skipped + nums[i]);
      skipped = best;
      best = next;
    }
    return best;
  }
  return Math.max(row(0, nums.length - 1), row(1, nums.length));
}`,
      python: `def rob(nums: list[int]) -> int:
    if len(nums) == 1:
        return nums[0]

    def row(start: int, end: int) -> int:
        skipped, best = 0, 0
        for i in range(start, end):
            skipped, best = best, max(best, skipped + nums[i])
        return best

    return max(row(0, len(nums) - 1), row(1, len(nums)))`,
      java: `class Solution {
    public int rob(int[] nums) {
        if (nums.length == 1) return nums[0];
        return Math.max(row(nums, 0, nums.length - 1), row(nums, 1, nums.length));
    }

    private int row(int[] nums, int from, int to) {
        int skipped = 0, best = 0;
        for (int i = from; i < to; i++) {
            int next = Math.max(best, skipped + nums[i]);
            skipped = best;
            best = next;
        }
        return best;
    }
}`,
      cpp: `class Solution {
    int row(vector<int>& nums, int from, int to) {
        int skipped = 0, best = 0;
        for (int i = from; i < to; i++) {
            int next = max(best, skipped + nums[i]);
            skipped = best;
            best = next;
        }
        return best;
    }

public:
    int rob(vector<int>& nums) {
        int n = (int)nums.size();
        if (n == 1) return nums[0];
        return max(row(nums, 0, n - 1), row(nums, 1, n));
    }
};`,
    },
  },
  {
    slug: "palindromic-substrings",
    title: "Palindromic Substrings",
    difficulty: "medium",
    topic: "Dynamic programming",
    statement:
      "A palindrome reads the same forwards and backwards. Return how many substrings of `s` are palindromes. Substrings that start or end at different places count separately, even when their letters are equal.",
    constraints: ["1 ≤ s.length ≤ 1000", "s holds lowercase English letters"],
    examples: [
      { input: 's = "abc"', output: "3", explanation: "Only the three single letters." },
      { input: 's = "aaa"', output: "6", explanation: '"a" three times, "aa" twice and "aaa" once.' },
    ],
    signature: { kind: "function", name: "countSubstrings", params: [{ name: "s", type: "string" }], returns: "int" },
    tests: [
      { args: ["abc"], expected: 3 },
      { args: ["aaa"], expected: 6 },
      { args: ["abba"], expected: 6 },
      { args: ["z"], expected: 1 },
      { args: ["racecar"], expected: 10 },
      { args: ["abab"], expected: 6 },
      { args: ["aaaaaa"], expected: 21 },
    ],
    hints: [
      "Every palindrome has a middle. How many possible middles does a string have?",
      "A middle is a letter, or the gap between two letters.",
      "From each middle, step outwards while the two ends match, counting one palindrome per step.",
    ],
    approach:
      "Grow outwards from each of the 2n-1 middles. Every successful step is exactly one palindromic substring, so the steps add up to the answer with no table at all.",
    optimalTime: "O(n²)",
    optimalSpace: "O(1)",
    growth: { size: "letters in s", time: "n^2", space: "1", input: (n) => ["a".repeat(n)] },
    solutions: {
      javascript: `function countSubstrings(s) {
  let count = 0;
  for (let middle = 0; middle < 2 * s.length - 1; middle++) {
    let left = Math.floor(middle / 2);
    let right = left + (middle % 2);
    while (left >= 0 && right < s.length && s[left] === s[right]) {
      count++;
      left--;
      right++;
    }
  }
  return count;
}`,
      python: `def count_substrings(s: str) -> int:
    count = 0
    for middle in range(2 * len(s) - 1):
        left = middle // 2
        right = left + middle % 2
        while left >= 0 and right < len(s) and s[left] == s[right]:
            count += 1
            left -= 1
            right += 1
    return count`,
      java: `class Solution {
    public int countSubstrings(String s) {
        int count = 0;
        for (int middle = 0; middle < 2 * s.length() - 1; middle++) {
            int left = middle / 2;
            int right = left + middle % 2;
            while (left >= 0 && right < s.length() && s.charAt(left) == s.charAt(right)) {
                count++;
                left--;
                right++;
            }
        }
        return count;
    }
}`,
      cpp: `class Solution {
public:
    int countSubstrings(string& s) {
        int count = 0, n = (int)s.size();
        for (int middle = 0; middle < 2 * n - 1; middle++) {
            int left = middle / 2;
            int right = left + middle % 2;
            while (left >= 0 && right < n && s[left] == s[right]) {
                count++;
                left--;
                right++;
            }
        }
        return count;
    }
};`,
    },
  },
  {
    slug: "longest-palindromic-substring",
    title: "Longest Palindromic Substring",
    difficulty: "medium",
    topic: "Dynamic programming",
    statement:
      "A palindrome reads the same forwards and backwards. Return the longest substring of `s` that is a palindrome. When several share the greatest length, any one of them is accepted.",
    constraints: ["1 ≤ s.length ≤ 1000", "s holds letters and digits"],
    examples: [
      { input: 's = "babad"', output: '"bab"', explanation: '"aba" is just as long and is also accepted.' },
      { input: 's = "cbbd"', output: '"bb"', explanation: "" },
    ],
    signature: { kind: "function", name: "longestPalindrome", params: [{ name: "s", type: "string" }], returns: "string" },
    match: "palindrome",
    tests: [
      { args: ["babad"], expected: "bab" },
      { args: ["cbbd"], expected: "bb" },
      { args: ["a"], expected: "a" },
      { args: ["abcd"], expected: "a" },
      { args: ["qwracecarty"], expected: "racecar" },
      { args: ["zzzzz"], expected: "zzzzz" },
      { args: ["abacdfgdcaba"], expected: "aba" },
      { args: ["12321x"], expected: "12321" },
    ],
    hints: [
      "Every palindrome is built around a middle.",
      "There are two kinds of middle: on a letter and between two letters.",
      "Expand from every middle while the ends match, and remember the start and length of the longest you reach.",
    ],
    approach:
      "Try all 2n-1 middles and expand each as far as the two ends agree. Keep only the start and length of the best one, and cut the substring out once at the end.",
    optimalTime: "O(n²)",
    optimalSpace: "O(1) besides the answer",
    growth: { size: "letters in s", time: "n^2", space: "n", input: (n) => ["a".repeat(n)] },
    solutions: {
      javascript: `function longestPalindrome(s) {
  let start = 0;
  let length = 0;
  for (let middle = 0; middle < 2 * s.length - 1; middle++) {
    let left = Math.floor(middle / 2);
    let right = left + (middle % 2);
    while (left >= 0 && right < s.length && s[left] === s[right]) {
      left--;
      right++;
    }
    if (right - left - 1 > length) {
      start = left + 1;
      length = right - left - 1;
    }
  }
  return s.slice(start, start + length);
}`,
      python: `def longest_palindrome(s: str) -> str:
    start, length = 0, 0
    for middle in range(2 * len(s) - 1):
        left = middle // 2
        right = left + middle % 2
        while left >= 0 and right < len(s) and s[left] == s[right]:
            left -= 1
            right += 1
        if right - left - 1 > length:
            start, length = left + 1, right - left - 1
    return s[start:start + length]`,
      java: `class Solution {
    public String longestPalindrome(String s) {
        int start = 0, length = 0;
        for (int middle = 0; middle < 2 * s.length() - 1; middle++) {
            int left = middle / 2;
            int right = left + middle % 2;
            while (left >= 0 && right < s.length() && s.charAt(left) == s.charAt(right)) {
                left--;
                right++;
            }
            if (right - left - 1 > length) {
                start = left + 1;
                length = right - left - 1;
            }
        }
        return s.substring(start, start + length);
    }
}`,
      cpp: `class Solution {
public:
    string longestPalindrome(string& s) {
        int start = 0, length = 0, n = (int)s.size();
        for (int middle = 0; middle < 2 * n - 1; middle++) {
            int left = middle / 2;
            int right = left + middle % 2;
            while (left >= 0 && right < n && s[left] == s[right]) {
                left--;
                right++;
            }
            if (right - left - 1 > length) {
                start = left + 1;
                length = right - left - 1;
            }
        }
        return s.substr(start, length);
    }
};`,
    },
  },
  {
    slug: "decode-ways",
    title: "Decode Ways",
    difficulty: "medium",
    topic: "Dynamic programming",
    statement:
      "Letters were written as numbers, `A` as `1` up to `Z` as `26`, and joined into the digit string `s` with no separators. Return how many letter strings could have produced `s`. A number never starts with `0`, so the answer is 0 when `s` cannot be read at all.",
    constraints: ["1 ≤ s.length ≤ 300", "s holds digits only", "The answer fits in a 32-bit integer"],
    examples: [
      { input: 's = "12"', output: "2", explanation: '"AB" (1, 2) or "L" (12).' },
      { input: 's = "06"', output: "0", explanation: "No letter is written with a leading zero." },
    ],
    signature: { kind: "function", name: "numDecodings", params: [{ name: "s", type: "string" }], returns: "int" },
    tests: [
      { args: ["12"], expected: 2 },
      { args: ["226"], expected: 3 },
      { args: ["06"], expected: 0 },
      { args: ["7"], expected: 1 },
      { args: ["10"], expected: 1 },
      { args: ["100"], expected: 0 },
      { args: ["27"], expected: 1 },
      { args: ["2101"], expected: 1 },
      { args: ["11111"], expected: 8 },
    ],
    hints: [
      "The last letter used either the last digit or the last two digits.",
      "A single digit works if it is not 0. A pair works if it lies between 10 and 26.",
      "Count the ways for each prefix from the counts of the two shorter prefixes, keeping only those two.",
    ],
    approach:
      "The count for a prefix adds the count one digit shorter, if the last digit is a letter, to the count two digits shorter, if the last two form one. Zeros simply switch off the first of these.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "digits in s", time: "n", space: "1", input: (n) => ["10".repeat(n).slice(0, n)] },
    solutions: {
      javascript: `function numDecodings(s) {
  let twoBack = 0;
  let ways = 1;
  for (let i = 0; i < s.length; i++) {
    let next = s[i] !== "0" ? ways : 0;
    if (i > 0 && (s[i - 1] === "1" || (s[i - 1] === "2" && s[i] <= "6"))) next += twoBack;
    twoBack = ways;
    ways = next;
  }
  return ways;
}`,
      python: `def num_decodings(s: str) -> int:
    two_back, ways = 0, 1
    for i in range(len(s)):
        total = ways if s[i] != "0" else 0
        if i > 0 and (s[i - 1] == "1" or (s[i - 1] == "2" and s[i] <= "6")):
            total += two_back
        two_back, ways = ways, total
    return ways`,
      java: `class Solution {
    public int numDecodings(String s) {
        int twoBack = 0, ways = 1;
        for (int i = 0; i < s.length(); i++) {
            int next = s.charAt(i) != '0' ? ways : 0;
            if (i > 0 && (s.charAt(i - 1) == '1' || (s.charAt(i - 1) == '2' && s.charAt(i) <= '6'))) next += twoBack;
            twoBack = ways;
            ways = next;
        }
        return ways;
    }
}`,
      cpp: `class Solution {
public:
    int numDecodings(string& s) {
        int twoBack = 0, ways = 1;
        for (int i = 0; i < (int)s.size(); i++) {
            int next = s[i] != '0' ? ways : 0;
            if (i > 0 && (s[i - 1] == '1' || (s[i - 1] == '2' && s[i] <= '6'))) next += twoBack;
            twoBack = ways;
            ways = next;
        }
        return ways;
    }
};`,
    },
  },
  {
    slug: "maximum-subarray",
    title: "Maximum Subarray",
    difficulty: "easy",
    topic: "Dynamic programming",
    statement:
      "A subarray is a run of one or more neighbouring items. Return the largest sum that any subarray of `nums` has. It must hold at least one item, so the answer can be negative.",
    constraints: ["1 ≤ nums.length ≤ 10⁵", "-10⁴ ≤ nums[i] ≤ 10⁴"],
    examples: [
      { input: "nums = [-2,1,-3,4,-1,2,1,-5,4]", output: "6", explanation: "The run [4,-1,2,1] sums to 6." },
      { input: "nums = [-3,-1,-2]", output: "-1", explanation: "The best run is the single item -1." },
    ],
    signature: { kind: "function", name: "maxSubArray", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[-2, 1, -3, 4, -1, 2, 1, -5, 4]], expected: 6 },
      { args: [[5, 4, -1, 7, 8]], expected: 23 },
      { args: [[-3, -1, -2]], expected: -1 },
      { args: [[1]], expected: 1 },
      { args: [[-7]], expected: -7 },
      { args: [[0, 0, 0]], expected: 0 },
      { args: [[8, -20, 3, 4]], expected: 8 },
      { args: [[2, -1, 2]], expected: 3 },
    ],
    hints: [
      "Ask for the best run that ends at each position.",
      "Such a run either continues the best run ending just before, or starts fresh here.",
      "Carry the running sum, restart when it would only drag the new item down, and remember the largest value seen.",
    ],
    approach:
      "The best sum ending at an item is the item alone or the item added to the best sum ending before it, whichever is larger. The answer is the largest of these along the way.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "n", space: "1", input: (n, rand) => [Array.from({ length: n }, () => Math.floor(rand() * 201) - 100)] },
    solutions: {
      javascript: `function maxSubArray(nums) {
  let ending = nums[0];
  let best = nums[0];
  for (let i = 1; i < nums.length; i++) {
    ending = Math.max(nums[i], ending + nums[i]);
    best = Math.max(best, ending);
  }
  return best;
}`,
      python: `def max_sub_array(nums: list[int]) -> int:
    ending = best = nums[0]
    for i in range(1, len(nums)):
        ending = max(nums[i], ending + nums[i])
        best = max(best, ending)
    return best`,
      java: `class Solution {
    public int maxSubArray(int[] nums) {
        int ending = nums[0], best = nums[0];
        for (int i = 1; i < nums.length; i++) {
            ending = Math.max(nums[i], ending + nums[i]);
            best = Math.max(best, ending);
        }
        return best;
    }
}`,
      cpp: `class Solution {
public:
    int maxSubArray(vector<int>& nums) {
        int ending = nums[0], best = nums[0];
        for (int i = 1; i < (int)nums.size(); i++) {
            ending = max(nums[i], ending + nums[i]);
            best = max(best, ending);
        }
        return best;
    }
};`,
    },
  },
  {
    slug: "maximum-product-subarray",
    title: "Maximum Product Subarray",
    difficulty: "medium",
    topic: "Dynamic programming",
    statement:
      "A subarray is a run of one or more neighbouring items. Return the largest product that any subarray of `nums` has. It must hold at least one item, so the answer can be negative.",
    constraints: ["1 ≤ nums.length ≤ 2 × 10⁴", "-10 ≤ nums[i] ≤ 10", "The product of every subarray fits in a 32-bit integer"],
    examples: [
      { input: "nums = [2,3,-2,4]", output: "6", explanation: "The run [2,3] has the largest product." },
      { input: "nums = [-2,3,-4]", output: "24", explanation: "The two negatives cancel out." },
    ],
    signature: { kind: "function", name: "maxProduct", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[2, 3, -2, 4]], expected: 6 },
      { args: [[-2, 0, -1]], expected: 0 },
      { args: [[-2, 3, -4]], expected: 24 },
      { args: [[-5]], expected: -5 },
      { args: [[0, 2]], expected: 2 },
      { args: [[-1, -2, -3]], expected: 6 },
      { args: [[2, -5, -2, -4, 3]], expected: 24 },
      { args: [[3, -1, 4]], expected: 4 },
    ],
    hints: [
      "A very negative product is not useless. What could turn it into the best one?",
      "Track both the largest and the smallest product of a run ending at each item.",
      "Each new pair comes from the item alone, or the item times the previous largest or smallest.",
    ],
    approach:
      "Multiplying by a negative number swaps large and small, so keep both extremes for runs ending here. A zero resets them on its own, because the item by itself is always one of the choices.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => (i % 3 === 0 ? -1 : 1))] },
    solutions: {
      javascript: `function maxProduct(nums) {
  let high = nums[0];
  let low = nums[0];
  let best = nums[0];
  for (let i = 1; i < nums.length; i++) {
    const a = high * nums[i];
    const b = low * nums[i];
    high = Math.max(nums[i], a, b);
    low = Math.min(nums[i], a, b);
    best = Math.max(best, high);
  }
  return best;
}`,
      python: `def max_product(nums: list[int]) -> int:
    high = low = best = nums[0]
    for i in range(1, len(nums)):
        a, b = high * nums[i], low * nums[i]
        high = max(nums[i], a, b)
        low = min(nums[i], a, b)
        best = max(best, high)
    return best`,
      java: `class Solution {
    public int maxProduct(int[] nums) {
        int high = nums[0], low = nums[0], best = nums[0];
        for (int i = 1; i < nums.length; i++) {
            int a = high * nums[i], b = low * nums[i];
            high = Math.max(nums[i], Math.max(a, b));
            low = Math.min(nums[i], Math.min(a, b));
            best = Math.max(best, high);
        }
        return best;
    }
}`,
      cpp: `class Solution {
public:
    int maxProduct(vector<int>& nums) {
        int high = nums[0], low = nums[0], best = nums[0];
        for (int i = 1; i < (int)nums.size(); i++) {
            int a = high * nums[i], b = low * nums[i];
            high = max({nums[i], a, b});
            low = min({nums[i], a, b});
            best = max(best, high);
        }
        return best;
    }
};`,
    },
  },
  {
    slug: "word-break",
    title: "Word Break",
    difficulty: "medium",
    topic: "Dynamic programming",
    statement:
      "`wordDict` is a list of words. Return `true` if `s` can be cut into pieces that are all words from the list, with no letter left over, and `false` otherwise. A word may be used any number of times.",
    constraints: ["1 ≤ s.length ≤ 300", "1 ≤ wordDict.length ≤ 1000", "1 ≤ wordDict[i].length ≤ 20", "All words are different; letters are lowercase English"],
    examples: [
      { input: 's = "applepie", wordDict = ["apple","pie"]', output: "true", explanation: '"apple" followed by "pie".' },
      { input: 's = "catsandog", wordDict = ["cats","dog","sand","and","cat"]', output: "false", explanation: "Every way of cutting leaves letters that are not a word." },
    ],
    signature: { kind: "function", name: "wordBreak", params: [{ name: "s", type: "string" }, { name: "wordDict", type: "string[]" }], returns: "bool" },
    tests: [
      { args: ["applepie", ["apple", "pie"]], expected: true },
      { args: ["catsandog", ["cats", "dog", "sand", "and", "cat"]], expected: false },
      { args: ["a", ["a"]], expected: true },
      { args: ["a", ["b"]], expected: false },
      { args: ["aaaaaaa", ["aaaa", "aaa"]], expected: true },
      { args: ["cars", ["car", "ca", "rs"]], expected: true },
      { args: ["aaaaab", ["a", "aa"]], expected: false },
      { args: ["goalspecial", ["go", "goal", "goals", "special"]], expected: true },
    ],
    hints: [
      "Taking the longest word that fits can lead to a dead end. You need to remember which cuts are possible.",
      "A prefix can be built if some word ends it and the part before that word can also be built.",
      "Keep one true or false per prefix length, starting with true for the empty prefix, and fill it from left to right.",
    ],
    approach:
      "Mark each prefix length as buildable or not. A length is buildable when some word matches the letters just before it and the length where that word starts is already marked. The answer is the mark for the whole string.",
    optimalTime: "O(n · m · L) for m words of length up to L",
    optimalSpace: "O(n)",
    growth: { size: "letters in s (three short words)", time: "n", space: "n", input: (n) => ["a".repeat(n - 1) + "b", ["a", "aa", "aaa"]] },
    solutions: {
      javascript: `function wordBreak(s, wordDict) {
  const built = new Array(s.length + 1).fill(false);
  built[0] = true;
  for (let end = 1; end <= s.length; end++) {
    for (const word of wordDict) {
      const start = end - word.length;
      if (start >= 0 && built[start] && s.startsWith(word, start)) {
        built[end] = true;
        break;
      }
    }
  }
  return built[s.length];
}`,
      python: `def word_break(s: str, word_dict: list[str]) -> bool:
    built = [True] + [False] * len(s)
    for end in range(1, len(s) + 1):
        for word in word_dict:
            start = end - len(word)
            if start >= 0 and built[start] and s.startswith(word, start):
                built[end] = True
                break
    return built[len(s)]`,
      java: `class Solution {
    public boolean wordBreak(String s, String[] wordDict) {
        boolean[] built = new boolean[s.length() + 1];
        built[0] = true;
        for (int end = 1; end <= s.length(); end++) {
            for (String word : wordDict) {
                int start = end - word.length();
                if (start >= 0 && built[start] && s.startsWith(word, start)) {
                    built[end] = true;
                    break;
                }
            }
        }
        return built[s.length()];
    }
}`,
      cpp: `class Solution {
public:
    bool wordBreak(string& s, vector<string>& wordDict) {
        int n = (int)s.size();
        vector<bool> built(n + 1, false);
        built[0] = true;
        for (int end = 1; end <= n; end++) {
            for (const string& word : wordDict) {
                int start = end - (int)word.size();
                if (start >= 0 && built[start] && s.compare(start, word.size(), word) == 0) {
                    built[end] = true;
                    break;
                }
            }
        }
        return built[n];
    }
};`,
    },
  },
  {
    slug: "longest-increasing-subsequence",
    title: "Longest Increasing Subsequence",
    difficulty: "medium",
    topic: "Dynamic programming",
    statement:
      "A subsequence keeps some items of `nums` in their original order, not necessarily side by side. Return the length of the longest subsequence in which every item is strictly larger than the one before it.",
    constraints: ["1 ≤ nums.length ≤ 2500", "-10⁴ ≤ nums[i] ≤ 10⁴"],
    examples: [
      { input: "nums = [10,9,2,5,3,7,101,18]", output: "4", explanation: "One such subsequence is [2,3,7,101]." },
      { input: "nums = [7,7,7,7]", output: "1", explanation: "Equal values do not count as increasing." },
    ],
    signature: { kind: "function", name: "lengthOfLIS", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[10, 9, 2, 5, 3, 7, 101, 18]], expected: 4 },
      { args: [[0, 1, 0, 3, 2, 3]], expected: 4 },
      { args: [[7, 7, 7, 7]], expected: 1 },
      { args: [[1]], expected: 1 },
      { args: [[5, 4, 3, 2, 1]], expected: 1 },
      { args: [[1, 2, 3, 4]], expected: 4 },
      { args: [[-3, -1, -2, 0]], expected: 3 },
      { args: [[4, 10, 4, 3, 8, 9]], expected: 3 },
    ],
    hints: [
      "Among increasing subsequences of the same length, which one is easiest to extend?",
      "For every length, remember only the smallest value such a subsequence can end with. Those values are in increasing order.",
      "For each new number, binary search for the first remembered end that is not smaller. Replace it, or append if there is none.",
    ],
    approach:
      "Keep `tails`, where entry i is the smallest possible last value of an increasing subsequence of length i+1. It stays sorted, so each number finds its place by binary search. The length of `tails` is the answer.",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n)",
    growth: { size: "items in nums", time: "n log n", space: "n", input: (n) => [Array.from({ length: n }, (_, i) => i)] },
    solutions: {
      javascript: `function lengthOfLIS(nums) {
  const tails = [];
  for (const num of nums) {
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (tails[middle] < num) low = middle + 1;
      else high = middle;
    }
    tails[low] = num;
  }
  return tails.length;
}`,
      python: `def length_of_lis(nums: list[int]) -> int:
    tails = []
    for num in nums:
        low, high = 0, len(tails)
        while low < high:
            middle = (low + high) // 2
            if tails[middle] < num:
                low = middle + 1
            else:
                high = middle
        if low == len(tails):
            tails.append(num)
        else:
            tails[low] = num
    return len(tails)`,
      java: `class Solution {
    public int lengthOfLIS(int[] nums) {
        int[] tails = new int[nums.length];
        int size = 0;
        for (int num : nums) {
            int low = 0, high = size;
            while (low < high) {
                int middle = (low + high) / 2;
                if (tails[middle] < num) low = middle + 1;
                else high = middle;
            }
            tails[low] = num;
            if (low == size) size++;
        }
        return size;
    }
}`,
      cpp: `class Solution {
public:
    int lengthOfLIS(vector<int>& nums) {
        vector<int> tails;
        for (int num : nums) {
            auto place = lower_bound(tails.begin(), tails.end(), num);
            if (place == tails.end()) tails.push_back(num);
            else *place = num;
        }
        return (int)tails.size();
    }
};`,
    },
  },
  {
    slug: "partition-equal-subset-sum",
    title: "Partition Equal Subset Sum",
    difficulty: "medium",
    topic: "Dynamic programming",
    statement:
      "`nums` holds positive integers. Return `true` if they can be split into two groups with equal sums, every item going into exactly one group, and `false` otherwise.",
    constraints: ["1 ≤ nums.length ≤ 300", "1 ≤ nums[i] ≤ 100"],
    examples: [
      { input: "nums = [1,5,11,5]", output: "true", explanation: "[11] and [1,5,5] both sum to 11." },
      { input: "nums = [1,2,3,5]", output: "false", explanation: "The total is 11, which is odd." },
    ],
    signature: { kind: "function", name: "canPartition", params: [{ name: "nums", type: "int[]" }], returns: "bool" },
    tests: [
      { args: [[1, 5, 11, 5]], expected: true },
      { args: [[1, 2, 3, 5]], expected: false },
      { args: [[2, 2]], expected: true },
      { args: [[1]], expected: false },
      { args: [[2, 2, 2]], expected: false },
      { args: [[1, 2, 5]], expected: false },
      { args: [[3, 3, 3, 4, 5]], expected: true },
      { args: [[100, 1, 1, 1]], expected: false },
    ],
    hints: [
      "If the two groups are equal, what must each of them add up to?",
      "So the question is whether some of the items add up to half the total.",
      "Keep a true or false for every sum up to half. Add the items one at a time, going through the sums from large to small so an item is used once.",
    ],
    approach:
      "An odd total can never be split. Otherwise track which sums up to half the total can be made; each item turns sum s into s plus the item. Updating from high to low stops an item from being counted twice.",
    optimalTime: "O(n · sum)",
    optimalSpace: "O(sum)",
    growth: { size: "items in nums (all of them 2)", time: "n^2", space: "n", input: (n) => [new Array(n).fill(2)] },
    solutions: {
      javascript: `function canPartition(nums) {
  let total = 0;
  for (const num of nums) total += num;
  if (total % 2 === 1) return false;
  const half = total / 2;
  const reach = new Array(half + 1).fill(false);
  reach[0] = true;
  for (const num of nums) {
    for (let sum = half; sum >= num; sum--) {
      if (reach[sum - num]) reach[sum] = true;
    }
  }
  return reach[half];
}`,
      python: `def can_partition(nums: list[int]) -> bool:
    total = sum(nums)
    if total % 2 == 1:
        return False
    half = total // 2
    reach = [True] + [False] * half
    for num in nums:
        for part in range(half, num - 1, -1):
            if reach[part - num]:
                reach[part] = True
    return reach[half]`,
      java: `class Solution {
    public boolean canPartition(int[] nums) {
        int total = 0;
        for (int num : nums) total += num;
        if (total % 2 == 1) return false;
        int half = total / 2;
        boolean[] reach = new boolean[half + 1];
        reach[0] = true;
        for (int num : nums) {
            for (int sum = half; sum >= num; sum--) {
                if (reach[sum - num]) reach[sum] = true;
            }
        }
        return reach[half];
    }
}`,
      cpp: `class Solution {
public:
    bool canPartition(vector<int>& nums) {
        int total = 0;
        for (int num : nums) total += num;
        if (total % 2 == 1) return false;
        int half = total / 2;
        vector<bool> reach(half + 1, false);
        reach[0] = true;
        for (int num : nums) {
            for (int sum = half; sum >= num; sum--) {
                if (reach[sum - num]) reach[sum] = true;
            }
        }
        return reach[half];
    }
};`,
    },
  },
  {
    slug: "coin-change-ii",
    title: "Coin Change II",
    difficulty: "medium",
    topic: "Dynamic programming",
    statement:
      "You have unlimited coins of each value in `coins`. Return how many different combinations of coins add up to `amount`. Order does not matter, so 1+2 and 2+1 are one combination. An amount of 0 has one combination, the empty one.",
    constraints: ["0 ≤ amount ≤ 5000", "1 ≤ coins.length ≤ 300", "1 ≤ coins[i] ≤ 5000, all different", "The count for every amount up to `amount` fits in a 32-bit integer"],
    examples: [
      { input: "amount = 5, coins = [1,2,5]", output: "4", explanation: "5, 2+2+1, 2+1+1+1 and five 1s." },
      { input: "amount = 3, coins = [2]", output: "0", explanation: "An odd amount cannot be made from 2s." },
    ],
    signature: { kind: "function", name: "change", params: [{ name: "amount", type: "int" }, { name: "coins", type: "int[]" }], returns: "int" },
    tests: [
      { args: [5, [1, 2, 5]], expected: 4 },
      { args: [3, [2]], expected: 0 },
      { args: [10, [10]], expected: 1 },
      { args: [0, [7]], expected: 1 },
      { args: [4, [1, 2, 3]], expected: 4 },
      { args: [7, [3, 2]], expected: 1 },
      { args: [3, [5, 10]], expected: 0 },
      { args: [100, [1, 5, 10, 25]], expected: 242 },
    ],
    hints: [
      "Counting orders twice is the trap. How can you fix the order in which coin values are considered?",
      "Count the combinations using the first coin only, then allow the second, and so on.",
      "Keep one count per amount. For each coin, walk the amounts upwards and add the count found one coin value lower.",
    ],
    approach:
      "Take the coin values one at a time. After a coin is processed, each entry counts the combinations built from the coins seen so far, so every combination is counted once. Walking the amounts upwards allows a coin to repeat.",
    optimalTime: "O(amount · coins)",
    optimalSpace: "O(amount)",
    growth: { size: "amount (three coins)", time: "n", space: "n", input: (n) => [n, [1, 2, 5]] },
    solutions: {
      javascript: `function change(amount, coins) {
  const ways = new Array(amount + 1).fill(0);
  ways[0] = 1;
  for (const coin of coins) {
    for (let sum = coin; sum <= amount; sum++) ways[sum] += ways[sum - coin];
  }
  return ways[amount];
}`,
      python: `def change(amount: int, coins: list[int]) -> int:
    ways = [1] + [0] * amount
    for coin in coins:
        for total in range(coin, amount + 1):
            ways[total] += ways[total - coin]
    return ways[amount]`,
      java: `class Solution {
    public int change(int amount, int[] coins) {
        int[] ways = new int[amount + 1];
        ways[0] = 1;
        for (int coin : coins) {
            for (int sum = coin; sum <= amount; sum++) ways[sum] += ways[sum - coin];
        }
        return ways[amount];
    }
}`,
      cpp: `class Solution {
public:
    int change(int amount, vector<int>& coins) {
        vector<int> ways(amount + 1, 0);
        ways[0] = 1;
        for (int coin : coins) {
            for (int sum = coin; sum <= amount; sum++) ways[sum] += ways[sum - coin];
        }
        return ways[amount];
    }
};`,
    },
  },
  {
    slug: "unique-paths",
    title: "Unique Paths",
    difficulty: "medium",
    topic: "Dynamic programming",
    statement:
      "A robot starts in the top left cell of a grid with `m` rows and `n` columns and wants to reach the bottom right cell. Each move goes one cell right or one cell down. Return the number of different paths.",
    constraints: ["1 ≤ m, n ≤ 100", "The answer is at most 2 × 10⁹"],
    examples: [
      { input: "m = 3, n = 2", output: "3", explanation: "The single right move can come first, second or third." },
      { input: "m = 3, n = 7", output: "28", explanation: "" },
    ],
    signature: { kind: "function", name: "uniquePaths", params: [{ name: "m", type: "int" }, { name: "n", type: "int" }], returns: "int" },
    tests: [
      { args: [3, 2], expected: 3 },
      { args: [3, 7], expected: 28 },
      { args: [1, 1], expected: 1 },
      { args: [1, 10], expected: 1 },
      { args: [7, 3], expected: 28 },
      { args: [3, 3], expected: 6 },
      { args: [10, 10], expected: 48620 },
      { args: [16, 16], expected: 155117520 },
    ],
    hints: [
      "Which cells can you come from to reach a given cell?",
      "Paths into a cell are the paths into the cell above plus the paths into the cell on its left.",
      "Fill the grid row by row. One row of counts is enough, updated from left to right.",
    ],
    approach:
      "Every cell in the first row and column has one path. Any other cell adds the counts from above and from the left. A single row holds both, since the old entry is the one above and the new entry before it is the one on the left.",
    optimalTime: "O(m · n)",
    optimalSpace: "O(n)",
    growth: { size: "rows (the grid is n × n)", time: "n^2", space: "n", sizes: [2, 4, 6, 8, 12, 16], input: (n) => [n, n] },
    solutions: {
      javascript: `function uniquePaths(m, n) {
  const row = new Array(n).fill(1);
  for (let r = 1; r < m; r++) {
    for (let c = 1; c < n; c++) row[c] += row[c - 1];
  }
  return row[n - 1];
}`,
      python: `def unique_paths(m: int, n: int) -> int:
    row = [1] * n
    for _ in range(1, m):
        for c in range(1, n):
            row[c] += row[c - 1]
    return row[n - 1]`,
      java: `class Solution {
    public int uniquePaths(int m, int n) {
        int[] row = new int[n];
        Arrays.fill(row, 1);
        for (int r = 1; r < m; r++) {
            for (int c = 1; c < n; c++) row[c] += row[c - 1];
        }
        return row[n - 1];
    }
}`,
      cpp: `class Solution {
public:
    int uniquePaths(int m, int n) {
        vector<int> row(n, 1);
        for (int r = 1; r < m; r++) {
            for (int c = 1; c < n; c++) row[c] += row[c - 1];
        }
        return row[n - 1];
    }
};`,
    },
  },
  {
    slug: "jump-game",
    title: "Jump Game",
    difficulty: "medium",
    topic: "Dynamic programming",
    statement:
      "You stand on the first item of `nums`. From position `i` you may jump forward by any distance from 0 up to `nums[i]`. Return `true` if you can reach the last position, and `false` otherwise.",
    constraints: ["1 ≤ nums.length ≤ 10⁴", "0 ≤ nums[i] ≤ 10⁵"],
    examples: [
      { input: "nums = [2,3,1,1,4]", output: "true", explanation: "Jump to position 1, then 3 steps to the end." },
      { input: "nums = [3,2,1,0,4]", output: "false", explanation: "Every route ends on the 0 at position 3." },
    ],
    signature: { kind: "function", name: "canJump", params: [{ name: "nums", type: "int[]" }], returns: "bool" },
    tests: [
      { args: [[2, 3, 1, 1, 4]], expected: true },
      { args: [[3, 2, 1, 0, 4]], expected: false },
      { args: [[0]], expected: true },
      { args: [[0, 1]], expected: false },
      { args: [[1, 0]], expected: true },
      { args: [[2, 0, 0]], expected: true },
      { args: [[1, 1, 0, 1]], expected: false },
      { args: [[5, 0, 0, 0]], expected: true },
    ],
    hints: [
      "You do not need to choose the jumps. Which positions can be reached at all?",
      "The reachable positions always form an unbroken stretch from the start.",
      "Walk forward keeping the furthest position reachable so far. If you arrive at an index beyond it, you are stuck.",
    ],
    approach:
      "Track the furthest reachable position while scanning. Each reachable index can push it forward by its value. If the scan meets an index past that reach, the end cannot be reached.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "n", space: "1", input: (n) => [new Array(n).fill(1)] },
    solutions: {
      javascript: `function canJump(nums) {
  let reach = 0;
  for (let i = 0; i < nums.length; i++) {
    if (i > reach) return false;
    reach = Math.max(reach, i + nums[i]);
  }
  return true;
}`,
      python: `def can_jump(nums: list[int]) -> bool:
    reach = 0
    for i in range(len(nums)):
        if i > reach:
            return False
        reach = max(reach, i + nums[i])
    return True`,
      java: `class Solution {
    public boolean canJump(int[] nums) {
        int reach = 0;
        for (int i = 0; i < nums.length; i++) {
            if (i > reach) return false;
            reach = Math.max(reach, i + nums[i]);
        }
        return true;
    }
}`,
      cpp: `class Solution {
public:
    bool canJump(vector<int>& nums) {
        int reach = 0;
        for (int i = 0; i < (int)nums.size(); i++) {
            if (i > reach) return false;
            reach = max(reach, i + nums[i]);
        }
        return true;
    }
};`,
    },
  },
  {
    slug: "jump-game-ii",
    title: "Jump Game II",
    difficulty: "medium",
    topic: "Dynamic programming",
    statement:
      "You stand on the first item of `nums`. From position `i` you may jump forward by any distance up to `nums[i]`. Return the fewest jumps needed to reach the last position. The tests always allow you to get there.",
    constraints: ["1 ≤ nums.length ≤ 10⁴", "0 ≤ nums[i] ≤ 1000", "The last position can always be reached"],
    examples: [
      { input: "nums = [2,3,1,1,4]", output: "2", explanation: "Jump to position 1, then to the end." },
      { input: "nums = [0]", output: "0", explanation: "You are already at the last position." },
    ],
    signature: { kind: "function", name: "jump", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[2, 3, 1, 1, 4]], expected: 2 },
      { args: [[1, 2]], expected: 1 },
      { args: [[0]], expected: 0 },
      { args: [[2, 3, 0, 1, 4]], expected: 2 },
      { args: [[1, 1, 1, 1]], expected: 3 },
      { args: [[5, 1, 1, 1, 1]], expected: 1 },
      { args: [[1, 2, 1, 1, 1]], expected: 3 },
      { args: [[4, 1, 1, 3, 1, 1, 1]], expected: 2 },
    ],
    hints: [
      "Think in rounds: which positions can one jump reach, then two jumps?",
      "Each round covers a stretch of positions that begins where the previous stretch ended.",
      "Scan the current stretch while noting the furthest position any of it can reach. At the end of the stretch, count one jump and move the end there.",
    ],
    approach:
      "The positions reachable with k jumps form one block. While scanning a block, find how far the next one extends; crossing the block's end costs one more jump. This is a level by level search without a queue.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "n", space: "1", input: (n) => [new Array(n).fill(1)] },
    solutions: {
      javascript: `function jump(nums) {
  let jumps = 0;
  let end = 0;
  let furthest = 0;
  for (let i = 0; i < nums.length - 1; i++) {
    furthest = Math.max(furthest, i + nums[i]);
    if (i === end) {
      jumps++;
      end = furthest;
    }
  }
  return jumps;
}`,
      python: `def jump(nums: list[int]) -> int:
    jumps = end = furthest = 0
    for i in range(len(nums) - 1):
        furthest = max(furthest, i + nums[i])
        if i == end:
            jumps += 1
            end = furthest
    return jumps`,
      java: `class Solution {
    public int jump(int[] nums) {
        int jumps = 0, end = 0, furthest = 0;
        for (int i = 0; i < nums.length - 1; i++) {
            furthest = Math.max(furthest, i + nums[i]);
            if (i == end) {
                jumps++;
                end = furthest;
            }
        }
        return jumps;
    }
}`,
      cpp: `class Solution {
public:
    int jump(vector<int>& nums) {
        int jumps = 0, end = 0, furthest = 0;
        for (int i = 0; i + 1 < (int)nums.size(); i++) {
            furthest = max(furthest, i + nums[i]);
            if (i == end) {
                jumps++;
                end = furthest;
            }
        }
        return jumps;
    }
};`,
    },
  },
  {
    slug: "minimum-cost-to-cut-a-stick",
    title: "Minimum Cost to Cut a Stick",
    difficulty: "hard",
    topic: "Dynamic programming",
    statement:
      "A stick of length `n` must be cut at every position listed in `cuts`, in any order you choose. One cut costs the length of the piece being cut at that moment. Return the smallest total cost of making all the cuts.",
    constraints: ["2 ≤ n ≤ 10⁶", "1 ≤ cuts.length ≤ 100", "1 ≤ cuts[i] ≤ n - 1", "All cut positions are different, in no particular order"],
    examples: [
      { input: "n = 7, cuts = [1,3,4,5]", output: "16", explanation: "Cutting at 3, then 5, 1 and 4 costs 7 + 4 + 3 + 2." },
      { input: "n = 10, cuts = [5]", output: "10", explanation: "" },
    ],
    signature: { kind: "function", name: "minCost", params: [{ name: "n", type: "int" }, { name: "cuts", type: "int[]" }], returns: "int" },
    tests: [
      { args: [7, [1, 3, 4, 5]], expected: 16 },
      { args: [10, [5]], expected: 10 },
      { args: [2, [1]], expected: 2 },
      { args: [9, [5, 6, 1, 4, 2]], expected: 22 },
      { args: [10, [2, 4, 7]], expected: 20 },
      { args: [100, [50, 25, 75]], expected: 200 },
      { args: [8, [3, 1, 2]], expected: 13 },
    ],
    hints: [
      "Choose the first cut of a piece. What independent problems remain?",
      "After sorting the positions and adding both ends of the stick, every piece is a pair of those points.",
      "Solve short spans before long ones. A span costs its length plus the cheapest split over the cut points inside it.",
    ],
    approach:
      "Sort the cuts and add 0 and n as end points. The best cost between two points is the length between them plus the minimum, over every cut inside, of the costs of the two sides. Filling the table from short spans to long ones has both sides ready.",
    optimalTime: "O(m³) for m cuts",
    optimalSpace: "O(m²)",
    growth: {
      size: "cuts",
      time: "n^3",
      space: "n^2",
      sizes: [4, 8, 12, 16, 24, 32],
      input: (n) => [n + 1, Array.from({ length: n }, (_, i) => i + 1)],
    },
    solutions: {
      javascript: `function minCost(n, cuts) {
  const points = [0, ...cuts, n].sort((a, b) => a - b);
  const m = points.length;
  const best = [];
  for (let i = 0; i < m; i++) best.push(new Array(m).fill(0));
  for (let span = 2; span < m; span++) {
    for (let i = 0; i + span < m; i++) {
      const j = i + span;
      let cheapest = Infinity;
      for (let k = i + 1; k < j; k++) cheapest = Math.min(cheapest, best[i][k] + best[k][j]);
      best[i][j] = cheapest + points[j] - points[i];
    }
  }
  return best[0][m - 1];
}`,
      python: `def min_cost(n: int, cuts: list[int]) -> int:
    points = sorted([0, *cuts, n])
    m = len(points)
    best = [[0] * m for _ in range(m)]
    for span in range(2, m):
        for i in range(m - span):
            j = i + span
            cheapest = min(best[i][k] + best[k][j] for k in range(i + 1, j))
            best[i][j] = cheapest + points[j] - points[i]
    return best[0][m - 1]`,
      java: `class Solution {
    public int minCost(int n, int[] cuts) {
        int m = cuts.length + 2;
        int[] points = new int[m];
        for (int i = 0; i < cuts.length; i++) points[i + 1] = cuts[i];
        points[m - 1] = n;
        Arrays.sort(points);
        int[][] best = new int[m][m];
        for (int span = 2; span < m; span++) {
            for (int i = 0; i + span < m; i++) {
                int j = i + span;
                int cheapest = Integer.MAX_VALUE;
                for (int k = i + 1; k < j; k++) cheapest = Math.min(cheapest, best[i][k] + best[k][j]);
                best[i][j] = cheapest + points[j] - points[i];
            }
        }
        return best[0][m - 1];
    }
}`,
      cpp: `class Solution {
public:
    int minCost(int n, vector<int>& cuts) {
        vector<int> points = cuts;
        points.push_back(0);
        points.push_back(n);
        sort(points.begin(), points.end());
        int m = (int)points.size();
        vector<vector<int>> best(m, vector<int>(m, 0));
        for (int span = 2; span < m; span++) {
            for (int i = 0; i + span < m; i++) {
                int j = i + span;
                int cheapest = INT_MAX;
                for (int k = i + 1; k < j; k++) cheapest = min(cheapest, best[i][k] + best[k][j]);
                best[i][j] = cheapest + points[j] - points[i];
            }
        }
        return best[0][m - 1];
    }
};`,
    },
  },
  {
    slug: "super-egg-drop",
    title: "Super Egg Drop",
    difficulty: "hard",
    topic: "Dynamic programming",
    statement:
      "A building has floors 1 to `n`, and there is an unknown floor `f` from 0 to `n` such that an egg breaks when dropped from above `f` and survives from `f` or below. You have `k` identical eggs; a surviving egg can be used again and a broken one cannot. Return the fewest drops that are always enough to find `f`, whatever it is.",
    constraints: ["1 ≤ k ≤ 100", "1 ≤ n ≤ 10⁴"],
    examples: [
      { input: "k = 1, n = 2", output: "2", explanation: "With one egg you must try floor 1, then floor 2." },
      { input: "k = 2, n = 6", output: "3", explanation: "Try floor 3 first; either result leaves a case that two more drops settle." },
    ],
    signature: { kind: "function", name: "superEggDrop", params: [{ name: "k", type: "int" }, { name: "n", type: "int" }], returns: "int" },
    tests: [
      { args: [1, 2], expected: 2 },
      { args: [2, 6], expected: 3 },
      { args: [3, 14], expected: 4 },
      { args: [1, 1], expected: 1 },
      { args: [1, 100], expected: 100 },
      { args: [2, 100], expected: 14 },
      { args: [10, 1000], expected: 10 },
      { args: [100, 10000], expected: 14 },
      { args: [2, 10000], expected: 141 },
    ],
    hints: [
      "Turn the question around: with a given number of eggs and drops, how many floors can you handle?",
      "One drop splits the building. A break leaves one egg and one drop fewer below; survival leaves the same eggs and one drop fewer above.",
      "So the floors covered are those two amounts plus the floor you dropped from. Add drops one at a time until the total reaches n.",
    ],
    approach:
      "Let reach[e] be the most floors that e eggs can settle in the drops made so far. One more drop gives reach[e] + reach[e-1] + 1, updated from the most eggs down so old values are used. The first number of drops with reach[k] at least n is the answer.",
    optimalTime: "O(k · moves)",
    optimalSpace: "O(k)",
    growth: { size: "floors (two eggs)", time: "sqrt n", space: "1", sizes: [16, 64, 256, 1024, 4096, 10000], input: (n) => [2, n] },
    solutions: {
      javascript: `function superEggDrop(k, n) {
  const reach = new Array(k + 1).fill(0);
  let moves = 0;
  while (reach[k] < n) {
    moves++;
    for (let eggs = k; eggs > 0; eggs--) reach[eggs] += reach[eggs - 1] + 1;
  }
  return moves;
}`,
      python: `def super_egg_drop(k: int, n: int) -> int:
    reach = [0] * (k + 1)
    moves = 0
    while reach[k] < n:
        moves += 1
        for eggs in range(k, 0, -1):
            reach[eggs] += reach[eggs - 1] + 1
    return moves`,
      java: `class Solution {
    public int superEggDrop(int k, int n) {
        int[] reach = new int[k + 1];
        int moves = 0;
        while (reach[k] < n) {
            moves++;
            for (int eggs = k; eggs > 0; eggs--) reach[eggs] += reach[eggs - 1] + 1;
        }
        return moves;
    }
}`,
      cpp: `class Solution {
public:
    int superEggDrop(int k, int n) {
        vector<int> reach(k + 1, 0);
        int moves = 0;
        while (reach[k] < n) {
            moves++;
            for (int eggs = k; eggs > 0; eggs--) reach[eggs] += reach[eggs - 1] + 1;
        }
        return moves;
    }
};`,
    },
  },
];
