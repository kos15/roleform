# F36 — writing the practice sheet

One file per topic in `lib/drill/sheet/`. The type is `lib/drill/sheet/types.ts`; read it, then read the exemplars:
`arrays.ts` (in place), `linked-lists.ts` (nodes, a shared tail), `stacks-queues.ts` (a class), `binary-search.ts`
(an oracle), `binary-trees.ts`, `backtracking.ts` (order-free), `graphs.ts`. Match their tone and layout exactly.

## Rules

1. **Our own words.** Write each statement, example, test, hint and approach yourself. Do not reproduce a statement,
   an example or an explanation from any website. The title in the table is the one to use. No company names, no site
   names.
2. **Statement**: 2 to 4 plain sentences, `code` in backticks, and one sentence saying what to `return`. Everything a
   test relies on must be stated (ties, empty input, order of the answer).
3. **Examples**: 1 or 2, `input` as `name = value`, `output` as JSON, a short `explanation` (or "").
4. **Tests**: 6 to 10, all different, by hand and correct. The first three are the simplest and are what "Run" shows; a
   blank function must fail at least one of those three. Then edge cases: smallest input, repeats, negatives, already
   done, all the same, the case that breaks the common wrong answer. Keep each under about 30 items. Values must fit a
   32-bit int unless the table says otherwise, because Java and C++ run them too.
5. **Hints**: three, from a nudge to nearly the method. Never paste code.
6. **Approach**: 2 to 4 sentences on the idea and why it works.
7. **Solutions**: the standard best answer, the same method in all four languages, short and readable, no comments
   unless a line is surprising. Python uses snake_case names (`removeDuplicates` → `remove_duplicates`; class methods
   too). Java returns `List<List<Integer>>`, `List<String>`, `List<List<String>>` for `int[][]`, `string[]`,
   `string[][]` unless `javaReturns` says otherwise; parameters are always arrays. Java and C++ files get the usual
   imports for free (`java.util.*`, `java.util.function.*`, `java.util.stream.*`; `<vector>`, `<algorithm>` and the
   rest with `using namespace std`). C++ is built without exceptions. No regular expressions, no `String.format`, no
   threads, no streams in Java if a loop is as clear. Cast sizes: `(int)v.size()`.
8. **Growth**: what our own JavaScript answer shows when measured.
   - `size` says what n counts. With two sizes, tie them together ("rows (the grid is n × n)") or fix one ("amount
     (three coins)"), so there is one n.
   - `input(n, rand)` builds legal arguments of size n that make the work show: usually the worst case for the good
     answer and for the obvious slow one. Same n, same input: use only `n` and `rand`.
   - `time` is the class of **steps** (one per statement; a built-in that walks k items is k; a sort is k log k; a heap
     push or pop is log k). `space` is the class of **extra memory at its peak**, counting the answer you return and
     the call stack, but not the input.
   - Leave `sizes` out for O(n) and O(n log n). For O(n²) also leave it out; for O(n² log n) or O(n³) give
     `[4, 8, 12, 16, 24, 32]` or so; for exponential work give `[2, 3, 4, 5, 6, 7, 8, 9]` or so; for O(log n) give
     `[16, 64, 256, 1024, 4096, 16384]` if the input stays small. The steps at the last size must stay under 300,000 and
     the arguments under 40,000 bytes of JSON.
   - Classes: `1`, `log n`, `sqrt n`, `n`, `n log n`, `n^2`, `n^2 log n`, `n^3`, `2^n`, `n!`.
9. `optimalTime` and `optimalSpace` are what an interviewer expects to hear, in the problem's own letters.
10. Keep the slug, title, difficulty, function name and types exactly as the table has them.

## Check your work (all three must pass; paste the output in your report)

```bash
pnpm check:drill <slug> <slug> …              # the four languages, only the problems you changed
pnpm vitest run tests/drill/sheet.test.ts -t "<slug>"
pnpm -s typecheck
```

Do not weaken a test, a rule or the harness to get green. If the harness itself is wrong, stop and report it.
Do not touch any file but your own topic files. Do not run git.

## The problems

Notation: `name(param: type, …) → type`. "in place, first-arg" means `returns: "void"`, `resultFrom: "first-arg"`.
"prefix" means the function returns k and the first k items are judged (`resultFrom: "prefix"`, expected is the list).

### foundations.ts — topic "Foundations"
| slug | title | level | signature and notes |
|---|---|---|---|
| sum-of-natural-numbers | Sum of the First N Natural Numbers | easy | `sumTo(n: int) → int`; 1 ≤ n ≤ 10⁴; formula. growth time 1 |
| second-largest | Second Largest Number | easy | `secondLargest(nums: int[]) → int`; second largest distinct value, -1 when there is none; values ≥ 0 |
| palindrome-number | Palindrome Number | easy | `isPalindrome(x: int) → bool`; without turning it into a string; growth: n = digits, x built from digits, sizes `[1,2,3,4,5,6,7,8,9]` |
| reverse-integer | Reverse Integer | medium | `reverse(x: int) → int`; 0 when the result leaves the signed 32-bit range; growth as above |
| count-negatives | Count Negative Numbers in an Array | easy | `countNegatives(nums: int[]) → int` |
| smallest-number | Find the Smallest Number in an Array | easy | `findSmallest(nums: int[]) → int` |
| largest-number-in-array | Find the Largest Number in an Array | easy | `findLargest(nums: int[]) → int` |
| merge-sort | Merge Sort | medium | `sortArray(nums: int[]) → int[]`; say to write merge sort yourself |
| power-of-two | Power of Two | easy | `isPowerOfTwo(n: int) → bool`; n may be ≤ 0; bit trick |

### arrays.ts — topic "Arrays" (two are done)
| slug | title | level | signature and notes |
|---|---|---|---|
| remove-element | Remove Element | easy | `removeElement(nums: int[], val: int) → int`, prefix, match `any-order` (say the kept items may come in any order) |
| merge-sorted-array | Merge Sorted Array | easy | `merge(nums1: int[], m: int, nums2: int[], n: int)`, in place, first-arg; nums1 has n spare zeros at its end |
| move-zeros | Move Zeroes | easy | `moveZeroes(nums: int[])`, in place, first-arg |
| max-consecutive-ones | Max Consecutive Ones | easy | `findMaxConsecutiveOnes(nums: int[]) → int` |
| missing-number | Missing Number | easy | `missingNumber(nums: int[]) → int`; n distinct numbers from 0..n |
| single-number | Single Number | easy | `singleNumber(nums: int[]) → int`; XOR |

### linked-lists.ts — topic "Linked lists" (two are done)
| slug | title | level | signature and notes |
|---|---|---|---|
| design-linked-list | Design Linked List | medium | class `MyLinkedList`, no init; `get(index) → int` (-1 if invalid), `addAtHead(val)`, `addAtTail(val)`, `addAtIndex(index, val)`, `deleteAtIndex(index)` all void. State what happens at index = length and past it |
| middle-of-linked-list | Middle of the Linked List | easy | `middleNode(head: ListNode) → ListNode`; the second middle when even |
| linked-list-cycle | Linked List Cycle | easy | `hasCycle(head: ListNode) → bool`; tests use `{ values, cycle }`; growth input has a cycle at 0 or none |
| palindrome-linked-list | Palindrome Linked List | easy | `isPalindrome(head: ListNode) → bool`; O(1) memory answer |
| remove-linked-list-elements | Remove Linked List Elements | easy | `removeElements(head: ListNode, val: int) → ListNode` |
| remove-nth-from-end | Remove Nth Node From End of List | medium | `removeNthFromEnd(head: ListNode, n: int) → ListNode` |
| remove-duplicates-sorted-list | Remove Duplicates from Sorted List | easy | `deleteDuplicates(head: ListNode) → ListNode` |
| odd-even-list | Odd Even Linked List | medium | `oddEvenList(head: ListNode) → ListNode` (by position) |
| add-two-numbers | Add Two Numbers | medium | `addTwoNumbers(l1: ListNode, l2: ListNode) → ListNode`; digits stored backwards |
| merge-two-sorted-lists | Merge Two Sorted Lists | easy | `mergeTwoLists(list1: ListNode, list2: ListNode) → ListNode` |
| rotate-list | Rotate List | medium | `rotateRight(head: ListNode, k: int) → ListNode`; k may be larger than the length |
| swap-nodes-in-pairs | Swap Nodes in Pairs | medium | `swapPairs(head: ListNode) → ListNode`; iterative |

### strings.ts — topic "Strings"
| slug | title | level | signature and notes |
|---|---|---|---|
| length-of-last-word | Length of Last Word | easy | `lengthOfLastWord(s: string) → int` |
| find-words-containing | Find Words Containing Character | easy | `findWordsContaining(words: string[], x: string) → int[]`; x is one letter; match any-order. Java and C++ get x as a string |
| jewels-and-stones | Jewels and Stones | easy | `numJewelsInStones(jewels: string, stones: string) → int` |
| most-frequent-vowel-consonant | Find Most Frequent Vowel and Consonant | easy | `maxFreqSum(s: string) → int` |
| split-balanced-strings | Split a String in Balanced Strings | easy | `balancedStringSplit(s: string) → int` |
| reverse-string-ii | Reverse String II | easy | `reverseStr(s: string, k: int) → string` |
| valid-palindrome | Valid Palindrome | easy | `isPalindrome(s: string) → bool`; letters and digits only, any case; two pointers |
| largest-odd-number | Largest Odd Number in String | easy | `largestOddNumber(num: string) → string` |
| longest-common-prefix | Longest Common Prefix | easy | `longestCommonPrefix(strs: string[]) → string` |
| valid-anagram | Valid Anagram | easy | `isAnagram(s: string, t: string) → bool` |
| isomorphic-strings | Isomorphic Strings | easy | `isIsomorphic(s: string, t: string) → bool` |
| group-anagrams | Group Anagrams | medium | `groupAnagrams(strs: string[]) → string[][]`; match any-order-inside |
| min-add-parentheses | Minimum Add to Make Parentheses Valid | medium | `minAddToMakeValid(s: string) → int` |
| reverse-words | Reverse Words in a String | medium | `reverseWords(s: string) → string`; collapses extra spaces |
| sum-of-beauty | Sum of Beauty of All Substrings | medium | `beautySum(s: string) → int`; O(26·n²) |
| decode-string | Decode String | medium | `decodeString(s: string) → string`; growth input must not blow up in length |
| count-and-say | Count and Say | medium | `countAndSay(n: int) → string`; n ≤ 20; small sizes; the length grows by about 1.3 each time, so measured time and space are `2^n` only if they fit: say what you see and pick the closest honest class |
| reorganize-string | Reorganize String | medium | `reorganizeString(s: string) → string`; match rearranged; "" when impossible; counting answer, no heap needed |
| repeated-string-match | Repeated String Match | medium | `repeatedStringMatch(a: string, b: string) → int`; -1 when impossible |

### stacks-queues.ts — topic "Stacks and queues" (one is done)
| slug | title | level | signature and notes |
|---|---|---|---|
| stack-using-queues | Implement Stack using Queues | easy | class `MyStack`: `push(x)`, `pop() → int`, `top() → int`, `empty() → bool`; one queue, rotate on push |
| queue-using-stacks | Implement Queue using Stacks | easy | class `MyQueue`: `push(x)`, `pop() → int`, `peek() → int`, `empty() → bool` |
| remove-outermost-parentheses | Remove Outermost Parentheses | easy | `removeOuterParentheses(s: string) → string` |
| evaluate-rpn | Evaluate Reverse Polish Notation | medium | `evalRPN(tokens: string[]) → int`; division truncates towards zero |
| next-greater-element | Next Greater Element I | easy | `nextGreaterElement(nums1: int[], nums2: int[]) → int[]` |
| daily-temperatures | Daily Temperatures | medium | `dailyTemperatures(temperatures: int[]) → int[]` |
| next-greater-element-ii | Next Greater Element II | medium | `nextGreaterElements(nums: int[]) → int[]`; the array is circular |
| rotting-oranges | Rotting Oranges | medium | `orangesRotting(grid: int[][]) → int`; BFS, -1 when some never rot; growth n = side of the grid, sizes up to 32 |

### heaps.ts — topic "Heaps"
JavaScript has no heap: write a small one inside the answer where a heap is the point. Python `heapq`, Java `PriorityQueue`, C++ `priority_queue`.
| slug | title | level | signature and notes |
|---|---|---|---|
| kth-largest-element | Kth Largest Element in an Array | medium | `findKthLargest(nums: int[], k: int) → int`; min-heap of size k; growth k = n/2 |
| kth-largest-in-stream | Kth Largest Element in a Stream | medium | class `KthLargest`, init `(k: int, nums: int[])`; `add(val) → int` |
| last-stone-weight | Last Stone Weight | easy | `lastStoneWeight(stones: int[]) → int` |
| top-k-frequent | Top K Frequent Elements | medium | `topKFrequent(nums: int[], k: int) → int[]`; the answer is unique; match any-order; bucket answer |
| kth-smallest-in-matrix | Kth Smallest Element in a Sorted Matrix | medium | `kthSmallest(matrix: int[][], k: int) → int`; rows and columns sorted; heap or value binary search; growth n = side |

### binary-search.ts — topic "Binary search" (one is done)
| slug | title | level | signature and notes |
|---|---|---|---|
| sqrt-x | Sqrt(x) | easy | `mySqrt(x: int) → int`; mind overflow in Java and C++ |
| guess-number | Guess Number Higher or Lower | easy | `guessNumber(n: int) → int`; oracle `guess(num) → int`: -1 when the hidden number is lower, 1 when higher, 0 when equal. `body: "return num > secret ? -1 : num < secret ? 1 : 0;"`, python the same in one line |
| search-rotated-array | Search in Rotated Sorted Array | medium | `search(nums: int[], target: int) → int` |
| find-peak-element | Find Peak Element | medium | `findPeakElement(nums: int[]) → int`; match peak: any peak is right, `expected` is one of them |
| minimum-in-rotated-array | Find Minimum in Rotated Sorted Array | medium | `findMin(nums: int[]) → int` |
| first-and-last-position | Find First and Last Position of Element in Sorted Array | medium | `searchRange(nums: int[], target: int) → int[]` |
| peak-in-mountain-array | Peak Index in a Mountain Array | easy | `peakIndexInMountainArray(arr: int[]) → int` |
| single-element-sorted-array | Single Element in a Sorted Array | medium | `singleNonDuplicate(nums: int[]) → int` |
| k-closest-elements | Find K Closest Elements | medium | `findClosestElements(arr: int[], k: int, x: int) → int[]`; Java returns `List<Integer>`: set `javaReturns` |

### two-pointers.ts — topic "Two pointers and sliding window"
| slug | title | level | signature and notes |
|---|---|---|---|
| two-sum-sorted | Two Sum II: Input Array Is Sorted | easy | `twoSum(numbers: int[], target: int) → int[]`; 1-based positions |
| is-subsequence | Is Subsequence | easy | `isSubsequence(s: string, t: string) → bool` |
| first-occurrence | Find the Index of the First Occurrence in a String | easy | `strStr(haystack: string, needle: string) → int`; plain two-loop answer; growth: needle of fixed length |
| container-with-most-water | Container With Most Water | medium | `maxArea(height: int[]) → int` |
| three-sum | 3Sum | medium | `threeSum(nums: int[]) → int[][]`; match any-order-inside |
| character-replacement | Longest Repeating Character Replacement | medium | `characterReplacement(s: string, k: int) → int` |
| permutation-in-string | Permutation in String | medium | `checkInclusion(s1: string, s2: string) → bool` |
| sliding-window-maximum | Sliding Window Maximum | hard | `maxSlidingWindow(nums: int[], k: int) → int[]`; monotonic deque; in JavaScript use an index as the head, not `shift()` |

### binary-trees.ts — topic "Binary trees" (two are done)
| slug | title | level | signature and notes |
|---|---|---|---|
| preorder-traversal | Binary Tree Preorder Traversal | easy | `preorderTraversal(root: TreeNode) → int[]`; `javaReturns: "List<Integer>"` |
| inorder-traversal | Binary Tree Inorder Traversal | easy | `inorderTraversal(root: TreeNode) → int[]`; same |
| postorder-traversal | Binary Tree Postorder Traversal | easy | `postorderTraversal(root: TreeNode) → int[]`; same |
| level-order-traversal | Binary Tree Level Order Traversal | medium | `levelOrder(root: TreeNode) → int[][]` |
| maximum-depth | Maximum Depth of Binary Tree | easy | `maxDepth(root: TreeNode) → int` |
| path-sum | Path Sum | easy | `hasPathSum(root: TreeNode, targetSum: int) → bool` |
| symmetric-tree | Symmetric Tree | easy | `isSymmetric(root: TreeNode) → bool` |
| same-tree | Same Tree | easy | `isSameTree(p: TreeNode, q: TreeNode) → bool` |
| balanced-binary-tree | Balanced Binary Tree | easy | `isBalanced(root: TreeNode) → bool` |
| diameter-of-tree | Diameter of Binary Tree | easy | `diameterOfBinaryTree(root: TreeNode) → int`; counted in edges |
| zigzag-level-order | Binary Tree Zigzag Level Order Traversal | medium | `zigzagLevelOrder(root: TreeNode) → int[][]` |
| subtree-of-another-tree | Subtree of Another Tree | easy | `isSubtree(root: TreeNode, subRoot: TreeNode) → bool` |
| lowest-common-ancestor | Lowest Common Ancestor of a Binary Tree | medium | `lowestCommonAncestor(root: TreeNode, p: int, q: int) → int`; values are unique, p and q are values in the tree, return the ancestor's value |
| right-side-view | Binary Tree Right Side View | medium | `rightSideView(root: TreeNode) → int[]`; `javaReturns: "List<Integer>"` |
| count-good-nodes | Count Good Nodes in Binary Tree | medium | `goodNodes(root: TreeNode) → int` |
| maximum-path-sum | Binary Tree Maximum Path Sum | hard | `maxPathSum(root: TreeNode) → int`; at least one node |

### binary-search-trees.ts — topic "Binary search trees"
| slug | title | level | signature and notes |
|---|---|---|---|
| validate-bst | Validate Binary Search Tree | medium | `isValidBST(root: TreeNode) → bool`; strict; values may be the int limits |
| search-bst | Search in a Binary Search Tree | easy | `searchBST(root: TreeNode, val: int) → TreeNode` (the subtree) |
| insert-into-bst | Insert into a Binary Search Tree | medium | `insertIntoBST(root: TreeNode, val: int) → TreeNode`; say the new value goes in as a leaf, so the answer is unique |
| kth-smallest-in-bst | Kth Smallest Element in a BST | medium | `kthSmallest(root: TreeNode, k: int) → int` |
| lowest-common-ancestor-bst | Lowest Common Ancestor of a Binary Search Tree | medium | `lowestCommonAncestor(root: TreeNode, p: int, q: int) → int`; as in the tree version |

### greedy.ts — topic "Greedy"
| slug | title | level | signature and notes |
|---|---|---|---|
| two-city-scheduling | Two City Scheduling | medium | `twoCitySchedCost(costs: int[][]) → int` |
| assign-cookies | Assign Cookies | easy | `findContentChildren(g: int[], s: int[]) → int` |
| lemonade-change | Lemonade Change | easy | `lemonadeChange(bills: int[]) → bool` |
| best-time-stock-ii | Best Time to Buy and Sell Stock II | medium | `maxProfit(prices: int[]) → int` |
| insert-interval | Insert Interval | medium | `insert(intervals: int[][], newInterval: int[]) → int[][]`; `javaReturns: "int[][]"` |
| merge-intervals | Merge Intervals | medium | `merge(intervals: int[][]) → int[][]`; `javaReturns: "int[][]"`; answer sorted by start |
| partition-labels | Partition Labels | medium | `partitionLabels(s: string) → int[]`; `javaReturns: "List<Integer>"` |
| non-overlapping-intervals | Non-overlapping Intervals | medium | `eraseOverlapIntervals(intervals: int[][]) → int` |
| task-scheduler | Task Scheduler | medium | `leastInterval(tasks: char[], n: int) → int`; counting formula |
| gas-station | Gas Station | medium | `canCompleteCircuit(gas: int[], cost: int[]) → int`; -1 when impossible; the answer is unique |
| car-pooling | Car Pooling | medium | `carPooling(trips: int[][], capacity: int) → bool`; places 0..1000, difference array |
| candy | Candy | hard | `candy(ratings: int[]) → int` |

### backtracking.ts — topic "Backtracking" (one is done)
| slug | title | level | signature and notes |
|---|---|---|---|
| combinations | Combinations | medium | `combine(n: int, k: int) → int[][]`; any-order-inside |
| permutations | Permutations | medium | `permute(nums: int[]) → int[][]`; any-order; growth sizes `[1,2,3,4,5,6]`, class `n!` |
| subsets-ii | Subsets II | medium | `subsetsWithDup(nums: int[]) → int[][]`; any-order-inside |
| combination-sum | Combination Sum | medium | `combinationSum(candidates: int[], target: int) → int[][]`; any-order-inside; growth: a fixed small candidate set and target n, pick the closest honest class |
| combination-sum-ii | Combination Sum II | medium | `combinationSum2(candidates: int[], target: int) → int[][]`; any-order-inside |
| combination-sum-iii | Combination Sum III | medium | `combinationSum3(k: int, n: int) → int[][]`; any-order-inside |
| letter-combinations | Letter Combinations of a Phone Number | medium | `letterCombinations(digits: string) → string[]`; any-order; "" gives [] |
| permutations-ii | Permutations II | medium | `permuteUnique(nums: int[]) → int[][]`; any-order |
| palindrome-partitioning | Palindrome Partitioning | medium | `partition(s: string) → string[][]`; any-order (each part list is in order) |
| word-search | Word Search | medium | `exist(board: char[][], word: string) → bool` |
| n-queens | N-Queens | hard | `solveNQueens(n: int) → string[][]`; any-order; n ≤ 7; growth sizes `[4,5,6,7,8]` |

### dynamic-programming.ts — topic "Dynamic programming"
| slug | title | level | signature and notes |
|---|---|---|---|
| climbing-stairs | Climbing Stairs | easy | `climbStairs(n: int) → int`; n ≤ 45 |
| min-cost-climbing-stairs | Min Cost Climbing Stairs | easy | `minCostClimbingStairs(cost: int[]) → int` |
| house-robber | House Robber | medium | `rob(nums: int[]) → int` |
| house-robber-ii | House Robber II | medium | `rob(nums: int[]) → int`; houses in a circle |
| palindromic-substrings | Palindromic Substrings | medium | `countSubstrings(s: string) → int` |
| longest-palindromic-substring | Longest Palindromic Substring | medium | `longestPalindrome(s: string) → string`; match palindrome: any longest one is right |
| decode-ways | Decode Ways | medium | `numDecodings(s: string) → int` |
| maximum-subarray | Maximum Subarray | easy | `maxSubArray(nums: int[]) → int` |
| maximum-product-subarray | Maximum Product Subarray | medium | `maxProduct(nums: int[]) → int` |
| word-break | Word Break | medium | `wordBreak(s: string, wordDict: string[]) → bool`; Java parameter is `String[]` |
| longest-increasing-subsequence | Longest Increasing Subsequence | medium | `lengthOfLIS(nums: int[]) → int`; the O(n log n) tails answer |
| partition-equal-subset-sum | Partition Equal Subset Sum | medium | `canPartition(nums: int[]) → bool`; growth n = items, all small, so the sum grows with n |
| coin-change-ii | Coin Change II | medium | `change(amount: int, coins: int[]) → int` |
| unique-paths | Unique Paths | medium | `uniquePaths(m: int, n: int) → int`; growth a square grid; answers wrap past n = 17, so sizes up to 16 |
| jump-game | Jump Game | medium | `canJump(nums: int[]) → bool` |
| jump-game-ii | Jump Game II | medium | `jump(nums: int[]) → int`; the end can always be reached |
| minimum-cost-to-cut-a-stick | Minimum Cost to Cut a Stick | hard | `minCost(n: int, cuts: int[]) → int`; growth n = cuts |
| super-egg-drop | Super Egg Drop | hard | `superEggDrop(k: int, n: int) → int`; the moves × eggs answer; growth k = 2, class `sqrt n` for time |

### graphs.ts — topic "Graphs" (one is done)
| slug | title | level | signature and notes |
|---|---|---|---|
| find-if-path-exists | Find if Path Exists in Graph | easy | `validPath(n: int, edges: int[][], source: int, destination: int) → bool` |
| all-paths-source-target | All Paths From Source to Target | medium | `allPathsSourceTarget(graph: int[][]) → int[][]`; any-order (each path is in order); small exponential sizes |
| reconstruct-itinerary | Reconstruct Itinerary | medium | `findItinerary(tickets: string[][]) → string[]`; starts at "JFK", smallest in alphabetical order; place names in tests must be real airport codes |
| cycle-in-undirected-graph | Detect Cycle in an Undirected Graph | medium | `hasCycle(n: int, edges: int[][]) → bool`; the graph may be in several parts |
| topological-sort | Topological Sort | medium | `topologicalSort(n: int, edges: int[][]) → int[]`; edge `[a, b]` means a comes before b; always acyclic; match topological; DFS answer |
| make-network-connected | Number of Operations to Make Network Connected | medium | `makeConnected(n: int, connections: int[][]) → int`; union-find; -1 when there are too few cables |
| cheapest-flights | Cheapest Flights Within K Stops | medium | `findCheapestPrice(n: int, flights: int[][], src: int, dst: int, k: int) → int`; k + 1 rounds of relaxing |
| ways-to-arrive | Number of Ways to Arrive at Destination | medium | `countPaths(n: int, roads: int[][]) → int`; Dijkstra; answer modulo 10⁹ + 7; test totals fit an int |
| connect-all-points | Min Cost to Connect All Points | medium | `minCostConnectPoints(points: int[][]) → int`; Prim, O(n²) |
