import type { SheetProblem } from "./types";

export const FOUNDATIONS: SheetProblem[] = [
  {
    slug: "sum-of-natural-numbers",
    title: "Sum of the First N Natural Numbers",
    difficulty: "easy",
    topic: "Foundations",
    statement:
      "You are given a whole number `n`. Add up every whole number from 1 to `n`, both ends included, and return the total. Try to do it without a loop.",
    constraints: ["1 ≤ n ≤ 10⁴"],
    examples: [
      { input: "n = 4", output: "10", explanation: "1 + 2 + 3 + 4 = 10." },
      { input: "n = 1", output: "1", explanation: "" },
    ],
    signature: { kind: "function", name: "sumTo", params: [{ name: "n", type: "int" }], returns: "int" },
    tests: [
      { args: [4], expected: 10 },
      { args: [1], expected: 1 },
      { args: [5], expected: 15 },
      { args: [2], expected: 3 },
      { args: [10], expected: 55 },
      { args: [101], expected: 5151 },
      { args: [10000], expected: 50005000 },
    ],
    hints: [
      "Write the numbers in a row, then write them again underneath in reverse order.",
      "Every column of those two rows adds up to the same value. How many columns are there?",
      "Two copies of the total make `n` columns of `n + 1` each.",
    ],
    approach:
      "Pair 1 with `n`, 2 with `n - 1`, and so on: every pair adds to `n + 1`. That gives the formula n × (n + 1) / 2, which takes the same few operations however large `n` is.",
    optimalTime: "O(1)",
    optimalSpace: "O(1)",
    growth: { size: "the number n", time: "1", space: "1", input: (n) => [n] },
    solutions: {
      javascript: `function sumTo(n) {
  return (n * (n + 1)) / 2;
}`,
      python: `def sum_to(n: int) -> int:
    return n * (n + 1) // 2`,
      java: `class Solution {
    public int sumTo(int n) {
        return n * (n + 1) / 2;
    }
}`,
      cpp: `class Solution {
public:
    int sumTo(int n) {
        return n * (n + 1) / 2;
    }
};`,
    },
  },
  {
    slug: "second-largest",
    title: "Second Largest Number",
    difficulty: "easy",
    topic: "Foundations",
    statement:
      "You are given a list of numbers `nums`, none of them negative. Find the second largest distinct value and return it. Copies of the largest value count as one value, so if there is no second distinct value, return -1.",
    constraints: ["1 ≤ nums.length ≤ 10⁵", "0 ≤ nums[i] ≤ 10⁹"],
    examples: [
      { input: "nums = [3,9,4]", output: "4", explanation: "9 is the largest and 4 comes next." },
      { input: "nums = [7,7]", output: "-1", explanation: "There is only one distinct value." },
    ],
    signature: { kind: "function", name: "secondLargest", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[3, 9, 4]], expected: 4 },
      { args: [[1, 2]], expected: 1 },
      { args: [[7, 7]], expected: -1 },
      { args: [[5]], expected: -1 },
      { args: [[10, 10, 8, 3]], expected: 8 },
      { args: [[0, 0, 1]], expected: 0 },
      { args: [[9, 8, 7, 6]], expected: 8 },
      { args: [[2, 5, 5, 4, 5]], expected: 4 },
    ],
    hints: [
      "Sorting works, but one pass over the list is enough.",
      "Remember two values as you go: the largest so far and the best one below it.",
      "A new largest pushes the old largest into second place. A value equal to the largest changes nothing.",
    ],
    approach:
      "Keep the largest and second largest seen so far, both starting at -1. A bigger value moves the largest down to second; a value strictly between the two replaces the second. One pass and two variables are enough.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => i)] },
    solutions: {
      javascript: `function secondLargest(nums) {
  let first = -1;
  let second = -1;
  for (const value of nums) {
    if (value > first) {
      second = first;
      first = value;
    } else if (value < first && value > second) {
      second = value;
    }
  }
  return second;
}`,
      python: `def second_largest(nums: list[int]) -> int:
    first, second = -1, -1
    for value in nums:
        if value > first:
            first, second = value, first
        elif second < value < first:
            second = value
    return second`,
      java: `class Solution {
    public int secondLargest(int[] nums) {
        int first = -1, second = -1;
        for (int value : nums) {
            if (value > first) {
                second = first;
                first = value;
            } else if (value < first && value > second) {
                second = value;
            }
        }
        return second;
    }
}`,
      cpp: `class Solution {
public:
    int secondLargest(vector<int>& nums) {
        int first = -1, second = -1;
        for (int value : nums) {
            if (value > first) {
                second = first;
                first = value;
            } else if (value < first && value > second) {
                second = value;
            }
        }
        return second;
    }
};`,
    },
  },
  {
    slug: "palindrome-number",
    title: "Palindrome Number",
    difficulty: "easy",
    topic: "Foundations",
    statement:
      "A number is a palindrome when its digits read the same from left to right and from right to left. Given an integer `x`, return `true` if it is one and `false` if not. A negative number never is, because of its minus sign. Solve it without turning the number into a string.",
    constraints: ["-2³¹ ≤ x ≤ 2³¹ - 1"],
    examples: [
      { input: "x = 1331", output: "true", explanation: "" },
      { input: "x = 120", output: "false", explanation: "Backwards it reads 021." },
    ],
    signature: { kind: "function", name: "isPalindrome", params: [{ name: "x", type: "int" }], returns: "bool" },
    tests: [
      { args: [121], expected: true },
      { args: [123], expected: false },
      { args: [7], expected: true },
      { args: [-121], expected: false },
      { args: [10], expected: false },
      { args: [0], expected: true },
      { args: [1221], expected: true },
      { args: [1231], expected: false },
      { args: [2147447412], expected: true },
      { args: [2147483647], expected: false },
    ],
    hints: [
      "`x % 10` gives the last digit and dividing by 10 drops it.",
      "You can build the number backwards one digit at a time, but the whole reverse might not fit in 32 bits.",
      "Reverse only the back half: stop once the reversed part is at least as large as what is left, then compare the two.",
    ],
    approach:
      "Move digits from the end of `x` onto a second number until that number is no smaller than what remains. The halves then match exactly, or match after dropping the middle digit. A number ending in 0 (other than 0 itself) is ruled out first, and no overflow can happen.",
    optimalTime: "O(d) for d digits",
    optimalSpace: "O(1)",
    growth: {
      size: "digits in x",
      time: "n",
      space: "1",
      sizes: [1, 3, 5, 7, 9],
      input: (n) => [Array.from({ length: n }, (_, i) => Math.min(i, n - 1 - i) + 1).reduce((x, digit) => x * 10 + digit, 0)],
    },
    solutions: {
      javascript: `function isPalindrome(x) {
  if (x < 0 || (x % 10 === 0 && x !== 0)) return false;
  let back = 0;
  while (x > back) {
    back = back * 10 + (x % 10);
    x = Math.floor(x / 10);
  }
  return x === back || x === Math.floor(back / 10);
}`,
      python: `def is_palindrome(x: int) -> bool:
    if x < 0 or (x % 10 == 0 and x != 0):
        return False
    back = 0
    while x > back:
        back = back * 10 + x % 10
        x //= 10
    return x == back or x == back // 10`,
      java: `class Solution {
    public boolean isPalindrome(int x) {
        if (x < 0 || (x % 10 == 0 && x != 0)) return false;
        int back = 0;
        while (x > back) {
            back = back * 10 + x % 10;
            x /= 10;
        }
        return x == back || x == back / 10;
    }
}`,
      cpp: `class Solution {
public:
    bool isPalindrome(int x) {
        if (x < 0 || (x % 10 == 0 && x != 0)) return false;
        int back = 0;
        while (x > back) {
            back = back * 10 + x % 10;
            x /= 10;
        }
        return x == back || x == back / 10;
    }
};`,
    },
  },
  {
    slug: "reverse-integer",
    title: "Reverse Integer",
    difficulty: "medium",
    topic: "Foundations",
    statement:
      "Given a 32-bit integer `x`, write its digits in the opposite order and keep its sign. Leading zeros disappear, so 120 becomes 21. If the result falls outside the signed 32-bit range, return 0; otherwise return the reversed number. Assume you cannot store anything wider than 32 bits.",
    constraints: ["-2³¹ ≤ x ≤ 2³¹ - 1"],
    examples: [
      { input: "x = -450", output: "-54", explanation: "The sign stays and the leading zero goes." },
      { input: "x = 1000000009", output: "0", explanation: "9000000001 is too large for 32 bits." },
    ],
    signature: { kind: "function", name: "reverse", params: [{ name: "x", type: "int" }], returns: "int" },
    tests: [
      { args: [123], expected: 321 },
      { args: [-450], expected: -54 },
      { args: [120], expected: 21 },
      { args: [0], expected: 0 },
      { args: [7], expected: 7 },
      { args: [1000000009], expected: 0 },
      { args: [-2147483648], expected: 0 },
      { args: [1463847412], expected: 2147483641 },
      { args: [-1463847412], expected: -2147483641 },
      { args: [1534236469], expected: 0 },
    ],
    hints: [
      "Take digits off the end of `x` and push them onto the end of the answer.",
      "The danger is the step `answer * 10 + digit`. Can you tell it will overflow before you do it?",
      "If the answer is already beyond 214748364 in either direction, one more digit cannot fit.",
    ],
    approach:
      "Pop the last digit of `x` and append it to the result until nothing is left. Before each append, compare the result with a tenth of the 32-bit limit and give up with 0 if it is past it. The final digit of a full-length input is at most 2, so no other check is needed.",
    optimalTime: "O(d) for d digits",
    optimalSpace: "O(1)",
    growth: {
      size: "digits in x",
      time: "n",
      space: "1",
      sizes: [1, 3, 5, 7, 9],
      input: (n) => [Array.from({ length: n }, (_, i) => i + 1).reduce((x, digit) => x * 10 + digit, 0)],
    },
    solutions: {
      javascript: `function reverse(x) {
  let result = 0;
  while (x !== 0) {
    if (result > 214748364 || result < -214748364) return 0;
    result = result * 10 + (x % 10);
    x = Math.trunc(x / 10);
  }
  return result;
}`,
      python: `def reverse(x: int) -> int:
    sign = -1 if x < 0 else 1
    x = abs(x)
    result = 0
    while x != 0:
        if result > 214748364:
            return 0
        result = result * 10 + x % 10
        x //= 10
    return sign * result`,
      java: `class Solution {
    public int reverse(int x) {
        int result = 0;
        while (x != 0) {
            if (result > 214748364 || result < -214748364) return 0;
            result = result * 10 + x % 10;
            x /= 10;
        }
        return result;
    }
}`,
      cpp: `class Solution {
public:
    int reverse(int x) {
        int result = 0;
        while (x != 0) {
            if (result > 214748364 || result < -214748364) return 0;
            result = result * 10 + x % 10;
            x /= 10;
        }
        return result;
    }
};`,
    },
  },
  {
    slug: "count-negatives",
    title: "Count Negative Numbers in an Array",
    difficulty: "easy",
    topic: "Foundations",
    statement:
      "You are given a list of integers `nums`. Count how many of them are below zero and return that count. Zero is not negative.",
    constraints: ["1 ≤ nums.length ≤ 10⁵", "-10⁹ ≤ nums[i] ≤ 10⁹"],
    examples: [{ input: "nums = [4,-2,0,-7]", output: "2", explanation: "Only -2 and -7 are below zero." }],
    signature: { kind: "function", name: "countNegatives", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[4, -2, 0, -7]], expected: 2 },
      { args: [[-1]], expected: 1 },
      { args: [[1, 2, 3]], expected: 0 },
      { args: [[0, 0]], expected: 0 },
      { args: [[-5, -5, -5]], expected: 3 },
      { args: [[-1000000000, 1000000000]], expected: 1 },
      { args: [[9, -8, 7, -6, 5, -4]], expected: 3 },
    ],
    hints: [
      "Each number can be judged on its own.",
      "Keep a counter that starts at 0 and walk the list once.",
      "Add one whenever the current value is strictly less than zero.",
    ],
    approach:
      "Look at every number once and add one to a counter when it is below zero. Nothing is known about the order, so every item has to be checked.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => -i - 1)] },
    solutions: {
      javascript: `function countNegatives(nums) {
  let count = 0;
  for (const value of nums) {
    if (value < 0) count++;
  }
  return count;
}`,
      python: `def count_negatives(nums: list[int]) -> int:
    count = 0
    for value in nums:
        if value < 0:
            count += 1
    return count`,
      java: `class Solution {
    public int countNegatives(int[] nums) {
        int count = 0;
        for (int value : nums) {
            if (value < 0) count++;
        }
        return count;
    }
}`,
      cpp: `class Solution {
public:
    int countNegatives(vector<int>& nums) {
        int count = 0;
        for (int value : nums) {
            if (value < 0) count++;
        }
        return count;
    }
};`,
    },
  },
  {
    slug: "smallest-number",
    title: "Find the Smallest Number in an Array",
    difficulty: "easy",
    topic: "Foundations",
    statement:
      "You are given a list of integers `nums` with at least one item, in no particular order. Find the smallest value in it and return it. Do it in a single pass.",
    constraints: ["1 ≤ nums.length ≤ 10⁵", "-10⁹ ≤ nums[i] ≤ 10⁹"],
    examples: [{ input: "nums = [8,3,11,5]", output: "3", explanation: "" }],
    signature: { kind: "function", name: "findSmallest", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[8, 3, 11, 5]], expected: 3 },
      { args: [[6]], expected: 6 },
      { args: [[2, 1]], expected: 1 },
      { args: [[-4, -9, -1]], expected: -9 },
      { args: [[7, 7, 7]], expected: 7 },
      { args: [[1, 2, 3, 4]], expected: 1 },
      { args: [[5, 4, 3, 0]], expected: 0 },
      { args: [[1000000000, -1000000000, 0]], expected: -1000000000 },
    ],
    hints: [
      "If you had already seen all but one item, what would you need to remember?",
      "Hold on to the best candidate so far and compare each new item with it.",
      "Start the candidate at the first item, not at zero, so that lists of large numbers work too.",
    ],
    approach:
      "Start with the first item as the smallest and compare every other item against it, replacing it when a smaller one appears. After one pass the candidate is no larger than anything in the list.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => n - i)] },
    solutions: {
      javascript: `function findSmallest(nums) {
  let smallest = nums[0];
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] < smallest) smallest = nums[i];
  }
  return smallest;
}`,
      python: `def find_smallest(nums: list[int]) -> int:
    smallest = nums[0]
    for value in nums:
        if value < smallest:
            smallest = value
    return smallest`,
      java: `class Solution {
    public int findSmallest(int[] nums) {
        int smallest = nums[0];
        for (int value : nums) {
            if (value < smallest) smallest = value;
        }
        return smallest;
    }
}`,
      cpp: `class Solution {
public:
    int findSmallest(vector<int>& nums) {
        int smallest = nums[0];
        for (int value : nums) {
            if (value < smallest) smallest = value;
        }
        return smallest;
    }
};`,
    },
  },
  {
    slug: "largest-number-in-array",
    title: "Find the Largest Number in an Array",
    difficulty: "easy",
    topic: "Foundations",
    statement:
      "You are given a list of integers `nums` with at least one item, in no particular order. Find the largest value in it and return it. Every value may be negative.",
    constraints: ["1 ≤ nums.length ≤ 10⁵", "-10⁹ ≤ nums[i] ≤ 10⁹"],
    examples: [{ input: "nums = [8,3,11,5]", output: "11", explanation: "" }],
    signature: { kind: "function", name: "findLargest", params: [{ name: "nums", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[8, 3, 11, 5]], expected: 11 },
      { args: [[6]], expected: 6 },
      { args: [[1, 2]], expected: 2 },
      { args: [[-4, -9, -2]], expected: -2 },
      { args: [[7, 7, 7]], expected: 7 },
      { args: [[9, 4, 3, 1]], expected: 9 },
      { args: [[0, -1, 0]], expected: 0 },
      { args: [[-1000000000, 1000000000]], expected: 1000000000 },
    ],
    hints: [
      "Read the list once and keep just one value as you go.",
      "That value is the largest you have met so far.",
      "Start it at the first item. Starting at zero gives the wrong answer when every value is negative.",
    ],
    approach:
      "Take the first item as the largest, then replace it whenever a bigger item turns up. One pass visits everything, so what is left at the end is the maximum.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "items in nums", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => i)] },
    solutions: {
      javascript: `function findLargest(nums) {
  let largest = nums[0];
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] > largest) largest = nums[i];
  }
  return largest;
}`,
      python: `def find_largest(nums: list[int]) -> int:
    largest = nums[0]
    for value in nums:
        if value > largest:
            largest = value
    return largest`,
      java: `class Solution {
    public int findLargest(int[] nums) {
        int largest = nums[0];
        for (int value : nums) {
            if (value > largest) largest = value;
        }
        return largest;
    }
}`,
      cpp: `class Solution {
public:
    int findLargest(vector<int>& nums) {
        int largest = nums[0];
        for (int value : nums) {
            if (value > largest) largest = value;
        }
        return largest;
    }
};`,
    },
  },
  {
    slug: "merge-sort",
    title: "Merge Sort",
    difficulty: "medium",
    topic: "Foundations",
    statement:
      "Sort the integers in `nums` from smallest to largest and return the sorted list, keeping every copy of repeated values. Write merge sort yourself instead of calling a built-in sort.",
    constraints: ["1 ≤ nums.length ≤ 5 × 10⁴", "-10⁹ ≤ nums[i] ≤ 10⁹"],
    examples: [{ input: "nums = [5,2,4,1]", output: "[1,2,4,5]", explanation: "[5,2] sorts to [2,5] and [4,1] to [1,4]; merging those gives the answer." }],
    signature: { kind: "function", name: "sortArray", params: [{ name: "nums", type: "int[]" }], returns: "int[]" },
    tests: [
      { args: [[5, 2, 4, 1]], expected: [1, 2, 4, 5] },
      { args: [[2, 1]], expected: [1, 2] },
      { args: [[3]], expected: [3] },
      { args: [[1, 2, 3, 4, 5]], expected: [1, 2, 3, 4, 5] },
      { args: [[5, 4, 3, 2, 1]], expected: [1, 2, 3, 4, 5] },
      { args: [[3, 1, 3, 1, 3]], expected: [1, 1, 3, 3, 3] },
      { args: [[0, -7, 12, -7, 5]], expected: [-7, -7, 0, 5, 12] },
      { args: [[1000000000, -1000000000, 0]], expected: [-1000000000, 0, 1000000000] },
    ],
    hints: [
      "A list of one item is already sorted. How could you combine two lists that are each sorted?",
      "Cut the list in half, sort each half the same way, then merge the two results.",
      "To merge, repeatedly take the smaller of the two front items, then append whatever is left over.",
    ],
    approach:
      "Split the list in two, sort each half by the same method, and merge them by always taking the smaller front item. Halving gives about log n levels and each level handles n items once.",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n)",
    growth: { size: "items in nums", time: "n log n", space: "n", input: (n, rand) => [Array.from({ length: n }, () => Math.floor(rand() * 1000))] },
    solutions: {
      javascript: `function sortArray(nums) {
  if (nums.length <= 1) return nums;
  const middle = Math.floor(nums.length / 2);
  const left = sortArray(nums.slice(0, middle));
  const right = sortArray(nums.slice(middle));
  const merged = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] <= right[j]) merged.push(left[i++]);
    else merged.push(right[j++]);
  }
  while (i < left.length) merged.push(left[i++]);
  while (j < right.length) merged.push(right[j++]);
  return merged;
}`,
      python: `def sort_array(nums: list[int]) -> list[int]:
    if len(nums) <= 1:
        return nums
    middle = len(nums) // 2
    left = sort_array(nums[:middle])
    right = sort_array(nums[middle:])
    merged = []
    i = j = 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:
            merged.append(left[i])
            i += 1
        else:
            merged.append(right[j])
            j += 1
    merged.extend(left[i:])
    merged.extend(right[j:])
    return merged`,
      java: `class Solution {
    public int[] sortArray(int[] nums) {
        if (nums.length <= 1) return nums;
        int middle = nums.length / 2;
        int[] left = sortArray(Arrays.copyOfRange(nums, 0, middle));
        int[] right = sortArray(Arrays.copyOfRange(nums, middle, nums.length));
        int[] merged = new int[nums.length];
        int i = 0, j = 0;
        for (int k = 0; k < merged.length; k++) {
            if (j == right.length || (i < left.length && left[i] <= right[j])) merged[k] = left[i++];
            else merged[k] = right[j++];
        }
        return merged;
    }
}`,
      cpp: `class Solution {
public:
    vector<int> sortArray(vector<int>& nums) {
        if (nums.size() <= 1) return nums;
        int middle = (int)nums.size() / 2;
        vector<int> front(nums.begin(), nums.begin() + middle);
        vector<int> back(nums.begin() + middle, nums.end());
        vector<int> left = sortArray(front);
        vector<int> right = sortArray(back);
        vector<int> merged;
        int i = 0, j = 0;
        while (i < (int)left.size() && j < (int)right.size()) {
            if (left[i] <= right[j]) merged.push_back(left[i++]);
            else merged.push_back(right[j++]);
        }
        while (i < (int)left.size()) merged.push_back(left[i++]);
        while (j < (int)right.size()) merged.push_back(right[j++]);
        return merged;
    }
};`,
    },
  },
  {
    slug: "power-of-two",
    title: "Power of Two",
    difficulty: "easy",
    topic: "Foundations",
    statement:
      "Given an integer `n`, decide whether it is a power of two, that is 1, 2, 4, 8 and so on. Return `true` if it is and `false` if not. `n` may be zero or negative, and neither of those is a power of two.",
    constraints: ["-2³¹ ≤ n ≤ 2³¹ - 1"],
    examples: [
      { input: "n = 16", output: "true", explanation: "16 is 2 × 2 × 2 × 2." },
      { input: "n = 12", output: "false", explanation: "" },
    ],
    signature: { kind: "function", name: "isPowerOfTwo", params: [{ name: "n", type: "int" }], returns: "bool" },
    tests: [
      { args: [16], expected: true },
      { args: [12], expected: false },
      { args: [1], expected: true },
      { args: [0], expected: false },
      { args: [-8], expected: false },
      { args: [2], expected: true },
      { args: [1073741824], expected: true },
      { args: [2147483647], expected: false },
      { args: [-2147483648], expected: false },
    ],
    hints: [
      "Write a few powers of two in binary. What do they have in common?",
      "Each has exactly one bit set. Subtracting 1 flips that bit and every bit below it.",
      "For a positive number, `n & (n - 1)` removes the lowest set bit. What should remain?",
    ],
    approach:
      "A power of two has a single 1 bit, so clearing its lowest set bit with `n & (n - 1)` leaves 0. Check that `n` is positive first, which rules out zero and the negatives.",
    optimalTime: "O(1)",
    optimalSpace: "O(1)",
    growth: { size: "the number n", time: "1", space: "1", input: (n) => [n] },
    solutions: {
      javascript: `function isPowerOfTwo(n) {
  return n > 0 && (n & (n - 1)) === 0;
}`,
      python: `def is_power_of_two(n: int) -> bool:
    return n > 0 and (n & (n - 1)) == 0`,
      java: `class Solution {
    public boolean isPowerOfTwo(int n) {
        return n > 0 && (n & (n - 1)) == 0;
    }
}`,
      cpp: `class Solution {
public:
    bool isPowerOfTwo(int n) {
        return n > 0 && (n & (n - 1)) == 0;
    }
};`,
    },
  },
];
