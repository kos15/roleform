import type { SheetProblem } from "./types";

export const GREEDY: SheetProblem[] = [
  {
    slug: "two-city-scheduling",
    title: "Two City Scheduling",
    difficulty: "medium",
    topic: "Greedy",
    statement: "An even number of people, `2m`, must be flown out, and `costs[i] = [a, b]` is the price of sending person `i` to city A or to city B. Exactly `m` people must go to each city. Return the smallest possible total price.",
    constraints: ["2 ≤ costs.length ≤ 100, and it is even", "1 ≤ a, b ≤ 1000"],
    examples: [
      { input: "costs = [[10,20],[30,200],[400,50],[30,20]]", output: "110", explanation: "Send the first two to A (10 + 30) and the last two to B (50 + 20)." },
      { input: "costs = [[5,5],[5,5]]", output: "10", explanation: "" },
    ],
    signature: { kind: "function", name: "twoCitySchedCost", params: [{ name: "costs", type: "int[][]" }], returns: "int" },
    tests: [
      { args: [[[10, 20], [30, 200], [400, 50], [30, 20]]], expected: 110 },
      { args: [[[1, 2], [3, 4]]], expected: 5 },
      { args: [[[5, 5], [5, 5]]], expected: 10 },
      { args: [[[10, 100], [20, 200]]], expected: 120 },
      { args: [[[100, 10], [200, 20]]], expected: 120 },
      { args: [[[1, 100], [1, 100], [1, 100], [1, 100]]], expected: 202 },
      { args: [[[259, 770], [448, 54], [926, 667], [184, 139], [840, 118], [577, 469]]], expected: 1859 },
      { args: [[[1, 2], [1, 1000]]], expected: 3 },
    ],
    hints: [
      "Imagine first sending everyone to city A. What does it cost to move one person to B instead?",
      "The change in price for person `i` is `b - a`. You must move exactly half the people.",
      "Start from the total of all A prices and add the smallest half of the `b - a` differences.",
    ],
    approach: "Send everyone to A, then move exactly half of them to B. Each move changes the total by `b - a` independently of the others, so the best choice is the half with the smallest differences.",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n)",
    growth: { size: "people in costs", time: "n log n", space: "n", input: (n, rand) => [Array.from({ length: n }, () => [1 + Math.floor(rand() * 1000), 1 + Math.floor(rand() * 1000)])] },
    solutions: {
      javascript: `function twoCitySchedCost(costs) {
  let total = 0;
  const moves = [];
  for (const [a, b] of costs) {
    total += a;
    moves.push(b - a);
  }
  moves.sort((x, y) => x - y);
  for (let i = 0; i < costs.length / 2; i++) total += moves[i];
  return total;
}`,
      python: `def two_city_sched_cost(costs: list[list[int]]) -> int:
    total = sum(a for a, _ in costs)
    moves = sorted(b - a for a, b in costs)
    return total + sum(moves[: len(costs) // 2])`,
      java: `class Solution {
    public int twoCitySchedCost(int[][] costs) {
        int total = 0;
        int[] moves = new int[costs.length];
        for (int i = 0; i < costs.length; i++) {
            total += costs[i][0];
            moves[i] = costs[i][1] - costs[i][0];
        }
        Arrays.sort(moves);
        for (int i = 0; i < costs.length / 2; i++) total += moves[i];
        return total;
    }
}`,
      cpp: `class Solution {
public:
    int twoCitySchedCost(vector<vector<int>>& costs) {
        int total = 0;
        vector<int> moves;
        for (auto& c : costs) {
            total += c[0];
            moves.push_back(c[1] - c[0]);
        }
        sort(moves.begin(), moves.end());
        for (int i = 0; i < (int)costs.size() / 2; i++) total += moves[i];
        return total;
    }
};`,
    },
  },
  {
    slug: "assign-cookies",
    title: "Assign Cookies",
    difficulty: "easy",
    topic: "Greedy",
    statement: "Child `i` is content only with a cookie of size at least `g[i]`, and `s[j]` is the size of cookie `j`. Each child gets at most one cookie and each cookie goes to at most one child. Return the largest number of children that can be content.",
    constraints: ["1 ≤ g.length ≤ 3 · 10⁴", "0 ≤ s.length ≤ 3 · 10⁴", "1 ≤ g[i], s[j] ≤ 2³¹ - 1"],
    examples: [
      { input: "g = [1,2,3], s = [1,1]", output: "1", explanation: "Both cookies have size 1, which only the first child accepts." },
      { input: "g = [1,2], s = [1,2,3]", output: "2", explanation: "" },
    ],
    signature: { kind: "function", name: "findContentChildren", params: [{ name: "g", type: "int[]" }, { name: "s", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[1, 2, 3], [1, 1]], expected: 1 },
      { args: [[1, 2], [1, 2, 3]], expected: 2 },
      { args: [[2], [5]], expected: 1 },
      { args: [[5], []], expected: 0 },
      { args: [[10, 9, 8, 7], [5, 6, 7, 8]], expected: 2 },
      { args: [[3, 3, 3], [3, 3]], expected: 2 },
      { args: [[4, 1, 2], [2, 1, 3]], expected: 2 },
      { args: [[1, 100], [100, 1]], expected: 2 },
      { args: [[7, 8], [1, 2, 3]], expected: 0 },
    ],
    hints: [
      "Which child is easiest to please?",
      "Sort both lists. A cookie too small for the least greedy waiting child is too small for everyone.",
      "Walk through the cookies from small to large and move to the next child each time a cookie satisfies the current one.",
    ],
    approach: "Sort children and cookies. Giving each child, from least to most demanding, the smallest cookie that satisfies them never wastes a larger cookie that someone else might need.",
    optimalTime: "O(n log n)",
    optimalSpace: "O(1) besides the sorting",
    growth: { size: "children (there are as many cookies)", time: "n log n", space: "1", input: (n, rand) => [Array.from({ length: n }, () => 1 + Math.floor(rand() * 1000)), Array.from({ length: n }, () => 1 + Math.floor(rand() * 1000))] },
    solutions: {
      javascript: `function findContentChildren(g, s) {
  g.sort((a, b) => a - b);
  s.sort((a, b) => a - b);
  let child = 0;
  for (let j = 0; j < s.length && child < g.length; j++) {
    if (s[j] >= g[child]) child++;
  }
  return child;
}`,
      python: `def find_content_children(g: list[int], s: list[int]) -> int:
    g.sort()
    s.sort()
    child = 0
    for size in s:
        if child < len(g) and size >= g[child]:
            child += 1
    return child`,
      java: `class Solution {
    public int findContentChildren(int[] g, int[] s) {
        Arrays.sort(g);
        Arrays.sort(s);
        int child = 0;
        for (int j = 0; j < s.length && child < g.length; j++) {
            if (s[j] >= g[child]) child++;
        }
        return child;
    }
}`,
      cpp: `class Solution {
public:
    int findContentChildren(vector<int>& g, vector<int>& s) {
        sort(g.begin(), g.end());
        sort(s.begin(), s.end());
        int child = 0;
        for (int j = 0; j < (int)s.size() && child < (int)g.size(); j++) {
            if (s[j] >= g[child]) child++;
        }
        return child;
    }
};`,
    },
  },
  {
    slug: "lemonade-change",
    title: "Lemonade Change",
    difficulty: "easy",
    topic: "Greedy",
    statement: "A lemonade stand charges 5 per glass, and customers in a queue each buy one glass, paying with a `5`, `10` or `20` note as listed in `bills`. You start with no money and must give each customer exact change before serving the next. Return `true` if every customer can be given change, and `false` otherwise.",
    constraints: ["1 ≤ bills.length ≤ 10⁵", "bills[i] is 5, 10 or 20"],
    examples: [
      { input: "bills = [5,5,5,10,20]", output: "true", explanation: "The 20 gets back one 10 and one 5." },
      { input: "bills = [5,5,10,10,20]", output: "false", explanation: "At the 20 there are two 10s but no 5, so 15 cannot be paid." },
    ],
    signature: { kind: "function", name: "lemonadeChange", params: [{ name: "bills", type: "int[]" }], returns: "bool" },
    tests: [
      { args: [[5, 5, 5, 10, 20]], expected: true },
      { args: [[5, 5, 10, 10, 20]], expected: false },
      { args: [[5]], expected: true },
      { args: [[10]], expected: false },
      { args: [[20]], expected: false },
      { args: [[5, 5, 5, 20]], expected: true },
      { args: [[5, 10, 10]], expected: false },
      { args: [[5, 5, 10, 20, 5, 5, 5, 5, 5, 5, 5, 5, 5, 10, 5, 5, 20, 5, 20, 5]], expected: true },
      { args: [[5, 5, 5, 5, 10, 20, 10]], expected: true },
    ],
    hints: [
      "Only the count of each note matters. Which counts do you need to keep?",
      "A 10 needs one 5 back. A 20 needs 15 back, and there are two ways to make it.",
      "For a 20, give a 10 and a 5 when you can: 5s are the more useful note, so keep them.",
    ],
    approach: "Count the 5s and 10s held. When paying back 15, using a 10 first is never worse, because a 5 can be used for both kinds of change while a 10 cannot.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "customers in bills", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => (i % 4 === 3 ? 20 : 5))] },
    solutions: {
      javascript: `function lemonadeChange(bills) {
  let fives = 0;
  let tens = 0;
  for (const bill of bills) {
    if (bill === 5) {
      fives++;
    } else if (bill === 10) {
      fives--;
      tens++;
    } else if (tens > 0) {
      tens--;
      fives--;
    } else {
      fives -= 3;
    }
    if (fives < 0) return false;
  }
  return true;
}`,
      python: `def lemonade_change(bills: list[int]) -> bool:
    fives = 0
    tens = 0
    for bill in bills:
        if bill == 5:
            fives += 1
        elif bill == 10:
            fives -= 1
            tens += 1
        elif tens > 0:
            tens -= 1
            fives -= 1
        else:
            fives -= 3
        if fives < 0:
            return False
    return True`,
      java: `class Solution {
    public boolean lemonadeChange(int[] bills) {
        int fives = 0;
        int tens = 0;
        for (int bill : bills) {
            if (bill == 5) {
                fives++;
            } else if (bill == 10) {
                fives--;
                tens++;
            } else if (tens > 0) {
                tens--;
                fives--;
            } else {
                fives -= 3;
            }
            if (fives < 0) return false;
        }
        return true;
    }
}`,
      cpp: `class Solution {
public:
    bool lemonadeChange(vector<int>& bills) {
        int fives = 0;
        int tens = 0;
        for (int bill : bills) {
            if (bill == 5) {
                fives++;
            } else if (bill == 10) {
                fives--;
                tens++;
            } else if (tens > 0) {
                tens--;
                fives--;
            } else {
                fives -= 3;
            }
            if (fives < 0) return false;
        }
        return true;
    }
};`,
    },
  },
  {
    slug: "best-time-stock-ii",
    title: "Best Time to Buy and Sell Stock II",
    difficulty: "medium",
    topic: "Greedy",
    statement: "`prices[i]` is the price of one share on day `i`. You may buy and sell as often as you like, but you can hold at most one share at a time, and you may sell and buy again on the same day. Return the largest total profit you can make, which is `0` if no trade helps.",
    constraints: ["1 ≤ prices.length ≤ 3 · 10⁴", "0 ≤ prices[i] ≤ 10⁴"],
    examples: [
      { input: "prices = [7,1,5,3,6,4]", output: "7", explanation: "Buy at 1 and sell at 5, then buy at 3 and sell at 6." },
      { input: "prices = [7,6,4,3,1]", output: "0", explanation: "The price only falls." },
    ],
    signature: { kind: "function", name: "maxProfit", params: [{ name: "prices", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[7, 1, 5, 3, 6, 4]], expected: 7 },
      { args: [[1, 2, 3, 4, 5]], expected: 4 },
      { args: [[7, 6, 4, 3, 1]], expected: 0 },
      { args: [[5]], expected: 0 },
      { args: [[3, 3, 3]], expected: 0 },
      { args: [[2, 1, 2, 1, 2]], expected: 2 },
      { args: [[1, 10, 1, 10]], expected: 18 },
      { args: [[6, 1, 3, 2, 4, 7]], expected: 7 },
      { args: [[0, 10000]], expected: 10000 },
    ],
    hints: [
      "Think about a long rise. Is one trade over it different from many daily trades?",
      "A rise from day `a` to day `b` equals the sum of the day-to-day changes in between.",
      "Add up every increase from one day to the next, and ignore every drop.",
    ],
    approach: "The profit of any trade is the sum of the daily changes while the share is held. Taking every positive change and skipping every negative one is therefore the most that can be collected.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "days in prices", time: "n", space: "1", input: (n, rand) => [Array.from({ length: n }, () => Math.floor(rand() * 10000))] },
    solutions: {
      javascript: `function maxProfit(prices) {
  let profit = 0;
  for (let i = 1; i < prices.length; i++) {
    if (prices[i] > prices[i - 1]) profit += prices[i] - prices[i - 1];
  }
  return profit;
}`,
      python: `def max_profit(prices: list[int]) -> int:
    profit = 0
    for i in range(1, len(prices)):
        if prices[i] > prices[i - 1]:
            profit += prices[i] - prices[i - 1]
    return profit`,
      java: `class Solution {
    public int maxProfit(int[] prices) {
        int profit = 0;
        for (int i = 1; i < prices.length; i++) {
            if (prices[i] > prices[i - 1]) profit += prices[i] - prices[i - 1];
        }
        return profit;
    }
}`,
      cpp: `class Solution {
public:
    int maxProfit(vector<int>& prices) {
        int profit = 0;
        for (int i = 1; i < (int)prices.size(); i++) {
            if (prices[i] > prices[i - 1]) profit += prices[i] - prices[i - 1];
        }
        return profit;
    }
};`,
    },
  },
  {
    slug: "insert-interval",
    title: "Insert Interval",
    difficulty: "medium",
    topic: "Greedy",
    statement: "`intervals` is a list of `[start, end]` pairs sorted by start, none of which overlap or touch. Add `newInterval` to it, joining any intervals that overlap or share an end point with it. Return the resulting list, still sorted by start.",
    constraints: ["0 ≤ intervals.length ≤ 10⁴", "0 ≤ start ≤ end ≤ 10⁵"],
    examples: [
      { input: "intervals = [[1,3],[6,9]], newInterval = [2,5]", output: "[[1,5],[6,9]]", explanation: "[2,5] overlaps [1,3], so they become [1,5]." },
      { input: "intervals = [], newInterval = [5,7]", output: "[[5,7]]", explanation: "" },
    ],
    signature: { kind: "function", name: "insert", params: [{ name: "intervals", type: "int[][]" }, { name: "newInterval", type: "int[]" }], returns: "int[][]", javaReturns: "int[][]" },
    tests: [
      { args: [[[1, 3], [6, 9]], [2, 5]], expected: [[1, 5], [6, 9]] },
      { args: [[], [5, 7]], expected: [[5, 7]] },
      { args: [[[1, 2], [3, 5], [6, 7], [8, 10], [12, 16]], [4, 8]], expected: [[1, 2], [3, 10], [12, 16]] },
      { args: [[[5, 6]], [1, 2]], expected: [[1, 2], [5, 6]] },
      { args: [[[1, 2]], [5, 6]], expected: [[1, 2], [5, 6]] },
      { args: [[[1, 5]], [2, 3]], expected: [[1, 5]] },
      { args: [[[1, 5]], [5, 7]], expected: [[1, 7]] },
      { args: [[[3, 4], [6, 7]], [0, 10]], expected: [[0, 10]] },
      { args: [[[1, 2], [8, 9]], [4, 5]], expected: [[1, 2], [4, 5], [8, 9]] },
    ],
    hints: [
      "The old intervals fall into three groups compared with the new one. What are they?",
      "Some end before it starts, some start after it ends, and the rest overlap it.",
      "Copy the first group, then widen the new interval over every overlapping one, add it, and copy the rest.",
    ],
    approach: "Because the list is sorted, the intervals that overlap the new one are next to each other. One pass copies those before it, merges the overlapping run into it, and copies those after.",
    optimalTime: "O(n)",
    optimalSpace: "O(n) for the answer",
    growth: { size: "intervals in the list (the new one goes at the end)", time: "n", space: "n", input: (n) => [Array.from({ length: n }, (_, i) => [3 * i, 3 * i + 1]), [3 * n, 3 * n + 1]] },
    solutions: {
      javascript: `function insert(intervals, newInterval) {
  const result = [];
  let [start, end] = newInterval;
  let i = 0;
  while (i < intervals.length && intervals[i][1] < start) result.push(intervals[i++]);
  while (i < intervals.length && intervals[i][0] <= end) {
    start = Math.min(start, intervals[i][0]);
    end = Math.max(end, intervals[i][1]);
    i++;
  }
  result.push([start, end]);
  while (i < intervals.length) result.push(intervals[i++]);
  return result;
}`,
      python: `def insert(intervals: list[list[int]], new_interval: list[int]) -> list[list[int]]:
    result = []
    start, end = new_interval
    i = 0
    while i < len(intervals) and intervals[i][1] < start:
        result.append(intervals[i])
        i += 1
    while i < len(intervals) and intervals[i][0] <= end:
        start = min(start, intervals[i][0])
        end = max(end, intervals[i][1])
        i += 1
    result.append([start, end])
    result.extend(intervals[i:])
    return result`,
      java: `class Solution {
    public int[][] insert(int[][] intervals, int[] newInterval) {
        List<int[]> result = new ArrayList<>();
        int start = newInterval[0];
        int end = newInterval[1];
        int i = 0;
        while (i < intervals.length && intervals[i][1] < start) result.add(intervals[i++]);
        while (i < intervals.length && intervals[i][0] <= end) {
            start = Math.min(start, intervals[i][0]);
            end = Math.max(end, intervals[i][1]);
            i++;
        }
        result.add(new int[] {start, end});
        while (i < intervals.length) result.add(intervals[i++]);
        return result.toArray(new int[0][]);
    }
}`,
      cpp: `class Solution {
public:
    vector<vector<int>> insert(vector<vector<int>>& intervals, vector<int>& newInterval) {
        vector<vector<int>> result;
        int start = newInterval[0];
        int end = newInterval[1];
        int n = (int)intervals.size();
        int i = 0;
        while (i < n && intervals[i][1] < start) result.push_back(intervals[i++]);
        while (i < n && intervals[i][0] <= end) {
            start = min(start, intervals[i][0]);
            end = max(end, intervals[i][1]);
            i++;
        }
        result.push_back({start, end});
        while (i < n) result.push_back(intervals[i++]);
        return result;
    }
};`,
    },
  },
  {
    slug: "merge-intervals",
    title: "Merge Intervals",
    difficulty: "medium",
    topic: "Greedy",
    statement: "`intervals` is a list of `[start, end]` pairs in any order. Join every group of pairs that overlap or share an end point into one pair that covers them. Return the resulting pairs, sorted by start.",
    constraints: ["1 ≤ intervals.length ≤ 10⁴", "0 ≤ start ≤ end ≤ 10⁴"],
    examples: [
      { input: "intervals = [[1,3],[2,6],[8,10],[15,18]]", output: "[[1,6],[8,10],[15,18]]", explanation: "[1,3] and [2,6] overlap." },
      { input: "intervals = [[1,4],[4,5]]", output: "[[1,5]]", explanation: "Sharing the point 4 is enough." },
    ],
    signature: { kind: "function", name: "merge", params: [{ name: "intervals", type: "int[][]" }], returns: "int[][]", javaReturns: "int[][]" },
    tests: [
      { args: [[[1, 3], [2, 6], [8, 10], [15, 18]]], expected: [[1, 6], [8, 10], [15, 18]] },
      { args: [[[1, 4], [4, 5]]], expected: [[1, 5]] },
      { args: [[[2, 3]]], expected: [[2, 3]] },
      { args: [[[8, 9], [1, 2], [4, 5]]], expected: [[1, 2], [4, 5], [8, 9]] },
      { args: [[[1, 10], [2, 3], [4, 5]]], expected: [[1, 10]] },
      { args: [[[5, 6], [1, 5]]], expected: [[1, 6]] },
      { args: [[[3, 3], [3, 3], [3, 3]]], expected: [[3, 3]] },
      { args: [[[1, 4], [0, 4]]], expected: [[0, 4]] },
      { args: [[[1, 4], [0, 0]]], expected: [[0, 0], [1, 4]] },
    ],
    hints: [
      "In what order would overlapping intervals sit next to each other?",
      "Sort by start. Then each interval either overlaps the last merged one or begins a new one.",
      "If the next start is at most the current end, stretch the end to the larger of the two. Otherwise append a new pair.",
    ],
    approach: "After sorting by start, anything that overlaps the current merged block comes before anything that does not. One pass either extends the last block or opens a new one.",
    optimalTime: "O(n log n)",
    optimalSpace: "O(n) for the answer",
    growth: { size: "intervals (none of them overlap)", time: "n log n", space: "n", input: (n, rand) => [Array.from({ length: n }, (_, i) => [rand(), i] as const).sort((a, b) => a[0] - b[0]).map(([, i]) => [3 * i, 3 * i + 1])] },
    solutions: {
      javascript: `function merge(intervals) {
  intervals.sort((a, b) => a[0] - b[0]);
  const result = [];
  for (const [start, end] of intervals) {
    const last = result[result.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else result.push([start, end]);
  }
  return result;
}`,
      python: `def merge(intervals: list[list[int]]) -> list[list[int]]:
    intervals.sort()
    result = []
    for start, end in intervals:
        if result and start <= result[-1][1]:
            result[-1][1] = max(result[-1][1], end)
        else:
            result.append([start, end])
    return result`,
      java: `class Solution {
    public int[][] merge(int[][] intervals) {
        Arrays.sort(intervals, (a, b) -> Integer.compare(a[0], b[0]));
        List<int[]> result = new ArrayList<>();
        for (int[] next : intervals) {
            if (!result.isEmpty() && next[0] <= result.get(result.size() - 1)[1]) {
                int[] last = result.get(result.size() - 1);
                last[1] = Math.max(last[1], next[1]);
            } else {
                result.add(new int[] {next[0], next[1]});
            }
        }
        return result.toArray(new int[0][]);
    }
}`,
      cpp: `class Solution {
public:
    vector<vector<int>> merge(vector<vector<int>>& intervals) {
        sort(intervals.begin(), intervals.end());
        vector<vector<int>> result;
        for (auto& next : intervals) {
            if (!result.empty() && next[0] <= result.back()[1]) {
                result.back()[1] = max(result.back()[1], next[1]);
            } else {
                result.push_back(next);
            }
        }
        return result;
    }
};`,
    },
  },
  {
    slug: "partition-labels",
    title: "Partition Labels",
    difficulty: "medium",
    topic: "Greedy",
    statement: "Cut the string `s` into as many consecutive pieces as possible so that no letter appears in two different pieces. Return the lengths of the pieces, from left to right.",
    constraints: ["1 ≤ s.length ≤ 500", "s holds lowercase English letters only"],
    examples: [
      { input: "s = \"abacdcd\"", output: "[3,4]", explanation: "The pieces are \"aba\" and \"cdcd\"." },
      { input: "s = \"abc\"", output: "[1,1,1]", explanation: "" },
    ],
    signature: { kind: "function", name: "partitionLabels", params: [{ name: "s", type: "string" }], returns: "int[]", javaReturns: "List<Integer>" },
    tests: [
      { args: ["abacdcd"], expected: [3, 4] },
      { args: ["abc"], expected: [1, 1, 1] },
      { args: ["a"], expected: [1] },
      { args: ["aaaa"], expected: [4] },
      { args: ["abca"], expected: [4] },
      { args: ["abab"], expected: [4] },
      { args: ["eccbbbbdec"], expected: [10] },
      { args: ["caedbdedda"], expected: [1, 9] },
      { args: ["aabccbdee"], expected: [2, 4, 1, 2] },
    ],
    hints: [
      "If a piece contains a letter, how far must that piece reach at least?",
      "Note the last position of every letter first.",
      "Scan the string, keeping the furthest last position among the letters seen. When you reach it, cut there.",
    ],
    approach: "A piece must extend to the last copy of every letter in it. Scanning while pushing that end forward, the first position that equals the end is the earliest legal cut, which gives the most pieces.",
    optimalTime: "O(n)",
    optimalSpace: "O(1), at most 26 letters are stored",
    growth: { size: "letters in s", time: "n", space: "1", input: (n) => ["abc".repeat(n).slice(0, n)] },
    solutions: {
      javascript: `function partitionLabels(s) {
  const last = new Map();
  for (let i = 0; i < s.length; i++) last.set(s[i], i);
  const sizes = [];
  let start = 0;
  let end = 0;
  for (let i = 0; i < s.length; i++) {
    end = Math.max(end, last.get(s[i]));
    if (i === end) {
      sizes.push(end - start + 1);
      start = i + 1;
    }
  }
  return sizes;
}`,
      python: `def partition_labels(s: str) -> list[int]:
    last = {c: i for i, c in enumerate(s)}
    sizes = []
    start = 0
    end = 0
    for i, c in enumerate(s):
        end = max(end, last[c])
        if i == end:
            sizes.append(end - start + 1)
            start = i + 1
    return sizes`,
      java: `class Solution {
    public List<Integer> partitionLabels(String s) {
        int[] last = new int[26];
        for (int i = 0; i < s.length(); i++) last[s.charAt(i) - 'a'] = i;
        List<Integer> sizes = new ArrayList<>();
        int start = 0;
        int end = 0;
        for (int i = 0; i < s.length(); i++) {
            end = Math.max(end, last[s.charAt(i) - 'a']);
            if (i == end) {
                sizes.add(end - start + 1);
                start = i + 1;
            }
        }
        return sizes;
    }
}`,
      cpp: `class Solution {
public:
    vector<int> partitionLabels(string& s) {
        int last[26] = {0};
        for (int i = 0; i < (int)s.size(); i++) last[s[i] - 'a'] = i;
        vector<int> sizes;
        int start = 0;
        int end = 0;
        for (int i = 0; i < (int)s.size(); i++) {
            end = max(end, last[s[i] - 'a']);
            if (i == end) {
                sizes.push_back(end - start + 1);
                start = i + 1;
            }
        }
        return sizes;
    }
};`,
    },
  },
  {
    slug: "non-overlapping-intervals",
    title: "Non-overlapping Intervals",
    difficulty: "medium",
    topic: "Greedy",
    statement: "`intervals` is a list of `[start, end]` pairs. Remove some of them so that no two of the remaining ones overlap; intervals that only share an end point, such as `[1,2]` and `[2,3]`, do not overlap. Return the smallest number of intervals you have to remove.",
    constraints: ["1 ≤ intervals.length ≤ 10⁵", "-5 · 10⁴ ≤ start < end ≤ 5 · 10⁴"],
    examples: [
      { input: "intervals = [[1,2],[2,3],[3,4],[1,3]]", output: "1", explanation: "Removing [1,3] leaves three intervals that only touch." },
      { input: "intervals = [[1,2],[2,3]]", output: "0", explanation: "" },
    ],
    signature: { kind: "function", name: "eraseOverlapIntervals", params: [{ name: "intervals", type: "int[][]" }], returns: "int" },
    tests: [
      { args: [[[1, 2], [2, 3], [3, 4], [1, 3]]], expected: 1 },
      { args: [[[1, 2], [1, 2], [1, 2]]], expected: 2 },
      { args: [[[1, 2], [2, 3]]], expected: 0 },
      { args: [[[5, 9]]], expected: 0 },
      { args: [[[1, 100], [11, 22], [1, 11], [2, 12]]], expected: 2 },
      { args: [[[1, 10], [2, 3], [4, 5], [6, 7]]], expected: 1 },
      { args: [[[-5, -1], [-3, 2], [0, 4]]], expected: 1 },
      { args: [[[7, 8], [1, 2], [4, 5]]], expected: 0 },
      { args: [[[0, 2], [1, 3], [2, 4], [3, 5], [4, 6]]], expected: 2 },
    ],
    hints: [
      "Turn the question around: what is the largest number of intervals you can keep?",
      "Among the intervals that could come first, the one that ends earliest leaves the most room.",
      "Sort by end. Keep an interval if it starts at or after the end of the last one kept, and count the others.",
    ],
    approach: "Keeping as many intervals as possible is the same as removing as few. Taking them in order of end time and keeping every one that fits leaves the most space for those still to come.",
    optimalTime: "O(n log n)",
    optimalSpace: "O(1) besides the sorting",
    growth: { size: "intervals in the list", time: "n log n", space: "1", input: (n, rand) => [Array.from({ length: n }, () => { const start = Math.floor(rand() * 1000); return [start, start + 1 + Math.floor(rand() * 20)]; })] },
    solutions: {
      javascript: `function eraseOverlapIntervals(intervals) {
  intervals.sort((a, b) => a[1] - b[1]);
  let end = -Infinity;
  let removed = 0;
  for (const [start, stop] of intervals) {
    if (start >= end) end = stop;
    else removed++;
  }
  return removed;
}`,
      python: `def erase_overlap_intervals(intervals: list[list[int]]) -> int:
    intervals.sort(key=lambda x: x[1])
    end = float("-inf")
    removed = 0
    for start, stop in intervals:
        if start >= end:
            end = stop
        else:
            removed += 1
    return removed`,
      java: `class Solution {
    public int eraseOverlapIntervals(int[][] intervals) {
        Arrays.sort(intervals, (a, b) -> Integer.compare(a[1], b[1]));
        int end = Integer.MIN_VALUE;
        int removed = 0;
        for (int[] next : intervals) {
            if (next[0] >= end) end = next[1];
            else removed++;
        }
        return removed;
    }
}`,
      cpp: `class Solution {
public:
    int eraseOverlapIntervals(vector<vector<int>>& intervals) {
        sort(intervals.begin(), intervals.end(), [](const vector<int>& a, const vector<int>& b) { return a[1] < b[1]; });
        int end = INT_MIN;
        int removed = 0;
        for (auto& next : intervals) {
            if (next[0] >= end) end = next[1];
            else removed++;
        }
        return removed;
    }
};`,
    },
  },
  {
    slug: "task-scheduler",
    title: "Task Scheduler",
    difficulty: "medium",
    topic: "Greedy",
    statement: "Each letter in `tasks` is a job that takes one unit of time, and jobs may be run in any order. Two jobs with the same letter must have at least `n` units between them, during which you run other jobs or wait. Return the fewest units of time needed to finish every job.",
    constraints: ["1 ≤ tasks.length ≤ 10⁴", "tasks[i] is an uppercase English letter", "0 ≤ n ≤ 100"],
    examples: [
      { input: "tasks = [\"A\",\"A\",\"A\",\"B\",\"B\",\"B\"], n = 2", output: "8", explanation: "One best order is A B wait A B wait A B." },
      { input: "tasks = [\"A\",\"B\",\"C\"], n = 5", output: "3", explanation: "No letter repeats, so nothing has to wait." },
    ],
    signature: { kind: "function", name: "leastInterval", params: [{ name: "tasks", type: "char[]" }, { name: "n", type: "int" }], returns: "int" },
    tests: [
      { args: [["A", "A", "A", "B", "B", "B"], 2], expected: 8 },
      { args: [["A", "B", "C"], 5], expected: 3 },
      { args: [["A"], 3], expected: 1 },
      { args: [["A", "A", "A", "B", "B", "B"], 0], expected: 6 },
      { args: [["A", "A", "A"], 2], expected: 7 },
      { args: [["A", "A", "A", "B", "B", "B", "C", "C", "C", "D", "D", "D"], 2], expected: 12 },
      { args: [["A", "A", "A", "A", "A", "A", "B", "C", "D", "E", "F", "G"], 2], expected: 16 },
      { args: [["A", "A", "A", "B", "B", "B", "C", "C", "C"], 2], expected: 9 },
      { args: [["A", "A", "B", "B"], 3], expected: 6 },
    ],
    hints: [
      "Which letter forces the most waiting?",
      "Lay out the most frequent letter first: its copies split time into blocks of length `n + 1`.",
      "With top count `f` shared by `c` letters, the answer is the larger of `(f - 1) * (n + 1) + c` and the number of jobs.",
    ],
    approach: "The most frequent letter forces `f - 1` full blocks of `n + 1` units, followed by one final slot for each letter that reaches that count. Other jobs fill the gaps, and when there are more jobs than gaps nothing ever waits, so the length is just the number of jobs.",
    optimalTime: "O(m) for m jobs",
    optimalSpace: "O(1), at most 26 counts",
    growth: { size: "jobs in tasks", time: "n", space: "1", input: (n, rand) => [Array.from({ length: n }, () => "ABCDE"[Math.floor(rand() * 5)]), 2] },
    solutions: {
      javascript: `function leastInterval(tasks, n) {
  const count = new Map();
  let top = 0;
  let tied = 0;
  for (const task of tasks) {
    const times = (count.get(task) || 0) + 1;
    count.set(task, times);
    if (times > top) {
      top = times;
      tied = 1;
    } else if (times === top) {
      tied++;
    }
  }
  return Math.max(tasks.length, (top - 1) * (n + 1) + tied);
}`,
      python: `def least_interval(tasks: list[str], n: int) -> int:
    count = {}
    for task in tasks:
        count[task] = count.get(task, 0) + 1
    top = max(count.values())
    tied = sum(1 for times in count.values() if times == top)
    return max(len(tasks), (top - 1) * (n + 1) + tied)`,
      java: `class Solution {
    public int leastInterval(char[] tasks, int n) {
        int[] count = new int[26];
        int top = 0;
        int tied = 0;
        for (char task : tasks) {
            int times = ++count[task - 'A'];
            if (times > top) {
                top = times;
                tied = 1;
            } else if (times == top) {
                tied++;
            }
        }
        return Math.max(tasks.length, (top - 1) * (n + 1) + tied);
    }
}`,
      cpp: `class Solution {
public:
    int leastInterval(vector<char>& tasks, int n) {
        int count[26] = {0};
        int top = 0;
        int tied = 0;
        for (char task : tasks) {
            int times = ++count[task - 'A'];
            if (times > top) {
                top = times;
                tied = 1;
            } else if (times == top) {
                tied++;
            }
        }
        return max((int)tasks.size(), (top - 1) * (n + 1) + tied);
    }
};`,
    },
  },
  {
    slug: "gas-station",
    title: "Gas Station",
    difficulty: "medium",
    topic: "Greedy",
    statement: "Stations stand on a circular road: station `i` offers `gas[i]` units of fuel, and driving from it to the next one uses `cost[i]` units. You start at one station with an empty tank of unlimited size and drive once all the way round. Return the index of the station to start from, or `-1` if no start works; when one works, it is the only one.",
    constraints: ["1 ≤ gas.length = cost.length ≤ 10⁵", "0 ≤ gas[i], cost[i] ≤ 10⁴", "At most one starting station works"],
    examples: [
      { input: "gas = [1,2,3,4,5], cost = [3,4,5,1,2]", output: "3", explanation: "Starting at index 3 the tank never drops below zero." },
      { input: "gas = [2,3,4], cost = [3,4,3]", output: "-1", explanation: "There is less fuel in total than the road needs." },
    ],
    signature: { kind: "function", name: "canCompleteCircuit", params: [{ name: "gas", type: "int[]" }, { name: "cost", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[1, 2, 3, 4, 5], [3, 4, 5, 1, 2]], expected: 3 },
      { args: [[2, 3, 4], [3, 4, 3]], expected: -1 },
      { args: [[5], [4]], expected: 0 },
      { args: [[1], [2]], expected: -1 },
      { args: [[3], [3]], expected: 0 },
      { args: [[5, 1, 2, 3, 4], [4, 4, 1, 5, 1]], expected: 4 },
      { args: [[0, 0, 0, 4], [1, 1, 1, 1]], expected: 3 },
      { args: [[3, 0, 0], [1, 1, 1]], expected: 0 },
      { args: [[1, 5, 1], [2, 2, 2]], expected: 1 },
    ],
    hints: [
      "When is a full round impossible whatever the start?",
      "If you run dry between a start and station `i`, none of the stations in between would have worked as the start either.",
      "Keep a running tank; when it goes negative, restart from the next station. Check the total fuel against the total cost at the end.",
    ],
    approach: "If the total gain is negative there is no answer. Otherwise, whenever the tank drops below zero every start since the last reset is ruled out, so the next station becomes the candidate, and the last candidate is the answer.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "stations on the road", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => (i === n - 1 ? n : 0)), Array.from({ length: n }, () => 1)] },
    solutions: {
      javascript: `function canCompleteCircuit(gas, cost) {
  let total = 0;
  let tank = 0;
  let start = 0;
  for (let i = 0; i < gas.length; i++) {
    const gain = gas[i] - cost[i];
    total += gain;
    tank += gain;
    if (tank < 0) {
      start = i + 1;
      tank = 0;
    }
  }
  return total < 0 ? -1 : start;
}`,
      python: `def can_complete_circuit(gas: list[int], cost: list[int]) -> int:
    total = 0
    tank = 0
    start = 0
    for i in range(len(gas)):
        gain = gas[i] - cost[i]
        total += gain
        tank += gain
        if tank < 0:
            start = i + 1
            tank = 0
    return -1 if total < 0 else start`,
      java: `class Solution {
    public int canCompleteCircuit(int[] gas, int[] cost) {
        int total = 0;
        int tank = 0;
        int start = 0;
        for (int i = 0; i < gas.length; i++) {
            int gain = gas[i] - cost[i];
            total += gain;
            tank += gain;
            if (tank < 0) {
                start = i + 1;
                tank = 0;
            }
        }
        return total < 0 ? -1 : start;
    }
}`,
      cpp: `class Solution {
public:
    int canCompleteCircuit(vector<int>& gas, vector<int>& cost) {
        int total = 0;
        int tank = 0;
        int start = 0;
        for (int i = 0; i < (int)gas.size(); i++) {
            int gain = gas[i] - cost[i];
            total += gain;
            tank += gain;
            if (tank < 0) {
                start = i + 1;
                tank = 0;
            }
        }
        return total < 0 ? -1 : start;
    }
};`,
    },
  },
  {
    slug: "car-pooling",
    title: "Car Pooling",
    difficulty: "medium",
    topic: "Greedy",
    statement: "A car with `capacity` passenger seats drives one way along a road. Each trip `[passengers, from, to]` picks that many people up at place `from` and drops them at place `to`, and seats freed at a place can be reused by people boarding there. Return `true` if every trip can be served without ever exceeding the capacity, and `false` otherwise.",
    constraints: ["1 ≤ trips.length ≤ 1000", "1 ≤ passengers ≤ 100", "0 ≤ from < to ≤ 1000", "1 ≤ capacity ≤ 10⁵"],
    examples: [
      { input: "trips = [[2,1,5],[3,3,7]], capacity = 4", output: "false", explanation: "Between places 3 and 5 there are 5 people on board." },
      { input: "trips = [[2,1,5],[3,5,7]], capacity = 3", output: "true", explanation: "The first two leave at place 5 before the next three board." },
    ],
    signature: { kind: "function", name: "carPooling", params: [{ name: "trips", type: "int[][]" }, { name: "capacity", type: "int" }], returns: "bool" },
    tests: [
      { args: [[[2, 1, 5], [3, 5, 7]], 3], expected: true },
      { args: [[[2, 1, 5], [3, 3, 7]], 4], expected: false },
      { args: [[[2, 1, 5], [3, 3, 7]], 5], expected: true },
      { args: [[[4, 0, 1000]], 3], expected: false },
      { args: [[[4, 0, 1000]], 4], expected: true },
      { args: [[[3, 2, 7], [3, 7, 9], [8, 3, 9]], 11], expected: true },
      { args: [[[5, 4, 7], [5, 1, 4], [1, 0, 2]], 5], expected: false },
      { args: [[[2, 6, 8], [2, 1, 3], [2, 3, 6]], 2], expected: true },
    ],
    hints: [
      "The load only changes at pick-up and drop-off places.",
      "Record a `+passengers` at `from` and a `-passengers` at `to` instead of filling every place in between.",
      "Walk the places from left to right, adding up the changes, and fail as soon as the total passes the capacity.",
    ],
    approach: "A difference array stores only how the load changes at each place. A running sum from left to right then gives the load everywhere, with drop-offs and pick-ups at the same place netted together.",
    optimalTime: "O(n + L) for n trips on a road of length L",
    optimalSpace: "O(L)",
    growth: { size: "trips (the road has a fixed 1001 places)", time: "n", space: "1", sizes: [128, 256, 512, 1024, 2048], input: (n, rand) => [Array.from({ length: n }, () => { const from = Math.floor(rand() * 900); return [1, from, from + 1 + Math.floor(rand() * 100)]; }), 100000] },
    solutions: {
      javascript: `function carPooling(trips, capacity) {
  const change = new Array(1001).fill(0);
  for (const [passengers, from, to] of trips) {
    change[from] += passengers;
    change[to] -= passengers;
  }
  let load = 0;
  for (const delta of change) {
    load += delta;
    if (load > capacity) return false;
  }
  return true;
}`,
      python: `def car_pooling(trips: list[list[int]], capacity: int) -> bool:
    change = [0] * 1001
    for passengers, start, stop in trips:
        change[start] += passengers
        change[stop] -= passengers
    load = 0
    for delta in change:
        load += delta
        if load > capacity:
            return False
    return True`,
      java: `class Solution {
    public boolean carPooling(int[][] trips, int capacity) {
        int[] change = new int[1001];
        for (int[] trip : trips) {
            change[trip[1]] += trip[0];
            change[trip[2]] -= trip[0];
        }
        int load = 0;
        for (int delta : change) {
            load += delta;
            if (load > capacity) return false;
        }
        return true;
    }
}`,
      cpp: `class Solution {
public:
    bool carPooling(vector<vector<int>>& trips, int capacity) {
        vector<int> change(1001, 0);
        for (auto& trip : trips) {
            change[trip[1]] += trip[0];
            change[trip[2]] -= trip[0];
        }
        int load = 0;
        for (int delta : change) {
            load += delta;
            if (load > capacity) return false;
        }
        return true;
    }
};`,
    },
  },
  {
    slug: "candy",
    title: "Candy",
    difficulty: "hard",
    topic: "Greedy",
    statement: "Children stand in a line, and `ratings[i]` is the score of child `i`. Every child gets at least one candy, and a child with a higher score than a neighbour gets more candies than that neighbour; equal scores put no condition on each other. Return the fewest candies you can hand out.",
    constraints: ["1 ≤ ratings.length ≤ 2 · 10⁴", "0 ≤ ratings[i] ≤ 2 · 10⁴"],
    examples: [
      { input: "ratings = [1,0,2]", output: "5", explanation: "Give 2, 1 and 2 candies." },
      { input: "ratings = [1,2,2]", output: "4", explanation: "The last two are equal, so the third child can have just 1." },
    ],
    signature: { kind: "function", name: "candy", params: [{ name: "ratings", type: "int[]" }], returns: "int" },
    tests: [
      { args: [[1, 0, 2]], expected: 5 },
      { args: [[1, 2, 2]], expected: 4 },
      { args: [[7]], expected: 1 },
      { args: [[3, 3, 3]], expected: 3 },
      { args: [[1, 2, 3, 4]], expected: 10 },
      { args: [[4, 3, 2, 1]], expected: 10 },
      { args: [[1, 3, 2, 2, 1]], expected: 7 },
      { args: [[1, 3, 4, 5, 2]], expected: 11 },
      { args: [[1, 2, 87, 87, 87, 2, 1]], expected: 13 },
    ],
    hints: [
      "Handle the two neighbours one at a time.",
      "A pass from left to right can satisfy every child compared with the left neighbour.",
      "Then pass from right to left, raising a child to one more than the right neighbour when needed, without lowering anyone.",
    ],
    approach: "The left-to-right pass gives each child the least amount the left side demands, and the right-to-left pass does the same for the right side. Taking the larger of the two meets both conditions with nothing to spare.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    growth: { size: "children in ratings", time: "n", space: "n", input: (n) => [Array.from({ length: n }, (_, i) => i)] },
    solutions: {
      javascript: `function candy(ratings) {
  const n = ratings.length;
  const give = new Array(n).fill(1);
  for (let i = 1; i < n; i++) {
    if (ratings[i] > ratings[i - 1]) give[i] = give[i - 1] + 1;
  }
  let total = give[n - 1];
  for (let i = n - 2; i >= 0; i--) {
    if (ratings[i] > ratings[i + 1]) give[i] = Math.max(give[i], give[i + 1] + 1);
    total += give[i];
  }
  return total;
}`,
      python: `def candy(ratings: list[int]) -> int:
    n = len(ratings)
    give = [1] * n
    for i in range(1, n):
        if ratings[i] > ratings[i - 1]:
            give[i] = give[i - 1] + 1
    for i in range(n - 2, -1, -1):
        if ratings[i] > ratings[i + 1]:
            give[i] = max(give[i], give[i + 1] + 1)
    return sum(give)`,
      java: `class Solution {
    public int candy(int[] ratings) {
        int n = ratings.length;
        int[] give = new int[n];
        Arrays.fill(give, 1);
        for (int i = 1; i < n; i++) {
            if (ratings[i] > ratings[i - 1]) give[i] = give[i - 1] + 1;
        }
        int total = give[n - 1];
        for (int i = n - 2; i >= 0; i--) {
            if (ratings[i] > ratings[i + 1]) give[i] = Math.max(give[i], give[i + 1] + 1);
            total += give[i];
        }
        return total;
    }
}`,
      cpp: `class Solution {
public:
    int candy(vector<int>& ratings) {
        int n = (int)ratings.size();
        vector<int> give(n, 1);
        for (int i = 1; i < n; i++) {
            if (ratings[i] > ratings[i - 1]) give[i] = give[i - 1] + 1;
        }
        int total = give[n - 1];
        for (int i = n - 2; i >= 0; i--) {
            if (ratings[i] > ratings[i + 1]) give[i] = max(give[i], give[i + 1] + 1);
            total += give[i];
        }
        return total;
    }
};`,
    },
  },
];
