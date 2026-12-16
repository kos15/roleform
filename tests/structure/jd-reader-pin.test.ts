/**
 * The shared JD cache (F2) is keyed by the system prompt version and the model, but the reading also
 * depends on three things the key cannot see: the posting-reader user-message builder, the
 * JdAnalysisSchema (its field descriptions are model-facing), and the agent definition (effort, token
 * cap). Change any of them and every cached reading was made by a different reader. This pins their
 * source together with the version, so the change cannot ship without bumping it.
 */
import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { PROMPT_VERSIONS } from "@/lib/ai/system-prompts";
import { sourceOf } from "./files";

const FILES = ["lib/ai/prompts/posting-reader.ts", "lib/ai/schemas/jd-analysis.ts", "lib/ai/agents/posting-reader.ts"];
const PIN = { version: "analyze-jd@4", sha256: "79b7d6f8c96adeca33109402afeaa0864296a1571fe172aaa12894ed67ce10be" };

const hash = () => createHash("sha256").update(FILES.map((f) => `${f}\n${sourceOf(f)}`).join("\n---\n")).digest("hex");

it("a change to the JD reader bumps PROMPT_VERSIONS.analyzeJd", () => {
  if (PROMPT_VERSIONS.analyzeJd === PIN.version) {
    expect(hash(), "changed the JD reader without bumping PROMPT_VERSIONS.analyzeJd: bump it and update this pin").toBe(PIN.sha256);
  } else {
    expect(PIN.version, "PROMPT_VERSIONS.analyzeJd was bumped: update PIN in this test").toBe(PROMPT_VERSIONS.analyzeJd);
  }
});

it.each(FILES)("%s warns that a change invalidates the shared JD cache", (f) => {
  const head = sourceOf(f).split("\n").slice(0, 3).join("\n");
  expect(head).toMatch(/bump PROMPT_VERSIONS\.analyzeJd/);
});
