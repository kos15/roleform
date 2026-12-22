/** Short ids for a prompt: `B1…`, `R1…`. A UUID costs ~22 tokens a time; the server maps refs back. */
export function refs(prefix: "B" | "R", n: number): string[] {
  return Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);
}

/** ref → id, in the order the items are listed in the prompt. */
export function refMap(prefix: "B" | "R", items: readonly { id: string }[]): Map<string, string> {
  return new Map(items.map((item, i) => [`${prefix}${i + 1}`, item.id]));
}
