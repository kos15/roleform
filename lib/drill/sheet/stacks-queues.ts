import type { SheetProblem } from "./types";

export const STACKS_QUEUES: SheetProblem[] = [
  {
    slug: "min-stack",
    title: "Min Stack",
    difficulty: "medium",
    topic: "Stacks and queues",
    statement:
      "Build a stack with one extra talent. Besides `push`, `pop` and `top`, its `getMin` must return the smallest value now on the stack. Every method runs in O(1). `pop`, `top` and `getMin` are only called when the stack holds something, and `pop` returns nothing.",
    constraints: ["-2³¹ ≤ val ≤ 2³¹ - 1", "At most 3 × 10⁴ calls"],
    examples: [{ input: "push(-2), push(0), push(-3), getMin(), pop(), top(), getMin()", output: "-3, 0, -2", explanation: "Once -3 is gone, the smallest value left is -2." }],
    signature: {
      kind: "class",
      name: "MinStack",
      init: [],
      methods: [
        { name: "push", params: [{ name: "val", type: "int" }], returns: "void" },
        { name: "pop", params: [], returns: "void" },
        { name: "top", params: [], returns: "int" },
        { name: "getMin", params: [], returns: "int" },
      ],
    },
    tests: [
      { args: [[], [["push", -2], ["push", 0], ["push", -3], ["getMin"], ["pop"], ["top"], ["getMin"]]], expected: [null, null, null, -3, null, 0, -2] },
      { args: [[], [["push", 5], ["top"], ["getMin"]]], expected: [null, 5, 5] },
      { args: [[], [["push", 1], ["push", 1], ["pop"], ["getMin"]]], expected: [null, null, null, 1] },
      { args: [[], [["push", 3], ["push", 4], ["push", 2], ["push", 2], ["getMin"], ["pop"], ["getMin"], ["pop"], ["getMin"], ["top"]]], expected: [null, null, null, null, 2, null, 2, null, 3, 4] },
      { args: [[], [["push", 2147483647], ["push", -2147483648], ["getMin"], ["pop"], ["getMin"]]], expected: [null, null, -2147483648, null, 2147483647] },
    ],
    hints: [
      "One variable for the minimum breaks as soon as the minimum is popped. What would you need to restore it?",
      "The minimum only depends on what is below. Each level of the stack has its own.",
      "Store the minimum so far next to each value, or on a second stack that moves in step.",
    ],
    approach:
      "Push pairs: the value, and the smallest value at or below it. That second number is just the smaller of the new value and the previous minimum, so every method touches only the top entry.",
    optimalTime: "O(1) per call",
    optimalSpace: "O(n)",
    growth: {
      size: "calls to push",
      time: "n",
      space: "n",
      input: (n) => [[], [...Array.from({ length: n }, (_, i) => ["push", (i * 7919) % 1000]), ...Array.from({ length: n - 1 }, () => ["pop"]), ["getMin"]]],
    },
    solutions: {
      javascript: `class MinStack {
  constructor() {
    this.items = [];
  }

  push(val) {
    const below = this.items.length ? this.getMin() : val;
    this.items.push([val, Math.min(val, below)]);
  }

  pop() {
    this.items.pop();
  }

  top() {
    return this.items[this.items.length - 1][0];
  }

  getMin() {
    return this.items[this.items.length - 1][1];
  }
}`,
      python: `class MinStack:
    def __init__(self):
        self.items = []

    def push(self, val: int) -> None:
        below = self.items[-1][1] if self.items else val
        self.items.append((val, min(val, below)))

    def pop(self) -> None:
        self.items.pop()

    def top(self) -> int:
        return self.items[-1][0]

    def get_min(self) -> int:
        return self.items[-1][1]`,
      java: `class MinStack {
    private final Deque<int[]> items = new ArrayDeque<>();

    public MinStack() {
    }

    public void push(int val) {
        int below = items.isEmpty() ? val : getMin();
        items.push(new int[]{val, Math.min(val, below)});
    }

    public void pop() {
        items.pop();
    }

    public int top() {
        return items.peek()[0];
    }

    public int getMin() {
        return items.peek()[1];
    }
}`,
      cpp: `class MinStack {
    vector<pair<int, int>> items;

public:
    MinStack() {}

    void push(int val) {
        int below = items.empty() ? val : getMin();
        items.push_back({val, min(val, below)});
    }

    void pop() {
        items.pop_back();
    }

    int top() {
        return items.back().first;
    }

    int getMin() {
        return items.back().second;
    }
};`,
    },
  },
  {
    slug: "stack-using-queues",
    title: "Implement Stack using Queues",
    difficulty: "easy",
    topic: "Stacks and queues",
    statement:
      "Build a last-in, first-out stack using only queue moves: add at the back, take from the front, and look at the size. `push` adds a value, `pop` removes the top value and returns it, `top` returns it without removing it, and `empty` returns true when nothing is stored. `pop` and `top` are only called when the stack holds something.",
    constraints: ["1 ≤ x ≤ 10⁴", "At most 1000 calls"],
    examples: [{ input: "push(1), push(2), top(), pop(), empty()", output: "2, 2, false", explanation: "The value pushed last comes off first, and 1 is still there." }],
    signature: {
      kind: "class",
      name: "MyStack",
      init: [],
      methods: [
        { name: "push", params: [{ name: "x", type: "int" }], returns: "void" },
        { name: "pop", params: [], returns: "int" },
        { name: "top", params: [], returns: "int" },
        { name: "empty", params: [], returns: "bool" },
      ],
    },
    tests: [
      { args: [[], [["push", 1], ["push", 2], ["top"], ["pop"], ["empty"]]], expected: [null, null, 2, 2, false] },
      { args: [[], [["empty"], ["push", 7], ["empty"]]], expected: [true, null, false] },
      { args: [[], [["push", 4], ["pop"], ["empty"]]], expected: [null, 4, true] },
      { args: [[], [["push", 1], ["push", 2], ["push", 3], ["pop"], ["pop"], ["pop"]]], expected: [null, null, null, 3, 2, 1] },
      { args: [[], [["push", 1], ["push", 2], ["pop"], ["push", 3], ["top"], ["pop"], ["pop"], ["empty"]]], expected: [null, null, 2, null, 3, 3, 1, true] },
      { args: [[], [["push", 5], ["push", 5], ["pop"], ["top"], ["empty"]]], expected: [null, null, 5, 5, false] },
    ],
    hints: [
      "A queue hands back the oldest value first. You want the newest one at the front.",
      "You may spend extra work when pushing so that popping is trivial.",
      "After adding the new value at the back, move every older value from the front to the back, one at a time.",
    ],
    approach:
      "Keep one queue in stack order. After a push, take each older value off the front and add it again behind the new one, which leaves the newest at the front. Then `pop` and `top` are just the front of the queue.",
    optimalTime: "O(n) push, O(1) for the rest",
    optimalSpace: "O(n)",
    growth: {
      size: "calls to push",
      time: "n^2",
      space: "n",
      sizes: [8, 16, 32, 64, 128],
      input: (n) => [[], [...Array.from({ length: n }, (_, i) => ["push", i + 1]), ...Array.from({ length: n }, () => ["pop"]), ["empty"]]],
    },
    solutions: {
      javascript: `class MyStack {
  constructor() {
    this.queue = [];
  }

  push(x) {
    this.queue.push(x);
    for (let i = 1; i < this.queue.length; i++) this.queue.push(this.queue.shift());
  }

  pop() {
    return this.queue.shift();
  }

  top() {
    return this.queue[0];
  }

  empty() {
    return this.queue.length === 0;
  }
}`,
      python: `from collections import deque


class MyStack:
    def __init__(self):
        self.queue = deque()

    def push(self, x: int) -> None:
        self.queue.append(x)
        for _ in range(len(self.queue) - 1):
            self.queue.append(self.queue.popleft())

    def pop(self) -> int:
        return self.queue.popleft()

    def top(self) -> int:
        return self.queue[0]

    def empty(self) -> bool:
        return not self.queue`,
      java: `class MyStack {
    private final Queue<Integer> queue = new ArrayDeque<>();

    public MyStack() {
    }

    public void push(int x) {
        queue.add(x);
        for (int i = 1; i < queue.size(); i++) queue.add(queue.remove());
    }

    public int pop() {
        return queue.remove();
    }

    public int top() {
        return queue.peek();
    }

    public boolean empty() {
        return queue.isEmpty();
    }
}`,
      cpp: `class MyStack {
    queue<int> items;

public:
    MyStack() {}

    void push(int x) {
        items.push(x);
        for (int i = 1; i < (int)items.size(); i++) {
            items.push(items.front());
            items.pop();
        }
    }

    int pop() {
        int x = items.front();
        items.pop();
        return x;
    }

    int top() {
        return items.front();
    }

    bool empty() {
        return items.empty();
    }
};`,
    },
  },
  {
    slug: "queue-using-stacks",
    title: "Implement Queue using Stacks",
    difficulty: "easy",
    topic: "Stacks and queues",
    statement:
      "Build a first-in, first-out queue using only stack moves: push on top, pop from the top, and check for empty. `push` adds a value at the back, `pop` removes the front value and returns it, `peek` returns the front value without removing it, and `empty` returns true when nothing is stored. `pop` and `peek` are only called when the queue holds something.",
    constraints: ["1 ≤ x ≤ 10⁴", "At most 1000 calls"],
    examples: [{ input: "push(1), push(2), peek(), pop(), empty()", output: "1, 1, false", explanation: "The value pushed first leaves first, and 2 is still waiting." }],
    signature: {
      kind: "class",
      name: "MyQueue",
      init: [],
      methods: [
        { name: "push", params: [{ name: "x", type: "int" }], returns: "void" },
        { name: "pop", params: [], returns: "int" },
        { name: "peek", params: [], returns: "int" },
        { name: "empty", params: [], returns: "bool" },
      ],
    },
    tests: [
      { args: [[], [["push", 1], ["push", 2], ["peek"], ["pop"], ["empty"]]], expected: [null, null, 1, 1, false] },
      { args: [[], [["empty"], ["push", 7], ["empty"]]], expected: [true, null, false] },
      { args: [[], [["push", 4], ["pop"], ["empty"]]], expected: [null, 4, true] },
      { args: [[], [["push", 1], ["push", 2], ["push", 3], ["pop"], ["pop"], ["pop"]]], expected: [null, null, null, 1, 2, 3] },
      { args: [[], [["push", 1], ["push", 2], ["pop"], ["push", 3], ["peek"], ["pop"], ["pop"], ["empty"]]], expected: [null, null, 1, null, 2, 2, 3, true] },
      { args: [[], [["push", 5], ["push", 5], ["pop"], ["peek"], ["empty"]]], expected: [null, null, 5, 5, false] },
    ],
    hints: [
      "Pouring one stack into another reverses the order.",
      "Use one stack for arrivals and another for departures.",
      "Only when the departure stack is empty, move everything from the arrival stack into it.",
    ],
    approach:
      "New values go on an inbox stack. When the front is needed and the outbox stack is empty, pour the inbox into it, which puts the oldest value on top. Each value moves at most once, so every call costs O(1) on average.",
    optimalTime: "O(1) amortised per call",
    optimalSpace: "O(n)",
    growth: {
      size: "calls to push",
      time: "n",
      space: "n",
      input: (n) => [[], [...Array.from({ length: n }, (_, i) => ["push", i + 1]), ...Array.from({ length: n }, () => ["pop"]), ["empty"]]],
    },
    solutions: {
      javascript: `class MyQueue {
  constructor() {
    this.inbox = [];
    this.outbox = [];
  }

  push(x) {
    this.inbox.push(x);
  }

  pop() {
    this.peek();
    return this.outbox.pop();
  }

  peek() {
    if (this.outbox.length === 0) {
      while (this.inbox.length > 0) this.outbox.push(this.inbox.pop());
    }
    return this.outbox[this.outbox.length - 1];
  }

  empty() {
    return this.inbox.length === 0 && this.outbox.length === 0;
  }
}`,
      python: `class MyQueue:
    def __init__(self):
        self.inbox = []
        self.outbox = []

    def push(self, x: int) -> None:
        self.inbox.append(x)

    def pop(self) -> int:
        self.peek()
        return self.outbox.pop()

    def peek(self) -> int:
        if not self.outbox:
            while self.inbox:
                self.outbox.append(self.inbox.pop())
        return self.outbox[-1]

    def empty(self) -> bool:
        return not self.inbox and not self.outbox`,
      java: `class MyQueue {
    private final Deque<Integer> inbox = new ArrayDeque<>();
    private final Deque<Integer> outbox = new ArrayDeque<>();

    public MyQueue() {
    }

    public void push(int x) {
        inbox.push(x);
    }

    public int pop() {
        peek();
        return outbox.pop();
    }

    public int peek() {
        if (outbox.isEmpty()) {
            while (!inbox.isEmpty()) outbox.push(inbox.pop());
        }
        return outbox.peek();
    }

    public boolean empty() {
        return inbox.isEmpty() && outbox.isEmpty();
    }
}`,
      cpp: `class MyQueue {
    vector<int> inbox;
    vector<int> outbox;

public:
    MyQueue() {}

    void push(int x) {
        inbox.push_back(x);
    }

    int pop() {
        int x = peek();
        outbox.pop_back();
        return x;
    }

    int peek() {
        if (outbox.empty()) {
            while (!inbox.empty()) {
                outbox.push_back(inbox.back());
                inbox.pop_back();
            }
        }
        return outbox.back();
    }

    bool empty() {
        return inbox.empty() && outbox.empty();
    }
};`,
    },
  },
  {
    slug: "remove-outermost-parentheses",
    title: "Remove Outermost Parentheses",
    difficulty: "easy",
    topic: "Stacks and queues",
    statement:
      "`s` is a balanced string of parentheses. Cut it into the smallest balanced pieces that sit side by side, then strip the first and last bracket from each piece. Return what is left, joined in the same order. An empty result is the empty string.",
    constraints: ["1 ≤ length of s ≤ 10⁵", "s holds only ( and ) and is balanced"],
    examples: [{ input: 's = "(()())(())"', output: '"()()()"', explanation: "The pieces are (()()) and (()). Stripping each leaves ()() and ()." }],
    signature: { kind: "function", name: "removeOuterParentheses", params: [{ name: "s", type: "string" }], returns: "string" },
    tests: [
      { args: ["(()())(())"], expected: "()()()" },
      { args: ["(())"], expected: "()" },
      { args: ["(()())"], expected: "()()" },
      { args: ["()"], expected: "" },
      { args: ["()()()"], expected: "" },
      { args: ["((()))"], expected: "(())" },
      { args: ["(()())(())(()(()))"], expected: "()()()()(())" },
      { args: ["()((()))()"], expected: "(())" },
    ],
    hints: [
      "How can you tell where one piece ends and the next begins?",
      "Count how many brackets are open as you read from left to right.",
      "An opening bracket is outermost when the count is 0 before it, and a closing one when the count is 0 after it. Skip exactly those.",
    ],
    approach:
      "Track the nesting depth while scanning. The brackets that move the depth between 0 and 1 are the outer ones of a piece, so keep every other bracket. A single counter stands in for a whole stack.",
    optimalTime: "O(n)",
    optimalSpace: "O(n) for the answer",
    growth: { size: "characters in s", time: "n", space: "n", input: (n) => ["(".repeat(n >> 1) + ")".repeat(n >> 1)] },
    solutions: {
      javascript: `function removeOuterParentheses(s) {
  const kept = [];
  let depth = 0;
  for (const c of s) {
    if (c === ")") depth--;
    if (depth > 0) kept.push(c);
    if (c === "(") depth++;
  }
  return kept.join("");
}`,
      python: `def remove_outer_parentheses(s: str) -> str:
    kept = []
    depth = 0
    for c in s:
        if c == ")":
            depth -= 1
        if depth > 0:
            kept.append(c)
        if c == "(":
            depth += 1
    return "".join(kept)`,
      java: `class Solution {
    public String removeOuterParentheses(String s) {
        StringBuilder kept = new StringBuilder();
        int depth = 0;
        for (char c : s.toCharArray()) {
            if (c == ')') depth--;
            if (depth > 0) kept.append(c);
            if (c == '(') depth++;
        }
        return kept.toString();
    }
}`,
      cpp: `class Solution {
public:
    string removeOuterParentheses(string& s) {
        string kept;
        int depth = 0;
        for (char c : s) {
            if (c == ')') depth--;
            if (depth > 0) kept += c;
            if (c == '(') depth++;
        }
        return kept;
    }
};`,
    },
  },
  {
    slug: "evaluate-rpn",
    title: "Evaluate Reverse Polish Notation",
    difficulty: "medium",
    topic: "Stacks and queues",
    statement:
      "`tokens` is an arithmetic expression written with each operator after its two operands. A token is an integer or one of `+`, `-`, `*`, `/`. The operand that came first goes on the left, and division drops the fraction, rounding towards zero. Return the value of the expression.",
    constraints: ["1 ≤ number of tokens ≤ 10⁴", "The expression is valid and never divides by zero", "Every intermediate value fits in a 32-bit int"],
    examples: [
      { input: 'tokens = ["2","1","+","3","*"]', output: "9", explanation: "(2 + 1) * 3." },
      { input: 'tokens = ["4","13","5","/","+"]', output: "6", explanation: "13 / 5 is 2, and 4 + 2 is 6." },
    ],
    signature: { kind: "function", name: "evalRPN", params: [{ name: "tokens", type: "string[]" }], returns: "int" },
    tests: [
      { args: [["2", "1", "+", "3", "*"]], expected: 9 },
      { args: [["4", "13", "5", "/", "+"]], expected: 6 },
      { args: [["10", "4", "-"]], expected: 6 },
      { args: [["42"]], expected: 42 },
      { args: [["-7", "2", "/"]], expected: -3 },
      { args: [["7", "-2", "/"]], expected: -3 },
      { args: [["1", "-3", "/"]], expected: 0 },
      { args: [["-4", "-5", "*"]], expected: 20 },
      { args: [["5", "1", "2", "+", "4", "*", "+", "3", "-"]], expected: 14 },
    ],
    hints: [
      "When you meet an operator, which numbers does it use?",
      "It uses the two most recent values that have not been used yet, so keep them on a stack.",
      "Push numbers. On an operator pop the right operand, then the left one, and push the result.",
    ],
    approach:
      "Read the tokens once with a stack of pending values. A number is pushed; an operator pops two values and pushes the result, so the last value left is the answer. The order of the two pops matters for subtraction and division.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    growth: {
      size: "tokens",
      time: "n",
      space: "n",
      input: (n) => [[...Array.from({ length: n >> 1 }, () => "1"), ...Array.from({ length: (n >> 1) - 1 }, () => "+")]],
    },
    solutions: {
      javascript: `function evalRPN(tokens) {
  const stack = [];
  for (const token of tokens) {
    if (token === "+" || token === "-" || token === "*" || token === "/") {
      const b = stack.pop();
      const a = stack.pop();
      if (token === "+") stack.push(a + b);
      else if (token === "-") stack.push(a - b);
      else if (token === "*") stack.push(a * b);
      else stack.push(Math.trunc(a / b));
    } else {
      stack.push(Number(token));
    }
  }
  return stack[0];
}`,
      python: `def eval_rpn(tokens: list[str]) -> int:
    stack = []
    for token in tokens:
        if token in ("+", "-", "*", "/"):
            b = stack.pop()
            a = stack.pop()
            if token == "+":
                stack.append(a + b)
            elif token == "-":
                stack.append(a - b)
            elif token == "*":
                stack.append(a * b)
            else:
                stack.append(int(a / b))
        else:
            stack.append(int(token))
    return stack[0]`,
      java: `class Solution {
    public int evalRPN(String[] tokens) {
        Deque<Integer> stack = new ArrayDeque<>();
        for (String token : tokens) {
            if (token.equals("+") || token.equals("-") || token.equals("*") || token.equals("/")) {
                int b = stack.pop();
                int a = stack.pop();
                if (token.equals("+")) stack.push(a + b);
                else if (token.equals("-")) stack.push(a - b);
                else if (token.equals("*")) stack.push(a * b);
                else stack.push(a / b);
            } else {
                stack.push(Integer.parseInt(token));
            }
        }
        return stack.peek();
    }
}`,
      cpp: `class Solution {
public:
    int evalRPN(vector<string>& tokens) {
        vector<int> values;
        for (const string& token : tokens) {
            if (token == "+" || token == "-" || token == "*" || token == "/") {
                int b = values.back();
                values.pop_back();
                int a = values.back();
                values.pop_back();
                if (token == "+") values.push_back(a + b);
                else if (token == "-") values.push_back(a - b);
                else if (token == "*") values.push_back(a * b);
                else values.push_back(a / b);
            } else {
                values.push_back(stoi(token));
            }
        }
        return values.back();
    }
};`,
    },
  },
  {
    slug: "next-greater-element",
    title: "Next Greater Element I",
    difficulty: "easy",
    topic: "Stacks and queues",
    statement:
      "All values in `nums2` are different, and every value of `nums1` also appears in `nums2`. For each value of `nums1`, find it in `nums2` and look to its right for the first larger value. Return those values in the order of `nums1`, using -1 where there is none.",
    constraints: ["1 ≤ length of nums1 ≤ length of nums2 ≤ 1000", "0 ≤ values ≤ 10⁴", "Values within each array are different"],
    examples: [{ input: "nums1 = [4,1,2], nums2 = [1,3,4,2]", output: "[-1,3,-1]", explanation: "Nothing right of 4 is larger, 3 follows 1, and nothing follows 2." }],
    signature: {
      kind: "function",
      name: "nextGreaterElement",
      params: [{ name: "nums1", type: "int[]" }, { name: "nums2", type: "int[]" }],
      returns: "int[]",
    },
    tests: [
      { args: [[4, 1, 2], [1, 3, 4, 2]], expected: [-1, 3, -1] },
      { args: [[2, 4], [1, 2, 3, 4]], expected: [3, -1] },
      { args: [[1], [1, 2]], expected: [2] },
      { args: [[5], [5]], expected: [-1] },
      { args: [[5, 4, 3], [5, 4, 3]], expected: [-1, -1, -1] },
      { args: [[3, 1, 2], [3, 1, 2, 5]], expected: [5, 2, 5] },
      { args: [[0, 7], [7, 0, 9]], expected: [9, 9] },
    ],
    hints: [
      "Answer the question for every value of nums2 first, then look up the ones you need.",
      "Reading left to right, which values are still waiting for something larger?",
      "Keep the waiting values on a stack. A new value answers every smaller one on top of it; record those in a map.",
    ],
    approach:
      "Scan nums2 with a stack of values that have no larger value yet; it is always decreasing from bottom to top. Each new value pops everything smaller and becomes its answer. A map then serves nums1 directly.",
    optimalTime: "O(n + m)",
    optimalSpace: "O(m)",
    growth: {
      size: "items in nums2 (nums1 is the same length)",
      time: "n",
      space: "n",
      input: (n) => {
        const nums = Array.from({ length: n }, (_, i) => n - i);
        return [nums, nums];
      },
    },
    solutions: {
      javascript: `function nextGreaterElement(nums1, nums2) {
  const next = new Map();
  const waiting = [];
  for (const x of nums2) {
    while (waiting.length > 0 && waiting[waiting.length - 1] < x) next.set(waiting.pop(), x);
    waiting.push(x);
  }
  return nums1.map((x) => next.get(x) ?? -1);
}`,
      python: `def next_greater_element(nums1: list[int], nums2: list[int]) -> list[int]:
    larger = {}
    waiting = []
    for x in nums2:
        while waiting and waiting[-1] < x:
            larger[waiting.pop()] = x
        waiting.append(x)
    return [larger.get(x, -1) for x in nums1]`,
      java: `class Solution {
    public int[] nextGreaterElement(int[] nums1, int[] nums2) {
        Map<Integer, Integer> next = new HashMap<>();
        Deque<Integer> waiting = new ArrayDeque<>();
        for (int x : nums2) {
            while (!waiting.isEmpty() && waiting.peek() < x) next.put(waiting.pop(), x);
            waiting.push(x);
        }
        int[] out = new int[nums1.length];
        for (int i = 0; i < nums1.length; i++) out[i] = next.getOrDefault(nums1[i], -1);
        return out;
    }
}`,
      cpp: `class Solution {
public:
    vector<int> nextGreaterElement(vector<int>& nums1, vector<int>& nums2) {
        unordered_map<int, int> next;
        vector<int> waiting;
        for (int x : nums2) {
            while (!waiting.empty() && waiting.back() < x) {
                next[waiting.back()] = x;
                waiting.pop_back();
            }
            waiting.push_back(x);
        }
        vector<int> out;
        for (int x : nums1) out.push_back(next.count(x) ? next[x] : -1);
        return out;
    }
};`,
    },
  },
  {
    slug: "daily-temperatures",
    title: "Daily Temperatures",
    difficulty: "medium",
    topic: "Stacks and queues",
    statement:
      "`temperatures` holds one reading per day. For each day, count how many days pass until a strictly warmer one. Return these counts as an array of the same length, with 0 for a day that is never followed by a warmer one.",
    constraints: ["1 ≤ number of days ≤ 10⁵", "30 ≤ temperature ≤ 100"],
    examples: [{ input: "temperatures = [73,74,75,71,69,72,76,73]", output: "[1,1,4,2,1,1,0,0]", explanation: "Day 2, at 75, waits four days for 76." }],
    signature: { kind: "function", name: "dailyTemperatures", params: [{ name: "temperatures", type: "int[]" }], returns: "int[]" },
    tests: [
      { args: [[73, 74, 75, 71, 69, 72, 76, 73]], expected: [1, 1, 4, 2, 1, 1, 0, 0] },
      { args: [[30, 40, 50, 60]], expected: [1, 1, 1, 0] },
      { args: [[30, 60, 90]], expected: [1, 1, 0] },
      { args: [[50]], expected: [0] },
      { args: [[90, 80, 70]], expected: [0, 0, 0] },
      { args: [[70, 70, 70, 71]], expected: [3, 2, 1, 0] },
      { args: [[80, 30, 40, 35, 81]], expected: [4, 1, 2, 1, 0] },
    ],
    hints: [
      "Looking forward from every day repeats a lot of work.",
      "Remember the days still waiting for a warmer one. In what order are their temperatures?",
      "Keep their positions on a stack. A warmer day pops every colder position and writes the difference.",
    ],
    approach:
      "Walk the days with a stack of positions that are still waiting; their temperatures never rise towards the top. A warmer day resolves the waiting days on top, and the gap in positions is the answer. Each day is pushed and popped at most once.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    growth: { size: "days", time: "n", space: "n", input: (n) => [Array.from({ length: n }, (_, i) => 100 - Math.floor((i * 70) / n))] },
    solutions: {
      javascript: `function dailyTemperatures(temperatures) {
  const wait = new Array(temperatures.length).fill(0);
  const stack = [];
  for (let i = 0; i < temperatures.length; i++) {
    while (stack.length > 0 && temperatures[stack[stack.length - 1]] < temperatures[i]) {
      const day = stack.pop();
      wait[day] = i - day;
    }
    stack.push(i);
  }
  return wait;
}`,
      python: `def daily_temperatures(temperatures: list[int]) -> list[int]:
    wait = [0] * len(temperatures)
    stack = []
    for i, t in enumerate(temperatures):
        while stack and temperatures[stack[-1]] < t:
            day = stack.pop()
            wait[day] = i - day
        stack.append(i)
    return wait`,
      java: `class Solution {
    public int[] dailyTemperatures(int[] temperatures) {
        int[] wait = new int[temperatures.length];
        Deque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < temperatures.length; i++) {
            while (!stack.isEmpty() && temperatures[stack.peek()] < temperatures[i]) {
                int day = stack.pop();
                wait[day] = i - day;
            }
            stack.push(i);
        }
        return wait;
    }
}`,
      cpp: `class Solution {
public:
    vector<int> dailyTemperatures(vector<int>& temperatures) {
        vector<int> wait(temperatures.size(), 0);
        vector<int> waiting;
        for (int i = 0; i < (int)temperatures.size(); i++) {
            while (!waiting.empty() && temperatures[waiting.back()] < temperatures[i]) {
                wait[waiting.back()] = i - waiting.back();
                waiting.pop_back();
            }
            waiting.push_back(i);
        }
        return wait;
    }
};`,
    },
  },
  {
    slug: "next-greater-element-ii",
    title: "Next Greater Element II",
    difficulty: "medium",
    topic: "Stacks and queues",
    statement:
      "`nums` is circular: after the last item comes the first again. For each position, walk forward around the circle and find the first value strictly larger than the one there. Return an array of those values, with -1 where no larger value exists.",
    constraints: ["1 ≤ length of nums ≤ 10⁴", "-10⁹ ≤ values ≤ 10⁹"],
    examples: [{ input: "nums = [1,2,1]", output: "[2,-1,2]", explanation: "The last 1 wraps around and finds 2." }],
    signature: { kind: "function", name: "nextGreaterElements", params: [{ name: "nums", type: "int[]" }], returns: "int[]" },
    tests: [
      { args: [[1, 2, 1]], expected: [2, -1, 2] },
      { args: [[1, 2, 3, 4, 3]], expected: [2, 3, 4, -1, 4] },
      { args: [[3, 8]], expected: [8, -1] },
      { args: [[5]], expected: [-1] },
      { args: [[2, 2, 2]], expected: [-1, -1, -1] },
      { args: [[5, 4, 3, 2, 1]], expected: [-1, 5, 5, 5, 5] },
      { args: [[-2, -5, -1, -3]], expected: [-1, -1, -1, -2] },
    ],
    hints: [
      "Without the circle, a stack of positions still waiting would do it.",
      "How far round do you need to walk before every position has seen all the others?",
      "Go through the indices twice, taking each modulo the length. Only push positions during the first pass.",
    ],
    approach:
      "Scan the array twice in a row, with a stack of positions that have no larger value yet. A new value answers every smaller position on top of the stack. The second pass supplies the values that lie before a position, without copying the array.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    growth: { size: "items in nums", time: "n", space: "n", input: (n) => [Array.from({ length: n }, (_, i) => n - i)] },
    solutions: {
      javascript: `function nextGreaterElements(nums) {
  const n = nums.length;
  const next = new Array(n).fill(-1);
  const stack = [];
  for (let i = 0; i < 2 * n; i++) {
    const x = nums[i % n];
    while (stack.length > 0 && nums[stack[stack.length - 1]] < x) next[stack.pop()] = x;
    if (i < n) stack.push(i);
  }
  return next;
}`,
      python: `def next_greater_elements(nums: list[int]) -> list[int]:
    n = len(nums)
    larger = [-1] * n
    stack = []
    for i in range(2 * n):
        x = nums[i % n]
        while stack and nums[stack[-1]] < x:
            larger[stack.pop()] = x
        if i < n:
            stack.append(i)
    return larger`,
      java: `class Solution {
    public int[] nextGreaterElements(int[] nums) {
        int n = nums.length;
        int[] next = new int[n];
        Arrays.fill(next, -1);
        Deque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < 2 * n; i++) {
            int x = nums[i % n];
            while (!stack.isEmpty() && nums[stack.peek()] < x) next[stack.pop()] = x;
            if (i < n) stack.push(i);
        }
        return next;
    }
}`,
      cpp: `class Solution {
public:
    vector<int> nextGreaterElements(vector<int>& nums) {
        int n = (int)nums.size();
        vector<int> next(n, -1);
        vector<int> waiting;
        for (int i = 0; i < 2 * n; i++) {
            int x = nums[i % n];
            while (!waiting.empty() && nums[waiting.back()] < x) {
                next[waiting.back()] = x;
                waiting.pop_back();
            }
            if (i < n) waiting.push_back(i);
        }
        return next;
    }
};`,
    },
  },
  {
    slug: "rotting-oranges",
    title: "Rotting Oranges",
    difficulty: "medium",
    topic: "Stacks and queues",
    statement:
      "In `grid`, 0 is an empty cell, 1 a fresh orange and 2 a rotten one. Every minute, each fresh orange directly above, below, left or right of a rotten one turns rotten. Return the number of minutes until no fresh orange is left, or -1 if some orange never rots. With no fresh orange at the start the answer is 0.",
    constraints: ["1 ≤ rows, columns ≤ 32", "Each cell is 0, 1 or 2"],
    examples: [
      { input: "grid = [[2,1,1],[1,1,0],[0,1,1]]", output: "4", explanation: "The last orange to turn is in the bottom right corner." },
      { input: "grid = [[0,2]]", output: "0", explanation: "There is nothing fresh to begin with." },
    ],
    signature: { kind: "function", name: "orangesRotting", params: [{ name: "grid", type: "int[][]" }], returns: "int" },
    tests: [
      { args: [[[2, 1, 1], [1, 1, 0], [0, 1, 1]]], expected: 4 },
      { args: [[[2, 1, 1], [0, 1, 1], [1, 0, 1]]], expected: -1 },
      { args: [[[2, 1, 1, 1]]], expected: 3 },
      { args: [[[0, 2]]], expected: 0 },
      { args: [[[0]]], expected: 0 },
      { args: [[[1]]], expected: -1 },
      { args: [[[2, 1, 1, 1, 2]]], expected: 2 },
      { args: [[[2, 2], [2, 2]]], expected: 0 },
      { args: [[[2], [1], [0], [1]]], expected: -1 },
    ],
    hints: [
      "All rotten oranges spread at the same moment, not one after another.",
      "This is a breadth-first search that starts from many cells at once.",
      "Queue every rotten cell first and count the fresh ones. Process the queue one minute at a time, and check the count at the end.",
    ],
    approach:
      "Run a breadth-first search from all rotten cells together, one layer per minute. Marking a cell rotten as it is queued means it is handled once. Counting the fresh oranges down tells you when to stop and whether any were out of reach.",
    optimalTime: "O(rows × columns)",
    optimalSpace: "O(rows × columns)",
    growth: {
      size: "rows (the grid is n × n)",
      time: "n^2",
      space: "n^2",
      sizes: [4, 8, 12, 16, 24, 32],
      input: (n) => [Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => (r === 0 && c === 0 ? 2 : 1)))],
    },
    solutions: {
      javascript: `function orangesRotting(grid) {
  const rows = grid.length;
  const cols = grid[0].length;
  const queue = [];
  let fresh = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === 2) queue.push([r, c]);
      else if (grid[r][c] === 1) fresh++;
    }
  }
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let minutes = 0;
  let head = 0;
  while (fresh > 0 && head < queue.length) {
    const end = queue.length;
    while (head < end) {
      const [r, c] = queue[head++];
      for (const [dr, dc] of steps) {
        const x = r + dr;
        const y = c + dc;
        if (x >= 0 && x < rows && y >= 0 && y < cols && grid[x][y] === 1) {
          grid[x][y] = 2;
          fresh--;
          queue.push([x, y]);
        }
      }
    }
    minutes++;
  }
  return fresh === 0 ? minutes : -1;
}`,
      python: `def oranges_rotting(grid: list[list[int]]) -> int:
    rows, cols = len(grid), len(grid[0])
    queue = []
    fresh = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == 2:
                queue.append((r, c))
            elif grid[r][c] == 1:
                fresh += 1
    minutes = 0
    head = 0
    while fresh and head < len(queue):
        end = len(queue)
        while head < end:
            r, c = queue[head]
            head += 1
            for x, y in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
                if 0 <= x < rows and 0 <= y < cols and grid[x][y] == 1:
                    grid[x][y] = 2
                    fresh -= 1
                    queue.append((x, y))
        minutes += 1
    return minutes if fresh == 0 else -1`,
      java: `class Solution {
    public int orangesRotting(int[][] grid) {
        int rows = grid.length, cols = grid[0].length, fresh = 0;
        List<int[]> queue = new ArrayList<>();
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                if (grid[r][c] == 2) queue.add(new int[]{r, c});
                else if (grid[r][c] == 1) fresh++;
            }
        }
        int[][] steps = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        int minutes = 0, head = 0;
        while (fresh > 0 && head < queue.size()) {
            int end = queue.size();
            while (head < end) {
                int[] cell = queue.get(head++);
                for (int[] step : steps) {
                    int x = cell[0] + step[0], y = cell[1] + step[1];
                    if (x >= 0 && x < rows && y >= 0 && y < cols && grid[x][y] == 1) {
                        grid[x][y] = 2;
                        fresh--;
                        queue.add(new int[]{x, y});
                    }
                }
            }
            minutes++;
        }
        return fresh == 0 ? minutes : -1;
    }
}`,
      cpp: `class Solution {
public:
    int orangesRotting(vector<vector<int>>& grid) {
        int rows = (int)grid.size(), cols = (int)grid[0].size(), fresh = 0;
        vector<pair<int, int>> cells;
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                if (grid[r][c] == 2) cells.push_back({r, c});
                else if (grid[r][c] == 1) fresh++;
            }
        }
        int steps[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        int minutes = 0, head = 0;
        while (fresh > 0 && head < (int)cells.size()) {
            int end = (int)cells.size();
            while (head < end) {
                auto [r, c] = cells[head++];
                for (auto& step : steps) {
                    int x = r + step[0], y = c + step[1];
                    if (x >= 0 && x < rows && y >= 0 && y < cols && grid[x][y] == 1) {
                        grid[x][y] = 2;
                        fresh--;
                        cells.push_back({x, y});
                    }
                }
            }
            minutes++;
        }
        return fresh == 0 ? minutes : -1;
    }
};`,
    },
  },
];
