/**
 * The fixed cost of each agent's call: system prompt and output schema, as they
 * stand in the code today. Read-only, offline — the measured cost of real runs
 * is `pnpm tokens:calibrate`.
 *
 *   pnpm audit:ai
 */
import { auditRows, estimate } from "./ai-audit-rows";

async function main() {
  const rows = await auditRows();
  const line = (cells: string[]) =>
    [cells[0].padEnd(26), cells[1].padEnd(24), ...cells.slice(2).map((c) => c.padStart(14))].join(" ");
  const size = (chars: number) => `${chars} (~${estimate(chars)})`;

  console.log(line(["agent", "version", "system", "schema", "total"]));
  console.log("-".repeat(96));
  for (const r of rows) {
    console.log(
      line([r.agent, r.promptVersion, size(r.system.length), size(r.schemaChars), size(r.system.length + r.schemaChars)]),
    );
  }
  console.log("\nEstimate: characters ÷ 4. Excludes the run's own data and reasoning tokens.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
