export type TraceMode = "walk" | "growth";

/** Steps a walk shows before it stops, and how much of a big structure it draws. The same in every language. */
export const MAX_WALK_STEPS = 2000;
export const MAX_ITEMS = 64;
export const MAX_CELLS = 64;
/** A walk's report never grows past this, whatever it draws. */
export const MAX_WALK_BYTES = 8_000_000;
