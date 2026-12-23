import { FOUNDATIONS } from "./foundations";
import { ARRAYS } from "./arrays";
import { LINKED_LISTS } from "./linked-lists";
import { STRINGS } from "./strings";
import { STACKS_QUEUES } from "./stacks-queues";
import { BINARY_SEARCH } from "./binary-search";
import { TWO_POINTERS } from "./two-pointers";
import { BINARY_TREES } from "./binary-trees";
import { BINARY_SEARCH_TREES } from "./binary-search-trees";
import { HEAPS } from "./heaps";
import { BACKTRACKING } from "./backtracking";
import { GREEDY } from "./greedy";
import { DYNAMIC_PROGRAMMING } from "./dynamic-programming";
import { GRAPHS } from "./graphs";
import type { SheetProblem } from "./types";

/** Every topic, in learning order. */
export const SHEET: SheetProblem[] = [
  ...FOUNDATIONS,
  ...ARRAYS,
  ...LINKED_LISTS,
  ...STRINGS,
  ...STACKS_QUEUES,
  ...BINARY_SEARCH,
  ...TWO_POINTERS,
  ...BINARY_TREES,
  ...BINARY_SEARCH_TREES,
  ...HEAPS,
  ...BACKTRACKING,
  ...GREEDY,
  ...DYNAMIC_PROGRAMMING,
  ...GRAPHS,
];
