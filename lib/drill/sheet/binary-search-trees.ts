import type { SheetProblem } from "./types";

export const BINARY_SEARCH_TREES: SheetProblem[] = [
  {
    slug: "validate-bst",
    title: "Validate Binary Search Tree",
    difficulty: "medium",
    topic: "Binary search trees",
    statement: "In a binary search tree, every value in a node's left subtree is strictly smaller than the node's value, and every value in its right subtree is strictly larger. Given the `root` of a binary tree, return `true` if the whole tree follows this rule and `false` otherwise.",
    constraints: ["1 ≤ number of nodes ≤ 10⁴", "-2³¹ ≤ node.val ≤ 2³¹ - 1", "Equal values break the rule"],
    examples: [
      { input: "root = [2,1,3]", output: "true", explanation: "1 is on the left of 2 and 3 is on the right." },
      { input: "root = [5,1,4,null,null,3,6]", output: "false", explanation: "4 sits in the right subtree of 5 but is smaller than 5." },
    ],
    signature: { kind: "function", name: "isValidBST", params: [{ name: "root", type: "TreeNode" }], returns: "bool" },
    tests: [
      { args: [[2, 1, 3]], expected: true },
      { args: [[5, 1, 4, null, null, 3, 6]], expected: false },
      { args: [[1]], expected: true },
      { args: [[5, 4, 6, null, null, 3, 7]], expected: false },
      { args: [[2, 2, 2]], expected: false },
      { args: [[2147483647, -2147483648]], expected: true },
      { args: [[-2147483648, null, 2147483647]], expected: true },
      { args: [[8, 3, 10, 1, 6, null, 14, null, null, 4, 7, 13]], expected: true },
      { args: [[8, 3, 10, 1, 9]], expected: false },
    ],
    hints: [
      "Is it enough to compare each node with its two children only?",
      "A node has to fit inside a range set by all of its ancestors, not only its parent.",
      "Pass down a lower and an upper bound: going left makes the node the new upper bound, going right makes it the new lower bound.",
    ],
    approach: "Each node must lie strictly between two bounds inherited from its ancestors. Walking down, the current value tightens one bound for each child, so a value that is wrong only compared with a grandparent is still caught.",
    optimalTime: "O(n)",
    optimalSpace: "O(h), the height of the tree",
    growth: { size: "nodes (every node has only a right child, so the height is n)", time: "n", space: "n", input: (n) => [Array.from({ length: 2 * n - 1 }, (_, i) => (i % 2 ? null : i / 2))] },
    solutions: {
      javascript: `function isValidBST(root) {
  function fits(node, low, high) {
    if (!node) return true;
    if (node.val <= low || node.val >= high) return false;
    return fits(node.left, low, node.val) && fits(node.right, node.val, high);
  }
  return fits(root, -Infinity, Infinity);
}`,
      python: `def is_valid_bst(root: TreeNode | None) -> bool:
    def fits(node, low, high) -> bool:
        if not node:
            return True
        if node.val <= low or node.val >= high:
            return False
        return fits(node.left, low, node.val) and fits(node.right, node.val, high)

    return fits(root, float("-inf"), float("inf"))`,
      java: `class Solution {
    public boolean isValidBST(TreeNode root) {
        return fits(root, Long.MIN_VALUE, Long.MAX_VALUE);
    }

    private boolean fits(TreeNode node, long low, long high) {
        if (node == null) return true;
        if (node.val <= low || node.val >= high) return false;
        return fits(node.left, low, node.val) && fits(node.right, node.val, high);
    }
}`,
      cpp: `class Solution {
    bool fits(TreeNode* node, long long low, long long high) {
        if (!node) return true;
        if (node->val <= low || node->val >= high) return false;
        return fits(node->left, low, node->val) && fits(node->right, node->val, high);
    }

public:
    bool isValidBST(TreeNode* root) {
        return fits(root, LLONG_MIN, LLONG_MAX);
    }
};`,
    },
  },
  {
    slug: "search-bst",
    title: "Search in a Binary Search Tree",
    difficulty: "easy",
    topic: "Binary search trees",
    statement: "You are given the `root` of a binary search tree and a number `val`. Find the node whose value equals `val` and return it, which means returning the whole subtree that starts there. If no node holds `val`, return an empty tree (null).",
    constraints: ["1 ≤ number of nodes ≤ 5000", "1 ≤ node.val, val ≤ 10⁷", "All values in the tree are distinct"],
    examples: [
      { input: "root = [4,2,7,1,3], val = 2", output: "[2,1,3]", explanation: "The node holding 2 comes back with its two children." },
      { input: "root = [4,2,7,1,3], val = 5", output: "[]", explanation: "" },
    ],
    signature: { kind: "function", name: "searchBST", params: [{ name: "root", type: "TreeNode" }, { name: "val", type: "int" }], returns: "TreeNode" },
    tests: [
      { args: [[4, 2, 7, 1, 3], 2], expected: [2, 1, 3] },
      { args: [[4, 2, 7, 1, 3], 5], expected: [] },
      { args: [[4, 2, 7, 1, 3], 4], expected: [4, 2, 7, 1, 3] },
      { args: [[4, 2, 7, 1, 3], 7], expected: [7] },
      { args: [[8, 3, 10, 1, 6, null, 14, null, null, 4, 7, 13], 6], expected: [6, 4, 7] },
      { args: [[8, 3, 10, 1, 6, null, 14, null, null, 4, 7, 13], 14], expected: [14, 13] },
      { args: [[5], 5], expected: [5] },
      { args: [[5], 9], expected: [] },
    ],
    hints: [
      "You do not have to look at every node. What does the root's value tell you?",
      "If `val` is smaller than the current value, it can only be in the left subtree.",
      "Walk down from the root, going left or right by comparison, until you find the value or fall off the tree.",
    ],
    approach: "The ordering of a search tree says which side a value must be on, so each comparison throws away the other side. A loop follows one path down and needs no stack.",
    optimalTime: "O(h), the height of the tree",
    optimalSpace: "O(1)",
    growth: { size: "nodes (every node has only a right child, and the last value is searched)", time: "n", space: "1", input: (n) => [Array.from({ length: 2 * n - 1 }, (_, i) => (i % 2 ? null : i / 2)), n - 1] },
    solutions: {
      javascript: `function searchBST(root, val) {
  let node = root;
  while (node && node.val !== val) {
    node = val < node.val ? node.left : node.right;
  }
  return node;
}`,
      python: `def search_bst(root: TreeNode | None, val: int) -> TreeNode | None:
    node = root
    while node and node.val != val:
        node = node.left if val < node.val else node.right
    return node`,
      java: `class Solution {
    public TreeNode searchBST(TreeNode root, int val) {
        TreeNode node = root;
        while (node != null && node.val != val) {
            node = val < node.val ? node.left : node.right;
        }
        return node;
    }
}`,
      cpp: `class Solution {
public:
    TreeNode* searchBST(TreeNode* root, int val) {
        TreeNode* node = root;
        while (node && node->val != val) {
            node = val < node->val ? node->left : node->right;
        }
        return node;
    }
};`,
    },
  },
  {
    slug: "insert-into-bst",
    title: "Insert into a Binary Search Tree",
    difficulty: "medium",
    topic: "Binary search trees",
    statement: "You are given the `root` of a binary search tree and a number `val` that is not in it. Add `val` as a new leaf, at the one empty spot where the tree stays a binary search tree, without moving any other node. Return the root of the tree; if the tree was empty, the new node is the root.",
    constraints: ["0 ≤ number of nodes ≤ 10⁴", "-10⁸ ≤ node.val, val ≤ 10⁸", "All values are distinct, and val is new"],
    examples: [
      { input: "root = [4,2,7,1,3], val = 5", output: "[4,2,7,1,3,5]", explanation: "5 is larger than 4 and smaller than 7, so it becomes the left child of 7." },
      { input: "root = [], val = 5", output: "[5]", explanation: "" },
    ],
    signature: { kind: "function", name: "insertIntoBST", params: [{ name: "root", type: "TreeNode" }, { name: "val", type: "int" }], returns: "TreeNode" },
    tests: [
      { args: [[4, 2, 7, 1, 3], 5], expected: [4, 2, 7, 1, 3, 5] },
      { args: [[], 5], expected: [5] },
      { args: [[1], 2], expected: [1, null, 2] },
      { args: [[1], 0], expected: [1, 0] },
      { args: [[40, 20, 60, 10, 30, 50, 70], 25], expected: [40, 20, 60, 10, 30, 50, 70, null, null, 25] },
      { args: [[1, null, 2, null, 3], 4], expected: [1, null, 2, null, 3, null, 4] },
      { args: [[5, 3, 8], 4], expected: [5, 3, 8, null, 4] },
      { args: [[0, -10, 10], -5], expected: [0, -10, 10, null, -5] },
    ],
    hints: [
      "Where would a search for `val` end up if the value were already there?",
      "Follow the search path for `val` until the side you need to take is empty.",
      "Stop at the node whose needed child is missing, and hang the new node there.",
    ],
    approach: "Searching for a value that is not there ends at an empty child, and that is exactly where the value belongs. Attaching a leaf there keeps every ancestor's ordering intact.",
    optimalTime: "O(h), the height of the tree",
    optimalSpace: "O(1)",
    growth: { size: "nodes (every node has only a right child, and the new value is the largest)", time: "n", space: "1", input: (n) => [Array.from({ length: 2 * n - 1 }, (_, i) => (i % 2 ? null : i / 2)), n] },
    solutions: {
      javascript: `function insertIntoBST(root, val) {
  const leaf = new TreeNode(val);
  if (!root) return leaf;
  let node = root;
  while (true) {
    const side = val < node.val ? "left" : "right";
    if (!node[side]) {
      node[side] = leaf;
      return root;
    }
    node = node[side];
  }
}`,
      python: `def insert_into_bst(root: TreeNode | None, val: int) -> TreeNode | None:
    leaf = TreeNode(val)
    if not root:
        return leaf
    node = root
    while True:
        if val < node.val:
            if not node.left:
                node.left = leaf
                return root
            node = node.left
        else:
            if not node.right:
                node.right = leaf
                return root
            node = node.right`,
      java: `class Solution {
    public TreeNode insertIntoBST(TreeNode root, int val) {
        TreeNode leaf = new TreeNode(val);
        if (root == null) return leaf;
        TreeNode node = root;
        while (true) {
            if (val < node.val) {
                if (node.left == null) {
                    node.left = leaf;
                    return root;
                }
                node = node.left;
            } else {
                if (node.right == null) {
                    node.right = leaf;
                    return root;
                }
                node = node.right;
            }
        }
    }
}`,
      cpp: `class Solution {
public:
    TreeNode* insertIntoBST(TreeNode* root, int val) {
        TreeNode* leaf = new TreeNode(val);
        if (!root) return leaf;
        TreeNode* node = root;
        while (true) {
            TreeNode*& child = val < node->val ? node->left : node->right;
            if (!child) {
                child = leaf;
                return root;
            }
            node = child;
        }
    }
};`,
    },
  },
  {
    slug: "kth-smallest-in-bst",
    title: "Kth Smallest Element in a BST",
    difficulty: "medium",
    topic: "Binary search trees",
    statement: "You are given the `root` of a binary search tree and a number `k`. If all the values in the tree were listed from smallest to largest, one of them would be in position `k`, counting from 1. Return that value.",
    constraints: ["1 ≤ k ≤ number of nodes ≤ 10⁴", "0 ≤ |node.val| ≤ 10⁴", "All values are distinct"],
    examples: [
      { input: "root = [3,1,4,null,2], k = 1", output: "1", explanation: "The values in order are 1, 2, 3, 4." },
      { input: "root = [5,3,6,2,4,null,null,1], k = 3", output: "3", explanation: "" },
    ],
    signature: { kind: "function", name: "kthSmallest", params: [{ name: "root", type: "TreeNode" }, { name: "k", type: "int" }], returns: "int" },
    tests: [
      { args: [[3, 1, 4, null, 2], 1], expected: 1 },
      { args: [[5, 3, 6, 2, 4, null, null, 1], 3], expected: 3 },
      { args: [[1], 1], expected: 1 },
      { args: [[5, 3, 6, 2, 4, null, null, 1], 6], expected: 6 },
      { args: [[3, 1, 4, null, 2], 4], expected: 4 },
      { args: [[1, null, 2, null, 3], 2], expected: 2 },
      { args: [[0, -10, 10], 1], expected: -10 },
      { args: [[8, 3, 10, 1, 6, null, 14, null, null, 4, 7, 13], 7], expected: 10 },
    ],
    hints: [
      "In which order can you visit a search tree so the values come out sorted?",
      "An in-order walk (left, node, right) gives ascending values. You can stop early.",
      "Keep a stack: push all the way down the left side, pop one node, count it, then move to its right child.",
    ],
    approach: "An in-order walk of a search tree visits values from smallest to largest, so the k-th node visited is the answer. Using an explicit stack lets the walk stop the moment it gets there.",
    optimalTime: "O(h + k)",
    optimalSpace: "O(h), the height of the tree",
    growth: { size: "nodes (every node has only a left child, and k = 1)", time: "n", space: "n", input: (n) => [Array.from({ length: 2 * n - 1 }, (_, i) => (i === 0 ? n - 1 : i % 2 ? n - 1 - (i + 1) / 2 : null)), 1] },
    solutions: {
      javascript: `function kthSmallest(root, k) {
  const stack = [];
  let node = root;
  let left = k;
  while (node || stack.length) {
    while (node) {
      stack.push(node);
      node = node.left;
    }
    node = stack.pop();
    left--;
    if (left === 0) return node.val;
    node = node.right;
  }
  return -1;
}`,
      python: `def kth_smallest(root: TreeNode | None, k: int) -> int:
    stack = []
    node = root
    while node or stack:
        while node:
            stack.append(node)
            node = node.left
        node = stack.pop()
        k -= 1
        if k == 0:
            return node.val
        node = node.right
    return -1`,
      java: `class Solution {
    public int kthSmallest(TreeNode root, int k) {
        Deque<TreeNode> stack = new ArrayDeque<>();
        TreeNode node = root;
        while (node != null || !stack.isEmpty()) {
            while (node != null) {
                stack.push(node);
                node = node.left;
            }
            node = stack.pop();
            k--;
            if (k == 0) return node.val;
            node = node.right;
        }
        return -1;
    }
}`,
      cpp: `class Solution {
public:
    int kthSmallest(TreeNode* root, int k) {
        vector<TreeNode*> stack;
        TreeNode* node = root;
        while (node || !stack.empty()) {
            while (node) {
                stack.push_back(node);
                node = node->left;
            }
            node = stack.back();
            stack.pop_back();
            k--;
            if (k == 0) return node->val;
            node = node->right;
        }
        return -1;
    }
};`,
    },
  },
  {
    slug: "lowest-common-ancestor-bst",
    title: "Lowest Common Ancestor of a Binary Search Tree",
    difficulty: "medium",
    topic: "Binary search trees",
    statement: "You are given the `root` of a binary search tree and two different values `p` and `q` that are both in it. The lowest common ancestor is the deepest node that has both of them in its subtree, where a node counts as part of its own subtree. Return that node's value.",
    constraints: ["2 ≤ number of nodes ≤ 10⁵", "-10⁹ ≤ node.val ≤ 10⁹", "All values are distinct", "p and q are different values in the tree"],
    examples: [
      { input: "root = [6,2,8,0,4,7,9,null,null,3,5], p = 2, q = 8", output: "6", explanation: "2 is on one side of 6 and 8 is on the other." },
      { input: "root = [6,2,8,0,4,7,9,null,null,3,5], p = 2, q = 4", output: "2", explanation: "4 is below 2, so 2 is the ancestor of both." },
    ],
    signature: { kind: "function", name: "lowestCommonAncestor", params: [{ name: "root", type: "TreeNode" }, { name: "p", type: "int" }, { name: "q", type: "int" }], returns: "int" },
    tests: [
      { args: [[6, 2, 8, 0, 4, 7, 9, null, null, 3, 5], 2, 8], expected: 6 },
      { args: [[6, 2, 8, 0, 4, 7, 9, null, null, 3, 5], 2, 4], expected: 2 },
      { args: [[2, 1], 2, 1], expected: 2 },
      { args: [[6, 2, 8, 0, 4, 7, 9, null, null, 3, 5], 3, 5], expected: 4 },
      { args: [[6, 2, 8, 0, 4, 7, 9, null, null, 3, 5], 0, 5], expected: 2 },
      { args: [[6, 2, 8, 0, 4, 7, 9, null, null, 3, 5], 9, 7], expected: 8 },
      { args: [[6, 2, 8, 0, 4, 7, 9, null, null, 3, 5], 3, 7], expected: 6 },
      { args: [[0, -10, 10], -10, 10], expected: 0 },
    ],
    hints: [
      "Where are `p` and `q` compared with the root?",
      "If both are smaller than the current node, the answer is on the left. If both are larger, it is on the right.",
      "Walk down while both values lie on the same side. The first node where they part, or that equals one of them, is the answer.",
    ],
    approach: "Starting at the root, both values stay in the same subtree as long as they are on the same side of the current node. The first node that separates them, or is one of them, is the deepest node containing both.",
    optimalTime: "O(h), the height of the tree",
    optimalSpace: "O(1)",
    growth: { size: "nodes (every node has only a right child, and p and q are at the bottom)", time: "n", space: "1", input: (n) => [Array.from({ length: 2 * n - 1 }, (_, i) => (i % 2 ? null : i / 2)), n - 2, n - 1] },
    solutions: {
      javascript: `function lowestCommonAncestor(root, p, q) {
  let node = root;
  while (node) {
    if (p < node.val && q < node.val) node = node.left;
    else if (p > node.val && q > node.val) node = node.right;
    else return node.val;
  }
  return -1;
}`,
      python: `def lowest_common_ancestor(root: TreeNode | None, p: int, q: int) -> int:
    node = root
    while node:
        if p < node.val and q < node.val:
            node = node.left
        elif p > node.val and q > node.val:
            node = node.right
        else:
            return node.val
    return -1`,
      java: `class Solution {
    public int lowestCommonAncestor(TreeNode root, int p, int q) {
        TreeNode node = root;
        while (node != null) {
            if (p < node.val && q < node.val) node = node.left;
            else if (p > node.val && q > node.val) node = node.right;
            else return node.val;
        }
        return -1;
    }
}`,
      cpp: `class Solution {
public:
    int lowestCommonAncestor(TreeNode* root, int p, int q) {
        TreeNode* node = root;
        while (node) {
            if (p < node->val && q < node->val) node = node->left;
            else if (p > node->val && q > node->val) node = node->right;
            else return node->val;
        }
        return -1;
    }
};`,
    },
  },
];
