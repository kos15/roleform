import type { SheetProblem } from "./types";

export const LINKED_LISTS: SheetProblem[] = [
  {
    slug: "reverse-linked-list",
    title: "Reverse Linked List",
    difficulty: "easy",
    topic: "Linked lists",
    statement: "You are given `head`, the first node of a singly linked list. Turn every arrow around so the list runs backwards, and return the new first node.",
    constraints: ["0 ≤ number of nodes ≤ 5000", "-5000 ≤ node.val ≤ 5000"],
    examples: [
      { input: "head = [1,2,3,4]", output: "[4,3,2,1]", explanation: "The last node becomes the first." },
      { input: "head = []", output: "[]", explanation: "An empty list reversed is still empty." },
    ],
    signature: { kind: "function", name: "reverseList", params: [{ name: "head", type: "ListNode" }], returns: "ListNode" },
    tests: [
      { args: [[1, 2, 3, 4]], expected: [4, 3, 2, 1] },
      { args: [[1, 2]], expected: [2, 1] },
      { args: [[]], expected: [] },
      { args: [[7]], expected: [7] },
      { args: [[5, 5, -1, 0, 9]], expected: [9, 0, -1, 5, 5] },
    ],
    hints: [
      "To point a node backwards you need to know the node before it. Can you carry that along?",
      "Before you overwrite `node.next`, save it, or you lose the rest of the list.",
      "Three names are enough: the node behind, the node you are on, and the node ahead.",
    ],
    approach:
      "Walk the list once with `prev` behind the current node. Save the next node, point the current one at `prev`, then step both forward. When the walk runs off the end, `prev` is the new head.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "nodes in the list", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => i)] },
    solutions: {
      javascript: `function reverseList(head) {
  let prev = null;
  let node = head;
  while (node) {
    const next = node.next;
    node.next = prev;
    prev = node;
    node = next;
  }
  return prev;
}`,
      python: `def reverse_list(head: ListNode | None) -> ListNode | None:
    prev = None
    node = head
    while node:
        following = node.next
        node.next = prev
        prev = node
        node = following
    return prev`,
      java: `class Solution {
    public ListNode reverseList(ListNode head) {
        ListNode prev = null;
        ListNode node = head;
        while (node != null) {
            ListNode next = node.next;
            node.next = prev;
            prev = node;
            node = next;
        }
        return prev;
    }
}`,
      cpp: `class Solution {
public:
    ListNode* reverseList(ListNode* head) {
        ListNode* prev = nullptr;
        ListNode* node = head;
        while (node) {
            ListNode* next = node->next;
            node->next = prev;
            prev = node;
            node = next;
        }
        return prev;
    }
};`,
    },
  },
  {
    slug: "intersection-of-two-lists",
    title: "Intersection of Two Linked Lists",
    difficulty: "easy",
    topic: "Linked lists",
    statement:
      "Two linked lists, `headA` and `headB`, may run into each other: from some node on, they share the very same nodes. Return the first shared node, or null when they never meet. Two nodes with equal values are not the same node.",
    constraints: ["0 ≤ nodes in each list ≤ 3 × 10⁴", "Neither list loops", "Leave both lists as they were"],
    examples: [
      { input: "headA = [4,1,8,4,5], headB = [5,6,1] joining headA at node 2", output: "[8,4,5]", explanation: "Both lists continue 8 → 4 → 5. The two 1s are different nodes." },
      { input: "headA = [2,6,4], headB = [1,5]", output: "[]", explanation: "They end apart." },
    ],
    signature: { kind: "function", name: "getIntersectionNode", params: [{ name: "headA", type: "ListNode" }, { name: "headB", type: "ListNode" }], returns: "ListNode" },
    tests: [
      { args: [[4, 1, 8, 4, 5], { values: [5, 6, 1], joins: 2 }], expected: [8, 4, 5] },
      { args: [[1, 9, 1, 2, 4], { values: [3], joins: 3 }], expected: [2, 4] },
      { args: [[2, 6, 4], [1, 5]], expected: [] },
      { args: [[1, 2, 3], { values: [], joins: 0 }], expected: [1, 2, 3] },
      { args: [[7, 7, 7, 7], { values: [7, 7], joins: 3 }], expected: [7] },
      { args: [[], []], expected: [] },
    ],
    hints: [
      "If both lists were the same length, you could walk them side by side and stop at the first shared node.",
      "How could two walkers cover the same distance even when the lists differ in length?",
      "When a walker runs off one list, start it on the other. After the switch, both have the same distance left to the meeting point.",
    ],
    approach:
      "Two walkers each cover both lists: A then B, and B then A. Both paths have length a + b, so the walkers line up on the shared part and meet at its first node. If there is no shared part they both reach null together.",
    optimalTime: "O(n + m)",
    optimalSpace: "O(1)",
    growth: { size: "nodes in each list", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => i), Array.from({ length: n >> 1 }, (_, i) => -i)] },
    solutions: {
      javascript: `function getIntersectionNode(headA, headB) {
  let a = headA;
  let b = headB;
  while (a !== b) {
    a = a ? a.next : headB;
    b = b ? b.next : headA;
  }
  return a;
}`,
      python: `def get_intersection_node(head_a: ListNode | None, head_b: ListNode | None) -> ListNode | None:
    a, b = head_a, head_b
    while a is not b:
        a = a.next if a else head_b
        b = b.next if b else head_a
    return a`,
      java: `class Solution {
    public ListNode getIntersectionNode(ListNode headA, ListNode headB) {
        ListNode a = headA, b = headB;
        while (a != b) {
            a = a != null ? a.next : headB;
            b = b != null ? b.next : headA;
        }
        return a;
    }
}`,
      cpp: `class Solution {
public:
    ListNode* getIntersectionNode(ListNode* headA, ListNode* headB) {
        ListNode* a = headA;
        ListNode* b = headB;
        while (a != b) {
            a = a ? a->next : headB;
            b = b ? b->next : headA;
        }
        return a;
    }
};`,
    },
  },
  {
    slug: "design-linked-list",
    title: "Design Linked List",
    difficulty: "medium",
    topic: "Linked lists",
    statement:
      "Build your own linked list, `MyLinkedList`, which starts empty and counts positions from 0. `get(index)` must return the value at that position, or -1 if there is no such node. `addAtHead`, `addAtTail` and `addAtIndex(index, val)` insert a node, the last one so that it ends up at position `index`: an `index` equal to the length appends, and a larger one does nothing. `deleteAtIndex` removes the node at that position, and does nothing if there is none.",
    constraints: ["0 ≤ index ≤ 1000", "0 ≤ val ≤ 1000", "At most 2000 calls", "Do not use a built-in linked list"],
    examples: [
      { input: "addAtHead(1), addAtTail(3), addAtIndex(1, 2), get(1), deleteAtIndex(1), get(1)", output: "2, 3", explanation: "The list is 1 → 2 → 3, then 1 → 3." },
    ],
    signature: {
      kind: "class",
      name: "MyLinkedList",
      init: [],
      methods: [
        { name: "get", params: [{ name: "index", type: "int" }], returns: "int" },
        { name: "addAtHead", params: [{ name: "val", type: "int" }], returns: "void" },
        { name: "addAtTail", params: [{ name: "val", type: "int" }], returns: "void" },
        { name: "addAtIndex", params: [{ name: "index", type: "int" }, { name: "val", type: "int" }], returns: "void" },
        { name: "deleteAtIndex", params: [{ name: "index", type: "int" }], returns: "void" },
      ],
    },
    tests: [
      { args: [[], [["addAtHead", 1], ["addAtTail", 3], ["addAtIndex", 1, 2], ["get", 1], ["deleteAtIndex", 1], ["get", 1]]], expected: [null, null, null, 2, null, 3] },
      { args: [[], [["get", 0]]], expected: [-1] },
      { args: [[], [["addAtTail", 5], ["get", 0], ["get", 1]]], expected: [null, 5, -1] },
      { args: [[], [["addAtIndex", 1, 9], ["get", 0], ["addAtIndex", 0, 4], ["addAtIndex", 1, 6], ["get", 0], ["get", 1], ["get", 2]]], expected: [null, -1, null, null, 4, 6, -1] },
      { args: [[], [["addAtHead", 1], ["deleteAtIndex", 1], ["get", 0], ["deleteAtIndex", 0], ["get", 0]]], expected: [null, null, 1, null, -1] },
      { args: [[], [["addAtHead", 2], ["addAtHead", 1], ["deleteAtIndex", 1], ["addAtTail", 3], ["get", 0], ["get", 1], ["get", 2]]], expected: [null, null, null, null, 1, 3, -1] },
      { args: [[], [["deleteAtIndex", 0], ["addAtTail", 7], ["addAtTail", 7], ["addAtIndex", 3, 8], ["get", 1], ["get", 2]]], expected: [null, null, null, null, 7, -1] },
    ],
    hints: [
      "Each node only needs a value and a pointer to the next one. What else is worth remembering about the whole list?",
      "Inserting and deleting both need the node just before the position. A dummy node in front means position 0 has one too.",
      "Keep the length so bad positions are rejected at once, and write head and tail insertion in terms of insertion at an index.",
    ],
    approach:
      "Keep a dummy node in front of the list and a count of real nodes. Every change walks `index` steps from the dummy to the node before the position and rewires one pointer, so there are no special cases for the first node.",
    optimalTime: "O(1) at the head, O(index) elsewhere",
    optimalSpace: "O(n)",
    growth: {
      size: "calls to addAtTail",
      time: "n^2",
      space: "n",
      input: (n) => [[], Array.from({ length: n }, (_, i) => ["addAtTail", i % 1000])],
    },
    solutions: {
      javascript: `class MyLinkedList {
  constructor() {
    this.dummy = { val: 0, next: null };
    this.size = 0;
  }

  before(index) {
    let node = this.dummy;
    for (let i = 0; i < index; i++) node = node.next;
    return node;
  }

  get(index) {
    if (index >= this.size) return -1;
    return this.before(index).next.val;
  }

  addAtHead(val) {
    this.addAtIndex(0, val);
  }

  addAtTail(val) {
    this.addAtIndex(this.size, val);
  }

  addAtIndex(index, val) {
    if (index > this.size) return;
    const prev = this.before(index);
    prev.next = { val, next: prev.next };
    this.size++;
  }

  deleteAtIndex(index) {
    if (index >= this.size) return;
    const prev = this.before(index);
    prev.next = prev.next.next;
    this.size--;
  }
}`,
      python: `class MyLinkedList:
    def __init__(self):
        self.dummy = [0, None]
        self.size = 0

    def before(self, index: int) -> list:
        node = self.dummy
        for _ in range(index):
            node = node[1]
        return node

    def get(self, index: int) -> int:
        if index >= self.size:
            return -1
        return self.before(index)[1][0]

    def add_at_head(self, val: int) -> None:
        self.add_at_index(0, val)

    def add_at_tail(self, val: int) -> None:
        self.add_at_index(self.size, val)

    def add_at_index(self, index: int, val: int) -> None:
        if index > self.size:
            return
        prev = self.before(index)
        prev[1] = [val, prev[1]]
        self.size += 1

    def delete_at_index(self, index: int) -> None:
        if index >= self.size:
            return
        prev = self.before(index)
        prev[1] = prev[1][1]
        self.size -= 1`,
      java: `class MyLinkedList {
    private static class Node {
        int val;
        Node next;

        Node(int val, Node next) {
            this.val = val;
            this.next = next;
        }
    }

    private final Node dummy = new Node(0, null);
    private int size = 0;

    public MyLinkedList() {
    }

    private Node before(int index) {
        Node node = dummy;
        for (int i = 0; i < index; i++) node = node.next;
        return node;
    }

    public int get(int index) {
        if (index >= size) return -1;
        return before(index).next.val;
    }

    public void addAtHead(int val) {
        addAtIndex(0, val);
    }

    public void addAtTail(int val) {
        addAtIndex(size, val);
    }

    public void addAtIndex(int index, int val) {
        if (index > size) return;
        Node prev = before(index);
        prev.next = new Node(val, prev.next);
        size++;
    }

    public void deleteAtIndex(int index) {
        if (index >= size) return;
        Node prev = before(index);
        prev.next = prev.next.next;
        size--;
    }
}`,
      cpp: `class MyLinkedList {
    struct Node {
        int val;
        Node* next;
    };

    Node dummy{0, nullptr};
    int size = 0;

    Node* before(int index) {
        Node* node = &dummy;
        for (int i = 0; i < index; i++) node = node->next;
        return node;
    }

public:
    MyLinkedList() {}

    int get(int index) {
        if (index >= size) return -1;
        return before(index)->next->val;
    }

    void addAtHead(int val) {
        addAtIndex(0, val);
    }

    void addAtTail(int val) {
        addAtIndex(size, val);
    }

    void addAtIndex(int index, int val) {
        if (index > size) return;
        Node* prev = before(index);
        prev->next = new Node{val, prev->next};
        size++;
    }

    void deleteAtIndex(int index) {
        if (index >= size) return;
        Node* prev = before(index);
        Node* gone = prev->next;
        prev->next = gone->next;
        delete gone;
        size--;
    }
};`,
    },
  },
  {
    slug: "middle-of-linked-list",
    title: "Middle of the Linked List",
    difficulty: "easy",
    topic: "Linked lists",
    statement:
      "You are given `head`, the first node of a singly linked list. Return the middle node, which means the list from that node to the end. When the number of nodes is even there are two middle nodes, so return the second one.",
    constraints: ["1 ≤ number of nodes ≤ 100", "1 ≤ node.val ≤ 100"],
    examples: [
      { input: "head = [1,2,3,4,5]", output: "[3,4,5]", explanation: "3 has two nodes on each side." },
      { input: "head = [1,2,3,4]", output: "[3,4]", explanation: "Of the middle pair 2 and 3, the second is taken." },
    ],
    signature: { kind: "function", name: "middleNode", params: [{ name: "head", type: "ListNode" }], returns: "ListNode" },
    tests: [
      { args: [[1, 2, 3, 4, 5]], expected: [3, 4, 5] },
      { args: [[1, 2, 3, 4]], expected: [3, 4] },
      { args: [[9]], expected: [9] },
      { args: [[1, 2]], expected: [2] },
      { args: [[1, 2, 3]], expected: [2, 3] },
      { args: [[7, 7, 7, 7, 7, 7]], expected: [7, 7, 7] },
      { args: [[5, 4, 3, 2, 1, 6, 8]], expected: [2, 1, 6, 8] },
    ],
    hints: [
      "Counting the nodes first and then walking half way works. Can one pass do it?",
      "Send two walkers along at different speeds.",
      "Move one by a single step and the other by two. Look at where the slow one is when the fast one cannot move.",
    ],
    approach:
      "A slow pointer moves one node at a time and a fast one moves two. When the fast one reaches the end, the slow one has covered half the distance, and the loop condition makes it land on the second middle for even lengths.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "nodes in the list", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => i)] },
    solutions: {
      javascript: `function middleNode(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  return slow;
}`,
      python: `def middle_node(head: ListNode | None) -> ListNode | None:
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
    return slow`,
      java: `class Solution {
    public ListNode middleNode(ListNode head) {
        ListNode slow = head, fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
        }
        return slow;
    }
}`,
      cpp: `class Solution {
public:
    ListNode* middleNode(ListNode* head) {
        ListNode* slow = head;
        ListNode* fast = head;
        while (fast && fast->next) {
            slow = slow->next;
            fast = fast->next->next;
        }
        return slow;
    }
};`,
    },
  },
  {
    slug: "linked-list-cycle",
    title: "Linked List Cycle",
    difficulty: "easy",
    topic: "Linked lists",
    statement:
      "You are given `head`, the first node of a singly linked list. The last node may point back to an earlier node, so that following `next` goes round for ever. Return true if the list has such a loop and false if it ends.",
    constraints: ["0 ≤ number of nodes ≤ 10⁴", "-10⁵ ≤ node.val ≤ 10⁵", "Equal values do not mean a loop"],
    examples: [
      { input: "head = [3,2,0,-4], the last node points back to node 1", output: "true", explanation: "Positions count from 0, so after -4 comes 2 again." },
      { input: "head = [1,2]", output: "false", explanation: "The list ends after 2." },
    ],
    signature: { kind: "function", name: "hasCycle", params: [{ name: "head", type: "ListNode" }], returns: "bool" },
    tests: [
      { args: [{ values: [3, 2, 0, -4], cycle: 1 }], expected: true },
      { args: [[1, 2]], expected: false },
      { args: [{ values: [1, 2], cycle: 0 }], expected: true },
      { args: [[]], expected: false },
      { args: [[1]], expected: false },
      { args: [{ values: [1], cycle: 0 }], expected: true },
      { args: [[5, 5, 5, 5, 5]], expected: false },
      { args: [{ values: [1, 2, 3, 4, 5, 6], cycle: 5 }], expected: true },
      { args: [[-1, -7, -1, -7]], expected: false },
    ],
    hints: [
      "Remembering every node you have visited works. Can you manage without that memory?",
      "Think of two runners on a track, one faster than the other.",
      "Step one pointer by one and another by two. If there is a loop they must land on the same node; if not, the fast one runs off the end.",
    ],
    approach:
      "Move a slow pointer by one node and a fast pointer by two. Inside a loop the gap between them shrinks by one each step, so they meet; without a loop the fast pointer reaches null.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "nodes in the list", time: "n", space: "1", input: (n) => [{ values: Array.from({ length: n }, (_, i) => i), cycle: 0 }] },
    solutions: {
      javascript: `function hasCycle(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) return true;
  }
  return false;
}`,
      python: `def has_cycle(head: ListNode | None) -> bool:
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False`,
      java: `class Solution {
    public boolean hasCycle(ListNode head) {
        ListNode slow = head, fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
            if (slow == fast) return true;
        }
        return false;
    }
}`,
      cpp: `class Solution {
public:
    bool hasCycle(ListNode* head) {
        ListNode* slow = head;
        ListNode* fast = head;
        while (fast && fast->next) {
            slow = slow->next;
            fast = fast->next->next;
            if (slow == fast) return true;
        }
        return false;
    }
};`,
    },
  },
  {
    slug: "palindrome-linked-list",
    title: "Palindrome Linked List",
    difficulty: "easy",
    topic: "Linked lists",
    statement:
      "You are given `head`, the first node of a singly linked list. Return true if its values read the same from front to back as from back to front, and false otherwise. Try to use only constant extra memory; you may rearrange the nodes while doing so.",
    constraints: ["1 ≤ number of nodes ≤ 10⁵", "0 ≤ node.val ≤ 9"],
    examples: [
      { input: "head = [1,2,2,1]", output: "true", explanation: "" },
      { input: "head = [1,2,3]", output: "false", explanation: "Backwards it reads 3, 2, 1." },
    ],
    signature: { kind: "function", name: "isPalindrome", params: [{ name: "head", type: "ListNode" }], returns: "bool" },
    tests: [
      { args: [[1, 2, 2, 1]], expected: true },
      { args: [[1, 2]], expected: false },
      { args: [[1, 2, 1]], expected: true },
      { args: [[4]], expected: true },
      { args: [[3, 3, 3, 3]], expected: true },
      { args: [[1, 2, 3, 1]], expected: false },
      { args: [[1, 2, 3, 4, 2, 1]], expected: false },
      { args: [[1, 1, 2, 1]], expected: false },
      { args: [[9, 8, 7, 8, 9]], expected: true },
    ],
    hints: [
      "Copying the values into an array makes this easy. What stops you comparing from both ends without the copy?",
      "You cannot walk a list backwards, but you can turn part of it around.",
      "Find the middle with a slow and a fast pointer, reverse the half after it, then compare the two halves node by node.",
    ],
    approach:
      "A slow and a fast pointer find the middle, and the second half is reversed from there. Walking from the head and from the old tail then compares mirror positions, stopping when the reversed half runs out.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "nodes in the list", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => Math.min(i, n - 1 - i) % 10)] },
    solutions: {
      javascript: `function isPalindrome(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  let back = null;
  while (slow) {
    const next = slow.next;
    slow.next = back;
    back = slow;
    slow = next;
  }
  let front = head;
  while (back) {
    if (front.val !== back.val) return false;
    front = front.next;
    back = back.next;
  }
  return true;
}`,
      python: `def is_palindrome(head: ListNode | None) -> bool:
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
    back = None
    while slow:
        following = slow.next
        slow.next = back
        back = slow
        slow = following
    front = head
    while back:
        if front.val != back.val:
            return False
        front = front.next
        back = back.next
    return True`,
      java: `class Solution {
    public boolean isPalindrome(ListNode head) {
        ListNode slow = head, fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;
            fast = fast.next.next;
        }
        ListNode back = null;
        while (slow != null) {
            ListNode next = slow.next;
            slow.next = back;
            back = slow;
            slow = next;
        }
        ListNode front = head;
        while (back != null) {
            if (front.val != back.val) return false;
            front = front.next;
            back = back.next;
        }
        return true;
    }
}`,
      cpp: `class Solution {
public:
    bool isPalindrome(ListNode* head) {
        ListNode* slow = head;
        ListNode* fast = head;
        while (fast && fast->next) {
            slow = slow->next;
            fast = fast->next->next;
        }
        ListNode* back = nullptr;
        while (slow) {
            ListNode* next = slow->next;
            slow->next = back;
            back = slow;
            slow = next;
        }
        ListNode* front = head;
        while (back) {
            if (front->val != back->val) return false;
            front = front->next;
            back = back->next;
        }
        return true;
    }
};`,
    },
  },
  {
    slug: "remove-linked-list-elements",
    title: "Remove Linked List Elements",
    difficulty: "easy",
    topic: "Linked lists",
    statement:
      "You are given `head`, the first node of a singly linked list, and a number `val`. Take out every node whose value equals `val`, keeping the others in their order. Return the first node of what is left, which is an empty list if nothing is.",
    constraints: ["0 ≤ number of nodes ≤ 10⁴", "1 ≤ node.val ≤ 50", "0 ≤ val ≤ 50"],
    examples: [
      { input: "head = [1,2,6,3,6], val = 6", output: "[1,2,3]", explanation: "" },
      { input: "head = [7,7,7], val = 7", output: "[]", explanation: "Every node goes." },
    ],
    signature: { kind: "function", name: "removeElements", params: [{ name: "head", type: "ListNode" }, { name: "val", type: "int" }], returns: "ListNode" },
    tests: [
      { args: [[1, 2, 6, 3, 6], 6], expected: [1, 2, 3] },
      { args: [[4, 5], 4], expected: [5] },
      { args: [[1, 2, 3], 2], expected: [1, 3] },
      { args: [[], 1], expected: [] },
      { args: [[7, 7, 7], 7], expected: [] },
      { args: [[1, 2, 3], 9], expected: [1, 2, 3] },
      { args: [[2, 2, 1, 2, 2], 2], expected: [1] },
      { args: [[3, 8, 8, 3], 8], expected: [3, 3] },
    ],
    hints: [
      "To drop a node, which other node has to change?",
      "The first node is awkward because nothing points to it. Could you give it a predecessor?",
      "Start from a dummy node before the head. Look at the next node: skip it if it matches, otherwise move forward.",
    ],
    approach:
      "A dummy node in front of the head lets every node be removed the same way. Stand on a node and check the one after it: if it matches, point past it and stay; otherwise step forward.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "nodes in the list", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => (i % 2) + 1), 1] },
    solutions: {
      javascript: `function removeElements(head, val) {
  const dummy = new ListNode(0, head);
  let node = dummy;
  while (node.next) {
    if (node.next.val === val) node.next = node.next.next;
    else node = node.next;
  }
  return dummy.next;
}`,
      python: `def remove_elements(head: ListNode | None, val: int) -> ListNode | None:
    dummy = ListNode(0, head)
    node = dummy
    while node.next:
        if node.next.val == val:
            node.next = node.next.next
        else:
            node = node.next
    return dummy.next`,
      java: `class Solution {
    public ListNode removeElements(ListNode head, int val) {
        ListNode dummy = new ListNode(0, head);
        ListNode node = dummy;
        while (node.next != null) {
            if (node.next.val == val) node.next = node.next.next;
            else node = node.next;
        }
        return dummy.next;
    }
}`,
      cpp: `class Solution {
public:
    ListNode* removeElements(ListNode* head, int val) {
        ListNode dummy(0, head);
        ListNode* node = &dummy;
        while (node->next) {
            if (node->next->val == val) node->next = node->next->next;
            else node = node->next;
        }
        return dummy.next;
    }
};`,
    },
  },
  {
    slug: "remove-nth-from-end",
    title: "Remove Nth Node From End of List",
    difficulty: "medium",
    topic: "Linked lists",
    statement:
      "You are given `head`, the first node of a singly linked list, and a number `n`. Remove the `n`-th node counting from the end, where `n = 1` means the last node. Return the first node of the resulting list, which may be empty.",
    constraints: ["1 ≤ number of nodes ≤ 30", "0 ≤ node.val ≤ 100", "1 ≤ n ≤ number of nodes"],
    examples: [
      { input: "head = [1,2,3,4,5], n = 2", output: "[1,2,3,5]", explanation: "4 is second from the end." },
      { input: "head = [1], n = 1", output: "[]", explanation: "" },
    ],
    signature: { kind: "function", name: "removeNthFromEnd", params: [{ name: "head", type: "ListNode" }, { name: "n", type: "int" }], returns: "ListNode" },
    tests: [
      { args: [[1, 2, 3, 4, 5], 2], expected: [1, 2, 3, 5] },
      { args: [[1, 2], 1], expected: [1] },
      { args: [[1, 2], 2], expected: [2] },
      { args: [[1], 1], expected: [] },
      { args: [[1, 2, 3, 4, 5], 5], expected: [2, 3, 4, 5] },
      { args: [[1, 2, 3, 4, 5], 1], expected: [1, 2, 3, 4] },
      { args: [[6, 6, 6, 6], 3], expected: [6, 6, 6] },
      { args: [[9, 8, 7], 2], expected: [9, 7] },
    ],
    hints: [
      "Knowing the length would settle it. Is there a way that needs only one pass?",
      "Two pointers a fixed distance apart move together.",
      "Start both at a dummy node, send one `n` steps ahead, then move both until the front one is on the last node. The back one is just before the target.",
    ],
    approach:
      "A lead pointer goes `n` nodes ahead of a trailing one, and both then advance together. When the lead is on the last node, the trailing one is just before the node to drop. The dummy node covers removing the head.",
    optimalTime: "O(length)",
    optimalSpace: "O(1)",
    growth: { size: "nodes in the list", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => i % 100), (n >> 1) || 1] },
    solutions: {
      javascript: `function removeNthFromEnd(head, n) {
  const dummy = new ListNode(0, head);
  let lead = dummy;
  let trail = dummy;
  for (let i = 0; i < n; i++) lead = lead.next;
  while (lead.next) {
    lead = lead.next;
    trail = trail.next;
  }
  trail.next = trail.next.next;
  return dummy.next;
}`,
      python: `def remove_nth_from_end(head: ListNode | None, n: int) -> ListNode | None:
    dummy = ListNode(0, head)
    lead = trail = dummy
    for _ in range(n):
        lead = lead.next
    while lead.next:
        lead = lead.next
        trail = trail.next
    trail.next = trail.next.next
    return dummy.next`,
      java: `class Solution {
    public ListNode removeNthFromEnd(ListNode head, int n) {
        ListNode dummy = new ListNode(0, head);
        ListNode lead = dummy, trail = dummy;
        for (int i = 0; i < n; i++) lead = lead.next;
        while (lead.next != null) {
            lead = lead.next;
            trail = trail.next;
        }
        trail.next = trail.next.next;
        return dummy.next;
    }
}`,
      cpp: `class Solution {
public:
    ListNode* removeNthFromEnd(ListNode* head, int n) {
        ListNode dummy(0, head);
        ListNode* lead = &dummy;
        ListNode* trail = &dummy;
        for (int i = 0; i < n; i++) lead = lead->next;
        while (lead->next) {
            lead = lead->next;
            trail = trail->next;
        }
        trail->next = trail->next->next;
        return dummy.next;
    }
};`,
    },
  },
  {
    slug: "remove-duplicates-sorted-list",
    title: "Remove Duplicates from Sorted List",
    difficulty: "easy",
    topic: "Linked lists",
    statement:
      "You are given `head`, the first node of a linked list whose values are sorted from smallest to largest. Remove the repeats so that each value appears exactly once, still in order. Return the first node of the list.",
    constraints: ["0 ≤ number of nodes ≤ 300", "-100 ≤ node.val ≤ 100"],
    examples: [
      { input: "head = [1,1,2,3,3]", output: "[1,2,3]", explanation: "" },
      { input: "head = [5,5,5]", output: "[5]", explanation: "One copy stays." },
    ],
    signature: { kind: "function", name: "deleteDuplicates", params: [{ name: "head", type: "ListNode" }], returns: "ListNode" },
    tests: [
      { args: [[1, 1, 2]], expected: [1, 2] },
      { args: [[1, 1, 2, 3, 3]], expected: [1, 2, 3] },
      { args: [[4]], expected: [4] },
      { args: [[]], expected: [] },
      { args: [[5, 5, 5, 5]], expected: [5] },
      { args: [[1, 2, 3]], expected: [1, 2, 3] },
      { args: [[-3, -3, -1, 0, 0, 0]], expected: [-3, -1, 0] },
    ],
    hints: [
      "Where do equal values sit in a sorted list?",
      "Compare each node with the one right after it.",
      "While the next node has the same value, point past it. Only step forward when the next value is different.",
    ],
    approach:
      "Because the list is sorted, repeats are always neighbours. Stand on a node and unlink the following one as long as it has the same value, then move on.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "nodes in the list", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => i >> 1)] },
    solutions: {
      javascript: `function deleteDuplicates(head) {
  let node = head;
  while (node && node.next) {
    if (node.next.val === node.val) node.next = node.next.next;
    else node = node.next;
  }
  return head;
}`,
      python: `def delete_duplicates(head: ListNode | None) -> ListNode | None:
    node = head
    while node and node.next:
        if node.next.val == node.val:
            node.next = node.next.next
        else:
            node = node.next
    return head`,
      java: `class Solution {
    public ListNode deleteDuplicates(ListNode head) {
        ListNode node = head;
        while (node != null && node.next != null) {
            if (node.next.val == node.val) node.next = node.next.next;
            else node = node.next;
        }
        return head;
    }
}`,
      cpp: `class Solution {
public:
    ListNode* deleteDuplicates(ListNode* head) {
        ListNode* node = head;
        while (node && node->next) {
            if (node->next->val == node->val) node->next = node->next->next;
            else node = node->next;
        }
        return head;
    }
};`,
    },
  },
  {
    slug: "odd-even-list",
    title: "Odd Even Linked List",
    difficulty: "medium",
    topic: "Linked lists",
    statement:
      "You are given `head`, the first node of a singly linked list. Rearrange it so that all nodes in odd positions (1st, 3rd, 5th and so on) come first, followed by all nodes in even positions, each group keeping its order. Positions matter, not values. Return the first node, using constant extra memory.",
    constraints: ["0 ≤ number of nodes ≤ 10⁴", "-10⁶ ≤ node.val ≤ 10⁶"],
    examples: [
      { input: "head = [1,2,3,4,5]", output: "[1,3,5,2,4]", explanation: "" },
      { input: "head = [2,1,3,5,6,4,7]", output: "[2,3,6,7,1,5,4]", explanation: "Positions 1, 3, 5, 7 come first." },
    ],
    signature: { kind: "function", name: "oddEvenList", params: [{ name: "head", type: "ListNode" }], returns: "ListNode" },
    tests: [
      { args: [[1, 2, 3, 4, 5]], expected: [1, 3, 5, 2, 4] },
      { args: [[1, 2, 3, 4]], expected: [1, 3, 2, 4] },
      { args: [[2, 1, 3, 5, 6, 4, 7]], expected: [2, 3, 6, 7, 1, 5, 4] },
      { args: [[]], expected: [] },
      { args: [[8]], expected: [8] },
      { args: [[8, 9]], expected: [8, 9] },
      { args: [[4, 4, -4, -4, 4]], expected: [4, -4, 4, 4, -4] },
    ],
    hints: [
      "Think of building two lists out of the one you have.",
      "Each odd node should link to the node two places on, and so should each even node.",
      "Remember the first even node. Weave the two chains forward together, then attach the even chain after the last odd node.",
    ],
    approach:
      "Unzip the list into an odd chain and an even chain by having each node skip over its neighbour, then join the end of the odd chain to the start of the even one. No node is created, so memory stays constant.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "nodes in the list", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => i)] },
    solutions: {
      javascript: `function oddEvenList(head) {
  if (!head) return null;
  let odd = head;
  let even = head.next;
  const evenHead = even;
  while (even && even.next) {
    odd.next = even.next;
    odd = odd.next;
    even.next = odd.next;
    even = even.next;
  }
  odd.next = evenHead;
  return head;
}`,
      python: `def odd_even_list(head: ListNode | None) -> ListNode | None:
    if not head:
        return None
    odd = head
    even = even_head = head.next
    while even and even.next:
        odd.next = even.next
        odd = odd.next
        even.next = odd.next
        even = even.next
    odd.next = even_head
    return head`,
      java: `class Solution {
    public ListNode oddEvenList(ListNode head) {
        if (head == null) return null;
        ListNode odd = head, even = head.next, evenHead = even;
        while (even != null && even.next != null) {
            odd.next = even.next;
            odd = odd.next;
            even.next = odd.next;
            even = even.next;
        }
        odd.next = evenHead;
        return head;
    }
}`,
      cpp: `class Solution {
public:
    ListNode* oddEvenList(ListNode* head) {
        if (!head) return nullptr;
        ListNode* odd = head;
        ListNode* even = head->next;
        ListNode* evenHead = even;
        while (even && even->next) {
            odd->next = even->next;
            odd = odd->next;
            even->next = odd->next;
            even = even->next;
        }
        odd->next = evenHead;
        return head;
    }
};`,
    },
  },
  {
    slug: "add-two-numbers",
    title: "Add Two Numbers",
    difficulty: "medium",
    topic: "Linked lists",
    statement:
      "Two non-negative whole numbers are stored as linked lists, `l1` and `l2`, one digit per node with the ones digit first. Add them and return the sum as a list in the same backwards form. Neither number has extra leading zeros, apart from the number 0 itself, and the numbers may be far too long for an integer type.",
    constraints: ["1 ≤ nodes in each list ≤ 100", "0 ≤ node.val ≤ 9"],
    examples: [
      { input: "l1 = [2,4,3], l2 = [5,6,4]", output: "[7,0,8]", explanation: "342 + 465 = 807." },
      { input: "l1 = [9,9], l2 = [1]", output: "[0,0,1]", explanation: "99 + 1 = 100." },
    ],
    signature: { kind: "function", name: "addTwoNumbers", params: [{ name: "l1", type: "ListNode" }, { name: "l2", type: "ListNode" }], returns: "ListNode" },
    tests: [
      { args: [[2, 4, 3], [5, 6, 4]], expected: [7, 0, 8] },
      { args: [[1], [2]], expected: [3] },
      { args: [[0], [0]], expected: [0] },
      { args: [[5], [5]], expected: [0, 1] },
      { args: [[9, 9], [1]], expected: [0, 0, 1] },
      { args: [[1], [9, 9, 9]], expected: [0, 0, 0, 1] },
      { args: [[1, 8], [0]], expected: [1, 8] },
      { args: [[9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9], [9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9]], expected: [8, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 1] },
    ],
    hints: [
      "This is the addition you do on paper. In which order do you handle the digits?",
      "The lists already start at the ones digit, so only a carry has to travel forward.",
      "Loop while either list has a node or a carry remains. Add what is there, write the sum modulo 10 and carry the rest.",
    ],
    approach:
      "Walk both lists together, adding the two digits and the carry, and append the last digit of that total to a new list. Continuing while a carry is left handles sums that are longer than both inputs.",
    optimalTime: "O(max(n, m))",
    optimalSpace: "O(max(n, m))",
    growth: { size: "digits in each number", time: "n", space: "n", input: (n) => [new Array(n).fill(9), new Array(n).fill(9)] },
    solutions: {
      javascript: `function addTwoNumbers(l1, l2) {
  const dummy = new ListNode(0);
  let tail = dummy;
  let carry = 0;
  while (l1 || l2 || carry) {
    let sum = carry;
    if (l1) {
      sum += l1.val;
      l1 = l1.next;
    }
    if (l2) {
      sum += l2.val;
      l2 = l2.next;
    }
    tail.next = new ListNode(sum % 10);
    tail = tail.next;
    carry = sum >= 10 ? 1 : 0;
  }
  return dummy.next;
}`,
      python: `def add_two_numbers(l1: ListNode | None, l2: ListNode | None) -> ListNode | None:
    dummy = tail = ListNode(0)
    carry = 0
    while l1 or l2 or carry:
        total = carry
        if l1:
            total += l1.val
            l1 = l1.next
        if l2:
            total += l2.val
            l2 = l2.next
        carry, digit = divmod(total, 10)
        tail.next = ListNode(digit)
        tail = tail.next
    return dummy.next`,
      java: `class Solution {
    public ListNode addTwoNumbers(ListNode l1, ListNode l2) {
        ListNode dummy = new ListNode(0);
        ListNode tail = dummy;
        int carry = 0;
        while (l1 != null || l2 != null || carry > 0) {
            int sum = carry;
            if (l1 != null) {
                sum += l1.val;
                l1 = l1.next;
            }
            if (l2 != null) {
                sum += l2.val;
                l2 = l2.next;
            }
            tail.next = new ListNode(sum % 10);
            tail = tail.next;
            carry = sum / 10;
        }
        return dummy.next;
    }
}`,
      cpp: `class Solution {
public:
    ListNode* addTwoNumbers(ListNode* l1, ListNode* l2) {
        ListNode dummy(0);
        ListNode* tail = &dummy;
        int carry = 0;
        while (l1 || l2 || carry) {
            int sum = carry;
            if (l1) {
                sum += l1->val;
                l1 = l1->next;
            }
            if (l2) {
                sum += l2->val;
                l2 = l2->next;
            }
            tail->next = new ListNode(sum % 10);
            tail = tail->next;
            carry = sum / 10;
        }
        return dummy.next;
    }
};`,
    },
  },
  {
    slug: "merge-two-sorted-lists",
    title: "Merge Two Sorted Lists",
    difficulty: "easy",
    topic: "Linked lists",
    statement:
      "Two linked lists, `list1` and `list2`, are each sorted from smallest to largest. Join their nodes into one sorted list that keeps every value, repeats included. Return the first node of the merged list, which is empty when both inputs are.",
    constraints: ["0 ≤ nodes in each list ≤ 50", "-100 ≤ node.val ≤ 100"],
    examples: [
      { input: "list1 = [1,2,4], list2 = [1,3,4]", output: "[1,1,2,3,4,4]", explanation: "" },
      { input: "list1 = [], list2 = [0]", output: "[0]", explanation: "" },
    ],
    signature: { kind: "function", name: "mergeTwoLists", params: [{ name: "list1", type: "ListNode" }, { name: "list2", type: "ListNode" }], returns: "ListNode" },
    tests: [
      { args: [[1, 2, 4], [1, 3, 4]], expected: [1, 1, 2, 3, 4, 4] },
      { args: [[2], [1]], expected: [1, 2] },
      { args: [[], [0]], expected: [0] },
      { args: [[], []], expected: [] },
      { args: [[5, 6], []], expected: [5, 6] },
      { args: [[1, 2, 3], [7, 8]], expected: [1, 2, 3, 7, 8] },
      { args: [[-9, 4, 4], [-10, 4, 20]], expected: [-10, -9, 4, 4, 4, 20] },
      { args: [[3, 3, 3], [3, 3]], expected: [3, 3, 3, 3, 3] },
    ],
    hints: [
      "The next value of the answer is at the front of one of the two lists. Which one?",
      "Keep a tail for the list you are building and attach the smaller front node to it.",
      "Start from a dummy node. When one list runs out, hook the whole rest of the other onto the tail.",
    ],
    approach:
      "Repeatedly take the smaller of the two front nodes and attach it to the tail of the result. Once one list is used up, the other is already sorted and can be attached in one step.",
    optimalTime: "O(n + m)",
    optimalSpace: "O(1)",
    growth: { size: "nodes in each list", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => 2 * i), Array.from({ length: n }, (_, i) => 2 * i + 1)] },
    solutions: {
      javascript: `function mergeTwoLists(list1, list2) {
  const dummy = new ListNode(0);
  let tail = dummy;
  while (list1 && list2) {
    if (list1.val <= list2.val) {
      tail.next = list1;
      list1 = list1.next;
    } else {
      tail.next = list2;
      list2 = list2.next;
    }
    tail = tail.next;
  }
  tail.next = list1 || list2;
  return dummy.next;
}`,
      python: `def merge_two_lists(list1: ListNode | None, list2: ListNode | None) -> ListNode | None:
    dummy = tail = ListNode(0)
    while list1 and list2:
        if list1.val <= list2.val:
            tail.next = list1
            list1 = list1.next
        else:
            tail.next = list2
            list2 = list2.next
        tail = tail.next
    tail.next = list1 or list2
    return dummy.next`,
      java: `class Solution {
    public ListNode mergeTwoLists(ListNode list1, ListNode list2) {
        ListNode dummy = new ListNode(0);
        ListNode tail = dummy;
        while (list1 != null && list2 != null) {
            if (list1.val <= list2.val) {
                tail.next = list1;
                list1 = list1.next;
            } else {
                tail.next = list2;
                list2 = list2.next;
            }
            tail = tail.next;
        }
        tail.next = list1 != null ? list1 : list2;
        return dummy.next;
    }
}`,
      cpp: `class Solution {
public:
    ListNode* mergeTwoLists(ListNode* list1, ListNode* list2) {
        ListNode dummy(0);
        ListNode* tail = &dummy;
        while (list1 && list2) {
            if (list1->val <= list2->val) {
                tail->next = list1;
                list1 = list1->next;
            } else {
                tail->next = list2;
                list2 = list2->next;
            }
            tail = tail->next;
        }
        tail->next = list1 ? list1 : list2;
        return dummy.next;
    }
};`,
    },
  },
  {
    slug: "rotate-list",
    title: "Rotate List",
    difficulty: "medium",
    topic: "Linked lists",
    statement:
      "You are given `head`, the first node of a singly linked list, and a number `k`. Rotate the list to the right `k` times, where one rotation moves the last node to the front. `k` may be larger than the length of the list. Return the new first node.",
    constraints: ["0 ≤ number of nodes ≤ 500", "-100 ≤ node.val ≤ 100", "0 ≤ k ≤ 2 × 10⁹"],
    examples: [
      { input: "head = [1,2,3,4,5], k = 2", output: "[4,5,1,2,3]", explanation: "" },
      { input: "head = [0,1,2], k = 4", output: "[2,0,1]", explanation: "Three rotations change nothing, so 4 acts like 1." },
    ],
    signature: { kind: "function", name: "rotateRight", params: [{ name: "head", type: "ListNode" }, { name: "k", type: "int" }], returns: "ListNode" },
    tests: [
      { args: [[1, 2, 3, 4, 5], 2], expected: [4, 5, 1, 2, 3] },
      { args: [[1, 2], 1], expected: [2, 1] },
      { args: [[0, 1, 2], 4], expected: [2, 0, 1] },
      { args: [[], 3], expected: [] },
      { args: [[7], 100], expected: [7] },
      { args: [[1, 2, 3], 0], expected: [1, 2, 3] },
      { args: [[1, 2, 3], 3], expected: [1, 2, 3] },
      { args: [[1, 2, 3, 4], 2000000000], expected: [1, 2, 3, 4] },
      { args: [[5, 5, 9], 1], expected: [9, 5, 5] },
    ],
    hints: [
      "What happens after rotating as many times as there are nodes?",
      "Only `k` modulo the length matters. The result is the old list cut in one place with the pieces swapped.",
      "Find the length and the last node, link the last node to the head to make a ring, then cut the ring after `length - k % length` nodes.",
    ],
    approach:
      "Measure the length while walking to the tail, and close the list into a ring. The new tail is `length - k % length` steps from the head, counting the head as one; break the ring just after it.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "nodes in the list", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => i % 100), n + (n >> 1)] },
    solutions: {
      javascript: `function rotateRight(head, k) {
  if (!head) return null;
  let tail = head;
  let length = 1;
  while (tail.next) {
    tail = tail.next;
    length++;
  }
  tail.next = head;
  for (let i = length - (k % length); i > 0; i--) tail = tail.next;
  const first = tail.next;
  tail.next = null;
  return first;
}`,
      python: `def rotate_right(head: ListNode | None, k: int) -> ListNode | None:
    if not head:
        return None
    tail = head
    length = 1
    while tail.next:
        tail = tail.next
        length += 1
    tail.next = head
    for _ in range(length - k % length):
        tail = tail.next
    first = tail.next
    tail.next = None
    return first`,
      java: `class Solution {
    public ListNode rotateRight(ListNode head, int k) {
        if (head == null) return null;
        ListNode tail = head;
        int length = 1;
        while (tail.next != null) {
            tail = tail.next;
            length++;
        }
        tail.next = head;
        for (int i = length - k % length; i > 0; i--) tail = tail.next;
        ListNode first = tail.next;
        tail.next = null;
        return first;
    }
}`,
      cpp: `class Solution {
public:
    ListNode* rotateRight(ListNode* head, int k) {
        if (!head) return nullptr;
        ListNode* tail = head;
        int length = 1;
        while (tail->next) {
            tail = tail->next;
            length++;
        }
        tail->next = head;
        for (int i = length - k % length; i > 0; i--) tail = tail->next;
        ListNode* first = tail->next;
        tail->next = nullptr;
        return first;
    }
};`,
    },
  },
  {
    slug: "swap-nodes-in-pairs",
    title: "Swap Nodes in Pairs",
    difficulty: "medium",
    topic: "Linked lists",
    statement:
      "You are given `head`, the first node of a singly linked list. Swap the 1st node with the 2nd, the 3rd with the 4th, and so on, leaving a final unpaired node where it is. Move the nodes themselves rather than copying values, do it with a loop, and return the new first node.",
    constraints: ["0 ≤ number of nodes ≤ 100", "0 ≤ node.val ≤ 100"],
    examples: [
      { input: "head = [1,2,3,4]", output: "[2,1,4,3]", explanation: "" },
      { input: "head = [1,2,3]", output: "[2,1,3]", explanation: "3 has no partner." },
    ],
    signature: { kind: "function", name: "swapPairs", params: [{ name: "head", type: "ListNode" }], returns: "ListNode" },
    tests: [
      { args: [[1, 2, 3, 4]], expected: [2, 1, 4, 3] },
      { args: [[1, 2]], expected: [2, 1] },
      { args: [[1, 2, 3]], expected: [2, 1, 3] },
      { args: [[]], expected: [] },
      { args: [[6]], expected: [6] },
      { args: [[4, 4, 4, 4]], expected: [4, 4, 4, 4] },
      { args: [[9, 8, 7, 6, 5]], expected: [8, 9, 6, 7, 5] },
    ],
    hints: [
      "Draw one pair and the node before it. Which arrows have to change?",
      "Three links change for each pair, and a dummy node gives the first pair a predecessor.",
      "With `prev` before nodes `a` and `b`: point `a` past `b`, point `b` at `a`, point `prev` at `b`, then `a` becomes the new `prev`.",
    ],
    approach:
      "A dummy node sits before the head, and for each pair three pointers are rewired so the second node comes first. The node that moved to the back of the pair is the predecessor for the next one.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "nodes in the list", time: "n", space: "1", input: (n) => [Array.from({ length: n }, (_, i) => i)] },
    solutions: {
      javascript: `function swapPairs(head) {
  const dummy = new ListNode(0, head);
  let prev = dummy;
  while (prev.next && prev.next.next) {
    const a = prev.next;
    const b = a.next;
    a.next = b.next;
    b.next = a;
    prev.next = b;
    prev = a;
  }
  return dummy.next;
}`,
      python: `def swap_pairs(head: ListNode | None) -> ListNode | None:
    dummy = ListNode(0, head)
    prev = dummy
    while prev.next and prev.next.next:
        a = prev.next
        b = a.next
        a.next = b.next
        b.next = a
        prev.next = b
        prev = a
    return dummy.next`,
      java: `class Solution {
    public ListNode swapPairs(ListNode head) {
        ListNode dummy = new ListNode(0, head);
        ListNode prev = dummy;
        while (prev.next != null && prev.next.next != null) {
            ListNode a = prev.next;
            ListNode b = a.next;
            a.next = b.next;
            b.next = a;
            prev.next = b;
            prev = a;
        }
        return dummy.next;
    }
}`,
      cpp: `class Solution {
public:
    ListNode* swapPairs(ListNode* head) {
        ListNode dummy(0, head);
        ListNode* prev = &dummy;
        while (prev->next && prev->next->next) {
            ListNode* a = prev->next;
            ListNode* b = a->next;
            a->next = b->next;
            b->next = a;
            prev->next = b;
            prev = a;
        }
        return dummy.next;
    }
};`,
    },
  },
];
