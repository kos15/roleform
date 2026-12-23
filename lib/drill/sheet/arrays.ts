import type { SheetProblem } from "./types";

export const ARRAYS: SheetProblem[] = [
  {
    slug: "remove-duplicates-sorted",
    title: "Remove Duplicates from Sorted Array",
    difficulty: "easy",
    topic: "Arrays",
    statement:
      "`nums` is sorted, so equal values sit side by side. Rewrite the array in place so that its first `k` items are the distinct values, still in order, and return `k`. What is left after the first `k` items does not matter.",
    constraints: ["1 ≤ nums.length ≤ 3 × 10⁴", "nums is sorted from small to large", "Use O(1) extra memory"],
    examples: [
      { input: "nums = [1,1,2]", output: "2, nums = [1,2,_]", explanation: "Two distinct values, moved to the front." },
      { input: "nums = [0,0,1,1,1,2]", output: "3, nums = [0,1,2,_,_,_]", explanation: "" },
    ],
    signature: { kind: "function", name: "removeDuplicates", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    resultFrom: "prefix",
    tests: [
      { args: [[1, 1, 2]], expected: [1, 2] },
      { args: [[0, 0, 1, 1, 1, 2]], expected: [0, 1, 2] },
      { args: [[5]], expected: [5] },
      { args: [[1, 2, 3, 4]], expected: [1, 2, 3, 4] },
      { args: [[7, 7, 7, 7]], expected: [7] },
      { args: [[-3, -3, -1, 0, 0, 9]], expected: [-3, -1, 0, 9] },
    ],
    hints: [
      "Because the array is sorted, a value is new exactly when it differs from the last one you kept.",
      "Use two positions: one reads every item, the other marks where the next distinct value goes.",
      "The write position never passes the read position, so you never overwrite something you still need.",
    ],
    approach:
      "Keep a write index that starts at 1. Read from left to right; whenever `nums[read]` differs from the last kept value, copy it to the write index and move that index on. The write index ends as the number of distinct values.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => i >> 1)] },
    solutions: {
      javascript: `function removeDuplicates(nums) {
  let write = 1;
  for (let read = 1; read < nums.length; read++) {
    if (nums[read] !== nums[write - 1]) {
      nums[write] = nums[read];
      write++;
    }
  }
  return write;
}`,
      python: `def remove_duplicates(nums: list[int]) -> int:
    write = 1
    for read in range(1, len(nums)):
        if nums[read] != nums[write - 1]:
            nums[write] = nums[read]
            write += 1
    return write`,
      java: `class Solution {
    public int removeDuplicates(int[] nums) {
        int write = 1;
        for (int read = 1; read < nums.length; read++) {
            if (nums[read] != nums[write - 1]) {
                nums[write] = nums[read];
                write++;
            }
        }
        return write;
    }
}`,
      cpp: `class Solution {
public:
    int removeDuplicates(vector<int>& nums) {
        int write = 1;
        for (int read = 1; read < (int)nums.size(); read++) {
            if (nums[read] != nums[write - 1]) {
                nums[write] = nums[read];
                write++;
            }
        }
        return write;
    }
};`,
    },
  },
  {
    slug: "reverse-string",
    title: "Reverse String",
    difficulty: "easy",
    topic: "Arrays",
    statement:
      "`chars` holds the characters of a word. Reverse it in place, using no second array. Return nothing: the judge reads `chars` after your function ends.",
    constraints: ["1 ≤ chars.length ≤ 10⁵", "Use O(1) extra memory"],
    examples: [{ input: 'chars = ["h","e","l","l","o"]', output: '["o","l","l","e","h"]', explanation: "The first and last characters trade places, then the next pair." }],
    signature: { kind: "function", name: "reverseString", params: [{ name: "chars", type: "char[]" }], returns: "void" },
    resultFrom: "first-arg",
    tests: [
      { args: [["h", "e", "l", "l", "o"]], expected: ["o", "l", "l", "e", "h"] },
      { args: [["a", "b"]], expected: ["b", "a"] },
      { args: [["x"]], expected: ["x"] },
      { args: [["A", "b", "C", "d"]], expected: ["d", "C", "b", "A"] },
      { args: [["r", "a", "c", "e", "r", "s"]], expected: ["s", "r", "e", "c", "a", "r"] },
    ],
    hints: [
      "Where does the first character end up? Where does the last?",
      "Swap those two. The problem left over is the same one, two characters shorter.",
      "Walk one index in from each end and stop when they meet.",
    ],
    approach: "Two indexes start at the ends and walk inwards, swapping as they go. They meet after n/2 swaps, and nothing but the two indexes is stored.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "characters", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => "abcdefgh"[i % 8])] },
    solutions: {
      javascript: `function reverseString(chars) {
  let left = 0;
  let right = chars.length - 1;
  while (left < right) {
    const held = chars[left];
    chars[left] = chars[right];
    chars[right] = held;
    left++;
    right--;
  }
}`,
      python: `def reverse_string(chars: list[str]) -> None:
    left, right = 0, len(chars) - 1
    while left < right:
        chars[left], chars[right] = chars[right], chars[left]
        left += 1
        right -= 1`,
      java: `class Solution {
    public void reverseString(char[] chars) {
        int left = 0, right = chars.length - 1;
        while (left < right) {
            char held = chars[left];
            chars[left] = chars[right];
            chars[right] = held;
            left++;
            right--;
        }
    }
}`,
      cpp: `class Solution {
public:
    void reverseString(vector<char>& chars) {
        int left = 0, right = (int)chars.size() - 1;
        while (left < right) {
            swap(chars[left], chars[right]);
            left++;
            right--;
        }
    }
};`,
    },
  },
  {
    slug: "remove-element",
    title: "Remove Element",
    difficulty: "easy",
    topic: "Arrays",
    statement:
      "Take every copy of `val` out of `nums`, in place. Move the items that are not `val` into the first `k` places and return `k`. Those kept items may be in any order, and what is left after them does not matter.",
    constraints: ["0 ≤ nums.length ≤ 100", "0 ≤ nums[i], val ≤ 100", "Use O(1) extra memory"],
    examples: [
      { input: "nums = [3,2,2,3], val = 3", output: "2, nums = [2,2,_,_]", explanation: "Both 3s are gone and two items remain." },
      { input: "nums = [1], val = 1", output: "0, nums = [_]", explanation: "" },
    ],
    signature: { kind: "function", name: "removeElement", params: [{ name: "nums", type: "int[]" }, { name: "val", type: "int" }], returns: "int" },
    resultFrom: "prefix",
    match: "any-order",
    tests: [
      { args: [[3, 2, 2, 3], 3], expected: [2, 2] },
      { args: [[0, 1, 2, 2, 3, 0, 4, 2], 2], expected: [0, 1, 3, 0, 4] },
      { args: [[1], 1], expected: [] },
      { args: [[], 5], expected: [] },
      { args: [[4, 5, 6], 9], expected: [4, 5, 6] },
      { args: [[7, 7, 7], 7], expected: [] },
      { args: [[2, 2, 8], 2], expected: [8] },
      { args: [[1, 9, 9], 9], expected: [1] },
    ],
    hints: [
      "You do not need to delete anything. You only need the survivors at the front.",
      "Read every item with one index and keep a second index for the next free place.",
      "Copy an item to the free place only when it differs from `val`, then advance that place.",
    ],
    approach:
      "A write index starts at 0. Each item that is not `val` is copied there and the index moves on, so it never passes the item being read. When the loop ends the index equals the number of items kept.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => i % 2), 0] },
    solutions: {
      javascript: `function removeElement(nums, val) {
  let write = 0;
  for (let read = 0; read < nums.length; read++) {
    if (nums[read] !== val) {
      nums[write] = nums[read];
      write++;
    }
  }
  return write;
}`,
      python: `def remove_element(nums: list[int], val: int) -> int:
    write = 0
    for read in range(len(nums)):
        if nums[read] != val:
            nums[write] = nums[read]
            write += 1
    return write`,
      java: `class Solution {
    public int removeElement(int[] nums, int val) {
        int write = 0;
        for (int read = 0; read < nums.length; read++) {
            if (nums[read] != val) {
                nums[write] = nums[read];
                write++;
            }
        }
        return write;
    }
}`,
      cpp: `class Solution {
public:
    int removeElement(vector<int>& nums, int val) {
        int write = 0;
        for (int read = 0; read < (int)nums.size(); read++) {
            if (nums[read] != val) {
                nums[write] = nums[read];
                write++;
            }
        }
        return write;
    }
};`,
    },
  },
  {
    slug: "merge-sorted-array",
    title: "Merge Sorted Array",
    difficulty: "easy",
    topic: "Arrays",
    statement:
      "`nums1` and `nums2` are each sorted from small to large. The first `m` items of `nums1` are its real values and it ends with `n` spare zeros; `nums2` holds `n` values. Merge everything into `nums1` in sorted order, in place. Return nothing: the judge reads `nums1` after your function ends.",
    constraints: ["nums1.length = m + n", "nums2.length = n", "1 ≤ m + n ≤ 200", "-10⁹ ≤ values ≤ 10⁹"],
    examples: [{ input: "nums1 = [1,4,7,0,0], m = 3, nums2 = [2,5], n = 2", output: "[1,2,4,5,7]", explanation: "" }],
    signature: {
      kind: "function",
      name: "merge",
      params: [{ name: "nums1", type: "int[]" }, { name: "m", type: "int" }, { name: "nums2", type: "int[]" }, { name: "n", type: "int" }],
      returns: "void",
    },
    resultFrom: "first-arg",
    tests: [
      { args: [[1, 4, 7, 0, 0], 3, [2, 5], 2], expected: [1, 2, 4, 5, 7] },
      { args: [[0], 0, [3], 1], expected: [3] },
      { args: [[5, 0], 1, [2], 1], expected: [2, 5] },
      { args: [[6], 1, [], 0], expected: [6] },
      { args: [[4, 5, 6, 0, 0, 0], 3, [1, 2, 3], 3], expected: [1, 2, 3, 4, 5, 6] },
      { args: [[1, 2, 3, 0, 0], 3, [8, 9], 2], expected: [1, 2, 3, 8, 9] },
      { args: [[2, 2, 0, 0], 2, [2, 2], 2], expected: [2, 2, 2, 2] },
      { args: [[-3, 0, 0, 0, 0], 2, [-5, -1, 4], 3], expected: [-5, -3, -1, 0, 4] },
    ],
    hints: [
      "Filling `nums1` from the front would overwrite values you still need. Where is the free space?",
      "The largest value of all belongs in the very last place.",
      "Compare the last unused items of both lists, write the larger one at the back, and step inwards until `nums2` is used up.",
    ],
    approach:
      "Fill `nums1` from the back, always placing the larger of the two last unused values. The write position stays ahead of the unread part of `nums1`, and once `nums2` is used up the rest is already in place.",
    optimalTime: "O(m + n)",
    optimalSpace: "O(1)",
    growth: {
      size: "items in both lists",
      time: "n",
      space: "1",
      input: (n) => {
        const m = Math.ceil(n / 2);
        return [[...Array.from({ length: m }, (_, i) => n + i), ...Array.from({ length: n - m }, () => 0)], m, Array.from({ length: n - m }, (_, i) => i), n - m];
      },
    },
    solutions: {
      javascript: `function merge(nums1, m, nums2, n) {
  let first = m - 1;
  let second = n - 1;
  let write = m + n - 1;
  while (second >= 0) {
    if (first >= 0 && nums1[first] > nums2[second]) {
      nums1[write] = nums1[first];
      first--;
    } else {
      nums1[write] = nums2[second];
      second--;
    }
    write--;
  }
}`,
      python: `def merge(nums1: list[int], m: int, nums2: list[int], n: int) -> None:
    first, second, write = m - 1, n - 1, m + n - 1
    while second >= 0:
        if first >= 0 and nums1[first] > nums2[second]:
            nums1[write] = nums1[first]
            first -= 1
        else:
            nums1[write] = nums2[second]
            second -= 1
        write -= 1`,
      java: `class Solution {
    public void merge(int[] nums1, int m, int[] nums2, int n) {
        int first = m - 1, second = n - 1, write = m + n - 1;
        while (second >= 0) {
            if (first >= 0 && nums1[first] > nums2[second]) {
                nums1[write] = nums1[first];
                first--;
            } else {
                nums1[write] = nums2[second];
                second--;
            }
            write--;
        }
    }
}`,
      cpp: `class Solution {
public:
    void merge(vector<int>& nums1, int m, vector<int>& nums2, int n) {
        int first = m - 1, second = n - 1, write = m + n - 1;
        while (second >= 0) {
            if (first >= 0 && nums1[first] > nums2[second]) {
                nums1[write] = nums1[first];
                first--;
            } else {
                nums1[write] = nums2[second];
                second--;
            }
            write--;
        }
    }
};`,
    },
  },
  {
    slug: "move-zeros",
    title: "Move Zeroes",
    difficulty: "easy",
    topic: "Arrays",
    statement:
      "Move every zero in `nums` to the end, in place, while the other numbers keep the order they had. Do not use a second array. Return nothing: the judge reads `nums` after your function ends.",
    constraints: ["1 ≤ nums.length ≤ 10⁴", "-2³¹ ≤ nums[i] ≤ 2³¹ - 1", "Use O(1) extra memory"],
    examples: [{ input: "nums = [0,5,0,3]", output: "[5,3,0,0]", explanation: "5 still comes before 3." }],
    signature: { kind: "function", name: "moveZeroes", params: [{ name: "nums", type: "int[]" }], returns: "void" },
    resultFrom: "first-arg",
    tests: [
      { args: [[0, 5, 0, 3]], expected: [5, 3, 0, 0] },
      { args: [[0, 1]], expected: [1, 0] },
      { args: [[0]], expected: [0] },
      { args: [[1, 2, 3]], expected: [1, 2, 3] },
      { args: [[4, 0, 0]], expected: [4, 0, 0] },
      { args: [[0, 0, 0, 9]], expected: [9, 0, 0, 0] },
      { args: [[-1, 0, -2, 0, 3, 3]], expected: [-1, -2, 3, 3, 0, 0] },
    ],
    hints: [
      "Think about where the non-zero numbers should go rather than where the zeros should go.",
      "Keep the position where the next non-zero number belongs.",
      "When you meet a non-zero number, swap it into that position and move the position on.",
    ],
    approach:
      "One index marks where the next non-zero value belongs. Scanning left to right, each non-zero value is swapped into that place; everything between the two indexes is zero, so the order of the others is kept.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => (i < n / 2 ? 0 : i))] },
    solutions: {
      javascript: `function moveZeroes(nums) {
  let write = 0;
  for (let read = 0; read < nums.length; read++) {
    if (nums[read] !== 0) {
      const held = nums[write];
      nums[write] = nums[read];
      nums[read] = held;
      write++;
    }
  }
}`,
      python: `def move_zeroes(nums: list[int]) -> None:
    write = 0
    for read in range(len(nums)):
        if nums[read] != 0:
            nums[write], nums[read] = nums[read], nums[write]
            write += 1`,
      java: `class Solution {
    public void moveZeroes(int[] nums) {
        int write = 0;
        for (int read = 0; read < nums.length; read++) {
            if (nums[read] != 0) {
                int held = nums[write];
                nums[write] = nums[read];
                nums[read] = held;
                write++;
            }
        }
    }
}`,
      cpp: `class Solution {
public:
    void moveZeroes(vector<int>& nums) {
        int write = 0;
        for (int read = 0; read < (int)nums.size(); read++) {
            if (nums[read] != 0) {
                swap(nums[write], nums[read]);
                write++;
            }
        }
    }
};`,
    },
  },
  {
    slug: "max-consecutive-ones",
    title: "Max Consecutive Ones",
    difficulty: "easy",
    topic: "Arrays",
    statement:
      "`nums` holds only 0s and 1s. Find the longest unbroken run of 1s and return its length. If there is no 1 at all, return 0.",
    constraints: ["1 ≤ nums.length ≤ 10⁵", "nums[i] is 0 or 1"],
    examples: [{ input: "nums = [1,1,0,1,1,1]", output: "3", explanation: "The last run of 1s is the longest." }],
    signature: { kind: "function", name: "findMaxConsecutiveOnes", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[1, 1, 0, 1, 1, 1]], expected: 3 },
      { args: [[1]], expected: 1 },
      { args: [[0]], expected: 0 },
      { args: [[1, 1, 1, 0, 1]], expected: 3 },
      { args: [[1, 1, 1, 1]], expected: 4 },
      { args: [[0, 0, 0]], expected: 0 },
      { args: [[1, 0, 1, 0, 1]], expected: 1 },
      { args: [[0, 1, 1, 0]], expected: 2 },
    ],
    hints: [
      "As you read along, how long is the run that ends at the current item?",
      "A 1 makes that run one longer and a 0 resets it.",
      "Keep the current run and the best run, and update the best as the current one grows.",
    ],
    approach:
      "Count the run of 1s ending at each position, resetting to 0 on every 0, and remember the largest count seen. Updating the best inside the loop also covers a run that reaches the end.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "n", space: "1", input: (n) => [Array.from({ length: n }, () => 1)] },
    solutions: {
      javascript: `function findMaxConsecutiveOnes(nums) {
  let run = 0;
  let best = 0;
  for (const value of nums) {
    run = value === 1 ? run + 1 : 0;
    if (run > best) best = run;
  }
  return best;
}`,
      python: `def find_max_consecutive_ones(nums: list[int]) -> int:
    run = best = 0
    for value in nums:
        run = run + 1 if value == 1 else 0
        if run > best:
            best = run
    return best`,
      java: `class Solution {
    public int findMaxConsecutiveOnes(int[] nums) {
        int run = 0, best = 0;
        for (int value : nums) {
            run = value == 1 ? run + 1 : 0;
            if (run > best) best = run;
        }
        return best;
    }
}`,
      cpp: `class Solution {
public:
    int findMaxConsecutiveOnes(vector<int>& nums) {
        int run = 0, best = 0;
        for (int value : nums) {
            run = value == 1 ? run + 1 : 0;
            if (run > best) best = run;
        }
        return best;
    }
};`,
    },
  },
  {
    slug: "missing-number",
    title: "Missing Number",
    difficulty: "easy",
    topic: "Arrays",
    statement:
      "`nums` holds `n` different numbers, all taken from the range 0 to `n`. That range has `n + 1` numbers, so exactly one is absent. Find it and return it.",
    constraints: ["1 ≤ n ≤ 10⁴", "0 ≤ nums[i] ≤ n", "All numbers are different"],
    examples: [{ input: "nums = [3,0,1]", output: "2", explanation: "The range is 0 to 3 and 2 is not there." }],
    signature: { kind: "function", name: "missingNumber", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[3, 0, 1]], expected: 2 },
      { args: [[0]], expected: 1 },
      { args: [[1]], expected: 0 },
      { args: [[0, 1]], expected: 2 },
      { args: [[2, 1]], expected: 0 },
      { args: [[0, 1, 2, 3, 5]], expected: 4 },
      { args: [[9, 6, 4, 2, 3, 5, 7, 0, 1]], expected: 8 },
    ],
    hints: [
      "You know exactly which numbers should be there. Compare that collection with what you got.",
      "A value combined with itself under XOR gives 0, and XOR does not care about order.",
      "XOR together every index, the number `n`, and every value. Only one number has no partner.",
    ],
    approach:
      "XOR all the numbers from 0 to `n` with all the values in `nums`. Every number that is present appears twice and cancels, leaving only the missing one, with no extra memory and no risk of overflow.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => i)] },
    solutions: {
      javascript: `function missingNumber(nums) {
  let missing = nums.length;
  for (let i = 0; i < nums.length; i++) {
    missing ^= i ^ nums[i];
  }
  return missing;
}`,
      python: `def missing_number(nums: list[int]) -> int:
    missing = len(nums)
    for i in range(len(nums)):
        missing ^= i ^ nums[i]
    return missing`,
      java: `class Solution {
    public int missingNumber(int[] nums) {
        int missing = nums.length;
        for (int i = 0; i < nums.length; i++) {
            missing ^= i ^ nums[i];
        }
        return missing;
    }
}`,
      cpp: `class Solution {
public:
    int missingNumber(vector<int>& nums) {
        int missing = (int)nums.size();
        for (int i = 0; i < (int)nums.size(); i++) {
            missing ^= i ^ nums[i];
        }
        return missing;
    }
};`,
    },
  },
  {
    slug: "single-number",
    title: "Single Number",
    difficulty: "easy",
    topic: "Arrays",
    statement:
      "Every value in `nums` appears exactly twice, except one that appears once. Find that lone value and return it. Aim to use only constant extra memory.",
    constraints: ["1 ≤ nums.length ≤ 3 × 10⁴", "nums.length is odd", "-3 × 10⁴ ≤ nums[i] ≤ 3 × 10⁴"],
    examples: [{ input: "nums = [4,1,2,1,2]", output: "4", explanation: "1 and 2 come in pairs." }],
    signature: { kind: "function", name: "singleNumber", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[4, 1, 2, 1, 2]], expected: 4 },
      { args: [[2, 2, 1]], expected: 1 },
      { args: [[7]], expected: 7 },
      { args: [[0, 5, 5]], expected: 0 },
      { args: [[-3, 8, -3]], expected: 8 },
      { args: [[6, 6, -9, 4, 4]], expected: -9 },
      { args: [[10, 20, 30, 20, 10]], expected: 30 },
    ],
    hints: [
      "Counting with a map works but costs memory. Is there an operation that makes a pair vanish?",
      "`a ^ a` is 0 and `a ^ 0` is `a`.",
      "XOR the whole list together. The order does not matter.",
    ],
    approach:
      "XOR every value into one running result. Each pair cancels to zero wherever its two copies sit, so what remains is the value without a partner. It works for negative numbers too.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: {
      size: "items in nums",
      time: "n",
      space: "1",
      input: (n) => [[...Array.from({ length: n >> 1 }, (_, i) => [i, i]).flat(), n]],
    },
    solutions: {
      javascript: `function singleNumber(nums) {
  let result = 0;
  for (const value of nums) {
    result ^= value;
  }
  return result;
}`,
      python: `def single_number(nums: list[int]) -> int:
    result = 0
    for value in nums:
        result ^= value
    return result`,
      java: `class Solution {
    public int singleNumber(int[] nums) {
        int result = 0;
        for (int value : nums) {
            result ^= value;
        }
        return result;
    }
}`,
      cpp: `class Solution {
public:
    int singleNumber(vector<int>& nums) {
        int result = 0;
        for (int value : nums) {
            result ^= value;
        }
        return result;
    }
};`,
    },
  },
];
