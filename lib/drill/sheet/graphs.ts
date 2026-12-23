import type { SheetProblem } from "./types";

export const GRAPHS: SheetProblem[] = [
  {
    slug: "clone-graph",
    title: "Clone Graph",
    difficulty: "medium",
    topic: "Graphs",
    statement:
      "You are given one `node` of a connected, undirected graph. Each node has a `val`, equal to its number starting at 1, and a list of `neighbors`. Build a copy made only of new nodes, wired the same way, and return the copy of the node you were given.",
    constraints: ["0 ≤ number of nodes ≤ 100", "No node links to itself, and no pair is linked twice"],
    examples: [{ input: "node = [[2,4],[1,3],[2,4],[1,3]]", output: "[[2,4],[1,3],[2,4],[1,3]]", explanation: "Four nodes in a square. Row k lists the neighbours of node k." }],
    signature: { kind: "function", name: "cloneGraph", params: [{ name: "node", type: "GraphNode" }], returns: "GraphNode" },
    tests: [
      { args: [[[2, 4], [1, 3], [2, 4], [1, 3]]], expected: [[2, 4], [1, 3], [2, 4], [1, 3]] },
      { args: [[[]]], expected: [[]] },
      { args: [[]], expected: [] },
      { args: [[[2], [1]]], expected: [[2], [1]] },
      { args: [[[2, 3, 4], [1], [1, 4], [1, 3]]], expected: [[2, 3, 4], [1], [1, 4], [1, 3]] },
    ],
    hints: [
      "Following neighbours naively goes round in circles. How do you know you have copied a node already?",
      "Keep a map from each original node to its copy.",
      "Put the copy in the map before you visit its neighbours, so a loop back finds it there.",
    ],
    approach:
      "Search the graph from the given node, with a map from original to copy. The first visit makes the copy and records it; every later visit returns the recorded one, which is what stops loops from running forever.",
    optimalTime: "O(V + E)",
    optimalSpace: "O(V)",
    growth: { size: "nodes (each linked to two others)", time: "n", space: "n", input: (n) => [Array.from({ length: n }, (_, i) => [((i + 1) % n) + 1, ((i + n - 1) % n) + 1])] },
    solutions: {
      javascript: `function cloneGraph(node) {
  if (!node) return null;
  const copies = new Map([[node, new GraphNode(node.val)]]);
  const queue = [node];
  for (const from of queue) {
    for (const to of from.neighbors) {
      if (!copies.has(to)) {
        copies.set(to, new GraphNode(to.val));
        queue.push(to);
      }
      copies.get(from).neighbors.push(copies.get(to));
    }
  }
  return copies.get(node);
}`,
      python: `def clone_graph(node: GraphNode | None) -> GraphNode | None:
    if not node:
        return None
    copies = {node: GraphNode(node.val)}
    queue = [node]
    for source in queue:
        for to in source.neighbors:
            if to not in copies:
                copies[to] = GraphNode(to.val)
                queue.append(to)
            copies[source].neighbors.append(copies[to])
    return copies[node]`,
      java: `class Solution {
    private final Map<GraphNode, GraphNode> copies = new HashMap<>();

    public GraphNode cloneGraph(GraphNode node) {
        if (node == null) return null;
        GraphNode known = copies.get(node);
        if (known != null) return known;
        GraphNode copy = new GraphNode(node.val);
        copies.put(node, copy);
        for (GraphNode to : node.neighbors) copy.neighbors.add(cloneGraph(to));
        return copy;
    }
}`,
      cpp: `class Solution {
    unordered_map<GraphNode*, GraphNode*> copies;

public:
    GraphNode* cloneGraph(GraphNode* node) {
        if (!node) return nullptr;
        auto known = copies.find(node);
        if (known != copies.end()) return known->second;
        GraphNode* copy = new GraphNode(node->val);
        copies[node] = copy;
        for (GraphNode* to : node->neighbors) copy->neighbors.push_back(cloneGraph(to));
        return copy;
    }
};`,
    },
  },
  {
    slug: "find-if-path-exists",
    title: "Find if Path Exists in Graph",
    difficulty: "easy",
    topic: "Graphs",
    statement: "A graph has `n` nodes numbered 0 to `n - 1`, and each pair in `edges` joins two of them in both directions. Return `true` if you can walk from `source` to `destination` along the edges, and `false` otherwise. A node can always reach itself.",
    constraints: ["1 ≤ n ≤ 1000", "0 ≤ edges.length ≤ 2000", "0 ≤ source, destination < n", "No node links to itself, and no pair is listed twice"],
    examples: [
      { input: "n = 3, edges = [[0,1],[1,2]], source = 0, destination = 2", output: "true", explanation: "Go 0, then 1, then 2." },
      { input: "n = 4, edges = [[0,1],[2,3]], source = 0, destination = 3", output: "false", explanation: "The two pairs are not joined to each other." },
    ],
    signature: {
      kind: "function",
      name: "validPath",
      params: [{ name: "n", type: "int" }, { name: "edges", type: "int[][]" }, { name: "source", type: "int" }, { name: "destination", type: "int" }],
      returns: "bool",
    },
    tests: [
      { args: [3, [[0, 1], [1, 2]], 0, 2], expected: true },
      { args: [4, [[0, 1], [2, 3]], 0, 3], expected: false },
      { args: [1, [], 0, 0], expected: true },
      { args: [2, [], 0, 1], expected: false },
      { args: [4, [[3, 2], [2, 1], [1, 0]], 0, 3], expected: true },
      { args: [5, [[0, 1], [1, 2], [2, 0], [3, 4]], 1, 4], expected: false },
      { args: [5, [[0, 1], [0, 2], [3, 4], [2, 3]], 4, 1], expected: true },
      { args: [3, [[0, 1]], 2, 2], expected: true },
    ],
    hints: [
      "Which nodes can you reach in one step from `source`? And in two?",
      "First turn the list of edges into a list of neighbours for each node, in both directions.",
      "Search outwards from `source`, marking each node the first time you see it, and check whether `destination` gets marked.",
    ],
    approach:
      "Build a neighbour list for every node, then search from the source, marking nodes so none is handled twice. Everything reachable ends up marked, so the answer is whether the destination is among them.",
    optimalTime: "O(V + E)",
    optimalSpace: "O(V + E)",
    growth: {
      size: "nodes (joined in one line)",
      time: "n",
      space: "n",
      input: (n) => [n, Array.from({ length: n - 1 }, (_, i) => [i, i + 1]), 0, n - 1],
    },
    solutions: {
      javascript: `function validPath(n, edges, source, destination) {
  const near = Array.from({ length: n }, () => []);
  for (const [a, b] of edges) {
    near[a].push(b);
    near[b].push(a);
  }
  const seen = new Array(n).fill(false);
  seen[source] = true;
  const queue = [source];
  for (const node of queue) {
    for (const next of near[node]) {
      if (!seen[next]) {
        seen[next] = true;
        queue.push(next);
      }
    }
  }
  return seen[destination];
}`,
      python: `def valid_path(n: int, edges: list[list[int]], source: int, destination: int) -> bool:
    near = [[] for _ in range(n)]
    for a, b in edges:
        near[a].append(b)
        near[b].append(a)
    seen = [False] * n
    seen[source] = True
    queue = [source]
    for node in queue:
        for other in near[node]:
            if not seen[other]:
                seen[other] = True
                queue.append(other)
    return seen[destination]`,
      java: `class Solution {
    public boolean validPath(int n, int[][] edges, int source, int destination) {
        List<List<Integer>> near = new ArrayList<>();
        for (int i = 0; i < n; i++) near.add(new ArrayList<>());
        for (int[] e : edges) {
            near.get(e[0]).add(e[1]);
            near.get(e[1]).add(e[0]);
        }
        boolean[] seen = new boolean[n];
        seen[source] = true;
        Deque<Integer> queue = new ArrayDeque<>();
        queue.add(source);
        while (!queue.isEmpty()) {
            for (int next : near.get(queue.poll())) {
                if (!seen[next]) {
                    seen[next] = true;
                    queue.add(next);
                }
            }
        }
        return seen[destination];
    }
}`,
      cpp: `class Solution {
public:
    bool validPath(int n, vector<vector<int>>& edges, int source, int destination) {
        vector<vector<int>> near(n);
        for (auto& e : edges) {
            near[e[0]].push_back(e[1]);
            near[e[1]].push_back(e[0]);
        }
        vector<bool> seen(n, false);
        seen[source] = true;
        vector<int> queue = {source};
        for (int i = 0; i < (int)queue.size(); i++) {
            for (int next : near[queue[i]]) {
                if (!seen[next]) {
                    seen[next] = true;
                    queue.push_back(next);
                }
            }
        }
        return seen[destination];
    }
};`,
    },
  },
  {
    slug: "all-paths-source-target",
    title: "All Paths From Source to Target",
    difficulty: "medium",
    topic: "Graphs",
    statement: "A directed graph with no cycles has `n` nodes numbered 0 to `n - 1`, and `graph[i]` lists the nodes that node `i` points to. Return every path from node 0 to node `n - 1`, each as the list of nodes in the order visited. The paths may be listed in any order; return an empty list when there is none.",
    constraints: ["2 ≤ n ≤ 12", "No node points to itself or lists a target twice", "The graph has no cycles"],
    examples: [{ input: "graph = [[1,2],[3],[3],[]]", output: "[[0,1,3],[0,2,3]]", explanation: "Node 3 can be reached through 1 or through 2." }],
    signature: { kind: "function", name: "allPathsSourceTarget", params: [{ name: "graph", type: "int[][]" }], returns: "int[][]" },
    match: "any-order",
    tests: [
      { args: [[[1], []]], expected: [[0, 1]] },
      { args: [[[1, 2], [2], []]], expected: [[0, 1, 2], [0, 2]] },
      { args: [[[1, 2], [3], [3], []]], expected: [[0, 1, 3], [0, 2, 3]] },
      { args: [[[], []]], expected: [] },
      { args: [[[2], [], [1]]], expected: [[0, 2]] },
      { args: [[[1, 2, 3], [2, 3], [3], []]], expected: [[0, 3], [0, 1, 3], [0, 2, 3], [0, 1, 2, 3]] },
      { args: [[[3, 1], [2], [3], []]], expected: [[0, 3], [0, 1, 2, 3]] },
      { args: [[[1], [], [3], []]], expected: [] },
    ],
    hints: [
      "Since there are no cycles, can a walk ever come back to a node it has left?",
      "Walk depth first from node 0, keeping the path you are on.",
      "When the path ends at `n - 1`, save a copy. After trying a neighbour, take it off the path again.",
    ],
    approach:
      "Depth-first search from node 0, extending one shared path and removing the last node on the way back. Without cycles no visited set is needed, and every time the target is reached the current path is one of the answers.",
    optimalTime: "O(n · 2ⁿ)",
    optimalSpace: "O(n) besides the answer",
    growth: {
      size: "nodes (each points to every later one)",
      time: "2^n",
      space: "2^n",
      sizes: [3, 4, 5, 6, 7, 8, 9, 10],
      input: (n) => [Array.from({ length: n }, (_, i) => Array.from({ length: n - 1 - i }, (_, k) => i + 1 + k))],
    },
    solutions: {
      javascript: `function allPathsSourceTarget(graph) {
  const all = [];
  const path = [0];
  function walk(node) {
    if (node === graph.length - 1) {
      all.push([...path]);
      return;
    }
    for (const next of graph[node]) {
      path.push(next);
      walk(next);
      path.pop();
    }
  }
  walk(0);
  return all;
}`,
      python: `def all_paths_source_target(graph: list[list[int]]) -> list[list[int]]:
    found = []
    path = [0]

    def walk(node: int) -> None:
        if node == len(graph) - 1:
            found.append(path[:])
            return
        for other in graph[node]:
            path.append(other)
            walk(other)
            path.pop()

    walk(0)
    return found`,
      java: `class Solution {
    private final List<List<Integer>> all = new ArrayList<>();
    private final List<Integer> path = new ArrayList<>();

    public List<List<Integer>> allPathsSourceTarget(int[][] graph) {
        path.add(0);
        walk(graph, 0);
        return all;
    }

    private void walk(int[][] graph, int node) {
        if (node == graph.length - 1) {
            all.add(new ArrayList<>(path));
            return;
        }
        for (int next : graph[node]) {
            path.add(next);
            walk(graph, next);
            path.remove(path.size() - 1);
        }
    }
}`,
      cpp: `class Solution {
    vector<vector<int>> all;
    vector<int> path = {0};

    void walk(vector<vector<int>>& graph, int node) {
        if (node == (int)graph.size() - 1) {
            all.push_back(path);
            return;
        }
        for (int next : graph[node]) {
            path.push_back(next);
            walk(graph, next);
            path.pop_back();
        }
    }

public:
    vector<vector<int>> allPathsSourceTarget(vector<vector<int>>& graph) {
        walk(graph, 0);
        return all;
    }
};`,
    },
  },
  {
    slug: "reconstruct-itinerary",
    title: "Reconstruct Itinerary",
    difficulty: "medium",
    topic: "Graphs",
    statement: "Each ticket `[from, to]` is one flight between two airport codes. Starting at `JFK`, return the airports in the order visited by a trip that uses every ticket exactly once. If several trips do that, return the one that comes first alphabetically, comparing airport by airport.",
    constraints: ["1 ≤ tickets.length ≤ 300", "Each code is three capital letters, and from differs from to", "At least one trip from JFK uses every ticket", "The same ticket may appear more than once"],
    examples: [{ input: "tickets = [[\"JFK\",\"LHR\"],[\"JFK\",\"CDG\"],[\"CDG\",\"JFK\"]]", output: "[\"JFK\",\"CDG\",\"JFK\",\"LHR\"]", explanation: "Flying to LHR first would leave the other two tickets unused." }],
    signature: { kind: "function", name: "findItinerary", params: [{ name: "tickets", type: "string[][]" }], returns: "string[]" },
    tests: [
      { args: [[["JFK", "LAX"], ["LAX", "SFO"]]], expected: ["JFK", "LAX", "SFO"] },
      { args: [[["JFK", "SFO"]]], expected: ["JFK", "SFO"] },
      { args: [[["JFK", "LHR"], ["JFK", "CDG"], ["CDG", "JFK"]]], expected: ["JFK", "CDG", "JFK", "LHR"] },
      { args: [[["JFK", "BOM"], ["JFK", "DEL"], ["DEL", "JFK"]]], expected: ["JFK", "DEL", "JFK", "BOM"] },
      { args: [[["JFK", "ATL"], ["ATL", "JFK"], ["JFK", "ATL"]]], expected: ["JFK", "ATL", "JFK", "ATL"] },
      { args: [[["JFK", "SFO"], ["JFK", "ATL"], ["SFO", "ATL"], ["ATL", "JFK"], ["ATL", "SFO"]]], expected: ["JFK", "ATL", "JFK", "SFO", "ATL", "SFO"] },
      { args: [[["SFO", "JFK"], ["JFK", "SFO"]]], expected: ["JFK", "SFO", "JFK"] },
    ],
    hints: [
      "Always taking the smallest next airport can strand you with tickets left. Where must the dead end go in the finished trip?",
      "Use each ticket once, smallest destination first, and only write an airport down when it has no tickets left to leave by.",
      "Keep a stack of airports. Fly from the top while it has tickets; otherwise move it to the answer. The answer comes out backwards.",
    ],
    approach:
      "This is a path that uses every edge once. Follow the smallest unused ticket until stuck, and add an airport to the route only when it has none left, which puts dead ends at the end. Reversing the recorded order gives the trip.",
    optimalTime: "O(E log E)",
    optimalSpace: "O(E)",
    growth: {
      size: "tickets (out and back from JFK)",
      time: "n",
      space: "n",
      input: (n) => {
        const codes = ["ATL", "BOM", "CDG", "DEL", "DXB", "FRA", "HND", "LAX", "LHR", "SFO", "SIN", "SYD"];
        return [Array.from({ length: n }, (_, i) => {
          const code = codes[Math.floor(i / 2) % codes.length];
          return i % 2 === 0 ? ["JFK", code] : [code, "JFK"];
        })];
      },
    },
    solutions: {
      javascript: `function findItinerary(tickets) {
  const flights = new Map();
  const latestFirst = [...tickets].sort((a, b) => (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0));
  for (const [from, to] of latestFirst) {
    if (!flights.has(from)) flights.set(from, []);
    flights.get(from).push(to);
  }
  const stack = ["JFK"];
  const route = [];
  while (stack.length) {
    const left = flights.get(stack[stack.length - 1]);
    if (left && left.length) stack.push(left.pop());
    else route.push(stack.pop());
  }
  return route.reverse();
}`,
      python: `def find_itinerary(tickets: list[list[str]]) -> list[str]:
    flights = {}
    for source, to in sorted(tickets, reverse=True):
        flights.setdefault(source, []).append(to)
    stack = ["JFK"]
    route = []
    while stack:
        if flights.get(stack[-1]):
            stack.append(flights[stack[-1]].pop())
        else:
            route.append(stack.pop())
    return route[::-1]`,
      java: `class Solution {
    public List<String> findItinerary(String[][] tickets) {
        Map<String, PriorityQueue<String>> flights = new HashMap<>();
        for (String[] t : tickets) flights.computeIfAbsent(t[0], k -> new PriorityQueue<>()).add(t[1]);
        Deque<String> stack = new ArrayDeque<>();
        List<String> route = new ArrayList<>();
        stack.push("JFK");
        while (!stack.isEmpty()) {
            PriorityQueue<String> left = flights.get(stack.peek());
            if (left != null && !left.isEmpty()) stack.push(left.poll());
            else route.add(stack.pop());
        }
        Collections.reverse(route);
        return route;
    }
}`,
      cpp: `class Solution {
public:
    vector<string> findItinerary(vector<vector<string>>& tickets) {
        map<string, multiset<string>> flights;
        for (auto& t : tickets) flights[t[0]].insert(t[1]);
        vector<string> stack = {"JFK"};
        vector<string> route;
        while (!stack.empty()) {
            auto& left = flights[stack.back()];
            if (!left.empty()) {
                string next = *left.begin();
                left.erase(left.begin());
                stack.push_back(next);
            } else {
                route.push_back(stack.back());
                stack.pop_back();
            }
        }
        reverse(route.begin(), route.end());
        return route;
    }
};`,
    },
  },
  {
    slug: "cycle-in-undirected-graph",
    title: "Detect Cycle in an Undirected Graph",
    difficulty: "medium",
    topic: "Graphs",
    statement: "A graph has `n` nodes numbered 0 to `n - 1`, and each pair in `edges` joins two of them in both directions. The graph may be in several separate parts. Return `true` if any part holds a cycle, a way round from a node back to itself without reusing an edge, and `false` otherwise.",
    constraints: ["1 ≤ n ≤ 1000", "0 ≤ edges.length ≤ 2000", "No node links to itself, and no pair is listed twice"],
    examples: [
      { input: "n = 3, edges = [[0,1],[1,2],[2,0]]", output: "true", explanation: "The three edges form a triangle." },
      { input: "n = 3, edges = [[0,1],[1,2]]", output: "false", explanation: "" },
    ],
    signature: { kind: "function", name: "hasCycle", params: [{ name: "n", type: "int" }, { name: "edges", type: "int[][]" }], returns: "bool" },
    tests: [
      { args: [3, [[0, 1], [1, 2], [2, 0]]], expected: true },
      { args: [3, [[0, 1], [1, 2]]], expected: false },
      { args: [5, [[0, 1], [2, 3], [3, 4], [4, 2]]], expected: true },
      { args: [1, []], expected: false },
      { args: [4, [[0, 1], [2, 3]]], expected: false },
      { args: [4, [[0, 1], [0, 2], [0, 3]]], expected: false },
      { args: [4, [[0, 1], [1, 2], [2, 3], [3, 0]]], expected: true },
      { args: [6, [[5, 4], [3, 4], [2, 1], [5, 3]]], expected: true },
    ],
    hints: [
      "Add the edges one at a time. When does a new edge close a loop?",
      "It closes a loop exactly when its two ends were already connected.",
      "Keep each node's group with a union-find: if both ends have the same root, stop; otherwise merge the two groups.",
    ],
    approach:
      "Take the edges one by one and keep track of which nodes are connected with a union-find. An edge between two nodes already in one group makes a second route between them, which is a cycle.",
    optimalTime: "O(V + E · α(V))",
    optimalSpace: "O(V)",
    growth: { size: "nodes (joined in one line)", time: "n", space: "n", input: (n) => [n, Array.from({ length: n - 1 }, (_, i) => [i, i + 1])] },
    solutions: {
      javascript: `function hasCycle(n, edges) {
  const parent = Array.from({ length: n }, (_, i) => i);
  function find(x) {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }
  for (const [a, b] of edges) {
    const first = find(a);
    const second = find(b);
    if (first === second) return true;
    parent[first] = second;
  }
  return false;
}`,
      python: `def has_cycle(n: int, edges: list[list[int]]) -> bool:
    parent = list(range(n))

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for a, b in edges:
        first, second = find(a), find(b)
        if first == second:
            return True
        parent[first] = second
    return False`,
      java: `class Solution {
    public boolean hasCycle(int n, int[][] edges) {
        int[] parent = new int[n];
        for (int i = 0; i < n; i++) parent[i] = i;
        for (int[] e : edges) {
            int first = find(parent, e[0]);
            int second = find(parent, e[1]);
            if (first == second) return true;
            parent[first] = second;
        }
        return false;
    }

    private int find(int[] parent, int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];
            x = parent[x];
        }
        return x;
    }
}`,
      cpp: `class Solution {
    int find(vector<int>& parent, int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];
            x = parent[x];
        }
        return x;
    }

public:
    bool hasCycle(int n, vector<vector<int>>& edges) {
        vector<int> parent(n);
        for (int i = 0; i < n; i++) parent[i] = i;
        for (auto& e : edges) {
            int first = find(parent, e[0]);
            int second = find(parent, e[1]);
            if (first == second) return true;
            parent[first] = second;
        }
        return false;
    }
};`,
    },
  },
  {
    slug: "topological-sort",
    title: "Topological Sort",
    difficulty: "medium",
    topic: "Graphs",
    statement: "There are `n` tasks numbered 0 to `n - 1`. Each pair `[a, b]` in `edges` means task `a` must come before task `b`, and the pairs never form a cycle. Return all `n` tasks in an order that respects every pair; any such order is accepted.",
    constraints: ["1 ≤ n ≤ 500", "0 ≤ edges.length ≤ 2000", "The pairs contain no cycle and no repeats"],
    examples: [{ input: "n = 4, edges = [[0,1],[0,2],[1,3],[2,3]]", output: "[0,1,2,3]", explanation: "[0,2,1,3] would be accepted too." }],
    signature: { kind: "function", name: "topologicalSort", params: [{ name: "n", type: "int" }, { name: "edges", type: "int[][]" }], returns: "int[]" },
    match: "topological",
    tests: [
      { args: [2, [[1, 0]]], expected: [1, 0] },
      { args: [3, [[0, 1], [1, 2]]], expected: [0, 1, 2] },
      { args: [4, [[0, 1], [0, 2], [1, 3], [2, 3]]], expected: [0, 1, 2, 3] },
      { args: [1, []], expected: [0] },
      { args: [3, []], expected: [0, 1, 2] },
      { args: [4, [[3, 2], [2, 1], [1, 0]]], expected: [3, 2, 1, 0] },
      { args: [6, [[5, 2], [5, 0], [4, 0], [4, 1], [2, 3], [3, 1]]], expected: [4, 5, 0, 2, 3, 1] },
    ],
    hints: [
      "Which task could safely be placed last?",
      "Search depth first. A task is finished only after everything that must follow it is finished.",
      "Record each task when its search finishes, then reverse the record.",
    ],
    approach:
      "Run a depth-first search from every unvisited task and record a task after all the tasks that follow it have been recorded. Each task therefore appears after its successors, and reversing the list puts every pair the right way round.",
    optimalTime: "O(V + E)",
    optimalSpace: "O(V + E)",
    growth: { size: "tasks (in one chain)", time: "n", space: "n", input: (n) => [n, Array.from({ length: n - 1 }, (_, i) => [i, i + 1])] },
    solutions: {
      javascript: `function topologicalSort(n, edges) {
  const after = Array.from({ length: n }, () => []);
  for (const [a, b] of edges) after[a].push(b);
  const seen = new Array(n).fill(false);
  const order = [];
  function visit(task) {
    seen[task] = true;
    for (const next of after[task]) if (!seen[next]) visit(next);
    order.push(task);
  }
  for (let task = 0; task < n; task++) if (!seen[task]) visit(task);
  return order.reverse();
}`,
      python: `def topological_sort(n: int, edges: list[list[int]]) -> list[int]:
    after = [[] for _ in range(n)]
    for a, b in edges:
        after[a].append(b)
    seen = [False] * n
    order = []

    def visit(task: int) -> None:
        seen[task] = True
        for other in after[task]:
            if not seen[other]:
                visit(other)
        order.append(task)

    for task in range(n):
        if not seen[task]:
            visit(task)
    return order[::-1]`,
      java: `class Solution {
    private final List<List<Integer>> after = new ArrayList<>();
    private boolean[] seen;
    private int[] order;
    private int slot;

    public int[] topologicalSort(int n, int[][] edges) {
        for (int i = 0; i < n; i++) after.add(new ArrayList<>());
        for (int[] e : edges) after.get(e[0]).add(e[1]);
        seen = new boolean[n];
        order = new int[n];
        slot = n - 1;
        for (int task = 0; task < n; task++) if (!seen[task]) visit(task);
        return order;
    }

    private void visit(int task) {
        seen[task] = true;
        for (int next : after.get(task)) if (!seen[next]) visit(next);
        order[slot--] = task;
    }
}`,
      cpp: `class Solution {
    vector<vector<int>> after;
    vector<bool> seen;
    vector<int> order;

    void visit(int task) {
        seen[task] = true;
        for (int next : after[task]) if (!seen[next]) visit(next);
        order.push_back(task);
    }

public:
    vector<int> topologicalSort(int n, vector<vector<int>>& edges) {
        after.assign(n, {});
        seen.assign(n, false);
        for (auto& e : edges) after[e[0]].push_back(e[1]);
        for (int task = 0; task < n; task++) if (!seen[task]) visit(task);
        reverse(order.begin(), order.end());
        return order;
    }
};`,
    },
  },
  {
    slug: "make-network-connected",
    title: "Number of Operations to Make Network Connected",
    difficulty: "medium",
    topic: "Graphs",
    statement: "There are `n` computers numbered 0 to `n - 1`, and each pair in `connections` is a cable joining two of them. One operation unplugs a cable and uses it to join any two other computers. Return the fewest operations that leave every computer able to reach every other, or -1 if it cannot be done.",
    constraints: ["1 ≤ n ≤ 1000", "0 ≤ connections.length ≤ 2000", "No cable joins a computer to itself, and no pair has two cables"],
    examples: [{ input: "n = 4, connections = [[0,1],[0,2],[1,2]]", output: "1", explanation: "One of the three cables in the triangle is spare and can reach computer 3." }],
    signature: { kind: "function", name: "makeConnected", params: [{ name: "n", type: "int" }, { name: "connections", type: "int[][]" }], returns: "int" },
    tests: [
      { args: [4, [[0, 1], [0, 2], [1, 2]]], expected: 1 },
      { args: [6, [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3]]], expected: 2 },
      { args: [6, [[0, 1], [0, 2], [0, 3], [1, 2]]], expected: -1 },
      { args: [1, []], expected: 0 },
      { args: [2, []], expected: -1 },
      { args: [3, [[0, 1], [1, 2]]], expected: 0 },
      { args: [5, [[0, 1], [1, 2], [0, 2], [3, 4]]], expected: 1 },
      { args: [4, [[2, 3], [1, 2], [1, 3]]], expected: 1 },
    ],
    hints: [
      "What is the smallest number of cables that can connect `n` computers at all?",
      "With at least `n - 1` cables there are always enough spares. What then decides the number of moves?",
      "Count the separate groups with a union-find. Each move can merge two of them.",
    ],
    approach:
      "Fewer than n − 1 cables can never connect everything. Otherwise every extra group has a spare cable waiting somewhere, so the answer is the number of groups minus one, counted with a union-find.",
    optimalTime: "O(V + E · α(V))",
    optimalSpace: "O(V)",
    growth: { size: "computers (cabled in one line)", time: "n", space: "n", input: (n) => [n, Array.from({ length: n - 1 }, (_, i) => [i, i + 1])] },
    solutions: {
      javascript: `function makeConnected(n, connections) {
  if (connections.length < n - 1) return -1;
  const parent = Array.from({ length: n }, (_, i) => i);
  function find(x) {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }
  let groups = n;
  for (const [a, b] of connections) {
    const first = find(a);
    const second = find(b);
    if (first !== second) {
      parent[first] = second;
      groups--;
    }
  }
  return groups - 1;
}`,
      python: `def make_connected(n: int, connections: list[list[int]]) -> int:
    if len(connections) < n - 1:
        return -1
    parent = list(range(n))

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    groups = n
    for a, b in connections:
        first, second = find(a), find(b)
        if first != second:
            parent[first] = second
            groups -= 1
    return groups - 1`,
      java: `class Solution {
    public int makeConnected(int n, int[][] connections) {
        if (connections.length < n - 1) return -1;
        int[] parent = new int[n];
        for (int i = 0; i < n; i++) parent[i] = i;
        int groups = n;
        for (int[] c : connections) {
            int first = find(parent, c[0]);
            int second = find(parent, c[1]);
            if (first != second) {
                parent[first] = second;
                groups--;
            }
        }
        return groups - 1;
    }

    private int find(int[] parent, int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];
            x = parent[x];
        }
        return x;
    }
}`,
      cpp: `class Solution {
    int find(vector<int>& parent, int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];
            x = parent[x];
        }
        return x;
    }

public:
    int makeConnected(int n, vector<vector<int>>& connections) {
        if ((int)connections.size() < n - 1) return -1;
        vector<int> parent(n);
        for (int i = 0; i < n; i++) parent[i] = i;
        int groups = n;
        for (auto& c : connections) {
            int first = find(parent, c[0]);
            int second = find(parent, c[1]);
            if (first != second) {
                parent[first] = second;
                groups--;
            }
        }
        return groups - 1;
    }
};`,
    },
  },
  {
    slug: "cheapest-flights",
    title: "Cheapest Flights Within K Stops",
    difficulty: "medium",
    topic: "Graphs",
    statement: "There are `n` cities numbered 0 to `n - 1`, and each entry `[from, to, price]` in `flights` is a one-way flight. Return the lowest total price of a trip from `src` to `dst` with at most `k` stops in between, or -1 if there is no such trip.",
    constraints: ["2 ≤ n ≤ 100", "0 ≤ flights.length ≤ 1000", "1 ≤ price ≤ 10⁴", "0 ≤ k < n", "src differs from dst", "No two flights share the same from and to"],
    examples: [{ input: "n = 3, flights = [[0,1,100],[1,2,100],[0,2,500]], src = 0, dst = 2, k = 1", output: "200", explanation: "Stopping once in city 1 is cheaper than the direct flight." }],
    signature: {
      kind: "function",
      name: "findCheapestPrice",
      params: [{ name: "n", type: "int" }, { name: "flights", type: "int[][]" }, { name: "src", type: "int" }, { name: "dst", type: "int" }, { name: "k", type: "int" }],
      returns: "int",
    },
    tests: [
      { args: [3, [[0, 1, 100], [1, 2, 100], [0, 2, 500]], 0, 2, 1], expected: 200 },
      { args: [3, [[0, 1, 100], [1, 2, 100], [0, 2, 500]], 0, 2, 0], expected: 500 },
      { args: [2, [[0, 1, 50]], 1, 0, 1], expected: -1 },
      { args: [4, [[0, 1, 100], [1, 2, 100], [2, 0, 100], [1, 3, 600], [2, 3, 200]], 0, 3, 1], expected: 700 },
      { args: [4, [[0, 1, 100], [1, 2, 100], [2, 0, 100], [1, 3, 600], [2, 3, 200]], 0, 3, 2], expected: 400 },
      { args: [3, [[0, 1, 1], [1, 2, 1]], 0, 2, 0], expected: -1 },
      { args: [5, [[0, 1, 5], [1, 4, 5], [0, 2, 1], [2, 3, 1], [3, 4, 1]], 0, 4, 1], expected: 10 },
      { args: [5, [[0, 1, 5], [1, 4, 5], [0, 2, 1], [2, 3, 1], [3, 4, 1]], 0, 4, 2], expected: 3 },
    ],
    hints: [
      "At most `k` stops means at most how many flights?",
      "Find the cheapest price to every city using one flight, then two, and so on.",
      "Each round, build new prices from the previous round's prices only, so a round adds no more than one flight.",
    ],
    approach:
      "Relax every flight k + 1 times, one round per flight allowed. Reading from the last round and writing into a copy keeps a round from chaining two flights together, so after k + 1 rounds the price at the destination respects the limit.",
    optimalTime: "O(k · E)",
    optimalSpace: "O(n)",
    growth: {
      size: "cities (a chain of flights, k = n - 2)",
      time: "n^2",
      space: "n",
      input: (n) => [n, Array.from({ length: n - 1 }, (_, i) => [i, i + 1, 1]), 0, n - 1, n - 2],
    },
    solutions: {
      javascript: `function findCheapestPrice(n, flights, src, dst, k) {
  let best = new Array(n).fill(Infinity);
  best[src] = 0;
  for (let round = 0; round <= k; round++) {
    const next = [...best];
    for (const [from, to, price] of flights) {
      if (best[from] + price < next[to]) next[to] = best[from] + price;
    }
    best = next;
  }
  return best[dst] === Infinity ? -1 : best[dst];
}`,
      python: `def find_cheapest_price(n: int, flights: list[list[int]], src: int, dst: int, k: int) -> int:
    best = [float("inf")] * n
    best[src] = 0
    for _ in range(k + 1):
        updated = best[:]
        for source, to, price in flights:
            if best[source] + price < updated[to]:
                updated[to] = best[source] + price
        best = updated
    return -1 if best[dst] == float("inf") else best[dst]`,
      java: `class Solution {
    public int findCheapestPrice(int n, int[][] flights, int src, int dst, int k) {
        int[] best = new int[n];
        Arrays.fill(best, Integer.MAX_VALUE);
        best[src] = 0;
        for (int round = 0; round <= k; round++) {
            int[] next = best.clone();
            for (int[] f : flights) {
                if (best[f[0]] != Integer.MAX_VALUE) next[f[1]] = Math.min(next[f[1]], best[f[0]] + f[2]);
            }
            best = next;
        }
        return best[dst] == Integer.MAX_VALUE ? -1 : best[dst];
    }
}`,
      cpp: `class Solution {
public:
    int findCheapestPrice(int n, vector<vector<int>>& flights, int src, int dst, int k) {
        vector<int> best(n, INT_MAX);
        best[src] = 0;
        for (int round = 0; round <= k; round++) {
            vector<int> next = best;
            for (auto& f : flights) {
                if (best[f[0]] != INT_MAX) next[f[1]] = min(next[f[1]], best[f[0]] + f[2]);
            }
            best = next;
        }
        return best[dst] == INT_MAX ? -1 : best[dst];
    }
};`,
    },
  },
  {
    slug: "ways-to-arrive",
    title: "Number of Ways to Arrive at Destination",
    difficulty: "medium",
    topic: "Graphs",
    statement: "A city has `n` junctions numbered 0 to `n - 1`, and each `[u, v, time]` in `roads` is a two-way road taking `time` minutes. Return how many different routes from junction 0 to junction `n - 1` take the shortest possible time, modulo 1000000007.",
    constraints: ["1 ≤ n ≤ 200", "1 ≤ time ≤ 10⁶", "Every junction can be reached from every other", "No road joins a junction to itself, and no pair has two roads"],
    examples: [{ input: "n = 3, roads = [[0,1,1],[1,2,1],[0,2,2]]", output: "2", explanation: "The direct road and the route through junction 1 both take 2 minutes." }],
    signature: { kind: "function", name: "countPaths", params: [{ name: "n", type: "int" }, { name: "roads", type: "int[][]" }], returns: "int" },
    tests: [
      { args: [3, [[0, 1, 1], [1, 2, 1], [0, 2, 2]]], expected: 2 },
      { args: [2, [[0, 1, 5]]], expected: 1 },
      { args: [4, [[0, 1, 1], [0, 2, 1], [1, 3, 1], [2, 3, 1]]], expected: 2 },
      { args: [1, []], expected: 1 },
      { args: [3, [[0, 1, 1], [1, 2, 1], [0, 2, 5]]], expected: 1 },
      { args: [4, [[0, 1, 1], [0, 2, 1], [1, 3, 1], [2, 3, 1], [0, 3, 2]]], expected: 3 },
      { args: [5, [[0, 1, 1], [0, 2, 1], [1, 3, 1], [2, 3, 1], [3, 4, 7]]], expected: 2 },
      { args: [7, [[0, 1, 1], [0, 2, 1], [1, 3, 1], [2, 3, 1], [3, 4, 1], [3, 5, 1], [4, 6, 1], [5, 6, 1]]], expected: 4 },
    ],
    hints: [
      "Finding the shortest time is a known problem. What extra number could you carry along with each distance?",
      "For each junction keep the best time and the number of routes that achieve it.",
      "In Dijkstra's method, a strictly better time replaces the count with the sender's count; an equal time adds the sender's count.",
    ],
    approach:
      "Run Dijkstra's method from junction 0, keeping a route count beside each distance. A junction is settled only after every shortest way into it has been added, so its count is final when it passes it on. With at most 200 junctions, picking the nearest one by a simple scan is fast enough.",
    optimalTime: "O(n² + E), or O(E log n) with a heap",
    optimalSpace: "O(n + E)",
    growth: {
      size: "junctions (roads in one line)",
      time: "n^2",
      space: "n",
      input: (n) => [n, Array.from({ length: n - 1 }, (_, i) => [i, i + 1, 1])],
    },
    solutions: {
      javascript: `function countPaths(n, roads) {
  const near = Array.from({ length: n }, () => []);
  for (const [u, v, time] of roads) {
    near[u].push([v, time]);
    near[v].push([u, time]);
  }
  const best = new Array(n).fill(Infinity);
  const ways = new Array(n).fill(0);
  const done = new Array(n).fill(false);
  best[0] = 0;
  ways[0] = 1;
  for (let step = 0; step < n; step++) {
    let at = -1;
    for (let i = 0; i < n; i++) {
      if (!done[i] && (at === -1 || best[i] < best[at])) at = i;
    }
    done[at] = true;
    for (const [to, time] of near[at]) {
      const total = best[at] + time;
      if (total < best[to]) {
        best[to] = total;
        ways[to] = ways[at];
      } else if (total === best[to]) {
        ways[to] = (ways[to] + ways[at]) % 1000000007;
      }
    }
  }
  return ways[n - 1];
}`,
      python: `def count_paths(n: int, roads: list[list[int]]) -> int:
    near = [[] for _ in range(n)]
    for u, v, time in roads:
        near[u].append((v, time))
        near[v].append((u, time))
    best = [float("inf")] * n
    ways = [0] * n
    done = [False] * n
    best[0], ways[0] = 0, 1
    for _ in range(n):
        at = -1
        for i in range(n):
            if not done[i] and (at == -1 or best[i] < best[at]):
                at = i
        done[at] = True
        for to, time in near[at]:
            total = best[at] + time
            if total < best[to]:
                best[to] = total
                ways[to] = ways[at]
            elif total == best[to]:
                ways[to] = (ways[to] + ways[at]) % 1000000007
    return ways[n - 1]`,
      java: `class Solution {
    public int countPaths(int n, int[][] roads) {
        List<List<int[]>> near = new ArrayList<>();
        for (int i = 0; i < n; i++) near.add(new ArrayList<>());
        for (int[] r : roads) {
            near.get(r[0]).add(new int[] {r[1], r[2]});
            near.get(r[1]).add(new int[] {r[0], r[2]});
        }
        int[] best = new int[n];
        int[] ways = new int[n];
        boolean[] done = new boolean[n];
        Arrays.fill(best, Integer.MAX_VALUE);
        best[0] = 0;
        ways[0] = 1;
        for (int step = 0; step < n; step++) {
            int at = -1;
            for (int i = 0; i < n; i++) {
                if (!done[i] && (at == -1 || best[i] < best[at])) at = i;
            }
            done[at] = true;
            for (int[] road : near.get(at)) {
                int to = road[0];
                int total = best[at] + road[1];
                if (total < best[to]) {
                    best[to] = total;
                    ways[to] = ways[at];
                } else if (total == best[to]) {
                    ways[to] = (ways[to] + ways[at]) % 1000000007;
                }
            }
        }
        return ways[n - 1];
    }
}`,
      cpp: `class Solution {
public:
    int countPaths(int n, vector<vector<int>>& roads) {
        vector<vector<pair<int, int>>> near(n);
        for (auto& r : roads) {
            near[r[0]].push_back({r[1], r[2]});
            near[r[1]].push_back({r[0], r[2]});
        }
        vector<int> best(n, INT_MAX), ways(n, 0);
        vector<bool> done(n, false);
        best[0] = 0;
        ways[0] = 1;
        for (int step = 0; step < n; step++) {
            int at = -1;
            for (int i = 0; i < n; i++) {
                if (!done[i] && (at == -1 || best[i] < best[at])) at = i;
            }
            done[at] = true;
            for (auto& road : near[at]) {
                int to = road.first;
                int total = best[at] + road.second;
                if (total < best[to]) {
                    best[to] = total;
                    ways[to] = ways[at];
                } else if (total == best[to]) {
                    ways[to] = (ways[to] + ways[at]) % 1000000007;
                }
            }
        }
        return ways[n - 1];
    }
};`,
    },
  },
  {
    slug: "connect-all-points",
    title: "Min Cost to Connect All Points",
    difficulty: "medium",
    topic: "Graphs",
    statement: "Each entry of `points` is a point `[x, y]` on a grid. Joining two points costs the distance across plus the distance up or down between them. Return the lowest total cost of joins that leaves every point connected to every other, directly or through others.",
    constraints: ["1 ≤ points.length ≤ 500", "-10⁵ ≤ x, y ≤ 10⁵", "All points are different"],
    examples: [{ input: "points = [[0,0],[1,1],[3,0]]", output: "5", explanation: "Join the first two for 2, then the third to either of them for 3." }],
    signature: { kind: "function", name: "minCostConnectPoints", params: [{ name: "points", type: "int[][]" }], returns: "int" },
    tests: [
      { args: [[[0, 0], [1, 1], [3, 0]]], expected: 5 },
      { args: [[[0, 0], [0, 5]]], expected: 5 },
      { args: [[[0, 0], [2, 2], [3, 10], [5, 2], [7, 0]]], expected: 20 },
      { args: [[[4, 4]]], expected: 0 },
      { args: [[[-2, -2], [2, 2]]], expected: 8 },
      { args: [[[0, 0], [1, 0], [2, 0], [3, 0]]], expected: 3 },
      { args: [[[0, 0], [0, 2], [2, 0], [2, 2]]], expected: 6 },
      { args: [[[3, 12], [-2, 5], [-4, 1]]], expected: 18 },
    ],
    hints: [
      "You are looking for the cheapest tree that touches every point.",
      "Grow the tree one point at a time, always adding the point that is cheapest to attach.",
      "Keep, for every point outside the tree, its cheapest join to the tree, and update those after each addition.",
    ],
    approach:
      "Prim's method: start with one point and repeatedly add the outside point with the cheapest join to the tree. After adding it, only its distances can lower the others' best joins, so each round is one pass over the points.",
    optimalTime: "O(n²)",
    optimalSpace: "O(n)",
    growth: {
      size: "points",
      time: "n^2",
      space: "n",
      input: (n, rand) => [Array.from({ length: n }, (_, i) => [i, Math.floor(rand() * 1000)])],
    },
    solutions: {
      javascript: `function minCostConnectPoints(points) {
  const n = points.length;
  const cost = new Array(n).fill(Infinity);
  const joined = new Array(n).fill(false);
  cost[0] = 0;
  let total = 0;
  for (let step = 0; step < n; step++) {
    let at = -1;
    for (let i = 0; i < n; i++) {
      if (!joined[i] && (at === -1 || cost[i] < cost[at])) at = i;
    }
    joined[at] = true;
    total += cost[at];
    for (let i = 0; i < n; i++) {
      const d = Math.abs(points[i][0] - points[at][0]) + Math.abs(points[i][1] - points[at][1]);
      if (!joined[i] && d < cost[i]) cost[i] = d;
    }
  }
  return total;
}`,
      python: `def min_cost_connect_points(points: list[list[int]]) -> int:
    n = len(points)
    cost = [float("inf")] * n
    joined = [False] * n
    cost[0] = 0
    total = 0
    for _ in range(n):
        at = -1
        for i in range(n):
            if not joined[i] and (at == -1 or cost[i] < cost[at]):
                at = i
        joined[at] = True
        total += cost[at]
        x, y = points[at]
        for i in range(n):
            d = abs(points[i][0] - x) + abs(points[i][1] - y)
            if not joined[i] and d < cost[i]:
                cost[i] = d
    return total`,
      java: `class Solution {
    public int minCostConnectPoints(int[][] points) {
        int n = points.length;
        int[] cost = new int[n];
        boolean[] joined = new boolean[n];
        Arrays.fill(cost, Integer.MAX_VALUE);
        cost[0] = 0;
        int total = 0;
        for (int step = 0; step < n; step++) {
            int at = -1;
            for (int i = 0; i < n; i++) {
                if (!joined[i] && (at == -1 || cost[i] < cost[at])) at = i;
            }
            joined[at] = true;
            total += cost[at];
            for (int i = 0; i < n; i++) {
                int d = Math.abs(points[i][0] - points[at][0]) + Math.abs(points[i][1] - points[at][1]);
                if (!joined[i] && d < cost[i]) cost[i] = d;
            }
        }
        return total;
    }
}`,
      cpp: `class Solution {
public:
    int minCostConnectPoints(vector<vector<int>>& points) {
        int n = (int)points.size();
        vector<int> cost(n, INT_MAX);
        vector<bool> joined(n, false);
        cost[0] = 0;
        int total = 0;
        for (int step = 0; step < n; step++) {
            int at = -1;
            for (int i = 0; i < n; i++) {
                if (!joined[i] && (at == -1 || cost[i] < cost[at])) at = i;
            }
            joined[at] = true;
            total += cost[at];
            for (int i = 0; i < n; i++) {
                int d = abs(points[i][0] - points[at][0]) + abs(points[i][1] - points[at][1]);
                if (!joined[i] && d < cost[i]) cost[i] = d;
            }
        }
        return total;
    }
};`,
    },
  },
];
