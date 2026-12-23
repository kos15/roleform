# F36: Java and C++, the code visualiser, the full problem sheet, and the complexity lessons

Extends F35 (docs/product/specs.md). Decided with hokage on 2026-12-22. No model call anywhere (N12, N13), no quota
(N22), nothing new stored, behind the existing `problems` switch.

## 1. Languages

| | Runs | Loaded from | First load |
|---|---|---|---|
| JavaScript | server, QuickJS (unchanged) | – | – |
| Python | browser worker, Pyodide 0.26.4 (unchanged) | jsDelivr | ~10 MB |
| Java | browser worker, javac + TeaVM, `@live-codes/java-wasm@0.1.0` | jsDelivr | ~3 MB |
| C++ | browser worker, clang, `@yowasp/clang@22.0.0-git20695-13` | jsDelivr | ~25 MB |

- A compiler sits in one worker; the member's program runs in a second (`public/workers/wasm-run.js`), so an endless
  loop kills only the program.
- A program reads every case on stdin and answers on stdout, one line per event, each starting with U+001E:
  `S<i>` case started, `R<json>` its result, `E<message>` it threw, `D` all done. Everything else printed is the
  member's own output. A trap (Java array index, C++ abort) ends the program, so the page marks the case that was open
  as failed and starts the same compiled program again from the next case.
- U+0001 and U+0002 cannot be used as markers: javac uses them as placeholders in string joins.
- The browser reports counts exactly as Python does (`browserRun`). Counts are the member's own record: they never feed
  a ranking or a comparison between members.
- Migration `practice_languages`: only `DROP CONSTRAINT IF EXISTS "problem_submissions_language"`. The enum
  `code_language` already holds exactly the four languages; a test pins `PROBLEM_LANGUAGES` to it. Never restore the
  CHECK: existing rows would fail it.
- `/workers/:path*` gets a CSP header: `default-src 'none'`, scripts from `'self'` and the exact CDN paths,
  `connect-src` the CDN only and never `'self'`. Code in a worker, ours, a CDN's or pasted, cannot call our own origin.
- A submission that did not compile, load or finish records nothing.

## 2. The problem format (`lib/drill/sheet/types.ts`)

One file per category in `lib/drill/sheet/`. Rapid prep's `BANK` and `VALUE_TYPES` (its AI contract) do not change.
Slugs are permanent (member rows point at them); `complexity` is reserved. Statements, tests and answers are our own
words. No company names, no source named.

Types beyond F26's: `char[]`, `string[][]`, `char[][]`, `ListNode`, `TreeNode`, `NextNode`, `GraphNode`.
Class problems (a stack, a queue) list their methods. A result is judged as returned, from the first argument, or from
its first k items. Matching is exact, order-free, or one of four named checkers.
Every problem states `growth`: what n is, and the time and space class our own answer shows when measured.

`pnpm check:drill` runs every answer in all four languages natively, plus the growth check on the JavaScript answer.

## 3. The visualiser

Two views in the workbench, both computed in the browser from the member's current code.

**Walk through** one test: the line about to run, every variable, structures drawn as what they are (arrays with their
index variables pointing in, maps, linked lists, trees, grids), the call stack, and two running meters: steps so far
and extra memory held.

**Growth**: the same code on growing inputs. Per line, how many steps it took and how that grew; overall, a chart of
steps and of peak extra memory against n beside the reference curves, and the class it fits.

*The cost model, the same in every language.* One statement run is one step. A built-in that walks k items is k steps;
sorting k items is k·log2 k; a library heap push or pop, and a C++ `map`/`set` operation, is log2 k. A hash lookup is
part of its statement. Memory is counted in cells: one per number, character or reference a live variable can reach,
plus one per open call, with the input left out and the answer counted.

*Honesty.* A call that is not in the cost table is named and the growth class is withheld. A fit that is not clear says
"couldn't tell". The claim is always "grew like O(n) on these inputs, n = 8 to 256", never a proof, never a score.

Growing inputs come from a server action (`growthInputs`), because `growth.input` lives with the answers.
Limits: 2,000 recorded steps, 3 s per run, 40,000 bytes of case data per size.

## 4. The lessons

`/practice/complexity` (list) and `/practice/complexity/[lesson]`. Each lesson: theory in plain words, one worked
example whose code is really run and measured by the same engine in tests, one figure the reader drives (slider and
step buttons, never a timer: §9), and a short check. Lessons link to problems of that class; the visualiser links to
the lesson for the class it found.

## 5. The list

Fourteen topics in learning order. "By topic" is a sort that groups rows under headings with `n of m solved`.
