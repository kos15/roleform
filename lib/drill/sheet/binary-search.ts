import type { SheetProblem } from "./types";

export const BINARY_SEARCH: SheetProblem[] = [
  {
    slug: "first-bad-version",
    title: "First Bad Version",
    difficulty: "easy",
    topic: "Binary search",
    statement:
      "Versions of a product are numbered 1 to `n`. One of them broke something, and every version after it is broken too. `isBadVersion(version)` tells you whether one version is bad, but each call is slow. Return the first bad version, using as few calls as you can.",
    constraints: ["1 ≤ first bad version ≤ n ≤ 2³¹ - 1"],
    examples: [
      { input: "n = 5, first bad version is 4", output: "4", explanation: "Version 3 is good and version 4 is bad." },
      { input: "n = 1, first bad version is 1", output: "1", explanation: "" },
    ],
    signature: {
      kind: "function",
      name: "firstBadVersion",
      params: [{ name: "n", type: "int" }],
      returns: "int",
      oracle: { name: "isBadVersion", param: "version", returns: "bool", body: "return version >= secret;", python: "return version >= secret" },
    },
    tests: [
      { args: [5, 4], expected: 4 },
      { args: [1, 1], expected: 1 },
      { args: [10, 1], expected: 1 },
      { args: [10, 10], expected: 10 },
      { args: [1000, 617], expected: 617 },
      { args: [2147483647, 2147483646], expected: 2147483646 },
    ],
    hints: [
      "Asking about one version tells you about half of all versions. Which half?",
      "If the middle version is bad, the first bad one is there or earlier. If it is good, it is later.",
      "Keep a range that always contains the answer and halve it until one version is left. Watch out for overflow when you compute the middle.",
    ],
    approach:
      "Binary search for the boundary between good and bad. When the middle version is bad, keep it and drop everything after it; when it is good, drop it and everything before it. The range halves each time and ends on the first bad version.",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    growth: { size: "versions", time: "log n", space: "1", sizes: [16, 64, 256, 1024, 4096, 16384], input: (n) => [n, n - 1] },
    solutions: {
      javascript: `function firstBadVersion(n) {
  let low = 1;
  let high = n;
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    if (isBadVersion(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}`,
      python: `def first_bad_version(n: int) -> int:
    low, high = 1, n
    while low < high:
        middle = (low + high) // 2
        if is_bad_version(middle):
            high = middle
        else:
            low = middle + 1
    return low`,
      java: `class Solution extends Judge {
    public int firstBadVersion(int n) {
        int low = 1, high = n;
        while (low < high) {
            int middle = low + (high - low) / 2;
            if (isBadVersion(middle)) high = middle;
            else low = middle + 1;
        }
        return low;
    }
}`,
      cpp: `class Solution {
public:
    int firstBadVersion(int n) {
        int low = 1, high = n;
        while (low < high) {
            int middle = low + (high - low) / 2;
            if (isBadVersion(middle)) high = middle;
            else low = middle + 1;
        }
        return low;
    }
};`,
    },
  },
  {
    slug: "sqrt-x",
    title: "Sqrt(x)",
    difficulty: "easy",
    topic: "Binary search",
    statement:
      "You are given a whole number `x` that is zero or more. Return the square root of `x` rounded down to a whole number. Work it out yourself, without a built-in root or power function.",
    constraints: ["0 ≤ x ≤ 2³¹ - 1"],
    examples: [
      { input: "x = 16", output: "4", explanation: "4 × 4 is exactly 16." },
      { input: "x = 8", output: "2", explanation: "The root is a little under 3, so it rounds down to 2." },
    ],
    signature: { kind: "function", name: "mySqrt", params: [{ name: "x", type: "int" }], returns: "int" },
    tests: [
      { args: [16], expected: 4 },
      { args: [8], expected: 2 },
      { args: [1], expected: 1 },
      { args: [0], expected: 0 },
      { args: [99], expected: 9 },
      { args: [100], expected: 10 },
      { args: [2147395599], expected: 46339 },
      { args: [2147395600], expected: 46340 },
      { args: [2147483647], expected: 46340 },
    ],
    hints: [
      "If some number squared is already bigger than `x`, what does that say about every larger number?",
      "You want the largest `m` with `m × m` at most `x`. Halve the range of candidates each time.",
      "Multiplying two large numbers can overflow. Compare `m` with `x` divided by `m` instead.",
    ],
    approach:
      "The numbers whose square fits inside `x` all come before those whose square does not, so binary search finds the last one that fits. Testing `m ≤ x / m` with whole division says the same as `m × m ≤ x` without ever overflowing.",
    optimalTime: "O(log x)",
    optimalSpace: "O(1)",
    growth: { size: "the value of x", time: "log n", space: "1", sizes: [16, 64, 256, 1024, 4096, 16384], input: (n) => [n] },
    solutions: {
      javascript: `function mySqrt(x) {
  let low = 1;
  let high = x;
  let best = 0;
  while (low <= high) {
    const middle = low + Math.floor((high - low) / 2);
    if (middle <= x / middle) {
      best = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return best;
}`,
      python: `def my_sqrt(x: int) -> int:
    low, high, best = 1, x, 0
    while low <= high:
        middle = (low + high) // 2
        if middle <= x // middle:
            best = middle
            low = middle + 1
        else:
            high = middle - 1
    return best`,
      java: `class Solution {
    public int mySqrt(int x) {
        int low = 1, high = x, best = 0;
        while (low <= high) {
            int middle = low + (high - low) / 2;
            if (middle <= x / middle) {
                best = middle;
                low = middle + 1;
            } else {
                high = middle - 1;
            }
        }
        return best;
    }
}`,
      cpp: `class Solution {
public:
    int mySqrt(int x) {
        int low = 1, high = x, best = 0;
        while (low <= high) {
            int middle = low + (high - low) / 2;
            if (middle <= x / middle) {
                best = middle;
                low = middle + 1;
            } else {
                high = middle - 1;
            }
        }
        return best;
    }
};`,
    },
  },
  {
    slug: "guess-number",
    title: "Guess Number Higher or Lower",
    difficulty: "easy",
    topic: "Binary search",
    statement:
      "A number between 1 and `n` has been picked and hidden from you. `guess(num)` returns -1 when the hidden number is lower than `num`, 1 when it is higher, and 0 when `num` is it. Return the hidden number, using as few guesses as you can.",
    constraints: ["1 ≤ hidden number ≤ n ≤ 2³¹ - 1"],
    examples: [
      { input: "n = 10, the hidden number is 6", output: "6", explanation: "Guessing 5 answers 1, so the number is above 5." },
      { input: "n = 1, the hidden number is 1", output: "1", explanation: "" },
    ],
    signature: {
      kind: "function",
      name: "guessNumber",
      params: [{ name: "n", type: "int" }],
      returns: "int",
      oracle: {
        name: "guess",
        param: "num",
        returns: "int",
        body: "return num > secret ? -1 : num < secret ? 1 : 0;",
        python: "return -1 if num > secret else 1 if num < secret else 0",
      },
    },
    tests: [
      { args: [10, 6], expected: 6 },
      { args: [1, 1], expected: 1 },
      { args: [2, 2], expected: 2 },
      { args: [2, 1], expected: 1 },
      { args: [100, 100], expected: 100 },
      { args: [1000, 1], expected: 1 },
      { args: [2147483647, 2147483647], expected: 2147483647 },
      { args: [2147483647, 1702766719], expected: 1702766719 },
    ],
    hints: [
      "One answer from `guess` rules out far more than the number you asked about.",
      "Guess the middle of the range that is still possible, then throw away the half that cannot hold the number.",
      "Keep a low and a high end. Compute the middle as low plus half the gap, so that it cannot overflow.",
    ],
    approach:
      "Keep the range that can still hold the hidden number and always guess its middle. Each answer either finishes the game or cuts the range in half, so about 31 guesses are enough even for the largest `n`.",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    growth: { size: "the largest number, n", time: "log n", space: "1", sizes: [16, 64, 256, 1024, 4096, 16384], input: (n) => [n, n] },
    solutions: {
      javascript: `function guessNumber(n) {
  let low = 1;
  let high = n;
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    const answer = guess(middle);
    if (answer === 0) return middle;
    if (answer < 0) high = middle - 1;
    else low = middle + 1;
  }
  return low;
}`,
      python: `def guess_number(n: int) -> int:
    low, high = 1, n
    while low < high:
        middle = (low + high) // 2
        answer = guess(middle)
        if answer == 0:
            return middle
        if answer < 0:
            high = middle - 1
        else:
            low = middle + 1
    return low`,
      java: `class Solution extends Judge {
    public int guessNumber(int n) {
        int low = 1, high = n;
        while (low < high) {
            int middle = low + (high - low) / 2;
            int answer = guess(middle);
            if (answer == 0) return middle;
            if (answer < 0) high = middle - 1;
            else low = middle + 1;
        }
        return low;
    }
}`,
      cpp: `class Solution {
public:
    int guessNumber(int n) {
        int low = 1, high = n;
        while (low < high) {
            int middle = low + (high - low) / 2;
            int answer = guess(middle);
            if (answer == 0) return middle;
            if (answer < 0) high = middle - 1;
            else low = middle + 1;
        }
        return low;
    }
};`,
    },
  },
  {
    slug: "search-rotated-array",
    title: "Search in Rotated Sorted Array",
    difficulty: "medium",
    topic: "Binary search",
    statement:
      "`nums` was sorted from small to large with no repeats, then rotated: some number of items, possibly none, moved from the front to the back. Return the index of `target` in `nums`, or -1 if it is not there. Aim for O(log n) time.",
    constraints: ["1 ≤ nums.length ≤ 5000", "-10⁴ ≤ nums[i], target ≤ 10⁴", "All values are distinct"],
    examples: [
      { input: "nums = [4,5,6,7,0,1,2], target = 0", output: "4", explanation: "0 sits at index 4." },
      { input: "nums = [4,5,6,7,0,1,2], target = 3", output: "-1", explanation: "" },
    ],
    signature: { kind: "function", name: "search", params: [{ name: "nums", type: "int[]" }, { name: "target", type: "int" }], returns: "int" },
    tests: [
      { args: [[4, 5, 6, 7, 0, 1, 2], 0], expected: 4 },
      { args: [[4, 5, 6, 7, 0, 1, 2], 3], expected: -1 },
      { args: [[1], 1], expected: 0 },
      { args: [[1], 2], expected: -1 },
      { args: [[1, 3], 3], expected: 1 },
      { args: [[3, 1], 1], expected: 1 },
      { args: [[5, 1, 3], 5], expected: 0 },
      { args: [[1, 2, 3, 4, 5], 4], expected: 3 },
      { args: [[6, 7, -5, -2, 0, 4], 7], expected: 1 },
    ],
    hints: [
      "Cut a rotated array anywhere in the middle. What can you say about the two halves?",
      "At least one half is still in order, and its two ends tell you which values it holds.",
      "Find the ordered half. If `target` lies between its ends, keep that half; otherwise keep the other one.",
    ],
    approach:
      "At every middle, at least one side is still sorted: the left one when its first value is not bigger than the middle value. A sorted side can be checked with two comparisons, so the search always knows which side to drop.",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    growth: {
      size: "items in nums",
      time: "log n",
      space: "1",
      sizes: [16, 64, 256, 1024, 4096],
      input: (n) => [Array.from({ length: n }, (_, i) => (i + Math.floor(n / 3)) % n), -1],
    },
    solutions: {
      javascript: `function search(nums, target) {
  let low = 0;
  let high = nums.length - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (nums[middle] === target) return middle;
    if (nums[low] <= nums[middle]) {
      if (nums[low] <= target && target < nums[middle]) high = middle - 1;
      else low = middle + 1;
    } else {
      if (nums[middle] < target && target <= nums[high]) low = middle + 1;
      else high = middle - 1;
    }
  }
  return -1;
}`,
      python: `def search(nums: list[int], target: int) -> int:
    low, high = 0, len(nums) - 1
    while low <= high:
        middle = (low + high) // 2
        if nums[middle] == target:
            return middle
        if nums[low] <= nums[middle]:
            if nums[low] <= target < nums[middle]:
                high = middle - 1
            else:
                low = middle + 1
        else:
            if nums[middle] < target <= nums[high]:
                low = middle + 1
            else:
                high = middle - 1
    return -1`,
      java: `class Solution {
    public int search(int[] nums, int target) {
        int low = 0, high = nums.length - 1;
        while (low <= high) {
            int middle = (low + high) / 2;
            if (nums[middle] == target) return middle;
            if (nums[low] <= nums[middle]) {
                if (nums[low] <= target && target < nums[middle]) high = middle - 1;
                else low = middle + 1;
            } else {
                if (nums[middle] < target && target <= nums[high]) low = middle + 1;
                else high = middle - 1;
            }
        }
        return -1;
    }
}`,
      cpp: `class Solution {
public:
    int search(vector<int>& nums, int target) {
        int low = 0, high = (int)nums.size() - 1;
        while (low <= high) {
            int middle = (low + high) / 2;
            if (nums[middle] == target) return middle;
            if (nums[low] <= nums[middle]) {
                if (nums[low] <= target && target < nums[middle]) high = middle - 1;
                else low = middle + 1;
            } else {
                if (nums[middle] < target && target <= nums[high]) low = middle + 1;
                else high = middle - 1;
            }
        }
        return -1;
    }
};`,
    },
  },
  {
    slug: "find-peak-element",
    title: "Find Peak Element",
    difficulty: "medium",
    topic: "Binary search",
    statement:
      "A peak in `nums` is an item bigger than each of its neighbours; the first and last items have only one neighbour. No two neighbours are equal. Return the index of any one peak, in O(log n) time.",
    constraints: ["1 ≤ nums.length ≤ 1000", "-2³¹ ≤ nums[i] ≤ 2³¹ - 1", "nums[i] ≠ nums[i + 1]"],
    examples: [
      { input: "nums = [1,2,3,1]", output: "2", explanation: "3 is bigger than both 2 and 1." },
      { input: "nums = [1,3,2,4,1]", output: "3", explanation: "Index 1 is a peak too, and would also be accepted." },
    ],
    signature: { kind: "function", name: "findPeakElement", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    match: "peak",
    tests: [
      { args: [[1, 2, 3, 1]], expected: 2 },
      { args: [[1, 3, 2, 4, 1]], expected: 3 },
      { args: [[7]], expected: 0 },
      { args: [[1, 2]], expected: 1 },
      { args: [[2, 1]], expected: 0 },
      { args: [[1, 2, 3, 4, 5]], expected: 4 },
      { args: [[5, 4, 3, 2, 1]], expected: 0 },
      { args: [[-2147483648, -5, -9]], expected: 1 },
    ],
    hints: [
      "Stand on any item and look at the one to its right. Which way is uphill?",
      "Walking uphill must end at a peak, so there is always one on the uphill side.",
      "Compare the middle item with the next one, and keep the half on the side of the bigger of the two.",
    ],
    approach:
      "If the middle item is smaller than the next, a peak lies to the right, because the values must either turn down or reach the end. Otherwise a peak is at the middle or to its left. Either way half the range goes, and one peak is left.",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "log n", space: "1", sizes: [16, 64, 256, 1024, 4096], input: (n) => [Array.from({ length: n }, (_, i) => i)] },
    solutions: {
      javascript: `function findPeakElement(nums) {
  let low = 0;
  let high = nums.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (nums[middle] < nums[middle + 1]) low = middle + 1;
    else high = middle;
  }
  return low;
}`,
      python: `def find_peak_element(nums: list[int]) -> int:
    low, high = 0, len(nums) - 1
    while low < high:
        middle = (low + high) // 2
        if nums[middle] < nums[middle + 1]:
            low = middle + 1
        else:
            high = middle
    return low`,
      java: `class Solution {
    public int findPeakElement(int[] nums) {
        int low = 0, high = nums.length - 1;
        while (low < high) {
            int middle = (low + high) / 2;
            if (nums[middle] < nums[middle + 1]) low = middle + 1;
            else high = middle;
        }
        return low;
    }
}`,
      cpp: `class Solution {
public:
    int findPeakElement(vector<int>& nums) {
        int low = 0, high = (int)nums.size() - 1;
        while (low < high) {
            int middle = (low + high) / 2;
            if (nums[middle] < nums[middle + 1]) low = middle + 1;
            else high = middle;
        }
        return low;
    }
};`,
    },
  },
  {
    slug: "minimum-in-rotated-array",
    title: "Find Minimum in Rotated Sorted Array",
    difficulty: "medium",
    topic: "Binary search",
    statement:
      "`nums` was sorted from small to large with no repeats, then rotated: some number of items, possibly none, moved from the front to the back. Return the smallest value in `nums`, in O(log n) time.",
    constraints: ["1 ≤ nums.length ≤ 5000", "-5000 ≤ nums[i] ≤ 5000", "All values are distinct"],
    examples: [
      { input: "nums = [3,4,5,1,2]", output: "1", explanation: "The sorted array [1,2,3,4,5] with three items moved to the back." },
      { input: "nums = [11,13,15,17]", output: "11", explanation: "Nothing was moved." },
    ],
    signature: { kind: "function", name: "findMin", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[3, 4, 5, 1, 2]], expected: 1 },
      { args: [[11, 13, 15, 17]], expected: 11 },
      { args: [[9]], expected: 9 },
      { args: [[2, 1]], expected: 1 },
      { args: [[4, 5, 6, 7, 0, 1, 2]], expected: 0 },
      { args: [[5, 1, 2, 3, 4]], expected: 1 },
      { args: [[2, 3, 4, 5, 1]], expected: 1 },
      { args: [[0, 3, -8, -4]], expected: -8 },
    ],
    hints: [
      "The array is two rising runs. Where is the smallest value?",
      "Compare the middle item with the last item of the range. What does it tell you about which run you are in?",
      "If the middle is bigger than the last, the smallest is to its right. If not, it is at the middle or to its left.",
    ],
    approach:
      "The smallest value starts the second rising run. A middle value above the last value of the range belongs to the first run, so the answer is further right; otherwise the middle is already in the second run and stays in the range.",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    growth: {
      size: "items in nums",
      time: "log n",
      space: "1",
      sizes: [16, 64, 256, 1024, 4096],
      input: (n) => [Array.from({ length: n }, (_, i) => (i + Math.floor(n / 3)) % n)],
    },
    solutions: {
      javascript: `function findMin(nums) {
  let low = 0;
  let high = nums.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (nums[middle] > nums[high]) low = middle + 1;
    else high = middle;
  }
  return nums[low];
}`,
      python: `def find_min(nums: list[int]) -> int:
    low, high = 0, len(nums) - 1
    while low < high:
        middle = (low + high) // 2
        if nums[middle] > nums[high]:
            low = middle + 1
        else:
            high = middle
    return nums[low]`,
      java: `class Solution {
    public int findMin(int[] nums) {
        int low = 0, high = nums.length - 1;
        while (low < high) {
            int middle = (low + high) / 2;
            if (nums[middle] > nums[high]) low = middle + 1;
            else high = middle;
        }
        return nums[low];
    }
}`,
      cpp: `class Solution {
public:
    int findMin(vector<int>& nums) {
        int low = 0, high = (int)nums.size() - 1;
        while (low < high) {
            int middle = (low + high) / 2;
            if (nums[middle] > nums[high]) low = middle + 1;
            else high = middle;
        }
        return nums[low];
    }
};`,
    },
  },
  {
    slug: "first-and-last-position",
    title: "Find First and Last Position of Element in Sorted Array",
    difficulty: "medium",
    topic: "Binary search",
    statement:
      "`nums` is sorted from small to large and may repeat values. Return `[first, last]`, the first and last index at which `target` appears, or `[-1, -1]` if it does not appear. Aim for O(log n) time.",
    constraints: ["0 ≤ nums.length ≤ 10⁵", "-10⁹ ≤ nums[i], target ≤ 10⁹", "nums is sorted from small to large"],
    examples: [
      { input: "nums = [5,7,7,8,8,10], target = 8", output: "[3,4]", explanation: "8 fills indexes 3 and 4." },
      { input: "nums = [5,7,7,8,8,10], target = 6", output: "[-1,-1]", explanation: "" },
    ],
    signature: { kind: "function", name: "searchRange", params: [{ name: "nums", type: "int[]" }, { name: "target", type: "int" }], returns: "int[]" },
    tests: [
      { args: [[5, 7, 7, 8, 8, 10], 8], expected: [3, 4] },
      { args: [[5, 7, 7, 8, 8, 10], 6], expected: [-1, -1] },
      { args: [[], 0], expected: [-1, -1] },
      { args: [[1], 1], expected: [0, 0] },
      { args: [[2, 2, 2, 2], 2], expected: [0, 3] },
      { args: [[1, 2, 3], 4], expected: [-1, -1] },
      { args: [[1, 2, 3], 0], expected: [-1, -1] },
      { args: [[-4, -4, -1, 0, 9], -4], expected: [0, 1] },
      { args: [[1, 3, 5, 5], 5], expected: [2, 3] },
    ],
    hints: [
      "Finding one copy and then walking outwards is slow when nearly everything is a copy.",
      "Write a search for the first index whose value is at least some number.",
      "The run starts at that index for `target`, and ends just before that index for `target + 1`.",
    ],
    approach:
      "One binary search finds the first index holding a value of at least `v`. Run it for `target` and for `target + 1`: the two answers are where the run of `target` starts and where it has just ended. If the first one does not hold `target`, it is absent.",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "log n", space: "1", sizes: [16, 64, 256, 1024, 4096], input: (n) => [Array.from({ length: n }, () => 7), 7] },
    solutions: {
      javascript: `function searchRange(nums, target) {
  function firstAtLeast(value) {
    let low = 0;
    let high = nums.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (nums[middle] < value) low = middle + 1;
      else high = middle;
    }
    return low;
  }
  const first = firstAtLeast(target);
  if (nums[first] !== target) return [-1, -1];
  return [first, firstAtLeast(target + 1) - 1];
}`,
      python: `def search_range(nums: list[int], target: int) -> list[int]:
    def first_at_least(value: int) -> int:
        low, high = 0, len(nums)
        while low < high:
            middle = (low + high) // 2
            if nums[middle] < value:
                low = middle + 1
            else:
                high = middle
        return low

    first = first_at_least(target)
    if first == len(nums) or nums[first] != target:
        return [-1, -1]
    return [first, first_at_least(target + 1) - 1]`,
      java: `class Solution {
    public int[] searchRange(int[] nums, int target) {
        int first = firstAtLeast(nums, target);
        if (first == nums.length || nums[first] != target) return new int[]{-1, -1};
        return new int[]{first, firstAtLeast(nums, target + 1) - 1};
    }

    private int firstAtLeast(int[] nums, int value) {
        int low = 0, high = nums.length;
        while (low < high) {
            int middle = (low + high) / 2;
            if (nums[middle] < value) low = middle + 1;
            else high = middle;
        }
        return low;
    }
}`,
      cpp: `class Solution {
    int firstAtLeast(vector<int>& nums, int value) {
        int low = 0, high = (int)nums.size();
        while (low < high) {
            int middle = (low + high) / 2;
            if (nums[middle] < value) low = middle + 1;
            else high = middle;
        }
        return low;
    }

public:
    vector<int> searchRange(vector<int>& nums, int target) {
        int first = firstAtLeast(nums, target);
        if (first == (int)nums.size() || nums[first] != target) return {-1, -1};
        return {first, firstAtLeast(nums, target + 1) - 1};
    }
};`,
    },
  },
  {
    slug: "peak-in-mountain-array",
    title: "Peak Index in a Mountain Array",
    difficulty: "easy",
    topic: "Binary search",
    statement:
      "`arr` is a mountain: its values rise strictly up to one highest item and fall strictly after it, with at least one item on each side. Return the index of the highest item, in O(log n) time.",
    constraints: ["3 ≤ arr.length ≤ 10⁵", "0 ≤ arr[i] ≤ 10⁶", "arr is a mountain"],
    examples: [
      { input: "arr = [0,1,0]", output: "1", explanation: "" },
      { input: "arr = [2,5,9,4,1]", output: "2", explanation: "The values climb to 9 and then drop." },
    ],
    signature: { kind: "function", name: "peakIndexInMountainArray", params: [{ name: "arr", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[0, 1, 0]], expected: 1 },
      { args: [[2, 5, 9, 4, 1]], expected: 2 },
      { args: [[0, 10, 5, 2]], expected: 1 },
      { args: [[1, 2, 3, 4, 0]], expected: 3 },
      { args: [[0, 9, 8, 7, 6, 5]], expected: 1 },
      { args: [[3, 4, 5, 6, 7, 8, 2]], expected: 5 },
      { args: [[0, 1000000, 999999]], expected: 1 },
    ],
    hints: [
      "Look at an item and the one after it. Are you still climbing?",
      "Every step before the top goes up and every step after it goes down, which is a boundary you can binary search.",
      "If the middle item is smaller than the next, move past it; otherwise keep it as the furthest the top can be.",
    ],
    approach:
      "The comparison of an item with the next one is true all the way up and false all the way down. Binary search for the first index where it turns false: that index is the top.",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    growth: {
      size: "items in arr",
      time: "log n",
      space: "1",
      sizes: [16, 64, 256, 1024, 4096],
      input: (n) => [Array.from({ length: n }, (_, i) => (i < n - 1 ? i + 1 : 0))],
    },
    solutions: {
      javascript: `function peakIndexInMountainArray(arr) {
  let low = 0;
  let high = arr.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (arr[middle] < arr[middle + 1]) low = middle + 1;
    else high = middle;
  }
  return low;
}`,
      python: `def peak_index_in_mountain_array(arr: list[int]) -> int:
    low, high = 0, len(arr) - 1
    while low < high:
        middle = (low + high) // 2
        if arr[middle] < arr[middle + 1]:
            low = middle + 1
        else:
            high = middle
    return low`,
      java: `class Solution {
    public int peakIndexInMountainArray(int[] arr) {
        int low = 0, high = arr.length - 1;
        while (low < high) {
            int middle = (low + high) / 2;
            if (arr[middle] < arr[middle + 1]) low = middle + 1;
            else high = middle;
        }
        return low;
    }
}`,
      cpp: `class Solution {
public:
    int peakIndexInMountainArray(vector<int>& arr) {
        int low = 0, high = (int)arr.size() - 1;
        while (low < high) {
            int middle = (low + high) / 2;
            if (arr[middle] < arr[middle + 1]) low = middle + 1;
            else high = middle;
        }
        return low;
    }
};`,
    },
  },
  {
    slug: "single-element-sorted-array",
    title: "Single Element in a Sorted Array",
    difficulty: "medium",
    topic: "Binary search",
    statement:
      "`nums` is sorted, and every value in it appears exactly twice except one, which appears once. Return that single value. Use O(log n) time and O(1) extra memory.",
    constraints: ["1 ≤ nums.length ≤ 10⁵", "0 ≤ nums[i] ≤ 10⁵", "nums is sorted from small to large"],
    examples: [
      { input: "nums = [1,1,2,3,3]", output: "2", explanation: "2 is the only value without a partner." },
      { input: "nums = [3,3,7,7,10]", output: "10", explanation: "" },
    ],
    signature: { kind: "function", name: "singleNonDuplicate", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[1, 1, 2, 3, 3]], expected: 2 },
      { args: [[3, 3, 7, 7, 10]], expected: 10 },
      { args: [[5]], expected: 5 },
      { args: [[1, 2, 2, 3, 3]], expected: 1 },
      { args: [[0, 1, 1]], expected: 0 },
      { args: [[1, 1, 2, 2, 4, 5, 5]], expected: 4 },
      { args: [[1, 1, 2, 3, 3, 4, 4, 8, 8]], expected: 2 },
      { args: [[0, 0, 6, 6, 9, 9, 100000]], expected: 100000 },
    ],
    hints: [
      "Before the single value, at which index does each pair start: even or odd? And after it?",
      "Pairs start on even indexes up to the single value and on odd indexes after it.",
      "Move the middle to an even index and compare it with its right neighbour to learn which side to keep.",
    ],
    approach:
      "Up to the single value, every pair begins on an even index; after it, the pattern shifts by one. Checking the pair at an even middle index therefore says whether the single value is further right or not, which halves the range.",
    optimalTime: "O(log n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "log n", space: "1", sizes: [16, 64, 256, 1024, 4096], input: (n) => [Array.from({ length: n - 1 }, (_, i) => i >> 1)] },
    solutions: {
      javascript: `function singleNonDuplicate(nums) {
  let low = 0;
  let high = nums.length - 1;
  while (low < high) {
    let middle = Math.floor((low + high) / 2);
    if (middle % 2 === 1) middle--;
    if (nums[middle] === nums[middle + 1]) low = middle + 2;
    else high = middle;
  }
  return nums[low];
}`,
      python: `def single_non_duplicate(nums: list[int]) -> int:
    low, high = 0, len(nums) - 1
    while low < high:
        middle = (low + high) // 2
        if middle % 2 == 1:
            middle -= 1
        if nums[middle] == nums[middle + 1]:
            low = middle + 2
        else:
            high = middle
    return nums[low]`,
      java: `class Solution {
    public int singleNonDuplicate(int[] nums) {
        int low = 0, high = nums.length - 1;
        while (low < high) {
            int middle = (low + high) / 2;
            if (middle % 2 == 1) middle--;
            if (nums[middle] == nums[middle + 1]) low = middle + 2;
            else high = middle;
        }
        return nums[low];
    }
}`,
      cpp: `class Solution {
public:
    int singleNonDuplicate(vector<int>& nums) {
        int low = 0, high = (int)nums.size() - 1;
        while (low < high) {
            int middle = (low + high) / 2;
            if (middle % 2 == 1) middle--;
            if (nums[middle] == nums[middle + 1]) low = middle + 2;
            else high = middle;
        }
        return nums[low];
    }
};`,
    },
  },
  {
    slug: "k-closest-elements",
    title: "Find K Closest Elements",
    difficulty: "medium",
    topic: "Binary search",
    statement:
      "`arr` is sorted from small to large. Return the `k` items of `arr` that are closest to `x`, listed from small to large. When two items are equally far from `x`, the smaller one is preferred.",
    constraints: ["1 ≤ k ≤ arr.length ≤ 10⁴", "-10⁴ ≤ arr[i], x ≤ 10⁴", "arr is sorted from small to large"],
    examples: [
      { input: "arr = [1,2,3,4,5], k = 4, x = 3", output: "[1,2,3,4]", explanation: "1 and 5 are equally far from 3, so the smaller one is taken." },
      { input: "arr = [1,2,3,4,5], k = 2, x = 10", output: "[4,5]", explanation: "" },
    ],
    signature: {
      kind: "function",
      name: "findClosestElements",
      params: [{ name: "arr", type: "int[]" }, { name: "k", type: "int" }, { name: "x", type: "int" }],
      returns: "int[]",
      javaReturns: "List<Integer>",
    },
    tests: [
      { args: [[1, 2, 3, 4, 5], 4, 3], expected: [1, 2, 3, 4] },
      { args: [[1, 2, 3, 4, 5], 2, 10], expected: [4, 5] },
      { args: [[1, 2, 3, 4, 5], 2, -1], expected: [1, 2] },
      { args: [[7], 1, 0], expected: [7] },
      { args: [[1, 3, 5, 7], 1, 4], expected: [3] },
      { args: [[1, 1, 2, 2, 2, 9], 3, 2], expected: [2, 2, 2] },
      { args: [[-9, -4, 0, 6, 8], 3, 3], expected: [0, 6, 8] },
      { args: [[2, 4, 6], 3, 100], expected: [2, 4, 6] },
      { args: [[0, 0, 1, 2, 3, 3, 4, 7, 7, 8], 3, 5], expected: [3, 3, 4] },
    ],
    hints: [
      "The answer is `k` neighbouring items, so you only need to find where that block starts.",
      "Compare the item just inside a block with the item just past its end: which is closer to `x`?",
      "Binary search the start between 0 and length minus `k`. Move right when `x - arr[middle]` is bigger than `arr[middle + k] - x`.",
    ],
    approach:
      "The result is a window of `k` items, and a window should slide right only while the item it would gain is strictly closer than the item it would lose. That is true and then false as the start grows, so binary search finds the best start.",
    optimalTime: "O(log(n - k) + k)",
    optimalSpace: "O(k) for the answer, O(1) besides it",
    growth: { size: "items in arr (k is half of them)", time: "n", space: "n", input: (n) => [Array.from({ length: n }, (_, i) => i), n >> 1, n] },
    solutions: {
      javascript: `function findClosestElements(arr, k, x) {
  let low = 0;
  let high = arr.length - k;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (x - arr[middle] > arr[middle + k] - x) low = middle + 1;
    else high = middle;
  }
  return arr.slice(low, low + k);
}`,
      python: `def find_closest_elements(arr: list[int], k: int, x: int) -> list[int]:
    low, high = 0, len(arr) - k
    while low < high:
        middle = (low + high) // 2
        if x - arr[middle] > arr[middle + k] - x:
            low = middle + 1
        else:
            high = middle
    return arr[low:low + k]`,
      java: `class Solution {
    public List<Integer> findClosestElements(int[] arr, int k, int x) {
        int low = 0, high = arr.length - k;
        while (low < high) {
            int middle = (low + high) / 2;
            if (x - arr[middle] > arr[middle + k] - x) low = middle + 1;
            else high = middle;
        }
        List<Integer> closest = new ArrayList<>();
        for (int i = low; i < low + k; i++) closest.add(arr[i]);
        return closest;
    }
}`,
      cpp: `class Solution {
public:
    vector<int> findClosestElements(vector<int>& arr, int k, int x) {
        int low = 0, high = (int)arr.size() - k;
        while (low < high) {
            int middle = (low + high) / 2;
            if (x - arr[middle] > arr[middle + k] - x) low = middle + 1;
            else high = middle;
        }
        return vector<int>(arr.begin() + low, arr.begin() + low + k);
    }
};`,
    },
  },
];
