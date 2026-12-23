import type { SheetProblem } from "./types";

export const TWO_POINTERS: SheetProblem[] = [
  {
    slug: "two-sum-sorted",
    title: "Two Sum II: Input Array Is Sorted",
    difficulty: "easy",
    topic: "Two pointers and sliding window",
    statement:
      "`numbers` is sorted from small to large, and exactly one pair of its items adds up to `target`. Return the positions of that pair as `[first, second]`, counting from 1, with the smaller position first. One item cannot be used twice, and you should use only O(1) extra memory.",
    constraints: ["2 ≤ numbers.length ≤ 3 × 10⁴", "-1000 ≤ numbers[i], target ≤ 1000", "Exactly one pair adds up to target"],
    examples: [
      { input: "numbers = [2,7,11,15], target = 9", output: "[1,2]", explanation: "2 + 7 = 9, and they are the first and second items." },
      { input: "numbers = [1,3,4,8], target = 12", output: "[3,4]", explanation: "" },
    ],
    signature: { kind: "function", name: "twoSum", params: [{ name: "numbers", type: "int[]" }, { name: "target", type: "int" }], returns: "int[]" },
    tests: [
      { args: [[2, 7, 11, 15], 9], expected: [1, 2] },
      { args: [[1, 3, 4, 8], 12], expected: [3, 4] },
      { args: [[2, 3, 4], 6], expected: [1, 3] },
      { args: [[-1, 0], -1], expected: [1, 2] },
      { args: [[3, 3], 6], expected: [1, 2] },
      { args: [[-8, -3, 0, 5, 9], 2], expected: [2, 4] },
      { args: [[0, 0, 3, 4], 0], expected: [1, 2] },
      { args: [[1, 2, 3, 4, 4, 9], 8], expected: [4, 5] },
    ],
    hints: [
      "Add the smallest and the largest item. What does it mean if the sum is too big?",
      "A sum that is too big rules out the largest item altogether; one that is too small rules out the smallest.",
      "Keep one index at each end and move exactly one of them inwards until the sum matches.",
    ],
    approach:
      "Start with the two ends. If their sum is too small, the left item cannot reach the target with any partner, so drop it; if too big, drop the right one. No item of the answer is ever dropped, so the two indexes land on the pair.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "items in numbers", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => i + 1), 2 * n - 1] },
    solutions: {
      javascript: `function twoSum(numbers, target) {
  let left = 0;
  let right = numbers.length - 1;
  while (left < right) {
    const sum = numbers[left] + numbers[right];
    if (sum === target) return [left + 1, right + 1];
    if (sum < target) left++;
    else right--;
  }
  return [];
}`,
      python: `def two_sum(numbers: list[int], target: int) -> list[int]:
    left, right = 0, len(numbers) - 1
    while left < right:
        total = numbers[left] + numbers[right]
        if total == target:
            return [left + 1, right + 1]
        if total < target:
            left += 1
        else:
            right -= 1
    return []`,
      java: `class Solution {
    public int[] twoSum(int[] numbers, int target) {
        int left = 0, right = numbers.length - 1;
        while (left < right) {
            int sum = numbers[left] + numbers[right];
            if (sum == target) return new int[]{left + 1, right + 1};
            if (sum < target) left++;
            else right--;
        }
        return new int[]{};
    }
}`,
      cpp: `class Solution {
public:
    vector<int> twoSum(vector<int>& numbers, int target) {
        int left = 0, right = (int)numbers.size() - 1;
        while (left < right) {
            int sum = numbers[left] + numbers[right];
            if (sum == target) return {left + 1, right + 1};
            if (sum < target) left++;
            else right--;
        }
        return {};
    }
};`,
    },
  },
  {
    slug: "is-subsequence",
    title: "Is Subsequence",
    difficulty: "easy",
    topic: "Two pointers and sliding window",
    statement:
      "You have two strings, `s` and `t`. Return `true` if `s` can be made from `t` by deleting some characters, possibly none, without changing the order of the rest, and `false` otherwise. An empty `s` always can.",
    constraints: ["0 ≤ s.length ≤ 100", "0 ≤ t.length ≤ 10⁴", "Both hold lowercase English letters"],
    examples: [
      { input: 's = "ace", t = "abcde"', output: "true", explanation: "Delete b and d." },
      { input: 's = "aec", t = "abcde"', output: "false", explanation: "The letters are there, but not in that order." },
    ],
    signature: { kind: "function", name: "isSubsequence", params: [{ name: "s", type: "string" }, { name: "t", type: "string" }], returns: "bool" },
    tests: [
      { args: ["ace", "abcde"], expected: true },
      { args: ["aec", "abcde"], expected: false },
      { args: ["abc", "abc"], expected: true },
      { args: ["", "xyz"], expected: true },
      { args: ["a", ""], expected: false },
      { args: ["aaa", "aa"], expected: false },
      { args: ["aa", "aba"], expected: true },
      { args: ["abz", "abcde"], expected: false },
    ],
    hints: [
      "Which copy of the first letter of `s` in `t` leaves the most room for the rest?",
      "Taking the earliest match is never worse than waiting for a later one.",
      "Walk through `t` once, moving forward in `s` each time the current letter matches the one you still need.",
    ],
    approach:
      "Keep the position of the next letter of `s` still to be found, and read `t` once from left to right, advancing that position on every match. Matching each letter as early as possible leaves the most of `t` for the others.",
    optimalTime: "O(n), where n is the length of t",
    optimalSpace: "O(1)",
    growth: { size: "characters in t", time: "n", space: "1", input: (n) => ["a".repeat(n >> 1) + "b", "a".repeat(n)] },
    solutions: {
      javascript: `function isSubsequence(s, t) {
  let found = 0;
  for (let i = 0; i < t.length && found < s.length; i++) {
    if (t[i] === s[found]) found++;
  }
  return found === s.length;
}`,
      python: `def is_subsequence(s: str, t: str) -> bool:
    found = 0
    for letter in t:
        if found < len(s) and letter == s[found]:
            found += 1
    return found == len(s)`,
      java: `class Solution {
    public boolean isSubsequence(String s, String t) {
        int found = 0;
        for (int i = 0; i < t.length() && found < s.length(); i++) {
            if (t.charAt(i) == s.charAt(found)) found++;
        }
        return found == s.length();
    }
}`,
      cpp: `class Solution {
public:
    bool isSubsequence(string& s, string& t) {
        int found = 0;
        for (int i = 0; i < (int)t.size() && found < (int)s.size(); i++) {
            if (t[i] == s[found]) found++;
        }
        return found == (int)s.size();
    }
};`,
    },
  },
  {
    slug: "first-occurrence",
    title: "Find the Index of the First Occurrence in a String",
    difficulty: "easy",
    topic: "Two pointers and sliding window",
    statement:
      "You have two strings, `haystack` and `needle`. Return the index where `needle` first appears in `haystack` as an unbroken piece, or -1 if it never does. Indexes start at 0.",
    constraints: ["1 ≤ haystack.length, needle.length ≤ 10⁴", "Both hold lowercase English letters"],
    examples: [
      { input: 'haystack = "banana", needle = "na"', output: "2", explanation: "It appears at indexes 2 and 4; the first is 2." },
      { input: 'haystack = "hello", needle = "world"', output: "-1", explanation: "" },
    ],
    signature: { kind: "function", name: "strStr", params: [{ name: "haystack", type: "string" }, { name: "needle", type: "string" }], returns: "int" },
    tests: [
      { args: ["banana", "na"], expected: 2 },
      { args: ["hello", "world"], expected: -1 },
      { args: ["abc", "abc"], expected: 0 },
      { args: ["a", "a"], expected: 0 },
      { args: ["ab", "abc"], expected: -1 },
      { args: ["aaab", "aab"], expected: 1 },
      { args: ["mississippi", "issip"], expected: 4 },
      { args: ["abcde", "e"], expected: 4 },
      { args: ["ababab", "abb"], expected: -1 },
    ],
    hints: [
      "At which positions of `haystack` could `needle` begin and still fit?",
      "Try each of those starts in turn, comparing letter by letter.",
      "Stop comparing at the first mismatch and move the start on by one. If you reach the end of `needle`, that start is the answer.",
    ],
    approach:
      "Try every start that leaves enough room, from left to right, and compare until a letter differs or the whole of `needle` has matched. The first start that matches fully is the earliest one. Faster methods exist, but this one is short and usually quick.",
    optimalTime: "O(n · m) for this method; O(n + m) for the fastest one",
    optimalSpace: "O(1) for this method; O(m) for the fastest one",
    growth: { size: "characters in haystack (needle has four)", time: "n", space: "1", input: (n) => ["a".repeat(n), "aaab"] },
    solutions: {
      javascript: `function strStr(haystack, needle) {
  for (let start = 0; start + needle.length <= haystack.length; start++) {
    let matched = 0;
    while (matched < needle.length && haystack[start + matched] === needle[matched]) {
      matched++;
    }
    if (matched === needle.length) return start;
  }
  return -1;
}`,
      python: `def str_str(haystack: str, needle: str) -> int:
    for start in range(len(haystack) - len(needle) + 1):
        matched = 0
        while matched < len(needle) and haystack[start + matched] == needle[matched]:
            matched += 1
        if matched == len(needle):
            return start
    return -1`,
      java: `class Solution {
    public int strStr(String haystack, String needle) {
        for (int start = 0; start + needle.length() <= haystack.length(); start++) {
            int matched = 0;
            while (matched < needle.length() && haystack.charAt(start + matched) == needle.charAt(matched)) {
                matched++;
            }
            if (matched == needle.length()) return start;
        }
        return -1;
    }
}`,
      cpp: `class Solution {
public:
    int strStr(string& haystack, string& needle) {
        int n = (int)haystack.size(), m = (int)needle.size();
        for (int start = 0; start + m <= n; start++) {
            int matched = 0;
            while (matched < m && haystack[start + matched] == needle[matched]) {
                matched++;
            }
            if (matched == m) return start;
        }
        return -1;
    }
};`,
    },
  },
  {
    slug: "container-with-most-water",
    title: "Container With Most Water",
    difficulty: "medium",
    topic: "Two pointers and sliding window",
    statement:
      "`height[i]` is the height of an upright wall at position `i`. Pick two walls: together with the ground they hold water up to the shorter wall's height, across the distance between them. Return the largest amount any pair can hold; walls in between take up no room.",
    constraints: ["2 ≤ height.length ≤ 10⁵", "0 ≤ height[i] ≤ 10⁴"],
    examples: [
      { input: "height = [1,8,6,2,5,4,8,3,7]", output: "49", explanation: "The walls of height 8 and 7 are 7 apart, and 7 × 7 = 49." },
      { input: "height = [1,1]", output: "1", explanation: "" },
    ],
    signature: { kind: "function", name: "maxArea", params: [{ name: "height", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[1, 8, 6, 2, 5, 4, 8, 3, 7]], expected: 49 },
      { args: [[1, 1]], expected: 1 },
      { args: [[4, 3, 2, 1, 4]], expected: 16 },
      { args: [[0, 0]], expected: 0 },
      { args: [[1, 2, 1]], expected: 2 },
      { args: [[2, 9, 9, 2]], expected: 9 },
      { args: [[5, 5, 5, 5, 5]], expected: 20 },
      { args: [[1, 2, 3, 4, 5, 6]], expected: 9 },
    ],
    hints: [
      "Start with the widest pair. What has to change for a narrower pair to hold more?",
      "A narrower pair only wins if its shorter wall is taller than before.",
      "Keep one index at each end and always move the one at the shorter wall inwards, noting the best amount seen.",
    ],
    approach:
      "Start with the two outer walls. Any narrower pair that keeps the shorter of them cannot hold more, so that wall can be given up for good. Moving it inwards each time looks at every pair that could win in a single pass.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "walls", time: "n", space: "1", input: (n, rand) => [Array.from({ length: n }, () => Math.floor(rand() * 1000))] },
    solutions: {
      javascript: `function maxArea(height) {
  let left = 0;
  let right = height.length - 1;
  let best = 0;
  while (left < right) {
    const water = Math.min(height[left], height[right]) * (right - left);
    best = Math.max(best, water);
    if (height[left] < height[right]) left++;
    else right--;
  }
  return best;
}`,
      python: `def max_area(height: list[int]) -> int:
    left, right = 0, len(height) - 1
    best = 0
    while left < right:
        water = min(height[left], height[right]) * (right - left)
        best = max(best, water)
        if height[left] < height[right]:
            left += 1
        else:
            right -= 1
    return best`,
      java: `class Solution {
    public int maxArea(int[] height) {
        int left = 0, right = height.length - 1, best = 0;
        while (left < right) {
            int water = Math.min(height[left], height[right]) * (right - left);
            best = Math.max(best, water);
            if (height[left] < height[right]) left++;
            else right--;
        }
        return best;
    }
}`,
      cpp: `class Solution {
public:
    int maxArea(vector<int>& height) {
        int left = 0, right = (int)height.size() - 1, best = 0;
        while (left < right) {
            int water = min(height[left], height[right]) * (right - left);
            best = max(best, water);
            if (height[left] < height[right]) left++;
            else right--;
        }
        return best;
    }
};`,
    },
  },
  {
    slug: "three-sum",
    title: "3Sum",
    difficulty: "medium",
    topic: "Two pointers and sliding window",
    statement:
      "Find every group of three numbers in `nums`, taken from three different positions, that adds up to 0. Return each distinct group of values once, however many ways it can be picked. The groups, and the numbers inside each, may come in any order; return `[]` if there are none.",
    constraints: ["3 ≤ nums.length ≤ 3000", "-10⁵ ≤ nums[i] ≤ 10⁵"],
    examples: [
      { input: "nums = [-1,0,1,2,-1,-4]", output: "[[-1,-1,2],[-1,0,1]]", explanation: "The group -1, 0, 1 can be picked in two ways but is listed once." },
      { input: "nums = [0,1,1]", output: "[]", explanation: "" },
    ],
    signature: { kind: "function", name: "threeSum", params: [{ name: "nums", type: "int[]" }], returns: "int[][]" },
    match: "any-order-inside",
    tests: [
      { args: [[-1, 0, 1, 2, -1, -4]], expected: [[-1, -1, 2], [-1, 0, 1]] },
      { args: [[0, 0, 0]], expected: [[0, 0, 0]] },
      { args: [[0, 1, 1]], expected: [] },
      { args: [[0, 0, 0, 0, 0]], expected: [[0, 0, 0]] },
      { args: [[-2, 0, 0, 2, 2]], expected: [[-2, 0, 2]] },
      { args: [[1, 2, 3, 4]], expected: [] },
      { args: [[-4, -2, -2, 0, 2, 2, 4]], expected: [[-4, 0, 4], [-4, 2, 2], [-2, -2, 4], [-2, 0, 2]] },
      { args: [[3, -1, -2]], expected: [[-2, -1, 3]] },
    ],
    hints: [
      "If you fix one of the three numbers, what are you looking for among the rest?",
      "Sort first. Then the other two can be found with one index at each end of what remains.",
      "Skip a value you have already fixed, and after a match move past every copy of the two values you used.",
    ],
    approach:
      "Sort the numbers and fix the smallest of the three in turn. The other two are a pair with a known sum in a sorted range, found by closing in from both ends. Stepping over equal values means no group is listed twice.",
    optimalTime: "O(n²)",
    optimalSpace: "O(1) besides the answer and the sort",
    growth: {
      size: "items in nums",
      time: "n^2",
      space: "1",
      // Every value is one more than a multiple of 5, so no three add up to 0 and both indexes walk the whole range.
      input: (n) => [Array.from({ length: n }, (_, i) => 5 * (i - (n >> 1)) + 1)],
    },
    solutions: {
      javascript: `function threeSum(nums) {
  nums.sort((a, b) => a - b);
  const found = [];
  for (let i = 0; i < nums.length - 2; i++) {
    if (i > 0 && nums[i] === nums[i - 1]) continue;
    let left = i + 1;
    let right = nums.length - 1;
    while (left < right) {
      const sum = nums[i] + nums[left] + nums[right];
      if (sum < 0) {
        left++;
      } else if (sum > 0) {
        right--;
      } else {
        found.push([nums[i], nums[left], nums[right]]);
        left++;
        right--;
        while (left < right && nums[left] === nums[left - 1]) left++;
      }
    }
  }
  return found;
}`,
      python: `def three_sum(nums: list[int]) -> list[list[int]]:
    nums.sort()
    found = []
    for i in range(len(nums) - 2):
        if i > 0 and nums[i] == nums[i - 1]:
            continue
        left, right = i + 1, len(nums) - 1
        while left < right:
            total = nums[i] + nums[left] + nums[right]
            if total < 0:
                left += 1
            elif total > 0:
                right -= 1
            else:
                found.append([nums[i], nums[left], nums[right]])
                left += 1
                right -= 1
                while left < right and nums[left] == nums[left - 1]:
                    left += 1
    return found`,
      java: `class Solution {
    public List<List<Integer>> threeSum(int[] nums) {
        Arrays.sort(nums);
        List<List<Integer>> found = new ArrayList<>();
        for (int i = 0; i < nums.length - 2; i++) {
            if (i > 0 && nums[i] == nums[i - 1]) continue;
            int left = i + 1, right = nums.length - 1;
            while (left < right) {
                int sum = nums[i] + nums[left] + nums[right];
                if (sum < 0) {
                    left++;
                } else if (sum > 0) {
                    right--;
                } else {
                    found.add(Arrays.asList(nums[i], nums[left], nums[right]));
                    left++;
                    right--;
                    while (left < right && nums[left] == nums[left - 1]) left++;
                }
            }
        }
        return found;
    }
}`,
      cpp: `class Solution {
public:
    vector<vector<int>> threeSum(vector<int>& nums) {
        sort(nums.begin(), nums.end());
        vector<vector<int>> found;
        for (int i = 0; i < (int)nums.size() - 2; i++) {
            if (i > 0 && nums[i] == nums[i - 1]) continue;
            int left = i + 1, right = (int)nums.size() - 1;
            while (left < right) {
                int sum = nums[i] + nums[left] + nums[right];
                if (sum < 0) {
                    left++;
                } else if (sum > 0) {
                    right--;
                } else {
                    found.push_back({nums[i], nums[left], nums[right]});
                    left++;
                    right--;
                    while (left < right && nums[left] == nums[left - 1]) left++;
                }
            }
        }
        return found;
    }
};`,
    },
  },
  {
    slug: "character-replacement",
    title: "Longest Repeating Character Replacement",
    difficulty: "medium",
    topic: "Two pointers and sliding window",
    statement:
      "`s` is made of capital letters, and you may change at most `k` of them to any other capital letter. Return the length of the longest unbroken piece that can then consist of one letter only.",
    constraints: ["1 ≤ s.length ≤ 10⁵", "s holds capital English letters", "0 ≤ k ≤ s.length"],
    examples: [
      { input: 's = "ABAB", k = 2', output: "4", explanation: "Change both B letters to A." },
      { input: 's = "AABABBA", k = 1', output: "4", explanation: "One change can give four equal letters in a row, but not five." },
    ],
    signature: { kind: "function", name: "characterReplacement", params: [{ name: "s", type: "string" }, { name: "k", type: "int" }], returns: "int" },
    tests: [
      { args: ["ABAB", 2], expected: 4 },
      { args: ["AABABBA", 1], expected: 4 },
      { args: ["A", 0], expected: 1 },
      { args: ["ABCD", 0], expected: 1 },
      { args: ["AAAA", 2], expected: 4 },
      { args: ["ABCDE", 1], expected: 2 },
      { args: ["BAAAB", 2], expected: 5 },
      { args: ["AABBBBCA", 1], expected: 5 },
      { args: ["XYZ", 3], expected: 3 },
    ],
    hints: [
      "For one piece of the string, how many letters would you have to change to make it all the same?",
      "The changes needed are the length of the piece minus the count of its most common letter.",
      "Grow a window to the right, counting letters. While it needs more than `k` changes, move its left end forward.",
    ],
    approach:
      "Slide a window over the string and keep a count of each letter in it, along with the highest count seen so far. When the window needs more than `k` changes, shift its left end by one. The highest count never needs lowering, since only a higher one can give a longer answer.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "characters in s", time: "n", space: "1", input: (n, rand) => [Array.from({ length: n }, () => "ABC"[Math.floor(rand() * 3)]).join(""), 2] },
    solutions: {
      javascript: `function characterReplacement(s, k) {
  const counts = {};
  let left = 0;
  let most = 0;
  for (let right = 0; right < s.length; right++) {
    counts[s[right]] = (counts[s[right]] || 0) + 1;
    most = Math.max(most, counts[s[right]]);
    if (right - left + 1 - most > k) {
      counts[s[left]]--;
      left++;
    }
  }
  return s.length - left;
}`,
      python: `def character_replacement(s: str, k: int) -> int:
    counts = {}
    left = most = 0
    for right, letter in enumerate(s):
        counts[letter] = counts.get(letter, 0) + 1
        most = max(most, counts[letter])
        if right - left + 1 - most > k:
            counts[s[left]] -= 1
            left += 1
    return len(s) - left`,
      java: `class Solution {
    public int characterReplacement(String s, int k) {
        int[] counts = new int[26];
        int left = 0, most = 0;
        for (int right = 0; right < s.length(); right++) {
            int letter = s.charAt(right) - 'A';
            counts[letter]++;
            most = Math.max(most, counts[letter]);
            if (right - left + 1 - most > k) {
                counts[s.charAt(left) - 'A']--;
                left++;
            }
        }
        return s.length() - left;
    }
}`,
      cpp: `class Solution {
public:
    int characterReplacement(string& s, int k) {
        int counts[26] = {0};
        int left = 0, most = 0;
        for (int right = 0; right < (int)s.size(); right++) {
            int letter = s[right] - 'A';
            counts[letter]++;
            most = max(most, counts[letter]);
            if (right - left + 1 - most > k) {
                counts[s[left] - 'A']--;
                left++;
            }
        }
        return (int)s.size() - left;
    }
};`,
    },
  },
  {
    slug: "permutation-in-string",
    title: "Permutation in String",
    difficulty: "medium",
    topic: "Two pointers and sliding window",
    statement:
      "You have two strings, `s1` and `s2`. Return `true` if some unbroken piece of `s2` uses exactly the letters of `s1`, each the same number of times, in any order. Otherwise return `false`.",
    constraints: ["1 ≤ s1.length, s2.length ≤ 10⁴", "Both hold lowercase English letters"],
    examples: [
      { input: 's1 = "ab", s2 = "eidbaooo"', output: "true", explanation: "The piece \"ba\" holds one a and one b." },
      { input: 's1 = "ab", s2 = "eidboaoo"', output: "false", explanation: "The a and the b are never side by side." },
    ],
    signature: { kind: "function", name: "checkInclusion", params: [{ name: "s1", type: "string" }, { name: "s2", type: "string" }], returns: "bool" },
    tests: [
      { args: ["ab", "eidbaooo"], expected: true },
      { args: ["ab", "eidboaoo"], expected: false },
      { args: ["a", "a"], expected: true },
      { args: ["abc", "ab"], expected: false },
      { args: ["aab", "abab"], expected: true },
      { args: ["aab", "abbb"], expected: false },
      { args: ["abc", "xxxxcab"], expected: true },
      { args: ["hello", "ooolleoooleh"], expected: false },
    ],
    hints: [
      "How long must the piece of `s2` be?",
      "Look at every window of that length, and do not count its letters again from scratch each time.",
      "Keep how many of each letter are still needed. A letter entering the window lowers its count, one leaving raises it, and you track how many letters are still missing.",
    ],
    approach:
      "Slide a window of the length of `s1` over `s2`, keeping for each letter how many are still needed and a total of those missing. Each step changes only the letter coming in and the letter going out. When nothing is missing, the window is a rearrangement of `s1`.",
    optimalTime: "O(n + m)",
    optimalSpace: "O(1)",
    growth: { size: "characters in s2 (s1 has three)", time: "n", space: "1", input: (n) => ["abc", "a".repeat(n)] },
    solutions: {
      javascript: `function checkInclusion(s1, s2) {
  const need = {};
  for (const letter of s1) need[letter] = (need[letter] || 0) + 1;
  let missing = s1.length;
  for (let right = 0; right < s2.length; right++) {
    const added = s2[right];
    need[added] = (need[added] || 0) - 1;
    if (need[added] >= 0) missing--;
    if (right >= s1.length) {
      const removed = s2[right - s1.length];
      if (need[removed] >= 0) missing++;
      need[removed]++;
    }
    if (missing === 0) return true;
  }
  return false;
}`,
      python: `def check_inclusion(s1: str, s2: str) -> bool:
    need = {}
    for letter in s1:
        need[letter] = need.get(letter, 0) + 1
    missing = len(s1)
    for right, added in enumerate(s2):
        need[added] = need.get(added, 0) - 1
        if need[added] >= 0:
            missing -= 1
        if right >= len(s1):
            removed = s2[right - len(s1)]
            if need[removed] >= 0:
                missing += 1
            need[removed] += 1
        if missing == 0:
            return True
    return False`,
      java: `class Solution {
    public boolean checkInclusion(String s1, String s2) {
        int[] need = new int[26];
        for (int i = 0; i < s1.length(); i++) need[s1.charAt(i) - 'a']++;
        int missing = s1.length();
        for (int right = 0; right < s2.length(); right++) {
            int added = s2.charAt(right) - 'a';
            need[added]--;
            if (need[added] >= 0) missing--;
            if (right >= s1.length()) {
                int removed = s2.charAt(right - s1.length()) - 'a';
                if (need[removed] >= 0) missing++;
                need[removed]++;
            }
            if (missing == 0) return true;
        }
        return false;
    }
}`,
      cpp: `class Solution {
public:
    bool checkInclusion(string& s1, string& s2) {
        int need[26] = {0};
        for (char letter : s1) need[letter - 'a']++;
        int size = (int)s1.size(), missing = size;
        for (int right = 0; right < (int)s2.size(); right++) {
            int added = s2[right] - 'a';
            need[added]--;
            if (need[added] >= 0) missing--;
            if (right >= size) {
                int removed = s2[right - size] - 'a';
                if (need[removed] >= 0) missing++;
                need[removed]++;
            }
            if (missing == 0) return true;
        }
        return false;
    }
};`,
    },
  },
  {
    slug: "sliding-window-maximum",
    title: "Sliding Window Maximum",
    difficulty: "hard",
    topic: "Two pointers and sliding window",
    statement:
      "A window of `k` neighbouring items starts at the left end of `nums` and moves right one place at a time until it reaches the right end. Return the largest value inside the window at each position, in order from left to right.",
    constraints: ["1 ≤ k ≤ nums.length ≤ 10⁵", "-10⁴ ≤ nums[i] ≤ 10⁴"],
    examples: [
      { input: "nums = [1,3,-1,-3,5,3,6,7], k = 3", output: "[3,3,5,5,6,7]", explanation: "The first window is 1, 3, -1, whose largest value is 3." },
      { input: "nums = [4,2], k = 1", output: "[4,2]", explanation: "" },
    ],
    signature: { kind: "function", name: "maxSlidingWindow", params: [{ name: "nums", type: "int[]" }, { name: "k", type: "int" }], returns: "int[]" },
    tests: [
      { args: [[1, 3, -1, -3, 5, 3, 6, 7], 3], expected: [3, 3, 5, 5, 6, 7] },
      { args: [[1], 1], expected: [1] },
      { args: [[4, 2], 1], expected: [4, 2] },
      { args: [[9, 8, 7, 6, 5], 2], expected: [9, 8, 7, 6] },
      { args: [[1, 2, 3, 4], 2], expected: [2, 3, 4] },
      { args: [[2, 7, 1, 7, 3], 5], expected: [7] },
      { args: [[5, 5, 5, 5], 3], expected: [5, 5] },
      { args: [[-7, -8, -6, -9, -10], 2], expected: [-7, -6, -6, -9] },
      { args: [[7, 2, 4, 1, 3], 3], expected: [7, 4, 4] },
    ],
    hints: [
      "Once a bigger value enters the window, can a smaller one before it ever be the maximum again?",
      "Keep only the positions that could still be the largest; their values then fall from front to back.",
      "Before adding a position, remove smaller or equal values from the back. Remove the front when it has slid out of the window.",
    ],
    approach:
      "A queue holds positions whose values decrease from front to back, so the front is always the maximum of the window. A new value evicts every smaller one behind it, since they leave the window sooner. Each position enters and leaves once.",
    optimalTime: "O(n)",
    optimalSpace: "O(k)",
    growth: { size: "items in nums (k is half of them)", time: "n", space: "n", input: (n) => [Array.from({ length: n }, (_, i) => n - i), n >> 1] },
    solutions: {
      javascript: `function maxSlidingWindow(nums, k) {
  const queue = [];
  let head = 0;
  const largest = [];
  for (let i = 0; i < nums.length; i++) {
    while (queue.length > head && nums[queue[queue.length - 1]] <= nums[i]) queue.pop();
    queue.push(i);
    if (queue[head] <= i - k) head++;
    if (i >= k - 1) largest.push(nums[queue[head]]);
  }
  return largest;
}`,
      python: `from collections import deque

def max_sliding_window(nums: list[int], k: int) -> list[int]:
    queue = deque()
    largest = []
    for i, value in enumerate(nums):
        while queue and nums[queue[-1]] <= value:
            queue.pop()
        queue.append(i)
        if queue[0] <= i - k:
            queue.popleft()
        if i >= k - 1:
            largest.append(nums[queue[0]])
    return largest`,
      java: `class Solution {
    public int[] maxSlidingWindow(int[] nums, int k) {
        Deque<Integer> queue = new ArrayDeque<>();
        int[] largest = new int[nums.length - k + 1];
        for (int i = 0; i < nums.length; i++) {
            while (!queue.isEmpty() && nums[queue.peekLast()] <= nums[i]) queue.pollLast();
            queue.addLast(i);
            if (queue.peekFirst() <= i - k) queue.pollFirst();
            if (i >= k - 1) largest[i - k + 1] = nums[queue.peekFirst()];
        }
        return largest;
    }
}`,
      cpp: `class Solution {
public:
    vector<int> maxSlidingWindow(vector<int>& nums, int k) {
        deque<int> queue;
        vector<int> largest;
        for (int i = 0; i < (int)nums.size(); i++) {
            while (!queue.empty() && nums[queue.back()] <= nums[i]) queue.pop_back();
            queue.push_back(i);
            if (queue.front() <= i - k) queue.pop_front();
            if (i >= k - 1) largest.push_back(nums[queue.front()]);
        }
        return largest;
    }
};`,
    },
  },
];
