import { javaType, nodeTypesOf, type ProblemParam, type ProblemSignature, type ProblemValueType, type ResultFrom } from "@/lib/domain/problem-signature";

/**
 * F36 — a whole Java program around one answer.
 *
 * The answer keeps its own file, so a compile error points at the member's own
 * line: our imports go in front of their first line, not above it. `Main`
 * reads the cases on stdin and prints one marked line per event (see
 * `protocol.ts`). Only classes TeaVM's library has are used.
 */
export const JAVA_IMPORTS = "import java.util.*; import java.util.function.*; import java.util.stream.*; ";

const NODES: Record<string, string> = {
  ListNode: "public class ListNode { public int val; public ListNode next; public ListNode() {} public ListNode(int val) { this.val = val; } public ListNode(int val, ListNode next) { this.val = val; this.next = next; } }",
  TreeNode: "public class TreeNode { public int val; public TreeNode left, right; public TreeNode() {} public TreeNode(int val) { this.val = val; } public TreeNode(int val, TreeNode left, TreeNode right) { this.val = val; this.left = left; this.right = right; } }",
  NextNode: "public class NextNode { public int val; public NextNode left, right, next; public NextNode() {} public NextNode(int val) { this.val = val; } public NextNode(int val, NextNode left, NextNode right, NextNode next) { this.val = val; this.left = left; this.right = right; this.next = next; } }",
  GraphNode: "import java.util.*; public class GraphNode { public int val; public List<GraphNode> neighbors = new ArrayList<>(); public GraphNode() {} public GraphNode(int val) { this.val = val; } public GraphNode(int val, List<GraphNode> neighbors) { this.val = val; this.neighbors = neighbors; } }",
};

const NODE_HELPERS: Record<string, string> = {
  ListNode: String.raw`
  static List<ListNode> first;
  @SuppressWarnings("unchecked")
  static ListNode toListNode(Object o) {
    if (o == null) return null;
    Map<String, Object> more = o instanceof Map ? (Map<String, Object>) o : new HashMap<>();
    List<Object> values = o instanceof Map ? (List<Object>) more.get("values") : (List<Object>) o;
    List<ListNode> nodes = new ArrayList<>();
    for (Object v : values) nodes.add(new ListNode(toInt(v)));
    for (int i = 0; i + 1 < nodes.size(); i++) nodes.get(i).next = nodes.get(i + 1);
    ListNode head = nodes.isEmpty() ? null : nodes.get(0);
    ListNode last = nodes.isEmpty() ? null : nodes.get(nodes.size() - 1);
    if (more.containsKey("cycle")) last.next = nodes.get(toInt(more.get("cycle")));
    if (more.containsKey("joins")) {
      int k = toInt(more.get("joins"));
      ListNode tail = first != null && k < first.size() ? first.get(k) : null;
      if (last != null) last.next = tail; else head = tail;
    } else if (first == null) first = nodes;
    return head;
  }
  static Object read(ListNode n) {
    List<Object> out = new ArrayList<>();
    for (; n != null; n = n.next) { if (out.size() >= LIMIT) return "This list never ends: a node points back"; out.add(n.val); }
    return out;
  }`,
  TreeNode: String.raw`
  static TreeNode toTreeNode(Object o) {
    List<?> v = (List<?>) o;
    if (v == null || v.isEmpty()) return null;
    TreeNode root = new TreeNode(toInt(v.get(0)));
    List<TreeNode> queue = new ArrayList<>(); queue.add(root);
    for (int i = 1, at = 0; i < v.size(); at++) {
      TreeNode p = queue.get(at);
      if (v.get(i) != null) { p.left = new TreeNode(toInt(v.get(i))); queue.add(p.left); }
      i++;
      if (i < v.size() && v.get(i) != null) { p.right = new TreeNode(toInt(v.get(i))); queue.add(p.right); }
      i++;
    }
    return root;
  }
  static Object read(TreeNode root) {
    List<Object> out = new ArrayList<>(); List<TreeNode> queue = new ArrayList<>(); queue.add(root);
    for (int i = 0; i < queue.size(); i++) {
      if (queue.size() > LIMIT) return "This tree never ends: a node points back";
      TreeNode n = queue.get(i);
      out.add(n == null ? null : (Object) n.val);
      if (n != null) { queue.add(n.left); queue.add(n.right); }
    }
    while (!out.isEmpty() && out.get(out.size() - 1) == null) out.remove(out.size() - 1);
    return out;
  }`,
  NextNode: String.raw`
  static NextNode toNextNode(Object o) {
    List<?> v = (List<?>) o;
    if (v == null || v.isEmpty()) return null;
    NextNode root = new NextNode(toInt(v.get(0)));
    List<NextNode> queue = new ArrayList<>(); queue.add(root);
    for (int i = 1, at = 0; i < v.size(); at++) {
      NextNode p = queue.get(at);
      if (v.get(i) != null) { p.left = new NextNode(toInt(v.get(i))); queue.add(p.left); }
      i++;
      if (i < v.size() && v.get(i) != null) { p.right = new NextNode(toInt(v.get(i))); queue.add(p.right); }
      i++;
    }
    return root;
  }
  static Object read(NextNode v) {
    List<Object> levels = new ArrayList<>();
    while (v != null && levels.size() < 100) {
      List<Object> row = new ArrayList<>(); NextNode below = null;
      for (NextNode n = v; n != null && row.size() < LIMIT; n = n.next) { row.add(n.val); if (below == null) below = n.left != null ? n.left : n.right; }
      levels.add(row); v = below;
    }
    return levels;
  }`,
  GraphNode: String.raw`
  static List<GraphNode> before;
  static List<GraphNode> reach(GraphNode from) {
    List<GraphNode> found = new ArrayList<>(); if (from != null) found.add(from);
    Set<GraphNode> seen = new HashSet<>(found);
    for (int i = 0; i < found.size(); i++) for (GraphNode m : found.get(i).neighbors) if (seen.add(m)) found.add(m);
    return found;
  }
  static GraphNode toGraphNode(Object o) {
    List<?> v = (List<?>) o; List<GraphNode> nodes = new ArrayList<>();
    for (int i = 0; i < v.size(); i++) nodes.add(new GraphNode(i + 1));
    for (int i = 0; i < v.size(); i++) for (Object k : (List<?>) v.get(i)) nodes.get(i).neighbors.add(nodes.get(toInt(k) - 1));
    before = reach(nodes.isEmpty() ? null : nodes.get(0));
    return nodes.isEmpty() ? null : nodes.get(0);
  }
  static Object read(GraphNode v) {
    if (v == null) return new ArrayList<>();
    List<GraphNode> nodes = reach(v);
    for (GraphNode n : nodes) if (before.contains(n)) return "This returns nodes of the original graph, not a copy";
    nodes.sort((a, b) -> a.val - b.val);
    List<Object> out = new ArrayList<>();
    for (GraphNode n : nodes) { List<Object> row = new ArrayList<>(); for (GraphNode m : n.neighbors) row.add(m.val); out.add(row); }
    return out;
  }`,
};

const MAIN = String.raw`
  static final int LIMIT = 20000;
  static String src; static int at;
  static void skip() { while (at < src.length() && src.charAt(at) <= ' ') at++; }
  static Object parse() {
    skip();
    char c = src.charAt(at);
    if (c == '[') {
      List<Object> out = new ArrayList<>(); at++; skip();
      if (src.charAt(at) == ']') { at++; return out; }
      while (true) { out.add(parse()); skip(); if (src.charAt(at++) == ']') return out; }
    }
    if (c == '{') {
      Map<String, Object> out = new HashMap<>(); at++; skip();
      if (src.charAt(at) == '}') { at++; return out; }
      while (true) { skip(); String k = (String) parse(); skip(); at++; out.put(k, parse()); skip(); if (src.charAt(at++) == '}') return out; }
    }
    if (c == '"') {
      StringBuilder b = new StringBuilder(); at++;
      while (src.charAt(at) != '"') {
        char d = src.charAt(at++);
        if (d != '\\') { b.append(d); continue; }
        d = src.charAt(at++);
        if (d == 'n') b.append('\n'); else if (d == 't') b.append('\t'); else if (d == 'r') b.append('\r'); else if (d == 'b') b.append('\b'); else if (d == 'f') b.append('\f');
        else if (d == 'u') { b.append((char) Integer.parseInt(src.substring(at, at + 4), 16)); at += 4; }
        else b.append(d);
      }
      at++; return b.toString();
    }
    if (c == 't') { at += 4; return Boolean.TRUE; }
    if (c == 'f') { at += 5; return Boolean.FALSE; }
    if (c == 'n') { at += 4; return null; }
    int from = at; boolean real = false;
    while (at < src.length() && "+-.eE0123456789".indexOf(src.charAt(at)) >= 0) { char d = src.charAt(at++); if (d == '.' || d == 'e' || d == 'E') real = true; }
    String num = src.substring(from, at);
    if (real) return Double.parseDouble(num);
    return Long.parseLong(num);
  }
  /** What the visualiser asked for. Nothing else sets it. */
  static Object mode;
  static int toInt(Object o) { return (int) ((Number) o).longValue(); }
  static double toDouble(Object o) { return ((Number) o).doubleValue(); }
  static boolean toBoolean(Object o) { return (Boolean) o; }
  static String toStr(Object o) { return (String) o; }
  static char toChar(Object o) { return ((String) o).charAt(0); }
  static int[] toInts(Object o) { List<?> v = (List<?>) o; int[] r = new int[v.size()]; for (int i = 0; i < r.length; i++) r[i] = toInt(v.get(i)); return r; }
  static char[] toChars(Object o) { List<?> v = (List<?>) o; char[] r = new char[v.size()]; for (int i = 0; i < r.length; i++) r[i] = toChar(v.get(i)); return r; }
  static String[] toStrs(Object o) { List<?> v = (List<?>) o; String[] r = new String[v.size()]; for (int i = 0; i < r.length; i++) r[i] = toStr(v.get(i)); return r; }
  static int[][] toInts2(Object o) { List<?> v = (List<?>) o; int[][] r = new int[v.size()][]; for (int i = 0; i < r.length; i++) r[i] = toInts(v.get(i)); return r; }
  static char[][] toChars2(Object o) { List<?> v = (List<?>) o; char[][] r = new char[v.size()][]; for (int i = 0; i < r.length; i++) r[i] = toChars(v.get(i)); return r; }
  static String[][] toStrs2(Object o) { List<?> v = (List<?>) o; String[][] r = new String[v.size()][]; for (int i = 0; i < r.length; i++) r[i] = toStrs(v.get(i)); return r; }
  static void text(StringBuilder b, String s) {
    b.append('"');
    for (int i = 0; i < s.length(); i++) {
      char c = s.charAt(i);
      if (c == '"' || c == '\\') b.append('\\').append(c);
      else if (c < ' ') { String h = Integer.toHexString(c); b.append(h.length() == 1 ? "\\u000" : "\\u00").append(h); }
      else b.append(c);
    }
    b.append('"');
  }
  static void show(StringBuilder b, Object o) {
    if (o == null) b.append("null");
    else if (o instanceof String) text(b, (String) o);
    else if (o instanceof Character) text(b, String.valueOf((char) (Character) o));
    else if (o instanceof Double || o instanceof Float) { double d = ((Number) o).doubleValue(); if (Double.isNaN(d) || Double.isInfinite(d)) text(b, String.valueOf(d)); else b.append(d); }
    else if (o instanceof int[]) { int[] v = (int[]) o; b.append('['); for (int i = 0; i < v.length; i++) { if (i > 0) b.append(','); b.append(v[i]); } b.append(']'); }
    else if (o instanceof long[]) { long[] v = (long[]) o; b.append('['); for (int i = 0; i < v.length; i++) { if (i > 0) b.append(','); b.append(v[i]); } b.append(']'); }
    else if (o instanceof boolean[]) { boolean[] v = (boolean[]) o; b.append('['); for (int i = 0; i < v.length; i++) { if (i > 0) b.append(','); b.append(v[i]); } b.append(']'); }
    else if (o instanceof char[]) { char[] v = (char[]) o; b.append('['); for (int i = 0; i < v.length; i++) { if (i > 0) b.append(','); text(b, String.valueOf(v[i])); } b.append(']'); }
    else if (o instanceof Object[]) { Object[] v = (Object[]) o; b.append('['); for (int i = 0; i < v.length; i++) { if (i > 0) b.append(','); show(b, v[i]); } b.append(']'); }
    else if (o instanceof Collection) { b.append('['); boolean more = false; for (Object x : (Collection<?>) o) { if (more) b.append(','); more = true; show(b, x); } b.append(']'); }
    else b.append(o);
  }
  static Object firstK(int k, Object given) {
    if (given instanceof int[]) { int[] v = (int[]) given; return k < 0 || k > v.length ? (Object) k : Arrays.copyOf(v, k); }
    return k;
  }
  @SuppressWarnings("unchecked")
  public static void main(String[] argv) throws Exception {
    StringBuilder in = new StringBuilder();
    byte[] buf = new byte[4096]; int got;
    while ((got = System.in.read(buf)) > 0) for (int i = 0; i < got; i++) in.append((char) (buf[i] & 255));
    src = in.toString();
    Map<String, Object> job = (Map<String, Object>) parse();
    mode = job.get("mode");
    List<Object> cases = (List<Object>) job.get("cases");
    for (int i = toInt(job.get("from")); i < cases.size(); i++) {
      System.out.println("\u001eS" + i);
      String line;
      try { StringBuilder b = new StringBuilder(); show(b, call((List<Object>) cases.get(i))); line = "\u001eR" + b; }
      catch (Throwable t) { line = "\u001eE" + t; }
      System.out.println(line);
    }
    System.out.println("\u001eD");
  }`;

const FROM_JSON: Record<ProblemValueType, string> = {
  int: "toInt", float: "toDouble", bool: "toBoolean", string: "toStr",
  "int[]": "toInts", "string[]": "toStrs", "int[][]": "toInts2",
  "char[]": "toChars", "string[][]": "toStrs2", "char[][]": "toChars2",
  ListNode: "toListNode", TreeNode: "toTreeNode", NextNode: "toNextNode", GraphNode: "toGraphNode",
};

const isNode = (t: string) => /Node$/.test(t);

/** `traced`: the call is wrapped for the visualiser, which wants the values themselves and no answer. */
function call(sig: ProblemSignature, from: ResultFrom, traced: boolean): string {
  const args = (params: ProblemParam[], source: string, offset = 0) =>
    params.map((p, i) => `${FROM_JSON[p.type]}(${source}.get(${i + offset}))`);
  if (sig.kind === "class") {
    const cases = sig.methods.map((m) => {
      const run = `made.${m.name}(${args(m.params, "c", 1).join(", ")})`;
      return `case "${m.name}": ${m.returns === "void" ? `${run}; out.add(null);` : `out.add(${isNode(m.returns) ? `read(${run})` : run});`} break;`;
    });
    return `List<Object> init = (List<Object>) a.get(0);
    ${traced ? "Trace.start(); " : ""}${sig.name} made = new ${sig.name}(${args(sig.init, "init").join(", ")});
    List<Object> out = new ArrayList<>();
    for (Object one : (List<Object>) a.get(1)) { List<Object> c = (List<Object>) one; switch ((String) c.get(0)) { ${cases.join(" ")} } }
    ${traced ? 'Trace.end("results", new Object[]{out}); return null;' : "return out;"}`;
  }
  const given = sig.params.map((p, i) => `${javaType(p.type)} a${i} = ${args([p], "a", i)[0]};`).join(" ");
  const run = `new Solution().${sig.name}(${sig.params.map((_, i) => `a${i}`).join(", ")})`;
  const lists = nodeTypesOf(sig).includes("ListNode") ? "first = null; " : "";
  const secret = sig.oracle ? "Judge.secret = toInt(a.get(a.size() - 1)); " : "";
  if (traced) {
    const first = sig.params[0]?.name;
    const ends =
      from === "first-arg" ? `${run}; Trace.end("${first}", new Object[]{a0});`
      : `Object back = ${run}; Trace.end("result${from === "prefix" ? `,${first}` : ""}", new Object[]{back${from === "prefix" ? ", a0" : ""}});`;
    return `${lists}${secret}${given}\n    Trace.start(); ${ends} return null;`;
  }
  const back =
    from === "first-arg" ? `${run}; return ${isNode(sig.params[0].type) ? "read(a0)" : "a0"};`
    : from === "prefix" ? `return firstK(${run}, a0);`
    : isNode(sig.returns) ? `return read(${run});`
    : `return ${run};`;
  return `${lists}${secret}${given}\n    ${back}`;
}

/** The files to compile. `Main` is the class to run. */
export function javaProgram(sig: ProblemSignature, code: string, from: ResultFrom = "return", traced = false): Record<string, string> {
  const nodes = nodeTypesOf(sig);
  const files: Record<string, string> = {};
  for (const n of nodes) files[`${n}.java`] = NODES[n];
  if (sig.kind === "function" && sig.oracle) {
    const { name, param, returns, body } = sig.oracle;
    files["Judge.java"] = `public class Judge { static int secret; ${returns === "bool" ? "boolean" : "int"} ${name}(int ${param}) { ${body} } }`;
  }
  // A public class must sit in a file of its own name.
  const publicClass = /^\s*public\s+(?:final\s+)?class\s+(\w+)/m.exec(code)?.[1];
  files[`${publicClass ?? (sig.kind === "class" ? sig.name : "Solution")}.java`] = JAVA_IMPORTS + code;
  files["Main.java"] = `${JAVA_IMPORTS}
public class Main {${nodes.map((n) => NODE_HELPERS[n]).join("")}${MAIN}
  @SuppressWarnings("unchecked")
  static Object call(List<Object> a) throws Exception {
    ${call(sig, from, traced)}
  }
}
`;
  return files;
}
