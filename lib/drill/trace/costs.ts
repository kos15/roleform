/**
 * F36 — what a library call costs, beyond the one step of its statement.
 *
 * Plain data, shipped into each traced program. A receiver's kind is found at
 * run time, then its method is looked up here:
 *   0      a constant amount of work
 *   n      walks the whole receiver, counted at its worst even if it stops early
 *   log    a balanced tree or a heap: log2 of the size
 *   sort   n × log2 n
 *   made   as many items as what comes back, which is held until it is used
 *   build  walks the whole receiver, and holds what comes back
 *   arg    as many items as its first argument
 *   grow   as many items as the receiver has afterwards (C++ `assign`, `resize`)
 *   step   nothing over an array, as many items as it passes over a set (C++)
 *   bytes  as many items as its last argument's bytes hold (C++)
 *   back   as many items as the number it gives back (C++)
 * A method that is not here is named to the member, and no class is claimed.
 */
export type Cost = "0" | "n" | "log" | "sort" | "made" | "build" | "arg" | "grow" | "step" | "bytes" | "back";
export type CostTable = Record<string, Partial<Record<Cost, string>>>;

export const JS_COSTS: CostTable = {
  Array: {
    // shift is 0: engines move where the array starts instead of every item in it.
    "0": "push pop shift at keys values entries",
    n: "unshift forEach reduce reduceRight some every find findIndex findLast findLastIndex indexOf lastIndexOf includes reverse fill copyWithin",
    build: "map filter splice with toReversed toSpliced toString",
    sort: "sort toSorted",
    made: "slice concat flat flatMap join",
  },
  String: {
    "0": "charAt charCodeAt codePointAt at toString valueOf",
    n: "indexOf lastIndexOf includes toLowerCase toUpperCase toLocaleLowerCase toLocaleUpperCase localeCompare replace replaceAll match matchAll search normalize",
    arg: "startsWith endsWith",
    build: "split",
    made: "slice substring substr concat repeat padStart padEnd trim trimStart trimEnd",
  },
  Map: { "0": "get set has delete clear keys values entries", n: "forEach" },
  Set: { "0": "add has delete clear keys values entries", n: "forEach" },
  Number: { "0": "toString toFixed valueOf" },
  BigInt: { "0": "toString valueOf" },
  Boolean: { "0": "toString valueOf" },
  Function: { "0": "call apply bind" },
  RegExp: { arg: "test exec" },
  Iterator: { "0": "next return" },
  Object: { "0": "hasOwnProperty toString valueOf" },
  "the Object global": { "0": "is getPrototypeOf setPrototypeOf defineProperty freeze", made: "keys values entries fromEntries assign", arg: "hasOwn" },
  "the Array global": { "0": "isArray", made: "from of" },
  "the String global": { "0": "fromCharCode fromCodePoint", made: "raw" },
  "the Map global": { arg: "groupBy" },
  "the JSON global": { made: "stringify parse" },
};

/** Namespaces every method of which is constant work. */
export const JS_FREE = ["Math", "Number", "console", "Date", "Symbol", "BigInt", "performance"];
/** Functions called by bare name: constant work, or as much as they make. */
export const JS_FUNCTIONS: { free: string[]; made: string[] } = {
  free: ["Number", "String", "Boolean", "BigInt", "Symbol", "parseInt", "parseFloat", "isNaN", "isFinite", "super"],
  made: ["Array", "Object", "structuredClone"],
};
/** Constructors: as much as they make, or constant work. */
export const JS_CONSTRUCTORS = {
  made: /^(Array|Map|Set|String|(Big)?(Ui|I)nt\d+(Clamped)?Array|Float\d+Array)$/,
  free: /^(Object|Error|\w+Error|RegExp|Date|Number|Boolean|WeakMap|WeakSet)$/,
};

/** "Array.push" → "0": one lookup at run time. */
export function flatCosts(table: CostTable): Record<string, Cost> {
  const out: Record<string, Cost> = {};
  for (const [kind, costs] of Object.entries(table)) {
    for (const [cost, names] of Object.entries(costs)) for (const name of (names ?? "").split(" ").filter(Boolean)) out[`${kind}.${name}`] = cost as Cost;
  }
  return out;
}

export const PYTHON_COSTS: CostTable = {
  list: { "0": "append clear", n: "insert remove index count reverse", sort: "sort", arg: "extend", made: "copy" },
  tuple: { n: "index count" },
  str: {
    "0": "encode isdigit isalpha isalnum isspace isupper islower isnumeric isdecimal",
    n: "find rfind index rindex count",
    arg: "startswith endswith",
    build: "split rsplit splitlines partition rpartition replace lower upper swapcase title capitalize translate casefold",
    made: "join strip lstrip rstrip ljust rjust center zfill format removeprefix removesuffix",
  },
  bytearray: { "0": "append pop clear", n: "reverse decode", arg: "extend" },
  dict: { "0": "get keys values items pop popitem setdefault clear move_to_end fromkeys", arg: "update", made: "copy", build: "most_common", n: "elements total subtract" },
  set: { "0": "add discard remove pop clear", arg: "update issuperset", made: "copy", n: "issubset isdisjoint intersection_update difference_update", build: "union intersection difference symmetric_difference" },
  deque: { "0": "append appendleft pop popleft clear", n: "rotate remove index count insert reverse", arg: "extend extendleft", made: "copy" },
  number: { "0": "bit_length bit_count is_integer to_bytes conjugate as_integer_ratio" },
  /** Called by name, from the builtins or a module. `log2` is a walk down a heap or a sorted list. */
  call: {
    "0": "len abs reversed enumerate zip range map int float bool ord chr divmod pow round hash id isinstance issubclass type print next iter callable getattr hasattr setattr super object Exception ValueError KeyError IndexError RuntimeError TypeError StopIteration cmp_to_key accumulate combinations permutations product chain count cycle islice groupby zip_longest pairwise repeat namedtuple partial cache lru_cache wraps gcd lcm floor ceil sqrt isqrt log log2 log10 exp sin cos tan hypot fabs factorial comb perm isinf isnan isclose bin hex oct locals globals vars",
    arg: "min max sum any all heapify Counter reduce",
    log: "heappush heappop heappushpop heapreplace bisect_left bisect_right bisect",
    n: "insort insort_left insort_right filter",
    sort: "sorted nlargest nsmallest",
    made: "list tuple set dict frozenset deque OrderedDict defaultdict str repr bytearray bytes deepcopy copy",
  },
};

const DEQUE = "add addFirst addLast offer offerFirst offerLast poll pollFirst pollLast peek peekFirst peekLast push pop removeFirst removeLast getFirst getLast element size isEmpty iterator descendingIterator clear";
const MAP = "get put containsKey getOrDefault putIfAbsent computeIfAbsent computeIfPresent compute merge remove replace";
/** `insert` is `add(index, x)`, and `take` is `remove()` with nothing in the brackets: the tracer tells them apart. */
export const JAVA_COSTS: CostTable = {
  String: {
    "0": "length charAt isEmpty codePointAt",
    n: "equals equalsIgnoreCase compareTo compareToIgnoreCase hashCode indexOf lastIndexOf contains chars isBlank",
    arg: "startsWith endsWith",
    made: "substring split toCharArray concat replace toLowerCase toUpperCase trim strip repeat toString",
  },
  StringBuilder: { arg: "append", "0": "length charAt setCharAt setLength isEmpty capacity", n: "insert deleteCharAt delete reverse indexOf replace", made: "toString substring" },
  ArrayList: {
    "0": "get set add size isEmpty iterator listIterator subList removeLast getLast getFirst addLast push pop peek empty clear trimToSize ensureCapacity",
    n: "insert remove removeFirst addFirst contains indexOf lastIndexOf equals hashCode forEach removeIf replaceAll stream search toString",
    sort: "sort",
    arg: "addAll containsAll removeAll retainAll",
    made: "toArray clone reversed",
  },
  LinkedList: { "0": `${DEQUE} take listIterator`, n: "get set insert remove contains indexOf forEach removeIf stream equals", sort: "sort", arg: "addAll", made: "toArray clone" },
  ArrayDeque: { "0": `${DEQUE} take`, n: "remove contains forEach removeIf stream removeFirstOccurrence", arg: "addAll", made: "toArray clone" },
  PriorityQueue: { "0": "peek element size isEmpty iterator clear comparator", log: "add offer poll take", n: "remove contains forEach stream removeIf", arg: "addAll", made: "toArray" },
  HashMap: { "0": `${MAP} size isEmpty keySet values entrySet clear`, n: "containsValue forEach replaceAll equals hashCode", arg: "putAll", made: "clone" },
  TreeMap: {
    log: `${MAP} firstKey lastKey floorKey ceilingKey lowerKey higherKey firstEntry lastEntry floorEntry ceilingEntry lowerEntry higherEntry pollFirstEntry pollLastEntry`,
    "0": "size isEmpty keySet values entrySet headMap tailMap subMap descendingMap navigableKeySet descendingKeySet clear",
    n: "containsValue forEach replaceAll equals",
    arg: "putAll",
  },
  HashSet: { "0": "add contains remove size isEmpty iterator clear", n: "forEach stream removeIf equals hashCode", arg: "addAll containsAll removeAll retainAll", made: "toArray clone" },
  TreeSet: {
    log: "add contains remove first last floor ceiling lower higher pollFirst pollLast",
    "0": "size isEmpty iterator headSet tailSet subSet descendingSet descendingIterator clear",
    n: "forEach stream removeIf equals",
    arg: "addAll containsAll removeAll retainAll",
    made: "toArray",
  },
  Collection: { "0": "size isEmpty iterator", n: "contains remove stream forEach removeIf equals", made: "toArray" },
  Stream: {
    "0": "sum max min average count map filter mapToInt mapToObj mapToLong boxed forEach anyMatch allMatch noneMatch reduce findFirst findAny limit skip asLongStream distinct",
    made: "toArray collect toList",
  },
  Array: { made: "clone", "0": "equals hashCode" },
  Value: { "0": "intValue longValue doubleValue charValue booleanValue compareTo compare equals hashCode toString getKey getValue setValue hasNext next remove nextInt nextDouble nextBoolean" },
  /** What a function object, an Optional and the like are asked. */
  Other: { "0": "apply accept test get run call compare applyAsInt applyAsLong applyAsDouble getAsInt getAsLong getAsDouble getAsBoolean isPresent isEmpty ifPresent orElse orElseGet reversed thenComparing thenComparingInt andThen compose negate and or equals hashCode getMessage println print printf" },
  /** `Class.method`, priced by the first argument or by what comes back. */
  static: {
    "0": "Arrays.asList Collections.emptyList Collections.emptyMap Collections.emptySet Collections.singletonList Collections.singleton Collections.swap Collections.reverseOrder Collections.unmodifiableList Map.entry",
    arg: "Arrays.fill Arrays.setAll Arrays.equals Arrays.hashCode Arrays.stream Arrays.toString Arrays.deepToString Collections.reverse Collections.max Collections.min Collections.shuffle Collections.frequency System.arraycopy",
    sort: "Arrays.sort Collections.sort",
    log: "Arrays.binarySearch Collections.binarySearch",
    made: "Arrays.copyOf Arrays.copyOfRange Collections.nCopies String.valueOf String.copyValueOf String.join List.of List.copyOf Set.of Set.copyOf Map.of",
  },
};
export const JAVA_FREE = ["Math", "Integer", "Long", "Short", "Byte", "Character", "Boolean", "Double", "Float", "Number", "Objects", "Comparator", "Entry", "Function", "UnaryOperator", "Optional", "OptionalInt", "System", "Collectors"];
export const JAVA_CONTAINERS = /^(ArrayList|LinkedList|ArrayDeque|PriorityQueue|HashMap|LinkedHashMap|TreeMap|HashSet|LinkedHashSet|TreeSet|Stack|Vector|String|StringBuilder|StringBuffer)$/;
export const JAVA_OBJECTS = /^(Object|Random|Thread|int|AtomicInteger|\w*(Exception|Error))$/;

const ITERATORS = "begin end rbegin rend cbegin cend crbegin crend";
export const CPP_COSTS: CostTable = {
  vector: { "0": `push_back pop_back emplace_back back front at size empty data clear reserve capacity swap shrink_to_fit ${ITERATORS}`, n: "insert erase emplace", grow: "assign resize fill" },
  string: {
    "0": `push_back pop_back back front at size length empty c_str data clear reserve ${ITERATORS}`,
    n: "find rfind find_first_of find_last_of find_first_not_of find_last_not_of insert erase replace contains",
    arg: "append compare starts_with ends_with",
    made: "substr",
    grow: "assign resize",
  },
  deque: { "0": `push_back push_front pop_back pop_front emplace_back emplace_front back front at size empty clear ${ITERATORS}`, n: "insert erase", grow: "assign resize" },
  list: { "0": `push_back push_front pop_back pop_front emplace_back emplace_front back front size empty clear insert erase emplace splice ${ITERATORS}`, n: "remove remove_if reverse unique", sort: "sort", grow: "assign" },
  ordered: { "0": `size empty clear ${ITERATORS}`, log: "find count insert erase emplace try_emplace insert_or_assign contains at lower_bound upper_bound equal_range [] extract" },
  hash: { "0": `find count insert erase emplace try_emplace insert_or_assign contains at size empty clear reserve rehash bucket_count [] ${ITERATORS}` },
  queue: { "0": "push pop emplace top front back size empty" },
  heap: { "0": "top size empty", log: "push pop emplace" },
  bitset: { "0": "test size", n: "count any none all flip set reset to_ulong to_ullong", made: "to_string" },
  /** Smart pointers, optionals, streams, pairs. */
  other: { "0": "get reset release value has_value value_or str eof good fail first second swap" },
  /** Free functions. An algorithm is priced by the distance between its first two arguments. */
  call: {
    "0": "swap max min abs fabs labs move forward tie get isalnum isalpha isdigit isspace islower isupper ispunct tolower toupper sqrt cbrt pow gcd lcm __gcd __lg __builtin_popcount __builtin_popcountll __builtin_ctz __builtin_clz __builtin_ctzll __builtin_clzll popcount floor ceil round trunc log log2 log10 exp sin cos tan atan2 hypot fmod begin end rbegin rend size ssize empty data greater less greater_equal less_equal hash equal_to printf puts putchar make_unique make_shared ref cref function back_inserter front_inserter inserter assert clamp midpoint setw setprecision endl getline iter_swap div isfinite isnan exit priority_queue stack queue bitset",
    n: "reverse fill fill_n iota accumulate reduce min_element max_element minmax_element find find_if find_if_not count count_if copy copy_n copy_if unique rotate next_permutation prev_permutation is_sorted equal all_of any_of none_of remove remove_if replace replace_if transform for_each partial_sum merge inplace_merge set_intersection set_union set_difference includes lexicographical_compare shuffle mismatch search inner_product is_permutation adjacent_find partition stable_partition swap_ranges make_heap nth_element exclusive_scan inclusive_scan generate",
    sort: "sort stable_sort partial_sort sort_heap",
    log: "lower_bound upper_bound binary_search equal_range push_heap pop_heap partition_point",
    arg: "stoi stol stoll stod atoi",
    back: "strlen",
    made: "to_string make_pair make_tuple",
    /** A jump over an array, a walk over a set. */
    step: "next prev advance distance",
    /** As many bytes as the last argument says. */
    bytes: "memset memcpy memmove",
  },
};
