import type { LoadProblem } from "./problems.js";

export type LoadResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly problems: readonly LoadProblem[] };
