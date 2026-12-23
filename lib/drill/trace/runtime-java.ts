import { nodeTypesOf, type ProblemSignature, type ResultFrom } from "@/lib/domain/problem-signature";
import type { PointerPair } from "@/lib/domain/trace";
import { JAVA_IMPORTS, javaProgram } from "@/lib/drill/harness/java";
import { flatCosts, JAVA_COSTS } from "./costs";
import { MAX_CELLS, MAX_ITEMS, MAX_WALK_BYTES, MAX_WALK_STEPS } from "./limits";

/** How each node class of ours looks inside. The member's own classes say it themselves (`Trace.Shown`). */
const NODE_FIELDS: Record<string, string> = {
  ListNode: `if (o instanceof ListNode) { ListNode n = (ListNode) o; return new Object[]{"ListNode", "val", n.val, "next", n.next}; }`,
  TreeNode: `if (o instanceof TreeNode) { TreeNode n = (TreeNode) o; return new Object[]{"TreeNode", "val", n.val, "left", n.left, "right", n.right}; }`,
  NextNode: `if (o instanceof NextNode) { NextNode n = (NextNode) o; return new Object[]{"NextNode", "val", n.val, "left", n.left, "right", n.right, "next", n.next}; }`,
  GraphNode: `if (o instanceof GraphNode) { GraphNode n = (GraphNode) o; return new Object[]{"GraphNode", "val", n.val, "neighbors", n.neighbors}; }`,
};

/** The same counter as `runtime-js.ts`, in Java. */
const RUNTIME = String.raw`
  public interface Shown { Object[] traceFields(); }
  static class Cut extends Error {}
  static class Frame { String name; int line; String[] names; Object[] values; List<String> given = new ArrayList<>(); }

  static final Map<String, String> COSTS = new HashMap<>();
  static final Map<String, String[]> SPLIT = new HashMap<>();
  static final List<Supplier<Object[]>> outside = new ArrayList<>();
  static final List<Frame> frames = new ArrayList<>();
  static final Map<Integer, Integer> lines = new TreeMap<>();
  static final Set<String> unknown = new TreeSet<>();
  static final Map<Object, Integer> ids = new IdentityHashMap<>();
  static Map<Object, Integer> given = new IdentityHashMap<>();
  static Set<String> givenText = new HashSet<>();
  static boolean live = false, stopped = false;
  static int steps = 0, peak = 0, cells = 0, work = 0, countedAt = 0, walked = 0, dims = 0;
  static long printed = 0;
  static { for (String one : TABLE.split(" ")) { int at = one.indexOf('='); COSTS.put(one.substring(0, at), one.substring(at + 1)); } }

  static void say(String record) { printed += record.length(); System.out.println("\u001e" + record); }
  static String[] split(String names) { String[] got = SPLIT.get(names); if (got == null) SPLIT.put(names, got = names.isEmpty() ? new String[0] : names.split(",")); return got; }
  public static void statics(Supplier<Object[]> fields) { outside.add(fields); }

  static boolean plain(Object o) { return o == null || o instanceof Number || o instanceof Character || o instanceof Boolean; }
  static boolean holds(Object o) { return !plain(o) && !(o instanceof String) && (o instanceof StringBuilder || o instanceof Collection || o instanceof Map || o instanceof Map.Entry || isArray(o) || fields(o) != null); }
  static boolean isArray(Object o) { return o instanceof Object[] || o instanceof int[] || o instanceof long[] || o instanceof char[] || o instanceof boolean[] || o instanceof double[]; }
  static Object[] fields(Object o) {
    if (o instanceof Shown) return ((Shown) o).traceFields();
    NODES
    if (o instanceof Map.Entry) { Map.Entry<?, ?> e = (Map.Entry<?, ?>) o; return new Object[]{"Entry", "key", e.getKey(), "value", e.getValue()}; }
    return null;
  }
  static int length(Object o) {
    if (o instanceof int[]) return ((int[]) o).length;
    if (o instanceof char[]) return ((char[]) o).length;
    if (o instanceof boolean[]) return ((boolean[]) o).length;
    if (o instanceof long[]) return ((long[]) o).length;
    if (o instanceof double[]) return ((double[]) o).length;
    return ((Object[]) o).length;
  }
  static Object item(Object o, int i) {
    if (o instanceof int[]) return ((int[]) o)[i];
    if (o instanceof char[]) return ((char[]) o)[i];
    if (o instanceof boolean[]) return ((boolean[]) o)[i];
    if (o instanceof long[]) return ((long[]) o)[i];
    if (o instanceof double[]) return ((double[]) o)[i];
    return ((Object[]) o)[i];
  }
  static int size(Object o) {
    if (o instanceof CharSequence) return ((CharSequence) o).length();
    if (o instanceof Collection) return ((Collection<?>) o).size();
    if (o instanceof Map) return ((Map<?, ?>) o).size();
    return o != null && isArray(o) ? length(o) : 0;
  }

  static void charge(int k) {
    if (!live || k <= 0 || frames.isEmpty()) return;
    steps += k;
    lines.merge(frames.get(frames.size() - 1).line, k, Integer::sum);
  }
  static void hold(int k) {
    if (!live || k <= 0 || frames.isEmpty()) return;
    if (steps != countedAt && (long) k * 16 >= work) recount();
    peak = Math.max(peak, cells + k);
  }

  static int seenItems;
  static int measure(List<Object> roots) {
    Map<Object, Boolean> seen = new IdentityHashMap<>(); Set<String> text = new HashSet<>(); List<Object> queue = new ArrayList<>();
    int[] total = {0}; seenItems = 0;
    Consumer<Object> look = v -> {
      if (plain(v)) return;
      if (v instanceof String) { String s = (String) v; if (s.length() > 1 && !givenText.contains(s) && text.add(s)) total[0] += s.length(); }
      else if (!seen.containsKey(v) && holds(v)) { seen.put(v, true); queue.add(v); }
    };
    for (Object r : roots) look.accept(r);
    for (int i = 0; i < queue.size(); i++) {
      Object o = queue.get(i); int size = inside(o, look);
      seenItems += size + 1;
      Integer before = given.get(o);
      total[0] += before == null ? size + 1 : Math.max(0, size - before);
    }
    return total[0];
  }
  /** Shows each part to look, and says how many cells the parts take. */
  static int inside(Object o, Consumer<Object> look) {
    if (o instanceof StringBuilder) return ((StringBuilder) o).length();
    if (o instanceof Collection) { for (Object v : (Collection<?>) o) look.accept(v); return ((Collection<?>) o).size(); }
    if (o instanceof Map) { for (Map.Entry<?, ?> e : ((Map<?, ?>) o).entrySet()) { look.accept(e.getKey()); look.accept(e.getValue()); } return 2 * ((Map<?, ?>) o).size(); }
    if (o instanceof Object[]) { for (Object v : (Object[]) o) look.accept(v); return ((Object[]) o).length; }
    if (isArray(o)) return length(o);
    Object[] f = fields(o);
    for (int i = 2; i < f.length; i += 2) look.accept(f[i]);
    return f.length / 2;
  }
  static void recount() { recount(new ArrayList<>(), true); }
  static void recount(List<Object> roots, boolean withOutside) {
    int count = 0;
    if (withOutside) for (Supplier<Object[]> s : outside) { Object[] f = s.get(); for (int i = 1; i < f.length; i += 2) { roots.add(f[i]); count++; } }
    for (int i = 0; i < frames.size(); i++) {
      Frame f = frames.get(i); count++;
      for (int j = 0; j < f.values.length; j++) { roots.add(f.values[j]); if (!f.names[j].equals("this") && !(i == 0 && f.given.contains(f.names[j]))) count++; }
    }
    cells = count + measure(roots); work = seenItems + count; countedAt = steps; peak = Math.max(peak, cells);
  }

  static void value(StringBuilder b, Object v) {
    if (v == null) { b.append("{\"k\":\"nil\",\"v\":\"null\"}"); return; }
    if (holds(v) && !(v instanceof StringBuilder)) { if (!ids.containsKey(v)) ids.put(v, ids.size() + 1); b.append("{\"k\":\"ref\",\"id\":").append(ids.get(v)).append('}'); return; }
    String kind = v instanceof Boolean ? "bool" : v instanceof Number ? "num" : "str";
    String s = v instanceof String || v instanceof StringBuilder || plain(v) ? v.toString() : "function";
    b.append("{\"k\":\"").append(kind).append("\",\"v\":"); Main.text(b, s.length() > 80 ? s.substring(0, 79) + "\u2026" : s); b.append('}');
  }
  static class Drawing {
    final StringBuilder b = new StringBuilder(); final Map<Object, Boolean> seen = new IdentityHashMap<>(); final List<Object> queue = new ArrayList<>(); boolean moreFrames = false;
    void look(StringBuilder to, Object v) { if (v != null && holds(v) && !(v instanceof StringBuilder) && !seen.containsKey(v)) { seen.put(v, true); queue.add(v); } value(to, v); }
    void frame(String name, String[] names, Object[] values) {
      if (moreFrames) b.append(','); moreFrames = true;
      b.append("{\"name\":"); Main.text(b, name); b.append(",\"vars\":[");
      for (int i = 0; i < values.length; i++) { if (i > 0) b.append(','); b.append('['); Main.text(b, names[i]); b.append(','); look(b, values[i]); b.append(']'); }
      b.append("]}");
    }
    void heap() {
      for (int i = 0; i < queue.size() && i < MAX_CELLS; i++) {
        Object o = queue.get(i); if (i > 0) b.append(',');
        b.append("{\"id\":").append(ids.get(o));
        int all; int[] n = {0};
        if (o instanceof Map) {
          b.append(",\"shape\":\"map\",\"entries\":["); all = ((Map<?, ?>) o).size();
          for (Map.Entry<?, ?> e : ((Map<?, ?>) o).entrySet()) { if (n[0] == MAX_ITEMS) break; if (n[0]++ > 0) b.append(','); b.append('['); look(b, e.getKey()); b.append(','); look(b, e.getValue()); b.append(']'); }
        } else if (o instanceof Collection || isArray(o)) {
          b.append(",\"shape\":\"").append(o instanceof Set ? "set" : "array").append("\",\"items\":["); all = size(o);
          if (o instanceof Collection) { for (Object v : (Collection<?>) o) { if (n[0] == MAX_ITEMS) break; if (n[0]++ > 0) b.append(','); look(b, v); } }
          else for (; n[0] < all && n[0] < MAX_ITEMS; n[0]++) { if (n[0] > 0) b.append(','); look(b, item(o, n[0])); }
        } else {
          Object[] f = fields(o); all = f.length / 2;
          b.append(",\"shape\":\"object\",\"type\":"); Main.text(b, (String) f[0]); b.append(",\"fields\":[");
          for (int j = 1; j < f.length && j < 2 * MAX_ITEMS; j += 2) { if (j > 1) b.append(','); b.append('['); Main.text(b, (String) f[j]); b.append(','); look(b, f[j + 1]); b.append(']'); }
        }
        b.append("],\"more\":").append(Math.max(0, all - MAX_ITEMS)).append('}');
      }
    }
  }

  public static boolean at(int line, String names, Object[] values) {
    if (stopped) throw new Cut();
    if (!live || frames.isEmpty()) return true;
    Frame f = frames.get(frames.size() - 1);
    f.line = line; f.names = split(names); f.values = values;
    steps++; lines.merge(line, 1, Integer::sum);
    if (WALK) {
      recount();
      Drawing d = new Drawing();
      d.b.append("T[").append(line).append(',').append(steps).append(',').append(cells).append(",[");
      List<Object> all = new ArrayList<>(); for (Supplier<Object[]> s : outside) all.addAll(Arrays.asList(s.get()));
      if (!all.isEmpty()) { String[] n = new String[all.size() / 2]; Object[] v = new Object[n.length]; for (int i = 0; i < n.length; i++) { n[i] = (String) all.get(2 * i); v[i] = all.get(2 * i + 1); } d.frame("outside the function", n, v); }
      for (Frame g : frames) d.frame(g.name, g.names, g.values);
      d.b.append("],["); d.heap(); d.b.append("]]");
      say(d.b.toString());
      if (++walked >= MAX_STEPS || printed > MAX_BYTES) { stopped = true; say("X"); throw new Cut(); }
    } else if (steps < 200 || steps - countedAt >= work / 16) recount();
    return true;
  }
  public static void in(String name, int line, String names, Object[] values) {
    Frame f = new Frame(); f.name = name; f.line = line; f.names = split(names); f.values = values;
    if (live && frames.isEmpty()) {
      given = new IdentityHashMap<>(); givenText = new HashSet<>();
      List<Object> queue = new ArrayList<>();
      for (int i = 0; i < values.length; i++) if (!f.names[i].equals("this")) { f.given.add(f.names[i]); queue.add(values[i]); }
      for (int i = 0; i < queue.size(); i++) {
        Object v = queue.get(i);
        if (v instanceof String) givenText.add((String) v);
        else if (!plain(v) && holds(v) && !given.containsKey(v)) { given.put(v, 0); given.put(v, inside(v, queue::add)); }
      }
    }
    frames.add(f);
  }
  public static void out() { if (!frames.isEmpty()) frames.remove(frames.size() - 1); }

  static String kind(Object r) {
    if (r instanceof String) return "String";
    if (r instanceof StringBuilder) return "StringBuilder";
    if (r instanceof TreeMap) return "TreeMap"; if (r instanceof Map) return "HashMap";
    if (r instanceof TreeSet) return "TreeSet"; if (r instanceof Set) return "HashSet";
    if (r instanceof PriorityQueue) return "PriorityQueue"; if (r instanceof LinkedList) return "LinkedList"; if (r instanceof ArrayDeque) return "ArrayDeque";
    if (r instanceof List) return "ArrayList"; if (r instanceof Collection) return "Collection";
    if (r instanceof java.util.stream.BaseStream) return "Stream";
    if (r instanceof Map.Entry || r instanceof Iterator || r instanceof Random || plain(r)) return "Value";
    return isArray(r) ? "Array" : "Other";
  }
  static void price(String cost, int n) {
    if (cost.equals("n") || cost.equals("arg")) charge(n);
    else if (cost.equals("log")) charge(bits(n));
    else if (cost.equals("sort")) charge(n * bits(n - 1));
  }
  static int bits(int n) { int k = 0; while (n > 0) { k++; n >>= 1; } return k; }
  public static <T> T on(String name, T r) {
    if (!live || r == null || r instanceof Shown || (fields(r) != null && !(r instanceof Map.Entry))) return r;
    String cost = COSTS.get(kind(r) + "." + name);
    if (cost == null) unknown.add(name);
    else if (cost.equals("n") || cost.equals("log") || cost.equals("sort")) price(cost, size(r));
    return r;
  }
  static boolean counted; static int first;
  public static <T> T whole(T x) { counted = x instanceof char[]; return x; }
  public static int from(int x) { first = x; return x; }
  public static int part(int x) { charge(counted ? x : x - first); return x; }
  public static char a(String cost, char x) { return x; }
  public static int a(String cost, int x) { return x; }
  public static long a(String cost, long x) { return x; }
  public static float a(String cost, float x) { return x; }
  public static double a(String cost, double x) { return x; }
  public static boolean a(String cost, boolean x) { return x; }
  public static <T> T a(String cost, T x) { price(cost, size(x)); return x; }
  /** s += x: the whole of s is copied, and x after it. */
  static void grows(Object s, Object x) { int k = String.valueOf(s).length() + String.valueOf(x).length(); charge(k); hold(k); }
  public static <T> T added(Object s, T x) { grows(s, x); return x; }
  public static char added(Object s, char x) { grows(s, x); return x; }
  public static int added(Object s, int x) { grows(s, x); return x; }
  public static long added(Object s, long x) { grows(s, x); return x; }
  public static float added(Object s, float x) { grows(s, x); return x; }
  public static double added(Object s, double x) { grows(s, x); return x; }
  public static boolean added(Object s, boolean x) { grows(s, x); return x; }
  public static char made(char x) { return x; }
  public static int made(int x) { return x; }
  public static long made(long x) { return x; }
  public static float made(float x) { return x; }
  public static double made(double x) { return x; }
  public static boolean made(boolean x) { return x; }
  public static <T> T made(T x) { int k = size(x); charge(k); hold(k); return x; }
  public static int cells(int n) { dims = Math.max(0, n); charge(dims); hold(dims); return n; }
  public static int each(int n) { dims *= Math.max(0, n); charge(dims); hold(dims); return n; }

  public static void start() { WALK = "walk".equals(Main.mode); live = true; }
  public static void end(String names, Object[] values) {
    live = false; frames.clear();
    if (stopped) return;
    List<Object> roots = new ArrayList<>(Arrays.asList(values));
    if (WALK) {
      Drawing d = new Drawing();
      d.b.append("T[0,").append(steps).append(',').append(measure(roots)).append(",["); d.frame("returned", split(names), values); d.b.append("],["); d.heap(); d.b.append("]]");
      say(d.b.toString());
      return;
    }
    recount(roots, false);
    StringBuilder b = new StringBuilder("U["); for (String u : unknown) { if (b.length() > 2) b.append(','); Main.text(b, u); } say(b.append(']').toString());
    b = new StringBuilder("G[").append(steps).append(',').append(peak).append(",{");
    boolean more = false; for (Map.Entry<Integer, Integer> e : lines.entrySet()) { if (more) b.append(','); more = true; b.append('"').append(e.getKey()).append("\":").append(e.getValue()); }
    say(b.append("}]").toString());
  }`;

export function javaTrace(sig: ProblemSignature, from: ResultFrom, traced: string, notes: { unknown: string[]; pointers: PointerPair[] }): Record<string, string> {
  const table = Object.entries(flatCosts(JAVA_COSTS)).filter(([k]) => !k.startsWith("static.")).map(([k, c]) => `${k}=${c}`).join(" ");
  const text = (v: unknown) => JSON.stringify(JSON.stringify(v));
  const body = RUNTIME.replace("NODES", nodeTypesOf(sig).map((n) => NODE_FIELDS[n]).join("\n    "));
  return {
    ...javaProgram(sig, traced, from, true),
    "Trace.java": `${JAVA_IMPORTS}
@SuppressWarnings("unchecked")
public class Trace {
  static boolean WALK;
  static final int MAX_CELLS = ${MAX_CELLS}, MAX_ITEMS = ${MAX_ITEMS}, MAX_STEPS = ${MAX_WALK_STEPS}; static final long MAX_BYTES = ${MAX_WALK_BYTES}L;
  static final String TABLE = "${table}";
  static { say("U" + ${text(notes.unknown)}); say("P" + ${text(notes.pointers)}); }
${body}
}
`,
  };
}
