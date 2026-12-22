/**
 * The measured half of the AI audit register (docs/product/ai-audit.md): one
 * row per agent, read from the code a real call uses. No side effects, so the
 * structure test can import it. No database, no key, no model call.
 */
import { asSchema } from "ai";
import type { z } from "zod";
import { AGENTS } from "../../lib/ai/agents/roster";
import type { DrillTopic } from "../../lib/domain/drill";

export interface AuditRow {
  agent: string;
  promptVersion: string;
  system: string;
  schemaChars: number;
  fields: string[];
}

export const estimate = (chars: number) => Math.ceil(chars / 4);

const topics: DrillTopic[] = [{ label: "Caching", necessity: "required", status: null }];
const bullets = (n: number) => Array.from({ length: n }, () => ({}));

/** What each per-run schema factory reads. Sizes are a full run's. */
const SAMPLES: Record<string, unknown> = {
  interview_questions: {
    mix: { technical: 3, system_design: 2, behavioral: 3, situational: 1, culture: 1, gap: 2 },
    bullets: bullets(24),
    requirements: bullets(25),
  },
  question_answer: { evidenceBullets: bullets(4), otherBullets: bullets(12) },
  revision_cards: { topics, count: 12 },
  quiz_round: { topics, count: 10 },
  // Python, so the schema carries `solution` (JavaScript omits it).
  coding_challenge: { topics, language: "python" },
};

export async function auditRows(): Promise<AuditRow[]> {
  return Promise.all(
    Object.values(AGENTS).map(async (agent) => {
      let schema = agent.schema as z.ZodType | ((input: unknown) => z.ZodType);
      if (typeof schema === "function") {
        if (!(agent.name in SAMPLES)) throw new Error(`No sample input for ${agent.name}'s schema.`);
        schema = schema(SAMPLES[agent.name]);
      }
      // The same conversion a real call uses.
      const json = await asSchema(schema).jsonSchema;
      return {
        agent: agent.name,
        promptVersion: agent.promptVersion,
        system: agent.system,
        schemaChars: JSON.stringify(json).length,
        fields: Object.keys(json.properties ?? {}),
      };
    }),
  );
}
