import type { SheetProblem } from "./types";

/** Level order of n nodes in one line: every node has only a left child. */
const leftChain = (n: number, val: (depth: number) => number = (d) => d): (number | null)[] =>
  Array.from({ length: 2 * n - 1 }, (_, i) => (i === 0 ? val(0) : i % 2 ? val((i + 1) / 2) : null));

/** Level order of a complete tree of n nodes. */
const complete = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

export const BINARY_TREES: SheetProblem[] = [
  {
    slug: "invert-binary-tree",
    title: "Invert Binary Tree",
    difficulty: "easy",
    topic: "Binary trees",
    statement: "Swap the left and right child of every node in the tree, so the whole tree becomes its own mirror image. Return its root.",
    constraints: ["0 ≤ number of nodes ≤ 100", "-100 ≤ node.val ≤ 100"],
    examples: [
      { input: "root = [4,2,7,1,3,6,9]", output: "[4,7,2,9,6,3,1]", explanation: "Every pair of children changes sides." },
      { input: "root = []", output: "[]", explanation: "" },
    ],
    signature: { kind: "function", name: "invertTree", params: [{ name: "root", type: "TreeNode" }], returns: "TreeNode" },
    tests: [
      { args: [[4, 2, 7, 1, 3, 6, 9]], expected: [4, 7, 2, 9, 6, 3, 1] },
      { args: [[2, 1, 3]], expected: [2, 3, 1] },
      { args: [[]], expected: [] },
      { args: [[1, 2]], expected: [1, null, 2] },
      { args: [[1, null, 2, 3]], expected: [1, 2, null, null, 3] },
      { args: [[5, 4, 8, 11, null, 13, 4, 7, 2]], expected: [5, 8, 4, 4, 13, null, 11, null, null, null, null, 2, 7] },
    ],
    hints: [
      "What would you do if someone handed you both subtrees already mirrored?",
      "Mirror the left subtree, mirror the right one, then swap them.",
      "An empty tree is its own mirror, and that is where the recursion stops.",
    ],
    approach: "Recursion: swap the two children of a node, then do the same to each child. Every node is visited once, and the call stack is as deep as the tree is tall.",
    optimalTime: "O(n)",
    optimalSpace: "O(h), the height of the tree",
    growth: { size: "nodes (every node has only a left child, so the height is n)", time: "n", space: "n", input: (n) => [Array.from({ length: 2 * n - 1 }, (_, i) => (i % 2 ? i : i === 0 ? 0 : null))] },
    solutions: {
      javascript: `function invertTree(root) {
  if (!root) return null;
  const left = invertTree(root.left);
  root.left = invertTree(root.right);
  root.right = left;
  return root;
}`,
      python: `def invert_tree(root: TreeNode | None) -> TreeNode | None:
    if not root:
        return None
    root.left, root.right = invert_tree(root.right), invert_tree(root.left)
    return root`,
      java: `class Solution {
    public TreeNode invertTree(TreeNode root) {
        if (root == null) return null;
        TreeNode left = invertTree(root.left);
        root.left = invertTree(root.right);
        root.right = left;
        return root;
    }
}`,
      cpp: `class Solution {
public:
    TreeNode* invertTree(TreeNode* root) {
        if (!root) return nullptr;
        TreeNode* left = invertTree(root->left);
        root->left = invertTree(root->right);
        root->right = left;
        return root;
    }
};`,
    },
  },
  {
    slug: "next-right-pointers",
    title: "Populating Next Right Pointers",
    difficulty: "medium",
    topic: "Binary trees",
    statement:
      "In this tree every node has two children, except the last level, which has none. Each node also has a `next` pointer, null for now. Point every `next` at the node to the right on the same level, leave it null at the end of a level, and return the root. The judge reads each level by following `next`.",
    constraints: ["0 ≤ number of nodes ≤ 4095", "The tree is perfect", "Aim for O(1) extra memory"],
    examples: [{ input: "root = [1,2,3,4,5,6,7]", output: "[[1],[2,3],[4,5,6,7]]", explanation: "On the last level, 5 must point at 6, a node with a different parent." }],
    signature: { kind: "function", name: "connect", params: [{ name: "root", type: "NextNode" }], returns: "NextNode" },
    tests: [
      { args: [[1, 2, 3, 4, 5, 6, 7]], expected: [[1], [2, 3], [4, 5, 6, 7]] },
      { args: [[1, 2, 3]], expected: [[1], [2, 3]] },
      { args: [[]], expected: [] },
      { args: [[9]], expected: [[9]] },
      { args: [[0, -1, 1, 5, 6, 7, 8, 1, 2, 3, 4, 5, 6, 7, 8]], expected: [[0], [-1, 1], [5, 6, 7, 8], [1, 2, 3, 4, 5, 6, 7, 8]] },
    ],
    hints: [
      "A left child's neighbour is easy: it is the right child of the same parent.",
      "A right child's neighbour belongs to the parent's neighbour. Do you already have a pointer to that one?",
      "Finish one level's `next` pointers and you can walk along it to connect the level below.",
    ],
    approach:
      "Treat each finished level as a linked list. Walk along it with `next`, linking each node's left child to its right child and its right child to the neighbour's left child. That finishes the level below, with no queue.",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    growth: { size: "nodes in the tree", time: "n", space: "1", sizes: [15, 31, 63, 127, 255, 511], input: (n) => [Array.from({ length: n }, (_, i) => i)] },
    solutions: {
      javascript: `function connect(root) {
  let level = root;
  while (level && level.left) {
    let node = level;
    while (node) {
      node.left.next = node.right;
      if (node.next) node.right.next = node.next.left;
      node = node.next;
    }
    level = level.left;
  }
  return root;
}`,
      python: `def connect(root: NextNode | None) -> NextNode | None:
    level = root
    while level and level.left:
        node = level
        while node:
            node.left.next = node.right
            if node.next:
                node.right.next = node.next.left
            node = node.next
        level = level.left
    return root`,
      java: `class Solution {
    public NextNode connect(NextNode root) {
        NextNode level = root;
        while (level != null && level.left != null) {
            NextNode node = level;
            while (node != null) {
                node.left.next = node.right;
                if (node.next != null) node.right.next = node.next.left;
                node = node.next;
            }
            level = level.left;
        }
        return root;
    }
}`,
      cpp: `class Solution {
public:
    NextNode* connect(NextNode* root) {
        NextNode* level = root;
        while (level && level->left) {
            NextNode* node = level;
            while (node) {
                node->left->next = node->right;
                if (node->next) node->right->next = node->next->left;
                node = node->next;
            }
            level = level->left;
        }
        return root;
    }
};`,
    },
  },
  {
    slug: "preorder-traversal",
    title: "Binary Tree Preorder Traversal",
    difficulty: "easy",
    topic: "Binary trees",
    statement: "Visit a binary tree in preorder: a node first, then everything in its left subtree, then everything in its right subtree. Return the values in the order you visit them, or an empty list for an empty tree.",
    constraints: ["0 ≤ number of nodes ≤ 100", "-100 ≤ node.val ≤ 100"],
    examples: [
      { input: "root = [1,2,3,4,5]", output: "[1,2,4,5,3]", explanation: "The whole left side of 1 comes before 3." },
      { input: "root = []", output: "[]", explanation: "" },
    ],
    signature: { kind: "function", name: "preorderTraversal", params: [{ name: "root", type: "TreeNode" }], returns: "int[]", javaReturns: "List<Integer>" },
    tests: [
      { args: [[1, 2, 3]], expected: [1, 2, 3] },
      { args: [[1, 2, 3, 4, 5]], expected: [1, 2, 4, 5, 3] },
      { args: [[1, null, 2, 3]], expected: [1, 2, 3] },
      { args: [[]], expected: [] },
      { args: [[-7]], expected: [-7] },
      { args: [[3, 2, null, 1]], expected: [3, 2, 1] },
      { args: [[4, 4, 4, null, 4, 4]], expected: [4, 4, 4, 4, 4] },
      { args: [[5, 3, 8, 1, 4, 7, 9]], expected: [5, 3, 1, 4, 8, 7, 9] },
    ],
    hints: [
      "Each subtree is a smaller tree that has to be visited in the very same way.",
      "Record the node, then handle the left child, then the right child. What should happen when there is no node?",
      "Keep one list that every call adds to, so nothing has to be copied or joined on the way back up.",
    ],
    approach: "A helper records the current node and then calls itself on the left and right children, all adding to one list. The order of those three steps is exactly preorder, and each node is handled once.",
    optimalTime: "O(n)",
    optimalSpace: "O(h) besides the answer, where h is the height",
    growth: { size: "nodes (every node has only a left child, so the height is n)", time: "n", space: "n", input: (n) => [leftChain(n)] },
    solutions: {
      javascript: `function preorderTraversal(root) {
  const out = [];
  function walk(node) {
    if (!node) return;
    out.push(node.val);
    walk(node.left);
    walk(node.right);
  }
  walk(root);
  return out;
}`,
      python: `def preorder_traversal(root: TreeNode | None) -> list[int]:
    out = []

    def walk(node: TreeNode | None) -> None:
        if not node:
            return
        out.append(node.val)
        walk(node.left)
        walk(node.right)

    walk(root)
    return out`,
      java: `class Solution {
    public List<Integer> preorderTraversal(TreeNode root) {
        List<Integer> out = new ArrayList<>();
        walk(root, out);
        return out;
    }

    private void walk(TreeNode node, List<Integer> out) {
        if (node == null) return;
        out.add(node.val);
        walk(node.left, out);
        walk(node.right, out);
    }
}`,
      cpp: `class Solution {
public:
    vector<int> preorderTraversal(TreeNode* root) {
        vector<int> out;
        walk(root, out);
        return out;
    }

private:
    void walk(TreeNode* node, vector<int>& out) {
        if (!node) return;
        out.push_back(node->val);
        walk(node->left, out);
        walk(node->right, out);
    }
};`,
    },
  },
  {
    slug: "inorder-traversal",
    title: "Binary Tree Inorder Traversal",
    difficulty: "easy",
    topic: "Binary trees",
    statement: "Visit a binary tree in inorder: everything in a node's left subtree, then the node, then everything in its right subtree. Return the values in the order you visit them, or an empty list for an empty tree.",
    constraints: ["0 ≤ number of nodes ≤ 100", "-100 ≤ node.val ≤ 100"],
    examples: [
      { input: "root = [1,2,3,4,5]", output: "[4,2,5,1,3]", explanation: "4 is the furthest left, so it comes first." },
      { input: "root = []", output: "[]", explanation: "" },
    ],
    signature: { kind: "function", name: "inorderTraversal", params: [{ name: "root", type: "TreeNode" }], returns: "int[]", javaReturns: "List<Integer>" },
    tests: [
      { args: [[1, 2, 3]], expected: [2, 1, 3] },
      { args: [[1, 2, 3, 4, 5]], expected: [4, 2, 5, 1, 3] },
      { args: [[1, null, 2, 3]], expected: [1, 3, 2] },
      { args: [[]], expected: [] },
      { args: [[-7]], expected: [-7] },
      { args: [[3, 2, null, 1]], expected: [1, 2, 3] },
      { args: [[4, 4, 4, null, 4, 4]], expected: [4, 4, 4, 4, 4] },
      { args: [[5, 3, 8, 1, 4, 7, 9]], expected: [1, 3, 4, 5, 7, 8, 9] },
    ],
    hints: [
      "Which node is the very first one visited? Follow that thought from the root.",
      "Deal with the whole left subtree, only then record the node, then deal with the right.",
      "Write a helper that does nothing for a missing node and otherwise makes those three steps, adding to one shared list.",
    ],
    approach: "A helper first calls itself on the left child, then records the current node, then calls itself on the right child. Each node is handled once, and the call stack remembers which nodes are still waiting for their turn.",
    optimalTime: "O(n)",
    optimalSpace: "O(h) besides the answer, where h is the height",
    growth: { size: "nodes (every node has only a left child, so the height is n)", time: "n", space: "n", input: (n) => [leftChain(n)] },
    solutions: {
      javascript: `function inorderTraversal(root) {
  const out = [];
  function walk(node) {
    if (!node) return;
    walk(node.left);
    out.push(node.val);
    walk(node.right);
  }
  walk(root);
  return out;
}`,
      python: `def inorder_traversal(root: TreeNode | None) -> list[int]:
    out = []

    def walk(node: TreeNode | None) -> None:
        if not node:
            return
        walk(node.left)
        out.append(node.val)
        walk(node.right)

    walk(root)
    return out`,
      java: `class Solution {
    public List<Integer> inorderTraversal(TreeNode root) {
        List<Integer> out = new ArrayList<>();
        walk(root, out);
        return out;
    }

    private void walk(TreeNode node, List<Integer> out) {
        if (node == null) return;
        walk(node.left, out);
        out.add(node.val);
        walk(node.right, out);
    }
}`,
      cpp: `class Solution {
public:
    vector<int> inorderTraversal(TreeNode* root) {
        vector<int> out;
        walk(root, out);
        return out;
    }

private:
    void walk(TreeNode* node, vector<int>& out) {
        if (!node) return;
        walk(node->left, out);
        out.push_back(node->val);
        walk(node->right, out);
    }
};`,
    },
  },
  {
    slug: "postorder-traversal",
    title: "Binary Tree Postorder Traversal",
    difficulty: "easy",
    topic: "Binary trees",
    statement: "Visit a binary tree in postorder: everything in a node's left subtree, then everything in its right subtree, and the node last. Return the values in the order you visit them, or an empty list for an empty tree.",
    constraints: ["0 ≤ number of nodes ≤ 100", "-100 ≤ node.val ≤ 100"],
    examples: [
      { input: "root = [1,2,3,4,5]", output: "[4,5,2,3,1]", explanation: "The root waits for both of its subtrees, so it is last." },
      { input: "root = []", output: "[]", explanation: "" },
    ],
    signature: { kind: "function", name: "postorderTraversal", params: [{ name: "root", type: "TreeNode" }], returns: "int[]", javaReturns: "List<Integer>" },
    tests: [
      { args: [[1, 2, 3]], expected: [2, 3, 1] },
      { args: [[1, 2, 3, 4, 5]], expected: [4, 5, 2, 3, 1] },
      { args: [[1, null, 2, 3]], expected: [3, 2, 1] },
      { args: [[]], expected: [] },
      { args: [[-7]], expected: [-7] },
      { args: [[3, 2, null, 1]], expected: [1, 2, 3] },
      { args: [[4, 4, 4, null, 4, 4]], expected: [4, 4, 4, 4, 4] },
      { args: [[5, 3, 8, 1, 4, 7, 9]], expected: [1, 4, 3, 7, 9, 8, 5] },
    ],
    hints: [
      "A node may only be recorded once both of its subtrees are completely finished.",
      "Handle the left child, then the right child, and record the node after both calls return.",
      "Write a helper that stops at a missing node, and let every call add to the same list.",
    ],
    approach: "A helper calls itself on the left child and the right child before it records the current node. That puts every node after all of its descendants, with each node handled once.",
    optimalTime: "O(n)",
    optimalSpace: "O(h) besides the answer, where h is the height",
    growth: { size: "nodes (every node has only a left child, so the height is n)", time: "n", space: "n", input: (n) => [leftChain(n)] },
    solutions: {
      javascript: `function postorderTraversal(root) {
  const out = [];
  function walk(node) {
    if (!node) return;
    walk(node.left);
    walk(node.right);
    out.push(node.val);
  }
  walk(root);
  return out;
}`,
      python: `def postorder_traversal(root: TreeNode | None) -> list[int]:
    out = []

    def walk(node: TreeNode | None) -> None:
        if not node:
            return
        walk(node.left)
        walk(node.right)
        out.append(node.val)

    walk(root)
    return out`,
      java: `class Solution {
    public List<Integer> postorderTraversal(TreeNode root) {
        List<Integer> out = new ArrayList<>();
        walk(root, out);
        return out;
    }

    private void walk(TreeNode node, List<Integer> out) {
        if (node == null) return;
        walk(node.left, out);
        walk(node.right, out);
        out.add(node.val);
    }
}`,
      cpp: `class Solution {
public:
    vector<int> postorderTraversal(TreeNode* root) {
        vector<int> out;
        walk(root, out);
        return out;
    }

private:
    void walk(TreeNode* node, vector<int>& out) {
        if (!node) return;
        walk(node->left, out);
        walk(node->right, out);
        out.push_back(node->val);
    }
};`,
    },
  },
  {
    slug: "level-order-traversal",
    title: "Binary Tree Level Order Traversal",
    difficulty: "medium",
    topic: "Binary trees",
    statement: "Read a binary tree level by level, from the root down, and from left to right inside each level. Return a list with one list of values for each level; an empty tree gives an empty list.",
    constraints: ["0 ≤ number of nodes ≤ 2000", "-1000 ≤ node.val ≤ 1000"],
    examples: [
      { input: "root = [8,3,10,1,6,null,14]", output: "[[8],[3,10],[1,6,14]]", explanation: "Three levels, so three lists." },
      { input: "root = []", output: "[]", explanation: "" },
    ],
    signature: { kind: "function", name: "levelOrder", params: [{ name: "root", type: "TreeNode" }], returns: "int[][]" },
    tests: [
      { args: [[1, 2, 3]], expected: [[1], [2, 3]] },
      { args: [[8, 3, 10, 1, 6, null, 14]], expected: [[8], [3, 10], [1, 6, 14]] },
      { args: [[5]], expected: [[5]] },
      { args: [[]], expected: [] },
      { args: [[1, 2, null, 3]], expected: [[1], [2], [3]] },
      { args: [[1, null, 2, null, 3]], expected: [[1], [2], [3]] },
      { args: [[-1, -1, -1, -1, null, null, -1]], expected: [[-1], [-1, -1], [-1, -1]] },
      { args: [[1, 2, 3, null, 4, 5]], expected: [[1], [2, 3], [4, 5]] },
    ],
    hints: [
      "If you have all the nodes of one level, how do you get all the nodes of the next?",
      "Go through the current level from left to right and collect each node's children into a new list.",
      "Start with a level holding just the root. Record its values, build the next level, and repeat while the level is not empty.",
    ],
    approach: "Keep the nodes of one level in a list. Record their values, then gather their children, left before right, to form the next level. Every node joins exactly one level, so the work is linear.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    growth: { size: "nodes in a complete tree", time: "n", space: "n", input: (n) => [complete(n)] },
    solutions: {
      javascript: `function levelOrder(root) {
  const out = [];
  let level = root ? [root] : [];
  while (level.length) {
    const values = [];
    const next = [];
    for (const node of level) {
      values.push(node.val);
      if (node.left) next.push(node.left);
      if (node.right) next.push(node.right);
    }
    out.push(values);
    level = next;
  }
  return out;
}`,
      python: `def level_order(root: TreeNode | None) -> list[list[int]]:
    out = []
    level = [root] if root else []
    while level:
        values = []
        following = []
        for node in level:
            values.append(node.val)
            if node.left:
                following.append(node.left)
            if node.right:
                following.append(node.right)
        out.append(values)
        level = following
    return out`,
      java: `class Solution {
    public List<List<Integer>> levelOrder(TreeNode root) {
        List<List<Integer>> out = new ArrayList<>();
        List<TreeNode> level = new ArrayList<>();
        if (root != null) level.add(root);
        while (!level.isEmpty()) {
            List<Integer> values = new ArrayList<>();
            List<TreeNode> next = new ArrayList<>();
            for (TreeNode node : level) {
                values.add(node.val);
                if (node.left != null) next.add(node.left);
                if (node.right != null) next.add(node.right);
            }
            out.add(values);
            level = next;
        }
        return out;
    }
}`,
      cpp: `class Solution {
public:
    vector<vector<int>> levelOrder(TreeNode* root) {
        vector<vector<int>> out;
        vector<TreeNode*> level;
        if (root) level.push_back(root);
        while (!level.empty()) {
            vector<int> values;
            vector<TreeNode*> next;
            for (TreeNode* node : level) {
                values.push_back(node->val);
                if (node->left) next.push_back(node->left);
                if (node->right) next.push_back(node->right);
            }
            out.push_back(values);
            level = next;
        }
        return out;
    }
};`,
    },
  },
  {
    slug: "maximum-depth",
    title: "Maximum Depth of Binary Tree",
    difficulty: "easy",
    topic: "Binary trees",
    statement: "The depth of a tree is the number of nodes on the longest path from the root down to a leaf. Return the depth of this tree, which is 0 when the tree is empty.",
    constraints: ["0 ≤ number of nodes ≤ 1000", "-100 ≤ node.val ≤ 100"],
    examples: [
      { input: "root = [1,2,3,4]", output: "3", explanation: "The path 1, 2, 4 has three nodes." },
      { input: "root = []", output: "0", explanation: "" },
    ],
    signature: { kind: "function", name: "maxDepth", params: [{ name: "root", type: "TreeNode" }], returns: "int" },
    tests: [
      { args: [[1, 2, 3]], expected: 2 },
      { args: [[1, 2, 3, 4]], expected: 3 },
      { args: [[]], expected: 0 },
      { args: [[0]], expected: 1 },
      { args: [[1, null, 2, null, 3, null, 4]], expected: 4 },
      { args: [[1, 2, 3, null, null, 4, null, 5]], expected: 4 },
      { args: [[1, 2, 3, 4, 5, 6, 7]], expected: 3 },
    ],
    hints: [
      "If you knew how deep the left and right subtrees are, how deep would the whole tree be?",
      "Take the larger of the two child depths and add one for the node itself.",
      "A missing node has depth 0, and that ends the recursion.",
    ],
    approach: "The depth of a tree is one more than the depth of its deeper subtree, and an empty tree has depth 0. Recursion applies that rule to every node once.",
    optimalTime: "O(n)",
    optimalSpace: "O(h), the height of the tree",
    growth: { size: "nodes (every node has only a left child, so the height is n)", time: "n", space: "n", input: (n) => [leftChain(n)] },
    solutions: {
      javascript: `function maxDepth(root) {
  if (!root) return 0;
  return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
}`,
      python: `def max_depth(root: TreeNode | None) -> int:
    if not root:
        return 0
    return 1 + max(max_depth(root.left), max_depth(root.right))`,
      java: `class Solution {
    public int maxDepth(TreeNode root) {
        if (root == null) return 0;
        return 1 + Math.max(maxDepth(root.left), maxDepth(root.right));
    }
}`,
      cpp: `class Solution {
public:
    int maxDepth(TreeNode* root) {
        if (!root) return 0;
        return 1 + max(maxDepth(root->left), maxDepth(root->right));
    }
};`,
    },
  },
  {
    slug: "path-sum",
    title: "Path Sum",
    difficulty: "easy",
    topic: "Binary trees",
    statement: "A path here starts at the root and ends at a leaf, a node with no children. Return `true` if the values on at least one such path add up to `targetSum`, and `false` otherwise. An empty tree has no paths.",
    constraints: ["0 ≤ number of nodes ≤ 5000", "-1000 ≤ node.val ≤ 1000", "-1000000 ≤ targetSum ≤ 1000000"],
    examples: [
      { input: "root = [5,4,8], targetSum = 9", output: "true", explanation: "5 + 4 = 9, and 4 is a leaf." },
      { input: "root = [1,2], targetSum = 1", output: "false", explanation: "The root alone is not a path, because it has a child." },
    ],
    signature: { kind: "function", name: "hasPathSum", params: [{ name: "root", type: "TreeNode" }, { name: "targetSum", type: "int" }], returns: "bool" },
    tests: [
      { args: [[5, 4, 8], 9], expected: true },
      { args: [[5, 4, 8], 13], expected: true },
      { args: [[1, 2], 1], expected: false },
      { args: [[], 0], expected: false },
      { args: [[7], 7], expected: true },
      { args: [[-2, null, -3], -5], expected: true },
      { args: [[5, 4, 8, 11, null, 13, 4, 7, 2], 22], expected: true },
      { args: [[5, 4, 8, 11, null, 13, 4, 7, 2], 20], expected: false },
      { args: [[1, -2, 3], 0], expected: false },
    ],
    hints: [
      "After you step past the root, what total is still needed from the rest of the path?",
      "Subtract each node's value from the target as you go down, and ask the children for what is left.",
      "Only a node with no children may answer yes, and only when what is left equals its own value.",
    ],
    approach: "Carry the amount still needed down the tree, taking away each node's value. At a leaf, check that the leaf's value is exactly what remains. A node succeeds if either child succeeds.",
    optimalTime: "O(n)",
    optimalSpace: "O(h), the height of the tree",
    growth: { size: "nodes (every node has only a left child, and no path reaches the target)", time: "n", space: "n", input: (n) => [leftChain(n), -1] },
    solutions: {
      javascript: `function hasPathSum(root, targetSum) {
  if (!root) return false;
  if (!root.left && !root.right) return root.val === targetSum;
  const rest = targetSum - root.val;
  return hasPathSum(root.left, rest) || hasPathSum(root.right, rest);
}`,
      python: `def has_path_sum(root: TreeNode | None, target_sum: int) -> bool:
    if not root:
        return False
    if not root.left and not root.right:
        return root.val == target_sum
    rest = target_sum - root.val
    return has_path_sum(root.left, rest) or has_path_sum(root.right, rest)`,
      java: `class Solution {
    public boolean hasPathSum(TreeNode root, int targetSum) {
        if (root == null) return false;
        if (root.left == null && root.right == null) return root.val == targetSum;
        int rest = targetSum - root.val;
        return hasPathSum(root.left, rest) || hasPathSum(root.right, rest);
    }
}`,
      cpp: `class Solution {
public:
    bool hasPathSum(TreeNode* root, int targetSum) {
        if (!root) return false;
        if (!root->left && !root->right) return root->val == targetSum;
        int rest = targetSum - root->val;
        return hasPathSum(root->left, rest) || hasPathSum(root->right, rest);
    }
};`,
    },
  },
  {
    slug: "symmetric-tree",
    title: "Symmetric Tree",
    difficulty: "easy",
    topic: "Binary trees",
    statement: "A tree is symmetric when its left side is a mirror image of its right side, in both shape and values. Return `true` if this tree is symmetric and `false` if it is not. An empty tree is symmetric.",
    constraints: ["0 ≤ number of nodes ≤ 1000", "-100 ≤ node.val ≤ 100"],
    examples: [
      { input: "root = [1,2,2,3,4,4,3]", output: "true", explanation: "Folding the tree down the middle matches every node." },
      { input: "root = [1,2,2,null,3,null,3]", output: "false", explanation: "Both 3s hang on the right, so they are not mirrored." },
    ],
    signature: { kind: "function", name: "isSymmetric", params: [{ name: "root", type: "TreeNode" }], returns: "bool" },
    tests: [
      { args: [[1, 2, 2]], expected: true },
      { args: [[1, 2, 3]], expected: false },
      { args: [[1, 2, 2, 3, 4, 4, 3]], expected: true },
      { args: [[]], expected: true },
      { args: [[4]], expected: true },
      { args: [[1, 2, 2, null, 3, null, 3]], expected: false },
      { args: [[1, 2]], expected: false },
      { args: [[1, 2, 2, 2, null, 2]], expected: false },
      { args: [[1, 2, 2, null, 3, 3]], expected: true },
    ],
    hints: [
      "Comparing each half with itself will not help. Compare the two halves with each other.",
      "Two subtrees mirror each other when their roots match and their children match crosswise.",
      "Compare the left child of one with the right child of the other, and the other way round. Two missing nodes match; one missing node does not.",
    ],
    approach: "A helper takes two nodes and checks that they are both missing, or both present with equal values and mirrored children. The outer children are compared together and so are the inner ones. Each node is looked at once.",
    optimalTime: "O(n)",
    optimalSpace: "O(h), the height of the tree",
    growth: {
      size: "nodes (two mirrored arms under the root, each a single line, so the height is about n / 2)",
      time: "n",
      space: "n",
      input: (n) => {
        const arm = Math.floor((n - 1) / 2);
        const tree: (number | null)[] = [0, 1, 1];
        for (let d = 2; d <= arm; d++) tree.push(d, null, null, d);
        return [tree];
      },
    },
    solutions: {
      javascript: `function isSymmetric(root) {
  function mirrors(a, b) {
    if (!a || !b) return a === b;
    return a.val === b.val && mirrors(a.left, b.right) && mirrors(a.right, b.left);
  }
  return !root || mirrors(root.left, root.right);
}`,
      python: `def is_symmetric(root: TreeNode | None) -> bool:
    def mirrors(a: TreeNode | None, b: TreeNode | None) -> bool:
        if not a or not b:
            return a is b
        return a.val == b.val and mirrors(a.left, b.right) and mirrors(a.right, b.left)

    return not root or mirrors(root.left, root.right)`,
      java: `class Solution {
    public boolean isSymmetric(TreeNode root) {
        return root == null || mirrors(root.left, root.right);
    }

    private boolean mirrors(TreeNode a, TreeNode b) {
        if (a == null || b == null) return a == b;
        return a.val == b.val && mirrors(a.left, b.right) && mirrors(a.right, b.left);
    }
}`,
      cpp: `class Solution {
public:
    bool isSymmetric(TreeNode* root) {
        return !root || mirrors(root->left, root->right);
    }

private:
    bool mirrors(TreeNode* a, TreeNode* b) {
        if (!a || !b) return a == b;
        return a->val == b->val && mirrors(a->left, b->right) && mirrors(a->right, b->left);
    }
};`,
    },
  },
  {
    slug: "same-tree",
    title: "Same Tree",
    difficulty: "easy",
    topic: "Binary trees",
    statement: "You are given the roots of two binary trees, `p` and `q`. Return `true` if the two trees have exactly the same shape and the same value in every position, and `false` otherwise.",
    constraints: ["0 ≤ number of nodes in each tree ≤ 100", "-10000 ≤ node.val ≤ 10000"],
    examples: [
      { input: "p = [1,2,3], q = [1,2,3]", output: "true", explanation: "" },
      { input: "p = [1,2], q = [1,null,2]", output: "false", explanation: "The 2 is a left child in one tree and a right child in the other." },
    ],
    signature: { kind: "function", name: "isSameTree", params: [{ name: "p", type: "TreeNode" }, { name: "q", type: "TreeNode" }], returns: "bool" },
    tests: [
      { args: [[1, 2, 3], [1, 2, 3]], expected: true },
      { args: [[1, 2], [1, null, 2]], expected: false },
      { args: [[1, 2, 1], [1, 1, 2]], expected: false },
      { args: [[], []], expected: true },
      { args: [[], [0]], expected: false },
      { args: [[-5], [-5]], expected: true },
      { args: [[1, 2, 3, 4], [1, 2, 3]], expected: false },
      { args: [[2, 2, 2, null, 2], [2, 2, 2, null, 2]], expected: true },
    ],
    hints: [
      "What has to be true of the two roots, and then of what hangs below them?",
      "Walk both trees together: left with left, right with right.",
      "If either node is missing, both must be missing. Otherwise the values must match and both pairs of children must be the same.",
    ],
    approach: "Compare the two trees node by node with one recursive function. It stops at the first difference in shape or value, and visits each pair of nodes at most once.",
    optimalTime: "O(n)",
    optimalSpace: "O(h), the height of the tree",
    growth: { size: "nodes in each of two equal trees (each node has only a left child)", time: "n", space: "n", input: (n) => [leftChain(n), leftChain(n)] },
    solutions: {
      javascript: `function isSameTree(p, q) {
  if (!p || !q) return p === q;
  return p.val === q.val && isSameTree(p.left, q.left) && isSameTree(p.right, q.right);
}`,
      python: `def is_same_tree(p: TreeNode | None, q: TreeNode | None) -> bool:
    if not p or not q:
        return p is q
    return p.val == q.val and is_same_tree(p.left, q.left) and is_same_tree(p.right, q.right)`,
      java: `class Solution {
    public boolean isSameTree(TreeNode p, TreeNode q) {
        if (p == null || q == null) return p == q;
        return p.val == q.val && isSameTree(p.left, q.left) && isSameTree(p.right, q.right);
    }
}`,
      cpp: `class Solution {
public:
    bool isSameTree(TreeNode* p, TreeNode* q) {
        if (!p || !q) return p == q;
        return p->val == q->val && isSameTree(p->left, q->left) && isSameTree(p->right, q->right);
    }
};`,
    },
  },
  {
    slug: "balanced-binary-tree",
    title: "Balanced Binary Tree",
    difficulty: "easy",
    topic: "Binary trees",
    statement: "A tree is height-balanced when, at every node, the heights of the left and right subtrees differ by at most 1. Return `true` if this tree is height-balanced and `false` if it is not. An empty tree is balanced.",
    constraints: ["0 ≤ number of nodes ≤ 5000", "-10000 ≤ node.val ≤ 10000"],
    examples: [
      { input: "root = [1,2,3,4]", output: "true", explanation: "No node has sides that differ by more than one level." },
      { input: "root = [1,2,null,3]", output: "false", explanation: "The root has two levels on the left and none on the right." },
    ],
    signature: { kind: "function", name: "isBalanced", params: [{ name: "root", type: "TreeNode" }], returns: "bool" },
    tests: [
      { args: [[1, 2, 3, 4]], expected: true },
      { args: [[1, 2, null, 3]], expected: false },
      { args: [[]], expected: true },
      { args: [[1]], expected: true },
      { args: [[1, null, 2, null, 3]], expected: false },
      { args: [[1, 2, 3, 4, 5, 6, 7]], expected: true },
      { args: [[1, 2, 2, 3, 3, null, null, 4, 4]], expected: false },
      { args: [[1, 2, 2, 3, null, null, 3, 4, null, null, 4]], expected: false },
    ],
    hints: [
      "Checking only the root is not enough: the rule applies at every node.",
      "Working out each height from scratch repeats work. Could one visit report a node's height and check it too?",
      "Have the helper return the height, or a special value such as -1 once any subtree below is unbalanced, and pass that value straight up.",
    ],
    approach: "A helper returns the height of a subtree, or -1 if something inside it is unbalanced. Each node asks both children once and compares the answers, so heights are never computed twice.",
    optimalTime: "O(n)",
    optimalSpace: "O(h), the height of the tree",
    growth: { size: "nodes (every node has only a left child, so the height is n)", time: "n", space: "n", input: (n) => [leftChain(n)] },
    solutions: {
      javascript: `function isBalanced(root) {
  function height(node) {
    if (!node) return 0;
    const left = height(node.left);
    const right = height(node.right);
    if (left < 0 || right < 0 || Math.abs(left - right) > 1) return -1;
    return 1 + Math.max(left, right);
  }
  return height(root) >= 0;
}`,
      python: `def is_balanced(root: TreeNode | None) -> bool:
    def height(node: TreeNode | None) -> int:
        if not node:
            return 0
        left = height(node.left)
        right = height(node.right)
        if left < 0 or right < 0 or abs(left - right) > 1:
            return -1
        return 1 + max(left, right)

    return height(root) >= 0`,
      java: `class Solution {
    public boolean isBalanced(TreeNode root) {
        return height(root) >= 0;
    }

    private int height(TreeNode node) {
        if (node == null) return 0;
        int left = height(node.left);
        int right = height(node.right);
        if (left < 0 || right < 0 || Math.abs(left - right) > 1) return -1;
        return 1 + Math.max(left, right);
    }
}`,
      cpp: `class Solution {
public:
    bool isBalanced(TreeNode* root) {
        return height(root) >= 0;
    }

private:
    int height(TreeNode* node) {
        if (!node) return 0;
        int left = height(node->left);
        int right = height(node->right);
        if (left < 0 || right < 0 || abs(left - right) > 1) return -1;
        return 1 + max(left, right);
    }
};`,
    },
  },
  {
    slug: "diameter-of-tree",
    title: "Diameter of Binary Tree",
    difficulty: "easy",
    topic: "Binary trees",
    statement: "The diameter of a tree is the length of the longest path between any two of its nodes, counted in edges. The path may or may not pass through the root. Return the diameter, which is 0 for a single node or an empty tree.",
    constraints: ["0 ≤ number of nodes ≤ 5000", "-100 ≤ node.val ≤ 100"],
    examples: [
      { input: "root = [1,2,3,4,5]", output: "3", explanation: "The path 4, 2, 1, 3 uses three edges." },
      { input: "root = [1,2]", output: "1", explanation: "" },
    ],
    signature: { kind: "function", name: "diameterOfBinaryTree", params: [{ name: "root", type: "TreeNode" }], returns: "int" },
    tests: [
      { args: [[1, 2, 3, 4, 5]], expected: 3 },
      { args: [[1, 2]], expected: 1 },
      { args: [[1, 2, 3]], expected: 2 },
      { args: [[]], expected: 0 },
      { args: [[9]], expected: 0 },
      { args: [[1, null, 2, null, 3, null, 4]], expected: 3 },
      { args: [[1, 2, null, 3, 4, 5, null, null, 6, 7, null, null, 8]], expected: 6 },
    ],
    hints: [
      "Every path has one highest node. What does the longest path through that node look like?",
      "It goes as deep as possible on the left and as deep as possible on the right.",
      "Compute depths recursively, and at each node also compare left depth plus right depth with the best seen so far.",
    ],
    approach: "For each node, the longest path that turns there has as many edges as the depths of its two subtrees added together. One depth-first pass computes the depths and keeps the largest such sum.",
    optimalTime: "O(n)",
    optimalSpace: "O(h), the height of the tree",
    growth: { size: "nodes (every node has only a left child, so the height is n)", time: "n", space: "n", input: (n) => [leftChain(n)] },
    solutions: {
      javascript: `function diameterOfBinaryTree(root) {
  let best = 0;
  function depth(node) {
    if (!node) return 0;
    const left = depth(node.left);
    const right = depth(node.right);
    best = Math.max(best, left + right);
    return 1 + Math.max(left, right);
  }
  depth(root);
  return best;
}`,
      python: `def diameter_of_binary_tree(root: TreeNode | None) -> int:
    best = 0

    def depth(node: TreeNode | None) -> int:
        nonlocal best
        if not node:
            return 0
        left = depth(node.left)
        right = depth(node.right)
        best = max(best, left + right)
        return 1 + max(left, right)

    depth(root)
    return best`,
      java: `class Solution {
    private int best = 0;

    public int diameterOfBinaryTree(TreeNode root) {
        best = 0;
        depth(root);
        return best;
    }

    private int depth(TreeNode node) {
        if (node == null) return 0;
        int left = depth(node.left);
        int right = depth(node.right);
        best = Math.max(best, left + right);
        return 1 + Math.max(left, right);
    }
}`,
      cpp: `class Solution {
public:
    int diameterOfBinaryTree(TreeNode* root) {
        int best = 0;
        depth(root, best);
        return best;
    }

private:
    int depth(TreeNode* node, int& best) {
        if (!node) return 0;
        int left = depth(node->left, best);
        int right = depth(node->right, best);
        best = max(best, left + right);
        return 1 + max(left, right);
    }
};`,
    },
  },
  {
    slug: "zigzag-level-order",
    title: "Binary Tree Zigzag Level Order Traversal",
    difficulty: "medium",
    topic: "Binary trees",
    statement: "Read a binary tree level by level from the top, switching direction each time: the root's level from left to right, the next from right to left, the one after from left to right, and so on. Return one list of values for each level, or an empty list for an empty tree.",
    constraints: ["0 ≤ number of nodes ≤ 2000", "-100 ≤ node.val ≤ 100"],
    examples: [
      { input: "root = [1,2,3,4,5,6,7]", output: "[[1],[3,2],[4,5,6,7]]", explanation: "Only the middle level is read backwards." },
      { input: "root = []", output: "[]", explanation: "" },
    ],
    signature: { kind: "function", name: "zigzagLevelOrder", params: [{ name: "root", type: "TreeNode" }], returns: "int[][]" },
    tests: [
      { args: [[1, 2, 3]], expected: [[1], [3, 2]] },
      { args: [[1, 2, 3, 4, 5, 6, 7]], expected: [[1], [3, 2], [4, 5, 6, 7]] },
      { args: [[5]], expected: [[5]] },
      { args: [[]], expected: [] },
      { args: [[1, 2, null, 3, null, 4]], expected: [[1], [2], [3], [4]] },
      { args: [[1, 2, 3, 4, null, null, 5]], expected: [[1], [3, 2], [4, 5]] },
      { args: [[0, -1, -2, -3, -4, -5, -6, 7, 8]], expected: [[0], [-2, -1], [-3, -4, -5, -6], [8, 7]] },
    ],
    hints: [
      "Start from an ordinary level-by-level walk. What has to change?",
      "The order in which you find the children can stay the same; only the recorded values need turning round.",
      "Remember whether this level is an odd one, reverse its values if so, and flip that flag for the next level.",
    ],
    approach: "Walk the tree level by level, always gathering children from left to right. Before storing every second level, reverse its values. Each value is added once and reversed at most once.",
    optimalTime: "O(n)",
    optimalSpace: "O(n)",
    growth: { size: "nodes in a complete tree", time: "n", space: "n", input: (n) => [complete(n)] },
    solutions: {
      javascript: `function zigzagLevelOrder(root) {
  const out = [];
  let level = root ? [root] : [];
  let backwards = false;
  while (level.length) {
    const values = [];
    const next = [];
    for (const node of level) {
      values.push(node.val);
      if (node.left) next.push(node.left);
      if (node.right) next.push(node.right);
    }
    if (backwards) values.reverse();
    out.push(values);
    backwards = !backwards;
    level = next;
  }
  return out;
}`,
      python: `def zigzag_level_order(root: TreeNode | None) -> list[list[int]]:
    out = []
    level = [root] if root else []
    backwards = False
    while level:
        values = []
        following = []
        for node in level:
            values.append(node.val)
            if node.left:
                following.append(node.left)
            if node.right:
                following.append(node.right)
        if backwards:
            values.reverse()
        out.append(values)
        backwards = not backwards
        level = following
    return out`,
      java: `class Solution {
    public List<List<Integer>> zigzagLevelOrder(TreeNode root) {
        List<List<Integer>> out = new ArrayList<>();
        List<TreeNode> level = new ArrayList<>();
        if (root != null) level.add(root);
        boolean backwards = false;
        while (!level.isEmpty()) {
            List<Integer> values = new ArrayList<>();
            List<TreeNode> next = new ArrayList<>();
            for (TreeNode node : level) {
                values.add(node.val);
                if (node.left != null) next.add(node.left);
                if (node.right != null) next.add(node.right);
            }
            if (backwards) Collections.reverse(values);
            out.add(values);
            backwards = !backwards;
            level = next;
        }
        return out;
    }
}`,
      cpp: `class Solution {
public:
    vector<vector<int>> zigzagLevelOrder(TreeNode* root) {
        vector<vector<int>> out;
        vector<TreeNode*> level;
        if (root) level.push_back(root);
        bool backwards = false;
        while (!level.empty()) {
            vector<int> values;
            vector<TreeNode*> next;
            for (TreeNode* node : level) {
                values.push_back(node->val);
                if (node->left) next.push_back(node->left);
                if (node->right) next.push_back(node->right);
            }
            if (backwards) reverse(values.begin(), values.end());
            out.push_back(values);
            backwards = !backwards;
            level = next;
        }
        return out;
    }
};`,
    },
  },
  {
    slug: "subtree-of-another-tree",
    title: "Subtree of Another Tree",
    difficulty: "easy",
    topic: "Binary trees",
    statement: "Return `true` if some node of `root`, taken together with everything below it, has exactly the same shape and values as the tree `subRoot`. Return `false` otherwise.",
    constraints: ["1 ≤ number of nodes in root ≤ 2000", "1 ≤ number of nodes in subRoot ≤ 1000", "-10000 ≤ node.val ≤ 10000"],
    examples: [
      { input: "root = [3,4,5,1,2], subRoot = [4,1,2]", output: "true", explanation: "The node 4 with its two children matches." },
      { input: "root = [3,4,5,1,2,null,null,null,null,0], subRoot = [4,1,2]", output: "false", explanation: "The extra 0 below the 2 breaks the match." },
    ],
    signature: { kind: "function", name: "isSubtree", params: [{ name: "root", type: "TreeNode" }, { name: "subRoot", type: "TreeNode" }], returns: "bool" },
    tests: [
      { args: [[3, 4, 5, 1, 2], [4, 1, 2]], expected: true },
      { args: [[3, 4, 5, 1, 2, null, null, null, null, 0], [4, 1, 2]], expected: false },
      { args: [[1, 2, 3], [1, 2]], expected: false },
      { args: [[1], [1]], expected: true },
      { args: [[1], [2]], expected: false },
      { args: [[1, 1], [1]], expected: true },
      { args: [[1, 2, 3], [3]], expected: true },
      { args: [[12], [2]], expected: false },
      { args: [[4, 4, 5, 4, 6], [4, 4, 6]], expected: true },
    ],
    hints: [
      "Suppose you already had a function that says whether two trees are identical.",
      "Try that comparison at every node of the big tree.",
      "At each node: if the trees starting here are identical, you are done. Otherwise look in the left child and in the right child.",
    ],
    approach: "Try every node of the big tree as the starting point, comparing it with the small tree node by node. A comparison stops at the first difference. With n and m nodes the worst case is n times m steps.",
    optimalTime: "O(n · m), for n nodes in root and m in subRoot",
    optimalSpace: "O(h), the height of root",
    growth: {
      size: "nodes in root (both trees are single left-hand lines, subRoot half as long and different only at its bottom)",
      time: "n^2",
      space: "n",
      input: (n) => {
        const half = Math.max(1, Math.floor(n / 2));
        return [leftChain(n, () => 1), leftChain(half, (d) => (d === half - 1 ? 2 : 1))];
      },
    },
    solutions: {
      javascript: `function isSubtree(root, subRoot) {
  function same(a, b) {
    if (!a || !b) return a === b;
    return a.val === b.val && same(a.left, b.left) && same(a.right, b.right);
  }
  if (!root) return false;
  return same(root, subRoot) || isSubtree(root.left, subRoot) || isSubtree(root.right, subRoot);
}`,
      python: `def is_subtree(root: TreeNode | None, sub_root: TreeNode | None) -> bool:
    def same(a: TreeNode | None, b: TreeNode | None) -> bool:
        if not a or not b:
            return a is b
        return a.val == b.val and same(a.left, b.left) and same(a.right, b.right)

    if not root:
        return False
    return same(root, sub_root) or is_subtree(root.left, sub_root) or is_subtree(root.right, sub_root)`,
      java: `class Solution {
    public boolean isSubtree(TreeNode root, TreeNode subRoot) {
        if (root == null) return false;
        return same(root, subRoot) || isSubtree(root.left, subRoot) || isSubtree(root.right, subRoot);
    }

    private boolean same(TreeNode a, TreeNode b) {
        if (a == null || b == null) return a == b;
        return a.val == b.val && same(a.left, b.left) && same(a.right, b.right);
    }
}`,
      cpp: `class Solution {
public:
    bool isSubtree(TreeNode* root, TreeNode* subRoot) {
        if (!root) return false;
        return same(root, subRoot) || isSubtree(root->left, subRoot) || isSubtree(root->right, subRoot);
    }

private:
    bool same(TreeNode* a, TreeNode* b) {
        if (!a || !b) return a == b;
        return a->val == b->val && same(a->left, b->left) && same(a->right, b->right);
    }
};`,
    },
  },
  {
    slug: "lowest-common-ancestor",
    title: "Lowest Common Ancestor of a Binary Tree",
    difficulty: "medium",
    topic: "Binary trees",
    statement: "All values in this tree are different, and `p` and `q` are two of them. The lowest common ancestor is the deepest node that has both of those nodes in its subtree, where a node counts as part of its own subtree. Return that ancestor's value.",
    constraints: ["2 ≤ number of nodes ≤ 5000", "All node values are distinct", "p ≠ q, and both are in the tree"],
    examples: [
      { input: "root = [3,5,1,6,2,0,8], p = 6, q = 2", output: "5", explanation: "Both hang below 5." },
      { input: "root = [3,5,1,6,2,0,8], p = 5, q = 2", output: "5", explanation: "5 is an ancestor of 2, and counts as its own ancestor." },
    ],
    signature: { kind: "function", name: "lowestCommonAncestor", params: [{ name: "root", type: "TreeNode" }, { name: "p", type: "int" }, { name: "q", type: "int" }], returns: "int" },
    tests: [
      { args: [[3, 5, 1], 5, 1], expected: 3 },
      { args: [[3, 5, 1, 6, 2, 0, 8], 6, 2], expected: 5 },
      { args: [[3, 5, 1, 6, 2, 0, 8], 5, 2], expected: 5 },
      { args: [[1, 2], 2, 1], expected: 1 },
      { args: [[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 7, 8], expected: 3 },
      { args: [[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 4, 6], expected: 5 },
      { args: [[-1, null, -2, null, -3, null, -4], -4, -3], expected: -3 },
      { args: [[3, 5, 1, 6, 2, 0, 8], 0, 8], expected: 1 },
    ],
    hints: [
      "Ask each subtree: do you contain p or q?",
      "If one of them is found on the left and the other on the right, what is the node you are standing on?",
      "Return the node itself when it is p or q. Otherwise, two non-empty answers from the children mean this node, and one means pass it up.",
    ],
    approach: "A recursive search returns a node that is p or q, or the meeting point already found below. The first node that hears back from both sides is the lowest common ancestor. If only one side answers, that answer already covers both or is the only one found so far.",
    optimalTime: "O(n)",
    optimalSpace: "O(h), the height of the tree",
    growth: { size: "nodes (each has only a left child, and p and q are the two deepest)", time: "n", space: "n", input: (n) => [leftChain(n), n - 1, n - 2] },
    solutions: {
      javascript: `function lowestCommonAncestor(root, p, q) {
  function find(node) {
    if (!node || node.val === p || node.val === q) return node;
    const left = find(node.left);
    const right = find(node.right);
    if (left && right) return node;
    return left || right;
  }
  return find(root).val;
}`,
      python: `def lowest_common_ancestor(root: TreeNode | None, p: int, q: int) -> int:
    def find(node: TreeNode | None) -> TreeNode | None:
        if not node or node.val == p or node.val == q:
            return node
        left = find(node.left)
        right = find(node.right)
        if left and right:
            return node
        return left or right

    return find(root).val`,
      java: `class Solution {
    public int lowestCommonAncestor(TreeNode root, int p, int q) {
        return find(root, p, q).val;
    }

    private TreeNode find(TreeNode node, int p, int q) {
        if (node == null || node.val == p || node.val == q) return node;
        TreeNode left = find(node.left, p, q);
        TreeNode right = find(node.right, p, q);
        if (left != null && right != null) return node;
        return left != null ? left : right;
    }
}`,
      cpp: `class Solution {
public:
    int lowestCommonAncestor(TreeNode* root, int p, int q) {
        return find(root, p, q)->val;
    }

private:
    TreeNode* find(TreeNode* node, int p, int q) {
        if (!node || node->val == p || node->val == q) return node;
        TreeNode* left = find(node->left, p, q);
        TreeNode* right = find(node->right, p, q);
        if (left && right) return node;
        return left ? left : right;
    }
};`,
    },
  },
  {
    slug: "right-side-view",
    title: "Binary Tree Right Side View",
    difficulty: "medium",
    topic: "Binary trees",
    statement: "Imagine standing to the right of a binary tree: on each level you see only the rightmost node. Return the values you can see, from the top level to the bottom one, or an empty list for an empty tree.",
    constraints: ["0 ≤ number of nodes ≤ 100", "-100 ≤ node.val ≤ 100"],
    examples: [
      { input: "root = [1,2,3,4]", output: "[1,3,4]", explanation: "The 4 is on the left, but nothing on its level is further right." },
      { input: "root = []", output: "[]", explanation: "" },
    ],
    signature: { kind: "function", name: "rightSideView", params: [{ name: "root", type: "TreeNode" }], returns: "int[]", javaReturns: "List<Integer>" },
    tests: [
      { args: [[1, 2, 3]], expected: [1, 3] },
      { args: [[1, 2, 3, 4]], expected: [1, 3, 4] },
      { args: [[1, 2]], expected: [1, 2] },
      { args: [[]], expected: [] },
      { args: [[8]], expected: [8] },
      { args: [[1, 2, 3, null, 5, null, 4]], expected: [1, 3, 4] },
      { args: [[1, 2, 3, 4, null, null, null, 5]], expected: [1, 3, 4, 5] },
      { args: [[7, 7, 7, 7, 7, 7, 7]], expected: [7, 7, 7] },
    ],
    hints: [
      "Following only right children is not enough. Why can a node on the left still be visible?",
      "You need exactly one node from every level: the first one you meet if you look from the right.",
      "Visit the right child before the left one, and record a value the first time you reach each depth.",
    ],
    approach: "A depth-first walk that goes right before left reaches the rightmost node of each level first. The length of the answer says how many levels have been seen, so a node is recorded when its depth equals that length.",
    optimalTime: "O(n)",
    optimalSpace: "O(h) besides the answer, where h is the height",
    growth: { size: "nodes (every node has only a left child, so the height is n)", time: "n", space: "n", input: (n) => [leftChain(n)] },
    solutions: {
      javascript: `function rightSideView(root) {
  const seen = [];
  function walk(node, depth) {
    if (!node) return;
    if (depth === seen.length) seen.push(node.val);
    walk(node.right, depth + 1);
    walk(node.left, depth + 1);
  }
  walk(root, 0);
  return seen;
}`,
      python: `def right_side_view(root: TreeNode | None) -> list[int]:
    seen = []

    def walk(node: TreeNode | None, depth: int) -> None:
        if not node:
            return
        if depth == len(seen):
            seen.append(node.val)
        walk(node.right, depth + 1)
        walk(node.left, depth + 1)

    walk(root, 0)
    return seen`,
      java: `class Solution {
    public List<Integer> rightSideView(TreeNode root) {
        List<Integer> seen = new ArrayList<>();
        walk(root, 0, seen);
        return seen;
    }

    private void walk(TreeNode node, int depth, List<Integer> seen) {
        if (node == null) return;
        if (depth == seen.size()) seen.add(node.val);
        walk(node.right, depth + 1, seen);
        walk(node.left, depth + 1, seen);
    }
}`,
      cpp: `class Solution {
public:
    vector<int> rightSideView(TreeNode* root) {
        vector<int> seen;
        walk(root, 0, seen);
        return seen;
    }

private:
    void walk(TreeNode* node, int depth, vector<int>& seen) {
        if (!node) return;
        if (depth == (int)seen.size()) seen.push_back(node->val);
        walk(node->right, depth + 1, seen);
        walk(node->left, depth + 1, seen);
    }
};`,
    },
  },
  {
    slug: "count-good-nodes",
    title: "Count Good Nodes in Binary Tree",
    difficulty: "medium",
    topic: "Binary trees",
    statement: "A node is good when no node on the path from the root down to it has a larger value. An equal value does not spoil it, and the root is always good. Return how many good nodes the tree has.",
    constraints: ["1 ≤ number of nodes ≤ 10000", "-10000 ≤ node.val ≤ 10000"],
    examples: [
      { input: "root = [3,1,4,3,null,1,5]", output: "4", explanation: "The good nodes are the root, the lower 3, the 4 and the 5." },
      { input: "root = [2,1,1]", output: "1", explanation: "Both children are smaller than the root." },
    ],
    signature: { kind: "function", name: "goodNodes", params: [{ name: "root", type: "TreeNode" }], returns: "int" },
    tests: [
      { args: [[2, 1, 3]], expected: 2 },
      { args: [[1]], expected: 1 },
      { args: [[3, 1, 4, 3, null, 1, 5]], expected: 4 },
      { args: [[2, 1, 1]], expected: 1 },
      { args: [[5, 5, 5, 5]], expected: 4 },
      { args: [[-3, -2, -4]], expected: 2 },
      { args: [[3, 3, null, 4, 2]], expected: 3 },
      { args: [[9, null, 8, null, 10]], expected: 2 },
    ],
    hints: [
      "Whether a node is good depends only on what is above it. What single number sums that up?",
      "Pass down the largest value seen on the path so far.",
      "Count the node if its value is at least that largest value, then give the children the new maximum.",
    ],
    approach: "Walk the tree from the root, carrying the largest value on the path so far. A node is good when it is at least that large. Each node is checked once and adds its children's counts to its own.",
    optimalTime: "O(n)",
    optimalSpace: "O(h), the height of the tree",
    growth: { size: "nodes (every node has only a left child, and each is larger than the one above)", time: "n", space: "n", input: (n) => [leftChain(n)] },
    solutions: {
      javascript: `function goodNodes(root) {
  function count(node, highest) {
    if (!node) return 0;
    const own = node.val >= highest ? 1 : 0;
    const next = Math.max(highest, node.val);
    return own + count(node.left, next) + count(node.right, next);
  }
  return count(root, -Infinity);
}`,
      python: `def good_nodes(root: TreeNode | None) -> int:
    def count(node: TreeNode | None, highest: float) -> int:
        if not node:
            return 0
        own = 1 if node.val >= highest else 0
        highest = max(highest, node.val)
        return own + count(node.left, highest) + count(node.right, highest)

    return count(root, float("-inf"))`,
      java: `class Solution {
    public int goodNodes(TreeNode root) {
        return count(root, Integer.MIN_VALUE);
    }

    private int count(TreeNode node, int highest) {
        if (node == null) return 0;
        int own = node.val >= highest ? 1 : 0;
        int next = Math.max(highest, node.val);
        return own + count(node.left, next) + count(node.right, next);
    }
}`,
      cpp: `class Solution {
public:
    int goodNodes(TreeNode* root) {
        return count(root, -2147483647 - 1);
    }

private:
    int count(TreeNode* node, int highest) {
        if (!node) return 0;
        int own = node->val >= highest ? 1 : 0;
        int next = max(highest, node->val);
        return own + count(node->left, next) + count(node->right, next);
    }
};`,
    },
  },
  {
    slug: "maximum-path-sum",
    title: "Binary Tree Maximum Path Sum",
    difficulty: "hard",
    topic: "Binary trees",
    statement: "A path is a chain of nodes joined by edges that uses no node twice. It may start and end anywhere in the tree, and it needs at least one node. Return the largest sum of values that any path can have.",
    constraints: ["1 ≤ number of nodes ≤ 10000", "-1000 ≤ node.val ≤ 1000"],
    examples: [
      { input: "root = [1,2,3]", output: "6", explanation: "The path 2, 1, 3 takes every node." },
      { input: "root = [-10,9,20,null,null,15,7]", output: "42", explanation: "The path 15, 20, 7 does not pass through the root." },
    ],
    signature: { kind: "function", name: "maxPathSum", params: [{ name: "root", type: "TreeNode" }], returns: "int" },
    tests: [
      { args: [[1, 2, 3]], expected: 6 },
      { args: [[-10, 9, 20, null, null, 15, 7]], expected: 42 },
      { args: [[5]], expected: 5 },
      { args: [[-3]], expected: -3 },
      { args: [[-2, -1, -5]], expected: -1 },
      { args: [[2, -1, -2]], expected: 2 },
      { args: [[1, -2, 3]], expected: 4 },
      { args: [[5, 4, 8, 11, null, 13, 4, 7, 2, null, null, null, 1]], expected: 48 },
    ],
    hints: [
      "Every path has one highest node, where it comes up from one side and may go down the other.",
      "What a node can offer its parent is different: its value plus at most one of its two sides.",
      "Treat a side with a negative total as 0. Update the best with the value plus both sides, and return the value plus the larger side.",
    ],
    approach: "A depth-first walk returns the best downward chain starting at each node, dropping any side that would lower it. At every node, the value plus both chains is a candidate answer. Starting the best at a very small number handles trees that are all negative.",
    optimalTime: "O(n)",
    optimalSpace: "O(h), the height of the tree",
    growth: { size: "nodes (every node has only a left child, so the height is n)", time: "n", space: "n", input: (n) => [leftChain(n)] },
    solutions: {
      javascript: `function maxPathSum(root) {
  let best = -Infinity;
  function chain(node) {
    if (!node) return 0;
    const left = Math.max(0, chain(node.left));
    const right = Math.max(0, chain(node.right));
    best = Math.max(best, node.val + left + right);
    return node.val + Math.max(left, right);
  }
  chain(root);
  return best;
}`,
      python: `def max_path_sum(root: TreeNode | None) -> int:
    best = float("-inf")

    def chain(node: TreeNode | None) -> int:
        nonlocal best
        if not node:
            return 0
        left = max(0, chain(node.left))
        right = max(0, chain(node.right))
        best = max(best, node.val + left + right)
        return node.val + max(left, right)

    chain(root)
    return best`,
      java: `class Solution {
    private int best;

    public int maxPathSum(TreeNode root) {
        best = Integer.MIN_VALUE;
        chain(root);
        return best;
    }

    private int chain(TreeNode node) {
        if (node == null) return 0;
        int left = Math.max(0, chain(node.left));
        int right = Math.max(0, chain(node.right));
        best = Math.max(best, node.val + left + right);
        return node.val + Math.max(left, right);
    }
}`,
      cpp: `class Solution {
public:
    int maxPathSum(TreeNode* root) {
        int best = -2147483647 - 1;
        chain(root, best);
        return best;
    }

private:
    int chain(TreeNode* node, int& best) {
        if (!node) return 0;
        int left = max(0, chain(node->left, best));
        int right = max(0, chain(node->right, best));
        best = max(best, node->val + left + right);
        return node->val + max(left, right);
    }
};`,
    },
  },
];
