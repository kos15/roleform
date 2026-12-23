# F36 plan: Java and C++, the visualiser, the full sheet, the complexity lessons

**Goal.** Members run Java and C++, step through their code, see how it grows, and learn complexity.
**Architecture.** Browser workers compile and run; one engine drives them. The tracer is program text added around the member's code, so all four languages print the same records and the pages only draw them.
**Constraints.** N7 no logging, N9 tokens, N12/N13 no model, N16 counts never %, N22 no quota, §9 no timers, §10 pure domain, §11 test first.
**Order.** T1 → T3 → {T4, T6a, T9} → {T5, T6b, T8} → T7 → T10; T2 alongside. T1's growth check needs `measureJs` from T6a.

**Changes from the brief**
1. The CSP drops `'self'`: with it, `importScripts("/any/path")` still reaches our origin, which the spec forbids. No worker loads another of ours.
2. Python tracing is program text, so `py-runner.js` changes only in T4.
3. `js-trace.js` moves to T4 and `growthInputs` to T3, so parallel tasks share no files.
4. `runProblem` stays JavaScript-only: other languages' Run never reaches the server.
5. No precompiled C++ header: it took 14–17 s to build here and saves about 3 s a compile.

**Seam from T1.** Already on disk: `Judge`, `JudgeCase` (`lib/drill/judge.ts`), `judgeResult`, `programInput`, `readProgram`, the four harnesses, `Growth`, `SHEET_TOPICS`, `fitGrowth`, `runNative`. Still needed:
- `Problem.judge: Judge | null` (replaces `python`) and `Problem.growth: Growth | null`, null only on the JavaScript track. The 12 older problems need a `growth` too.
- `library.ts` maps those 12 onto `SHEET_TOPICS` ("Hashing", "Prefix sums" and others are not in it). `BANK` stays unchanged.

**Every task.** Write the tests; `pnpm vitest run <file>` fails (module or export missing, unless named); implement; it passes; `pnpm test` and `pnpm -s typecheck` green (baseline 996 tests); hand jiraiya the commit intent.

## PENDING.md lines to add
- [ ] F36 T1 to T10, one line per task
- [ ] Check Java, C++ and Python runs on a preview deploy (jsDelivr is blocked in the build session)
- [ ] CLAUDE.md §8, §10, §13 for F36 (needs the user's OK)
- [ ] Rapid prep still says Java and C++ cannot run (`RUNNABLE`)

### Task 1: format, harnesses, judge (in progress, main session)
`lib/drill/{sheet/types,judge,judged}.ts`, `lib/drill/harness/*`, `lib/domain/{problem-signature,complexity}.ts`, library wiring, `pnpm check:drill` in four languages. Finish the seam above and reserve the slug `complexity`.

### Task 2: 157 problems (already specified)
One file per topic in `lib/drill/sheet/`, each answer passing `pnpm check:drill`.

### Task 3: database, actions, dependencies
Files: create `prisma/migrations/20261222120000_practice_languages/migration.sql`, `lib/drill/growth.ts`; modify `package.json`, `lib/domain/problems.ts`, `lib/drill/library.ts`, `app/actions/problems.ts`, `scripts/db/smoke-constraints.ts`; tests `tests/structure/problems-schema.test.ts`, `tests/app/problem-actions.test.ts`.

First: `pnpm add @codemirror/lang-java @codemirror/lang-cpp @lezer/common @lezer/javascript @lezer/java @lezer/cpp`.
```ts
PROBLEM_LANGUAGES = ["javascript", "python", "java", "cpp"]
casesIn(p: Problem, l: ProblemLanguage): number | null       // library.ts
growthCases(p: Problem): { n: number; args: unknown[] }[]    // rand seeded by slug; drops sizes over 40,000 bytes
growthInputs(slug: string): Promise<Result<{ size: string; sizes: { n: number; args: unknown[] }[] }>>
```
Tests (RED: the enum has four values, the constant two):
```ts
expect([...PROBLEM_LANGUAGES]).toEqual(/enum CodeLanguage \{([^@]*)/.exec(schema)![1].trim().split(/\s+/));
expect(langMig.trim()).toBe('ALTER TABLE "problem_submissions" DROP CONSTRAINT IF EXISTS "problem_submissions_language";');
// python, java, cpp on two-sum: no counts → refused; {3 of 3} → refused; {passed: 2, total} → stored
// java on "debounce" → refused, create not called
expect(Object.keys(growth.value)).toEqual(["size", "sizes"]);  // never the class: that is the answer
expect(growth.value.sizes.length).toBeGreaterThanOrEqual(4);
// growthInputs: "debounce", switch off, over the burst limit → refused
```
- Drop `problem_submissions_language` from `CHECKS` and the smoke rows; add a smoke row for `ruby` expecting `22P02`.
- The "no client file loads the library" test becomes an import-graph walk: no practice client file may reach `lib/drill/{library,bank,js-bank,judged}` or `sheet/*` (except `types`). Clients do need the harness and tracer.

Commit: `feat(practice): accept Java and C++ submissions`

### Task 4: workers and run engine
Files: create `lib/shared/runtimes.ts`, `public/workers/{java,cpp,wasm-run,js-trace}.js`, `components/{run-engine,code-runner}.ts`; modify `public/workers/py-runner.js`, `next.config.ts`; tests `tests/drill/{run-engine,workers}.test.ts`.
```ts
RUNTIMES: Record<"python" | "java" | "cpp", { base: string; megabytes: number }>; workerCsp(): string
interface RunProgress { phase: "loading" | "compiling" | "running"; line: string }
interface RunEngine {
  execute(l: ProblemLanguage, files: Record<string, string>, stdin: string, o: { budgetMs: number; onProgress(p: RunProgress): void }): Promise<{ stdout: string; trap: string | null } | { error: string }>;
  dispose(): void }
createRunEngine(spawn?: (url: string) => WorkerLike): RunEngine
runCases(engine, l, code, judge: Judge, count: number, onProgress): Promise<ProblemRun>
useCodeRunner(judge: Judge | null): { run(l, code, count): Promise<ProblemRun>; progress: RunProgress | null; engine: RunEngine }
```
Messages: compile `{id, files, args?}` → any number of `{id, progress}`, then `{id, wasm}` or `{id, error}`; run `{id, kind, wasm | program, stdin}` → `{id, stdout, trap}`.

Tests, with a fake `spawn`:
```ts
// from 0: "S0 R1 S1" then a trap; from 2: "S2 R3 D"
expect(run.results.map((r) => r.passed)).toEqual([true, false, true]);
expect(run.results[1].actual).toBe("array element access out of bounds");
expect(compiles).toBe(1);
// trap with no case open → run.error, one start only
// silent program → error /Stopped after 10 s/; program worker terminated, compiler kept
// "solution.cpp:7:3: error: x" → "Line 7: x"; an error in Main.java or main.cc → /Keep the names from the starter/
// workers under node:vm: makeWasi({ stdin }) fd_read and fd_write round-trip over a fake memory
// each worker names its RUNTIMES base; workerCsp() has no 'self', has worker-src 'none'; headers() sends it on /workers/:path*
```
- Classic scripts, with `import()` for CDN modules. TeaVM and Pyodide need `'unsafe-eval'`.
- TeaVM needs WebAssembly GC; a browser without it gets a plain message.
- 10 s to run, 120 s to load and compile. Cache the last wasm by file contents.
- Keep the member's own output to 100 lines a case; never drop a marked line.
- C++ progress is `done / total × megabytes`: the loader reports unpacked bytes.
- `py-runner.js` keeps `{code, entry, cases}` for rapid prep and adds `{program, stdin}`.
- Verify with Playwright, routing `cdn.jsdelivr.net` to local copies.

Commit: `feat(practice): run Java and C++ in the browser`

### Task 5: editor
Files: create `app/(app)/practice/[slug]/code-language.ts`; modify `code-editor.tsx`, `workbench.tsx`, `problem-panel.tsx`, `results-panel.tsx`, `types.ts`, `page.tsx` beside it; test `tests/app/problem-workbench.test.tsx` (mock the actions).

Produces `EDITOR_LANGUAGE: Record<ProblemLanguage, { support(): LanguageSupport; indent: string }>`; `ProblemView.judge` replaces `python`; `CodeEditor` gains `readOnly?: boolean` and `markLine?: number | null`.
```ts
expect(EDITOR_LANGUAGE.java.support().language.name).toBe("java");  // and "cpp"; four-space indent
expect(html).toMatch(/<select[^>]*aria-label="Language"/);          // four options on two-sum, no select on debounce
```
- Four languages overflow `.seg` at 1360px: use the list's `.field-inline` select. Reset becomes an `.icon-btn`.
- Remember the last language (`rf-practice-language`); the Solution tab opens in it.
- Any `run.error` submits nothing, titled "The tests didn't run to the end".

Commit: `feat(practice): write Java and C++ in the editor`

### Task 6: trace engine
Files, 6a: create `lib/domain/trace.ts`, `lib/drill/trace/{costs,instrument,runtime-js,program,measure}.ts`; tests `tests/domain/trace.test.ts`, `tests/drill/trace-js.test.ts`.
Files, 6b: create `lib/drill/trace/runtime-{java,cpp,python}.ts`; test `tests/drill/trace-native.test.ts` (`skipIf` no compiler; export a raw-stdout runner from `scripts/catalog/native.ts`).
```ts
type TraceValue = { k: "num" | "str" | "bool" | "nil"; v: string } | { k: "ref"; id: number }
type TraceCell = { id: number; more: number } & ({ shape: "array" | "set"; items: TraceValue[] } | { shape: "map"; entries: [TraceValue, TraceValue][] } | { shape: "object"; type: string; fields: [string, TraceValue][] })
interface TraceStep { line: number; steps: number; cells: number; frames: { name: string; vars: [string, TraceValue][] }[]; heap: TraceCell[] }
interface GrowthPoint { n: number; steps: number; peak: number; lines: Record<number, number> }
readTrace(stdout): { steps: TraceStep[]; pointers: [array: string, index: string][]; cut: boolean }
readGrowth(stdout, n): { point: GrowthPoint | null; unknown: string[] }
growthReport(points, unknown): { time: GrowthClass | null; space: GrowthClass | null; lines: { line: number; steps: number; cls: GrowthClass | null }[] }
instrument(l: "javascript" | "java" | "cpp", code): Result<{ code: string; unknown: string[]; pointers: [string, string][] }>
traceProgram(l: CodeLanguage, judge: Pick<Judge, "signature" | "resultFrom">, code, mode: "walk" | "growth"): Result<Record<string, string>>
measureJs(judge, code, cases: { n: number; args: unknown[] }[]): ReturnType<typeof growthReport> & { points: GrowthPoint[] }
```
Records after U+001E: `T` step, `G` totals (last wins), `U` unknown calls, `P` index pairs, `X` cut at 2,000 steps.
```ts
// sum: `let t = 0` / `for (const x of nums)` / `t += x` / `return t`
expect(points.map((p) => p.steps)).toEqual([19, 35]);   // n = 8, 16: 2n + 3
expect(points.map((p) => p.peak)).toEqual([3, 3]);      // frame, t, x
// `return [...nums].sort((a, b) => a - b)`, n = 8 → 1 + 8 + 24 = 33
// includes() in a loop → "n^2"; nums.frobnicate() → unknown ["frobnicate"], both classes null
// while (true) {} → 2,000 steps, cut
expect(out.code.split("\n")).toHaveLength(code.split("\n").length);
// native: sum in four languages → 19 steps, peak 3
// native Java compiles: `int best; if (…) best = 1; else best = 0; while (true) { if (best > 3) return best; best++; }`
```
Rules:
- A loop header costs one step per check, k + 1. Creating k cells costs k. String `+` and expression lambdas belong to their statement.
- Never insert a newline. Brace single-statement bodies; keep a label on its loop. A literal `true` or empty condition takes its step inside the body, or javac reports a missing return.
- Java names a variable only once definitely assigned. Pass locals as a thunk (JS), values (Java), pointers (C++).
- The outermost call's parameters are the input. Top-level and static variables form a bottom frame.
- TeaVM and C++ have no reflection: inject a field visitor into every class the member declares; the runtime covers our four node types.
- `r.f(x)` becomes `on(r, "f").f(x)`: evaluates `r` once, charges by runtime type.
- C++ charges copies: by-value containers, `auto b = a`, by-value range-for.
- Recount memory after charged steps pass a sixteenth of the last count: linear cost, peak within about 6%.
- Python: `sys.settrace` for lines and locals, `ast` for calls, slices and `in`.

Commits: `feat(practice): trace and measure JavaScript`, `feat(practice): trace Java, C++ and Python`

### Task 7: visualiser
Files: create `lib/domain/trace-view.ts`, `app/(app)/practice/[slug]/visualiser/{visualiser,walk,structures,growth,growth-chart}.tsx` and `use-tracer.ts`; modify `workbench.tsx`, `app/globals.css`; tests `tests/domain/trace-view.test.ts`, `tests/app/visualiser.test.tsx`.
```ts
structuresOf(step, pointers): Structure[]   // array | grid | map | set | list | tree | graph | object
layoutTree(heap, root): { id: number; x: number; y: number }[]
changedSince(prev: TraceStep | null, step: TraceStep): Set<string>
```
**Layout.** "Visualise" in the editor head sets `data-mode="visualise"` on `.workbench`. Problem and Results stay mounted but hidden; the editor goes read-only with the current line marked, so trace and code cannot disagree. "Back to editing" returns.
- 1360px up: code 4.5fr, visualiser 9fr. 1024px up: 5fr and 7fr, one row.
- Phone: editor hidden; a three-line code strip, current line in the middle.
- The panel uses a container query: from 700px, structures beside a 240px column of variables and call stack; below that, stacked.
- The stepper sits under the head, sticky, because the helper covers the bottom-right corner: First, Back, Next, Last, a native range, "Step 12 of 240". No play button; holding an arrow key does that.
- Growth: Time | Space `.seg`, SVG chart (measured in spark, references in `--color-line-strong`, all labelled in text), then a per-line table whose rows mark the editor line.
- Load with `next/dynamic`. No button when `judge` is null.
```ts
expect(html).toContain("Step 1 of 9");
expect(html).toContain("Steps grew like O(n) on these inputs, n = 8 to 256");
expect(unknownHtml).toContain("frobnicate"); expect(unknownHtml).not.toContain("grew like");
expect(html).not.toMatch(/\d%/);
// no setInterval, setTimeout or requestAnimationFrame under visualiser/
// i = 2 with pair [nums, i] → pointer under cell 2; i = 9 of 4 → none; a cyclic list ends with "back to"
```
A size over 3 s ends the series and says where; under four points, "couldn't tell".

Commit: `feat(practice): visualise code, step by step and as it grows`

### Task 8: lessons
Files: create `lib/content/complexity/{types,lessons,by-class}.ts`, `lib/domain/complexity-figures.ts`, `app/(app)/practice/complexity/{page,loading}.tsx`, `complexity/[lesson]/{page,loading,figure,check}.tsx`; tests `tests/content/complexity.test.ts`, `tests/app/page-waits.test.ts` (both pages, 1 wait).
```ts
interface Lesson { slug: string; title: string; blurb: string; theory: string[]; example: { signature: ProblemSignature; code: string; sizes: number[]; input(n: number): unknown[]; time: GrowthClass; space: GrowthClass; notes: string[] }; figure: FigureId; check: { q: string; options: string[]; answer: number; why: string }[] }
lessonFor(cls: GrowthClass): string   // by-class.ts imports no content
```

| # | Slug | Example (time / space) | Figure |
|---|---|---|---|
| 1 | counting-steps | Sum an array (n / 1) | Step a loop, tally per line |
| 2 | big-o | Max then min (n / 1) | Slide constant and n; curves cross |
| 3 | constant | First plus last (1 / 1) | Jump to a box vs walk to it |
| 4 | best-and-worst | Search, target absent (n / 1) | Move the target |
| 5 | nested-loops | Duplicate by pairs (n² / 1) | Fill the pair grid |
| 6 | halving | Binary search (log n / 1) | Halve a bar |
| 7 | merge-sort | Merge sort (n log n / n) | Levels × work per level |
| 8 | branching | Count subset sums (2ⁿ / n) | Grow a call tree |
| 9 | space | Reversed copy (n / n) | Call stack rises and unwinds |
| 10 | remembering | Memoised Fibonacci (n / n) | Same tree, memo on or off |
| 11 | doubling | Array that doubles (n / n) | Push; watch copies |
| 12 | reading-limits | Two-sum with a map (n / n) | Slide n, read steps per class |

```ts
// each lesson: measureJs → [time, space] equals what it states; answer < options.length
// lessonFor(every GrowthClass) is a real slug; figures use no timer
expect(halvings(16)).toEqual([16, 8, 4, 2, 1]); expect(pairs(4)).toBe(6);
```
Both pages: session, then `requireFeaturePage("problems")`. Related problems: up to four whose `growth.time` matches.

Commit: `feat(practice): lessons on time and space complexity`

### Task 9: list
Files: modify `lib/domain/problems.ts`, `app/(app)/practice/{page,problem-list}.tsx`; tests `tests/domain/problems.test.ts`, `tests/app/problem-list.test.tsx`.

Produces `"topic"` in `PROBLEM_SORTS` ("By topic") and `groupByTopic(cards, status): { topic: string; cards: ProblemCard[]; solved: number }[]`: `SHEET_TOPICS` order, then JavaScript topics as first seen.
```ts
expect(groups.map((g) => g.topic)).toEqual(["Arrays", "Graphs", "Timers"]);
expect(render({ sort: "topic" })).toMatch(/Arrays<\/h2>[\s\S]*?\d+ of \d+ solved/);
expect(render()).toContain('href="/practice/complexity"');
```
Counts use the whole topic, not the filtered rows. `topicCounts` takes the same order.

Commit: `feat(practice): group problems by topic`

### Task 10: docs
`docs/product/specs.md`: F36 section, `problem_submissions` constraints (line 324), F35's language text. Strike PENDING lines. `claude-md.test.ts` needs no CLAUDE.md edit. For the user to approve: §8 Java and C++ runtimes; §10 `practice/`, `drill/{sheet,harness,trace}`, `content/complexity`; §13 `ProblemProgress`, `ProblemSubmission`.

Commit: `docs(practice): F36`

## Review focus for neji
- Instrumented code that behaves differently: evaluation order, `continue` in a braced body, C++ reference returns, shadowed names.
- A trap or endless loop on the last case, or before the first: no lost case, no restart loop.
- The CSP against real Pyodide, TeaVM and clang on preview; rapid prep's Python shares the header.
- A growth class shown with an uncosted call, a truncated run or under four sizes.
- Phone and 1024px: the stepper stays reachable, and leaving Visualise restores draft, results and notes.
