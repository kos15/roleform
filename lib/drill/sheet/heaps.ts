import type { SheetProblem } from "./types";

export const HEAPS: SheetProblem[] = [
  {
    slug: "kth-largest-element",
    title: "Kth Largest Element in an Array",
    difficulty: "medium",
    topic: "Heaps",
    statement:
      "Given an integer array `nums` and a number `k`, imagine the array sorted from largest to smallest. Return the value in position `k`, counting from 1. Repeated values each take a position of their own.",
    constraints: ["1 ≤ k ≤ length of nums ≤ 10⁵", "-10⁴ ≤ values ≤ 10⁴"],
    examples: [{ input: "nums = [3,2,1,5,6,4], k = 2", output: "5", explanation: "The largest is 6 and the next is 5." }],
    signature: { kind: "function", name: "findKthLargest", params: [{ name: "nums", type: "int[]" }, { name: "k", type: "int" }], returns: "int" },
    tests: [
      { args: [[3, 2, 1, 5, 6, 4], 2], expected: 5 },
      { args: [[3, 2, 3, 1, 2, 4, 5, 5, 6], 4], expected: 4 },
      { args: [[7], 1], expected: 7 },
      { args: [[2, 1], 2], expected: 1 },
      { args: [[5, 5, 5, 5], 3], expected: 5 },
      { args: [[-1, -5, -3, -2], 2], expected: -2 },
      { args: [[1, 2, 3, 4, 5], 5], expected: 1 },
      { args: [[9, 8, 7, 6, 5], 1], expected: 9 },
    ],
    hints: [
      "Sorting works, but it orders far more than you were asked for.",
      "Only the k largest values seen so far matter. Which of them is the answer?",
      "Keep a min-heap of at most k values: add each number, and drop the smallest whenever there are more than k.",
    ],
    approach:
      "Keep the k largest values seen so far in a min-heap. A new value only gets in by being larger than the smallest of them, which it then replaces. At the end the root is the kth largest.",
    optimalTime: "O(n log k)",
    optimalSpace: "O(k)",
    growth: { size: "items in nums (k is half of n)", time: "n log n", space: "n", input: (n) => [Array.from({ length: n }, (_, i) => i), n >> 1] },
    solutions: {
      javascript: `function findKthLargest(nums, k) {
  const heap = [];
  for (const x of nums) {
    if (heap.length < k) {
      let i = heap.length;
      while (i > 0 && heap[(i - 1) >> 1] > x) {
        heap[i] = heap[(i - 1) >> 1];
        i = (i - 1) >> 1;
      }
      heap[i] = x;
    } else if (x > heap[0]) {
      let i = 0;
      while (2 * i + 1 < k) {
        let child = 2 * i + 1;
        if (child + 1 < k && heap[child + 1] < heap[child]) child++;
        if (heap[child] >= x) break;
        heap[i] = heap[child];
        i = child;
      }
      heap[i] = x;
    }
  }
  return heap[0];
}`,
      python: `import heapq


def find_kth_largest(nums: list[int], k: int) -> int:
    heap = []
    for x in nums:
        heapq.heappush(heap, x)
        if len(heap) > k:
            heapq.heappop(heap)
    return heap[0]`,
      java: `class Solution {
    public int findKthLargest(int[] nums, int k) {
        PriorityQueue<Integer> heap = new PriorityQueue<>();
        for (int x : nums) {
            heap.add(x);
            if (heap.size() > k) heap.poll();
        }
        return heap.peek();
    }
}`,
      cpp: `class Solution {
public:
    int findKthLargest(vector<int>& nums, int k) {
        priority_queue<int, vector<int>, greater<int>> heap;
        for (int x : nums) {
            heap.push(x);
            if ((int)heap.size() > k) heap.pop();
        }
        return heap.top();
    }
};`,
    },
  },
  {
    slug: "kth-largest-in-stream",
    title: "Kth Largest Element in a Stream",
    difficulty: "medium",
    topic: "Heaps",
    statement:
      "Numbers arrive one at a time and you must keep track of the kth largest. The class starts with `k` and the numbers `nums` seen so far. `add(val)` records one more number and returns the kth largest of everything seen, with repeats counted separately. When `add` is called there are always at least `k` numbers, counting the new one.",
    constraints: ["1 ≤ k ≤ 10⁴", "0 ≤ length of nums ≤ 10⁴", "-10⁴ ≤ values ≤ 10⁴", "At most 10⁴ calls to add"],
    examples: [{ input: "KthLargest(3, [4,5,8,2]), add(3), add(5), add(10)", output: "4, 5, 5", explanation: "After adding 3 the three largest are 8, 5 and 4." }],
    signature: {
      kind: "class",
      name: "KthLargest",
      init: [{ name: "k", type: "int" }, { name: "nums", type: "int[]" }],
      methods: [{ name: "add", params: [{ name: "val", type: "int" }], returns: "int" }],
    },
    tests: [
      { args: [[3, [4, 5, 8, 2]], [["add", 3], ["add", 5], ["add", 10], ["add", 9], ["add", 4]]], expected: [4, 5, 5, 8, 8] },
      { args: [[1, []], [["add", 5], ["add", 3], ["add", 8]]], expected: [5, 5, 8] },
      { args: [[2, [1]], [["add", 2], ["add", 3]]], expected: [1, 2] },
      { args: [[1, [-1]], [["add", -5], ["add", -1], ["add", 0]]], expected: [-1, -1, 0] },
      { args: [[3, [5, 5]], [["add", 5], ["add", 5], ["add", 6]]], expected: [5, 5, 5] },
      { args: [[4, [7, 7, 7, 7, 8, 3]], [["add", 2], ["add", 10], ["add", 9], ["add", 9]]], expected: [7, 7, 7, 8] },
    ],
    hints: [
      "Sorting everything again after each number repeats almost all the work.",
      "A number that is not among the k largest now will never be again.",
      "Keep just the k largest in a min-heap. Its smallest is the answer.",
    ],
    approach:
      "Hold the k largest numbers in a min-heap, built by adding the starting numbers one by one. Each new number goes in and, if there are now more than k, the smallest leaves. The root is then the kth largest.",
    optimalTime: "O(log k) per add",
    optimalSpace: "O(k)",
    growth: {
      size: "numbers in nums (k is half of n, then n calls to add)",
      time: "n log n",
      space: "n",
      input: (n) => [[n >> 1, Array.from({ length: n }, (_, i) => i)], Array.from({ length: n }, (_, i) => ["add", n + i])],
    },
    solutions: {
      javascript: `class KthLargest {
  constructor(k, nums) {
    this.k = k;
    this.heap = [];
    for (const x of nums) this.add(x);
  }

  add(val) {
    const heap = this.heap;
    if (heap.length < this.k) {
      let i = heap.length;
      while (i > 0 && heap[(i - 1) >> 1] > val) {
        heap[i] = heap[(i - 1) >> 1];
        i = (i - 1) >> 1;
      }
      heap[i] = val;
    } else if (val > heap[0]) {
      let i = 0;
      while (2 * i + 1 < heap.length) {
        let child = 2 * i + 1;
        if (child + 1 < heap.length && heap[child + 1] < heap[child]) child++;
        if (heap[child] >= val) break;
        heap[i] = heap[child];
        i = child;
      }
      heap[i] = val;
    }
    return heap[0];
  }
}`,
      python: `import heapq


class KthLargest:
    def __init__(self, k: int, nums: list[int]):
        self.k = k
        self.heap = []
        for x in nums:
            self.add(x)

    def add(self, val: int) -> int:
        heapq.heappush(self.heap, val)
        if len(self.heap) > self.k:
            heapq.heappop(self.heap)
        return self.heap[0]`,
      java: `class KthLargest {
    private final PriorityQueue<Integer> heap = new PriorityQueue<>();
    private final int k;

    public KthLargest(int k, int[] nums) {
        this.k = k;
        for (int x : nums) add(x);
    }

    public int add(int val) {
        heap.add(val);
        if (heap.size() > k) heap.poll();
        return heap.peek();
    }
}`,
      cpp: `class KthLargest {
    priority_queue<int, vector<int>, greater<int>> heap;
    int size;

public:
    KthLargest(int k, vector<int>& nums) : size(k) {
        for (int x : nums) add(x);
    }

    int add(int val) {
        heap.push(val);
        if ((int)heap.size() > size) heap.pop();
        return heap.top();
    }
};`,
    },
  },
  {
    slug: "last-stone-weight",
    title: "Last Stone Weight",
    difficulty: "easy",
    topic: "Heaps",
    statement:
      "You have stones with the weights in `stones`. Each turn, take the two heaviest and smash them together. If they weigh the same, both are destroyed; otherwise one stone remains, weighing the difference. Return the weight of the last stone, or 0 if none is left.",
    constraints: ["1 ≤ number of stones ≤ 1000", "1 ≤ weight ≤ 1000"],
    examples: [{ input: "stones = [2,7,4,1,8,1]", output: "1", explanation: "8 and 7 leave 1, then 4 and 2 leave 2, then 2 and 1 leave 1, and the two 1s cancel, leaving 1." }],
    signature: { kind: "function", name: "lastStoneWeight", params: [{ name: "stones", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[2, 7, 4, 1, 8, 1]], expected: 1 },
      { args: [[1]], expected: 1 },
      { args: [[10, 4]], expected: 6 },
      { args: [[3, 3]], expected: 0 },
      { args: [[5, 5, 5]], expected: 5 },
      { args: [[9, 3, 2, 10]], expected: 0 },
      { args: [[31, 26, 33, 21, 40]], expected: 9 },
      { args: [[1000, 1, 1, 1]], expected: 997 },
    ],
    hints: [
      "You keep needing the largest item of a collection that changes.",
      "A max-heap gives the largest item and takes new ones quickly.",
      "Pop two, push their difference if it is not zero, and repeat while at least two stones remain.",
    ],
    approach:
      "Put every weight in a max-heap. Take out the two largest and put back their difference when there is one. Each turn removes at least one stone, so there are fewer than n turns of O(log n) each.",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n)",
    growth: { size: "stones", time: "n log n", space: "n", input: (n, rand) => [Array.from({ length: n }, () => 1 + Math.floor(rand() * 1000))] },
    solutions: {
      javascript: `function lastStoneWeight(stones) {
  const heap = [];
  const push = (x) => {
    let i = heap.length;
    while (i > 0 && heap[(i - 1) >> 1] < x) {
      heap[i] = heap[(i - 1) >> 1];
      i = (i - 1) >> 1;
    }
    heap[i] = x;
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length === 0) return top;
    let i = 0;
    while (2 * i + 1 < heap.length) {
      let child = 2 * i + 1;
      if (child + 1 < heap.length && heap[child + 1] > heap[child]) child++;
      if (heap[child] <= last) break;
      heap[i] = heap[child];
      i = child;
    }
    heap[i] = last;
    return top;
  };
  for (const stone of stones) push(stone);
  while (heap.length > 1) {
    const difference = pop() - pop();
    if (difference > 0) push(difference);
  }
  return heap.length === 0 ? 0 : heap[0];
}`,
      python: `import heapq


def last_stone_weight(stones: list[int]) -> int:
    heap = [-stone for stone in stones]
    heapq.heapify(heap)
    while len(heap) > 1:
        first = -heapq.heappop(heap)
        second = -heapq.heappop(heap)
        if first > second:
            heapq.heappush(heap, second - first)
    return -heap[0] if heap else 0`,
      java: `class Solution {
    public int lastStoneWeight(int[] stones) {
        PriorityQueue<Integer> heap = new PriorityQueue<>(Collections.reverseOrder());
        for (int stone : stones) heap.add(stone);
        while (heap.size() > 1) {
            int first = heap.poll();
            int second = heap.poll();
            if (first > second) heap.add(first - second);
        }
        return heap.isEmpty() ? 0 : heap.peek();
    }
}`,
      cpp: `class Solution {
public:
    int lastStoneWeight(vector<int>& stones) {
        priority_queue<int> heap(stones.begin(), stones.end());
        while (heap.size() > 1) {
            int first = heap.top();
            heap.pop();
            int second = heap.top();
            heap.pop();
            if (first > second) heap.push(first - second);
        }
        return heap.empty() ? 0 : heap.top();
    }
};`,
    },
  },
  {
    slug: "top-k-frequent",
    title: "Top K Frequent Elements",
    difficulty: "medium",
    topic: "Heaps",
    statement:
      "Given an integer array `nums` and a number `k`, find the `k` values that occur most often. Return them in any order. The input is chosen so that exactly one set of `k` values qualifies.",
    constraints: ["1 ≤ length of nums ≤ 10⁵", "1 ≤ k ≤ number of different values", "The answer is unique"],
    examples: [{ input: "nums = [1,1,1,2,2,3], k = 2", output: "[1,2]", explanation: "1 appears three times and 2 twice." }],
    signature: { kind: "function", name: "topKFrequent", params: [{ name: "nums", type: "int[]" }, { name: "k", type: "int" }], returns: "int[]" },
    match: "any-order",
    tests: [
      { args: [[1, 1, 1, 2, 2, 3], 2], expected: [1, 2] },
      { args: [[1], 1], expected: [1] },
      { args: [[4, 4, 5], 1], expected: [4] },
      { args: [[7, 7, 7, 7], 1], expected: [7] },
      { args: [[3, 1, 2], 3], expected: [1, 2, 3] },
      { args: [[-1, -1, 2, 2, 2, 0], 2], expected: [2, -1] },
      { args: [[5, 6, 6, 8, 8, 8, 9, 9, 9, 9], 3], expected: [9, 8, 6] },
    ],
    hints: [
      "Count first. Then the question is only about the counts.",
      "A count can never be larger than the length of the array.",
      "Make one list per possible count, drop each value into the list for its count, and read the lists from the highest count down.",
    ],
    approach:
      "Count each value, then file it in a bucket numbered by its count. Counts run from 1 to n, so walking the buckets from the top collects the most frequent values without sorting.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    growth: { size: "items in nums", time: "n", space: "n", input: (n) => [Array.from({ length: n }, (_, i) => i >> 1), n >> 1] },
    solutions: {
      javascript: `function topKFrequent(nums, k) {
  const counts = new Map();
  for (const x of nums) counts.set(x, (counts.get(x) ?? 0) + 1);
  const buckets = [];
  for (let i = 0; i <= nums.length; i++) buckets.push([]);
  for (const [value, count] of counts) buckets[count].push(value);
  const top = [];
  for (let count = nums.length; top.length < k; count--) {
    for (const value of buckets[count]) top.push(value);
  }
  return top;
}`,
      python: `def top_kfrequent(nums: list[int], k: int) -> list[int]:
    counts = {}
    for x in nums:
        counts[x] = counts.get(x, 0) + 1
    buckets = [[] for _ in range(len(nums) + 1)]
    for value, count in counts.items():
        buckets[count].append(value)
    top = []
    count = len(nums)
    while len(top) < k:
        top.extend(buckets[count])
        count -= 1
    return top`,
      java: `class Solution {
    public int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> counts = new HashMap<>();
        for (int x : nums) counts.merge(x, 1, Integer::sum);
        List<List<Integer>> buckets = new ArrayList<>();
        for (int i = 0; i <= nums.length; i++) buckets.add(new ArrayList<>());
        for (Map.Entry<Integer, Integer> entry : counts.entrySet()) buckets.get(entry.getValue()).add(entry.getKey());
        int[] top = new int[k];
        int size = 0;
        for (int count = nums.length; size < k; count--) {
            for (int value : buckets.get(count)) top[size++] = value;
        }
        return top;
    }
}`,
      cpp: `class Solution {
public:
    vector<int> topKFrequent(vector<int>& nums, int k) {
        unordered_map<int, int> counts;
        for (int x : nums) counts[x]++;
        vector<vector<int>> buckets(nums.size() + 1);
        for (auto& [value, count] : counts) buckets[count].push_back(value);
        vector<int> top;
        for (int count = (int)nums.size(); (int)top.size() < k; count--) {
            for (int value : buckets[count]) top.push_back(value);
        }
        return top;
    }
};`,
    },
  },
  {
    slug: "kth-smallest-in-matrix",
    title: "Kth Smallest Element in a Sorted Matrix",
    difficulty: "medium",
    topic: "Heaps",
    statement:
      "`matrix` is an n × n grid in which every row is sorted from left to right and every column from top to bottom, smallest first. If all its values were listed in sorted order, repeats included, return the one in position `k`, counting from 1.",
    constraints: ["1 ≤ n ≤ 300", "-10⁹ ≤ values ≤ 10⁹", "1 ≤ k ≤ n²"],
    examples: [{ input: "matrix = [[1,5,9],[10,11,13],[12,13,15]], k = 8", output: "13", explanation: "In order: 1, 5, 9, 10, 11, 12, 13, 13, 15." }],
    signature: { kind: "function", name: "kthSmallest", params: [{ name: "matrix", type: "int[][]" }, { name: "k", type: "int" }], returns: "int" },
    tests: [
      { args: [[[1, 5, 9], [10, 11, 13], [12, 13, 15]], 8], expected: 13 },
      { args: [[[-5]], 1], expected: -5 },
      { args: [[[1, 2], [3, 4]], 3], expected: 3 },
      { args: [[[1, 3], [2, 4]], 2], expected: 2 },
      { args: [[[2, 2], [2, 2]], 3], expected: 2 },
      { args: [[[1, 4, 7], [2, 5, 8], [3, 6, 9]], 1], expected: 1 },
      { args: [[[1, 4, 7], [2, 5, 8], [3, 6, 9]], 9], expected: 9 },
      { args: [[[-1000000000, 0], [0, 1000000000]], 4], expected: 1000000000 },
      { args: [[[1, 2, 100], [3, 4, 101], [50, 60, 102]], 5], expected: 50 },
    ],
    hints: [
      "Both rows and columns are sorted. Merging the rows with a heap works; can you avoid storing anything?",
      "For any number x, you can count the entries that are at most x in one walk across the grid.",
      "Binary search on the value, between the two corners: find the smallest x with at least k entries at or below it.",
    ],
    approach:
      "Search over values, not positions. Starting at the bottom left, one walk of at most 2n steps counts the entries no larger than the middle value. The smallest value whose count reaches k is in the matrix and is the answer.",
    optimalTime: "O(n log(max - min))",
    optimalSpace: "O(1)",
    growth: {
      size: "rows (the grid is n × n)",
      time: "n log n",
      space: "1",
      sizes: [4, 8, 16, 32, 64],
      input: (n) => [Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => r * n + c)), (n * n) >> 1],
    },
    solutions: {
      javascript: `function kthSmallest(matrix, k) {
  const n = matrix.length;
  let low = matrix[0][0];
  let high = matrix[n - 1][n - 1];
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    let count = 0;
    let col = 0;
    for (let row = n - 1; row >= 0; row--) {
      while (col < n && matrix[row][col] <= middle) col++;
      count += col;
    }
    if (count < k) low = middle + 1;
    else high = middle;
  }
  return low;
}`,
      python: `def kth_smallest(matrix: list[list[int]], k: int) -> int:
    n = len(matrix)
    low, high = matrix[0][0], matrix[n - 1][n - 1]
    while low < high:
        middle = (low + high) // 2
        count = 0
        col = 0
        for row in range(n - 1, -1, -1):
            while col < n and matrix[row][col] <= middle:
                col += 1
            count += col
        if count < k:
            low = middle + 1
        else:
            high = middle
    return low`,
      java: `class Solution {
    public int kthSmallest(int[][] matrix, int k) {
        int n = matrix.length;
        int low = matrix[0][0], high = matrix[n - 1][n - 1];
        while (low < high) {
            int middle = low + (high - low) / 2;
            int count = 0, col = 0;
            for (int row = n - 1; row >= 0; row--) {
                while (col < n && matrix[row][col] <= middle) col++;
                count += col;
            }
            if (count < k) low = middle + 1;
            else high = middle;
        }
        return low;
    }
}`,
      cpp: `class Solution {
public:
    int kthSmallest(vector<vector<int>>& matrix, int k) {
        int n = (int)matrix.size();
        int low = matrix[0][0], high = matrix[n - 1][n - 1];
        while (low < high) {
            int middle = low + (high - low) / 2;
            int count = 0, col = 0;
            for (int row = n - 1; row >= 0; row--) {
                while (col < n && matrix[row][col] <= middle) col++;
                count += col;
            }
            if (count < k) low = middle + 1;
            else high = middle;
        }
        return low;
    }
};`,
    },
  },
];
