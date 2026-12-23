import { describe, expect, it } from "vitest";
import { runJsCases } from "@/lib/drill/sandbox";

const two = [{ args: [1, 2], expected: 3 }, { args: [2, 2], expected: 5 }];

describe("rapid prep's JavaScript runner", () => {
  it("runs each test and shows what came back", async () => {
    expect(await runJsCases("function add(a, b) { return a + b; }", "add", two)).toEqual([
      { passed: true, input: "[1,2]", expected: "3", actual: "3" },
      { passed: false, input: "[2,2]", expected: "5", actual: "4" },
    ]);
  });
  it("says what went wrong in plain words", async () => {
    const said = async (code: string) => (await runJsCases(code, "add", two.slice(0, 1)))![0].actual;
    expect(await said("const other = 1;")).toBe("Error: Function add is not defined");
    expect(await said("const add = () => { while (true) {} }")).toBe("Timed out (1s per test)");
    expect(await said("const add = (a) => add(a) + 1")).toBe("Stopped: the recursion went too deep");
    expect(await said("const add = (")).toMatch(/^SyntaxError/);
    expect(await said("const add = () => null.x")).toMatch(/^TypeError/);
  }, 15_000);
  it("lets a challenge log without breaking it", async () => {
    expect((await runJsCases("const add = (a, b) => { console.log(a, b); return a + b; }", "add", two.slice(0, 1)))![0].passed).toBe(true);
  });
  it("still works after many runs that would have broken a shared interpreter", async () => {
    const nots = `const z = ${"!".repeat(11_000)}1; function add() { return z; }`;
    await Promise.all(Array.from({ length: 12 }, () => runJsCases(nots, "add", two)));
    expect((await runJsCases("const add = (a, b) => a + b", "add", two))!.map((r) => r.passed)).toEqual([true, false]);
  }, 20_000);
});
