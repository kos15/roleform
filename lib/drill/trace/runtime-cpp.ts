import type { ProblemSignature, ResultFrom } from "@/lib/domain/problem-signature";
import { cppProgram } from "@/lib/drill/harness/cpp";
import { CPP_COSTS, flatCosts } from "./costs";
import type { Instrumented } from "./edits";
import { MAX_CELLS, MAX_ITEMS, MAX_WALK_BYTES, MAX_WALK_STEPS } from "./limits";

/**
 * The same counter as `runtime-js.ts`, in C++.
 *
 * A value is known by its address and type, since C++ copies where the others
 * share. A pointer is followed only if we saw what it points to being made: an
 * unset or freed one holds an address that must not be read.
 */
const RUNTIME = String.raw`
namespace _t_ {
static const int MAX_ITEMS = __MAX_ITEMS__, MAX_CELLS = __MAX_CELLS__, MAX_STEPS = __MAX_STEPS__; static const long MAX_BYTES = __MAX_BYTES__;
static const char* const TABLE = "__TABLE__";
struct Sink; struct Fields;
typedef void (*Open)(Sink&, const void*, long);
struct Key { const void* p; const void* t; bool operator==(const Key& o) const { return p == o.p && t == o.t; } };
struct Hash { size_t operator()(const Key& k) const { return (size_t)k.p * 31 + (size_t)k.t; } };
struct Item { Key key; Open open; long n; };
struct Ref { const void* p; Open look; long n; };
struct Any { const char* kind; string text; };
template <class T> const void* tag() { static const char t = 0; return &t; }

static bool live = false, walking = false;
static long steps = 0, peak = 0, cells = 0, work = 0, countedAt = 0, walked = 0, printed = 0;
static unordered_map<Key, long, Hash> given; static unordered_map<Key, int, Hash> ids; static unordered_set<const void*> known;
static vector<pair<const char*, Ref>> outsides; static vector<long> lines; static set<string> unknown;

template <class T> void look(Sink& s, const T& v);
template <class T> void open(Sink& s, const void* p, long n);
template <class T> long deep(const T& v);

static void quote(string& b, const string& s) {
  b += '"';
  for (char c : s) { if (c == '"' || c == '\\') { b += '\\'; b += c; } else if ((unsigned char)c < ' ') { char h[8]; snprintf(h, 8, "\\u%04x", c); b += h; } else b += c; }
  b += '"';
}
static void say(const string& record) { printed += (long)record.size(); fputs("\x1e", stdout); fwrite(record.data(), 1, record.size(), stdout); fputs("\n", stdout); fflush(stdout); }

template <class T> struct Is { static const bool pair = false, tuple = false, bits = false, fn = false; };
template <class A, class B> struct Is<std::pair<A, B>> : Is<void> { static const bool pair = true; };
template <class... A> struct Is<std::tuple<A...>> : Is<void> { static const bool tuple = true; };
template <size_t N> struct Is<std::bitset<N>> : Is<void> { static const bool bits = true; };
template <class R, class... A> struct Is<std::function<R(A...)>> : Is<void> { static const bool fn = true; };
template <class T> concept Text = is_same_v<T, string>;
template <class T> concept Plain = is_arithmetic_v<T> || is_enum_v<T>;
template <class T> concept Shown = requires(const T& v, Fields& f) { v.trace_fields(f); };
template <class T> concept Range = !Text<T> && !is_array_v<T> && requires(const T& v) { v.begin(); v.end(); v.size(); typename T::value_type; };
template <class T> concept Adapter = !Range<T> && requires { typename T::container_type; };
template <class T> concept Smart = !Range<T> && requires(const T& v) { v.get(); *v; typename T::element_type; };
template <class T> concept Called = Is<T>::fn || (is_class_v<T> && !Shown<T> && requires { &T::operator(); });
template <class T> constexpr bool holds = is_array_v<T> || Range<T> || Adapter<T> || Shown<T> || Is<T>::pair || Is<T>::tuple || Is<T>::bits;
template <class A> const typename A::container_type& inner(const A& a) { struct H : A { static const typename A::container_type& get(const A& x) { return x.*&H::c; } }; return H::get(a); }

/** Walks values: to count what they take, or to draw them. */
struct Sink {
  bool drawing = false, collecting = false; string b; long total = 0, items = 0, size = 0;
  unordered_set<Key, Hash> seen; vector<Item> queue;
  void value(const char* kind, const string& v) { b += "{\"k\":\""; b += kind; b += "\",\"v\":"; quote(b, v.size() > 80 ? v.substr(0, 79) + "…" : v); b += '}'; }
  void text(const string& v) {
    if (drawing) return value("str", v);
    Key k{&v, tag<string>()};
    if (!seen.insert(k).second) return;
    long n = (long)v.size(); auto g = given.find(k);
    if (collecting) given[k] = n; else if (g == given.end()) total += n > 1 ? n : 0; else total += max(0L, n - g->second);
  }
  void node(const void* p, const void* t, Open o, long n = 0) {
    Key k{p, t};
    if (drawing) { auto at = ids.find(k); int id = at == ids.end() ? (ids[k] = (int)ids.size() + 1) : at->second; b += "{\"k\":\"ref\",\"id\":" + to_string(id) + "}"; }
    if (seen.insert(k).second) queue.push_back({k, o, n});
  }
  bool follows(const void* p) { if (collecting) known.insert(p); return known.count(p) > 0; }
  void begin(const char* shape, const char* list) { b += ",\"shape\":\""; b += shape; b += "\",\""; b += list; b += "\":["; }
  void finish(long n) { b += "],\"more\":" + to_string(max(0L, n - MAX_ITEMS)); }
  template <class E, class I> void list(const char* shape, I i, I end, long n) {
    size = n;
    if (!drawing) { if constexpr (!Plain<E>) { items += n; for (; i != end; ++i) look(*this, static_cast<const E&>(*i)); } return; }
    begin(shape, "items");
    for (long k = 0; i != end && k < MAX_ITEMS; ++i, ++k) { if (k) b += ','; look(*this, static_cast<const E&>(*i)); }
    finish(n);
  }
  void run() {
    for (size_t i = 0; i < queue.size(); i++) {
      Item o = queue[i];
      if (drawing) { if (i >= (size_t)MAX_CELLS) break; if (i) b += ','; b += "{\"id\":" + to_string(ids[o.key]); o.open(*this, o.key.p, o.n); b += '}'; continue; }
      o.open(*this, o.key.p, o.n);
      long n = size; items++;
      if (collecting) { given[o.key] = n; continue; }
      auto g = given.find(o.key);
      total += g == given.end() ? n + 1 : max(0L, n - g->second);
    }
  }
};
struct Fields {
  Sink& s; long n = 0; bool weighing = false;
  void type(const char* name) { if (s.drawing) { s.b += ",\"type\":\""; s.b += name; s.b += '"'; s.begin("object", "fields"); } }
  template <class T> void operator()(const char* name, const T& v) {
    if constexpr (Called<remove_cv_t<T>>) return;
    else if (weighing) n += deep(v);
    else { if (s.drawing) { if (n) s.b += ','; s.b += "[\""; s.b += name; s.b += "\","; } look<remove_cv_t<T>>(s, v); if (s.drawing) s.b += ']'; n++; }
  }
};

template <class T> void look(Sink& s, const T& v) {
  if constexpr (Text<T>) s.text(v);
  else if constexpr (is_same_v<T, Any>) { if (s.drawing) s.value(v.kind, v.text); }
  else if constexpr (holds<T>) s.node(addressof(v), tag<T>(), open<T>);
  else if constexpr (is_pointer_v<T>) {
    using U = remove_cv_t<remove_pointer_t<T>>;
    if (!v) { if (s.drawing) s.value("nil", "nullptr"); }
    else if constexpr (holds<U>) { if (s.follows(v)) s.node(v, tag<U>(), open<U>); else if (s.drawing) s.value("str", "pointer"); }
    else if (s.drawing) s.value("str", "pointer");
  }
  else if constexpr (Smart<T>) { using U = remove_cv_t<typename T::element_type>; if (!v) { if (s.drawing) s.value("nil", "nullptr"); } else if constexpr (holds<U>) s.node(v.get(), tag<U>(), open<U>); else look<U>(s, *v); }
  else if (!s.drawing) return;
  else if constexpr (is_same_v<T, bool>) s.value("bool", v ? "true" : "false");
  else if constexpr (is_same_v<T, char>) s.value("str", string(1, v));
  else if constexpr (is_enum_v<T>) s.value("num", to_string((long long)v));
  else if constexpr (is_floating_point_v<T>) { char h[40]; snprintf(h, 40, "%.12g", (double)v); s.value("num", h); }
  else if constexpr (is_integral_v<T>) s.value("num", to_string(v));
  else if constexpr (is_null_pointer_v<T>) s.value("nil", "nullptr");
  else if constexpr (requires { *v; }) s.value("str", "iterator");
  else s.value("str", "value");
}
template <class T> void open(Sink& s, const void* p, long) {
  const T& v = *(const T*)p;
  if constexpr (is_array_v<T>) s.list<remove_extent_t<T>>("array", v, v + extent_v<T>, (long)extent_v<T>);
  else if constexpr (Shown<T>) { Fields f{s}; v.trace_fields(f); s.size = f.n; if (s.drawing) s.finish(f.n); }
  else if constexpr (requires { typename T::mapped_type; }) {
    s.size = 2 * (long)v.size();
    if (!s.drawing) { if constexpr (!Plain<typename T::key_type> || !Plain<typename T::mapped_type>) { s.items += s.size; for (auto& e : v) { look<typename T::key_type>(s, e.first); look<typename T::mapped_type>(s, e.second); } } return; }
    s.begin("map", "entries"); long k = 0;
    for (auto& e : v) { if (k == MAX_ITEMS) break; if (k++) s.b += ','; s.b += '['; look<typename T::key_type>(s, e.first); s.b += ','; look<typename T::mapped_type>(s, e.second); s.b += ']'; }
    s.finish((long)v.size());
  }
  else if constexpr (Range<T>) s.list<typename T::value_type>(requires { typename T::key_type; } ? "set" : "array", v.begin(), v.end(), (long)v.size());
  else if constexpr (Adapter<T>) open<typename T::container_type>(s, &inner(v), 0);
  else if constexpr (Is<T>::bits) { vector<bool> all; for (size_t i = 0; i < v.size(); i++) all.push_back(v[i]); s.list<bool>("array", all.begin(), all.end(), (long)all.size()); }
  else {
    s.size = (long)tuple_size_v<T>; long k = 0;
    if (s.drawing) s.begin("array", "items");
    apply([&](const auto&... x) { ((s.drawing && k++ ? void(s.b += ',') : void(), look<remove_cvref_t<decltype(x)>>(s, x)), ...); }, v);
    if (s.drawing) s.finish(s.size);
  }
}
template <class T> void lookAt(Sink& s, const void* p, long) { look<T>(s, *(const T*)p); }
template <class T> Ref ref(const T& v) { if constexpr (Called<T>) return {nullptr, nullptr, 0}; else return {addressof(v), lookAt<T>, 0}; }
template <class T> void openFlat(Sink& s, const void* p, long n) { s.list<T>("array", (const T*)p, (const T*)p + n, n); }
template <class T> void lookFlat(Sink& s, const void* p, long n) { s.node(p, tag<T*>(), openFlat<T>, n); }
template <class T> Ref flat(const T* p, size_t n) { return {p, lookFlat<T>, (long)n}; }
static void outside(const char* name, Ref r) { outsides.push_back({name, r}); }

struct Frame {
  const char* name; int line; const char* names; vector<Ref> vars; long passed = 0;
  Frame(const char* name, int line, const char* names, initializer_list<Ref> vars);
  Frame(const Frame&) = delete;
  ~Frame();
  bool self() const { return !strncmp(names, "this", 4) && (names[4] == ',' || !names[4]); }
};
static vector<Frame*> frames;

static void recount() {
  Sink s; long count = 0;
  for (auto& o : outsides) if (o.second.look) { o.second.look(s, o.second.p, o.second.n); count++; }
  for (size_t i = 0; i < frames.size(); i++) {
    Frame& f = *frames[i]; count += 1 - (i == 0 ? f.passed : 0) - f.self();
    for (Ref& r : f.vars) if (r.look) { r.look(s, r.p, r.n); count++; }
  }
  s.run();
  cells = count + s.total; work = s.items + count; countedAt = steps; peak = max(peak, cells);
}
static void charge(long k) {
  if (!live || k <= 0 || frames.empty()) return;
  size_t line = frames.back()->line;
  steps += k; if (lines.size() <= line) lines.resize(line + 1); lines[line] += k;
}
static void hold(long k) {
  if (!live || k <= 0 || frames.empty()) return;
  if (steps != countedAt && k * 16 >= work) recount();
  peak = max(peak, cells + k);
}
static void drawFrame(Sink& s, const char* name, const char* names, const vector<Ref>& vars, bool more) {
  if (more) s.b += ',';
  s.b += "{\"name\":"; quote(s.b, name); s.b += ",\"vars\":["; bool any = false;
  for (const Ref& r : vars) {
    const char* end = strchr(names, ','); size_t n = end ? end - names : strlen(names);
    if (r.look) { if (any) s.b += ','; any = true; s.b += "[\""; s.b.append(names, n); s.b += "\","; r.look(s, r.p, r.n); s.b += ']'; }
    names += end ? n + 1 : n;
  }
  s.b += "]}";
}
static void see(const char* names, initializer_list<Ref> vars) { if (live && !frames.empty()) { frames.back()->names = names; frames.back()->vars.assign(vars.begin(), vars.end()); } }
static bool at(int line, const char* names, initializer_list<Ref> vars) {
  if (!live || frames.empty()) return true;
  see(names, vars); frames.back()->line = line; charge(1);
  if (walking) {
    recount();
    Sink s; s.drawing = true; s.b = "T[" + to_string(line) + "," + to_string(steps) + "," + to_string(cells) + ",[";
    bool more = false;
    if (!outsides.empty()) { string all; vector<Ref> refs; for (auto& o : outsides) { if (!refs.empty()) all += ','; all += o.first; refs.push_back(o.second); } drawFrame(s, "outside the function", all.c_str(), refs, false); more = true; }
    for (Frame* f : frames) { drawFrame(s, f->name, f->names, f->vars, more); more = true; }
    s.b += "],["; s.run(); s.b += "]]"; say(s.b);
    if (++walked >= MAX_STEPS || printed > MAX_BYTES) { say("X"); _Exit(0); }
  } else if (steps < 200 || steps - countedAt >= work / 16) recount();
  return true;
}
Frame::Frame(const char* name, int line, const char* names, initializer_list<Ref> list) : name(name), line(line), names(names), vars(list) {
  if (live && frames.empty()) {
    given.clear(); passed = (long)vars.size() - self();
    Sink s; s.collecting = true;
    for (size_t i = self(); i < vars.size(); i++) if (vars[i].look) vars[i].look(s, vars[i].p, vars[i].n);
    s.run();
  }
  frames.push_back(this);
}
Frame::~Frame() { if (!frames.empty()) frames.pop_back(); }

static long bits(long n) { long k = 0; for (; n > 0; n >>= 1) k++; return k; }
static void price(const char* cost, long n) { if (*cost == 'n') charge(n); else if (*cost == 'l') charge(bits(n)); else if (*cost == 's') charge(n * bits(n - 1)); }
template <class T> long deep(const T& v) {
  if constexpr (Text<T> || Adapter<T>) return (long)v.size();
  else if constexpr (is_array_v<T>) { if constexpr (is_array_v<remove_extent_t<T>>) return (long)extent_v<T> * deep(v[0]); else return (long)extent_v<T>; }
  else if constexpr (Range<T>) {
    using E = typename T::value_type; long n = (long)v.size();
    if constexpr (Text<E> || Range<E> || Shown<E> || Is<E>::pair || Is<E>::tuple) { long all = Text<E> ? n : 0; for (auto& x : v) all += deep(x); return max(all, n); } else return n;
  }
  else if constexpr (Is<T>::pair) return deep(v.first) + deep(v.second);
  else if constexpr (Is<T>::tuple) return apply([](const auto&... x) { return (0L + ... + deep(x)); }, v);
  else if constexpr (Shown<T>) { Sink s; Fields f{s, 0, true}; v.trace_fields(f); return f.n; }
  else return 0;
}
template <class T> const char* kind() {
  if constexpr (Text<T>) return "string";
  else if constexpr (Is<T>::bits) return "bitset";
  else if constexpr (Adapter<T>) return requires { typename T::value_compare; } ? "heap" : "queue";
  else if constexpr (Range<T>) {
    if constexpr (requires { typename T::hasher; }) return "hash";
    else if constexpr (requires { typename T::key_type; }) return "ordered";
    else if constexpr (requires(T& v, typename T::value_type x) { v.push_front(x); }) return requires(const T& v) { v[0]; } ? "deque" : "list";
    else return "vector";
  }
  else return nullptr;
}
static const char* costOf(const char* kind, const char* name) {
  static map<pair<const char*, const char*>, const char*> met; auto at = met.find({kind, name});
  if (at != met.end()) return at->second;
  string key = string(" ") + kind + "." + name + "="; const char* found = strstr(TABLE, key.c_str());
  return met[{kind, name}] = found ? found + key.size() : nullptr;
}
template <class T> void ask(const char* name, const T& r) {
  if constexpr (is_pointer_v<T> || Smart<T>) { if (r) ask(name, *r); }
  else if (const char* k = kind<T>()) {
    const char* cost = costOf(k, name);
    // A size it only has afterwards, behind something that must not run twice.
    if (!cost || *cost == 'g') unknown.insert(name); else if constexpr (requires { r.size(); }) price(cost, (long)r.size());
  }
}
template <class T> T&& on(const char* name, T&& r) { if (live) ask(name, r); return std::forward<T>(r); }
template <class T> void grown(const T& v) { long k = deep(v); charge(k); hold(k); }
template <class T> decay_t<T> made(T&& x) { long k = deep(x); charge(k); hold(k); return std::forward<T>(x); }
template <class T> T&& sized(T&& x) { charge(deep(x)); return std::forward<T>(x); }
template <class T> constexpr T&& copy(T&& x) { if constexpr (is_lvalue_reference_v<T> && (Text<remove_cvref_t<T>> || holds<remove_cvref_t<T>>)) charge(deep(x)); return std::forward<T>(x); }
// Only the compiler knows whether a + makes text. Everything else passes through, constants included.
template <class T> constexpr decay_t<T> joined(T&& x) { if constexpr (Text<remove_cvref_t<T>>) { charge((long)x.size()); hold((long)x.size()); } return std::forward<T>(x); }
template <class T> constexpr T&& added(T&& x) { if constexpr (Text<remove_cvref_t<T>>) charge((long)x.size()); return std::forward<T>(x); }
template <class N> N back(N n) { charge((long)n); return n; }
static size_t bytes(size_t n, size_t each) { charge((long)(n / each)); return n; }
template <class T> void copied(const T& x) { charge(deep(x)); }
template <class T> void taken(const T& x) { if (frames.size() > 1) charge(deep(x)); }
template <class T> T* fresh(T* p) { known.insert(p); return p; }
template <class T> T* addr(T* p) { known.insert(p); return p; }
template <class T> void freed(const T& p) { if constexpr (is_pointer_v<T>) known.erase(p); }
template <class A> long span(const A& a) { if constexpr (Range<A> || Text<A>) return (long)a.size(); else return 0; }
template <class A, class B, class... R> long span(const A& a, const B& b, const R&...) {
  using I = decay_t<const A&>;
  if constexpr (is_pointer_v<I> && is_pointer_v<decay_t<const B&>>) return (long)(b - a);
  else if constexpr (is_same_v<I, decay_t<const B&>> && requires(I i) { *i; ++i; }) return (long)distance<I>(a, b);
  else if constexpr (is_integral_v<B> && requires(I i) { *i; ++i; }) return (long)b;
  else return span(a);
}
// A set or a list has no way to jump: a search or a step over it goes item by item.
template <class I> constexpr bool strolls = input_or_output_iterator<I> && !random_access_iterator<I>;
template <class F, class A, class... R> decltype(auto) algo(const char* cost, F f, A&& a, R&&... r) {
  if (live) {
    if (cost[1] != 't') price(*cost == 'l' && strolls<decay_t<A>> ? "n" : cost, span(a, r...));
    else if constexpr (strolls<decay_t<A>>) charge(abs(span(a, r...)));
  }
  return f(std::forward<A>(a), std::forward<R>(r)...);
}
// merge, set_union and the like: two ranges.
template <class F, class A, class B, class C, class D, class... R> decltype(auto) both(const char* cost, F f, A&& a, B&& b, C&& c, D&& d, R&&... r) { if (live) price(cost, span(a, b) + span(c, d)); return f(std::forward<A>(a), std::forward<B>(b), std::forward<C>(c), std::forward<D>(d), std::forward<R>(r)...); }
// nth_element, rotate and the like: first, middle, last.
template <class F, class A, class B, class C, class... R> decltype(auto) wide(const char* cost, F f, A&& a, B&& b, C&& c, R&&... r) { if (live) price(cost, span(a, c)); return f(std::forward<A>(a), std::forward<B>(b), std::forward<C>(c), std::forward<R>(r)...); }

static void start(const string& mode) { walking = mode == "walk"; say("U__UNKNOWN__"); say("P__POINTERS__"); live = true; }
static void end(const char* names, initializer_list<Ref> vars) {
  live = false; frames.clear();
  Sink m; for (const Ref& r : vars) r.look(m, r.p, r.n);
  m.run();
  if (walking) {
    Sink s; s.drawing = true; s.b = "T[0," + to_string(steps) + "," + to_string(m.total) + ",["; drawFrame(s, "returned", names, vars, false); s.b += "],["; s.run(); s.b += "]]"; say(s.b);
    return;
  }
  peak = max(peak, m.total);
  string b = "U["; for (const string& u : unknown) { if (b.size() > 2) b += ','; quote(b, u); } say(b + "]");
  b = "G[" + to_string(steps) + "," + to_string(peak) + ",{"; bool more = false;
  for (size_t i = 0; i < lines.size(); i++) if (lines[i]) { if (more) b += ','; more = true; b += "\"" + to_string(i) + "\":" + to_string(lines[i]); }
  say(b + "}]");
}
}
`;

export function cppTrace(sig: ProblemSignature, from: ResultFrom, made: Instrumented): Record<string, string> {
  const table = Object.entries(flatCosts(CPP_COSTS)).filter(([k]) => !k.startsWith("call.")).map(([k, c]) => ` ${k}=${c}`).join("");
  const inString = (v: unknown) => JSON.stringify(JSON.stringify(v)).slice(1, -1);
  const fill: Record<string, string> = {
    MAX_ITEMS: String(MAX_ITEMS), MAX_CELLS: String(MAX_CELLS), MAX_STEPS: String(MAX_WALK_STEPS), MAX_BYTES: String(MAX_WALK_BYTES),
    TABLE: table, UNKNOWN: inString(made.unknown), POINTERS: inString(made.pointers),
  };
  return cppProgram(sig, made.code, from, RUNTIME.replace(/__([A-Z_]+?)__/g, (_, name: string) => fill[name]));
}
