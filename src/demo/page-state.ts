import { DEMO_TEXTS } from "../display/page-texts.js";
import type { ReviewComment } from "../engine/types.js";

// What the demo page shows, what it compares it with, and which paste it remembers.
// Pure: no DOM, no storage, no network. Comment lists are kept by identity, never copied or changed.

/** Where the shown review comes from: the sample, the after-fix sample or the user's pasted review. */
export type Source = "sample" | "after-fix" | "pasted";

export interface PageState {
  readonly source: Source;
  /** The shown review. */
  readonly comments: readonly ReviewComment[];
  /** What the check again panel compares the shown review with; null hides the panel. */
  readonly earlier: readonly ReviewComment[] | null;
  /** The most recent paste; null when the page opens and after "Back to the sample". Memory only. */
  readonly lastPaste: readonly ReviewComment[] | null;
}

function state(
  source: Source,
  comments: readonly ReviewComment[],
  earlier: readonly ReviewComment[] | null,
  lastPaste: readonly ReviewComment[] | null,
): PageState {
  return Object.freeze({ source, comments, earlier, lastPaste });
}

/** The page opens on the sample, with nothing to compare and no paste. */
export function startState(sample: readonly ReviewComment[]): PageState {
  return state("sample", sample, null, null);
}

/**
 * A paste that loaded without problems. It is compared with the paste before it, if there is one,
 * and becomes the paste the next one is compared with.
 */
export function afterPaste(current: PageState, pasted: readonly ReviewComment[]): PageState {
  return state("pasted", pasted, current.lastPaste, pasted);
}

/** "Try a re-check with the sample": the sample compared with the after-fix sample. The last paste is kept. */
export function afterSampleRecheck(
  current: PageState,
  sample: readonly ReviewComment[],
  afterFix: readonly ReviewComment[],
): PageState {
  return state("after-fix", afterFix, sample, current.lastPaste);
}

/** "Back to the sample": the sample, with the comparison and the last paste forgotten. */
export function afterBackToSample(_current: PageState, sample: readonly ReviewComment[]): PageState {
  return state("sample", sample, null, null);
}

/** The source note: pasted-note, source-note-latest (a paste with a comparison) or sample-note. */
export function sourceNoteText(current: PageState): string {
  if (current.source !== "pasted") {
    return DEMO_TEXTS.sampleNote;
  }
  return current.earlier === null ? DEMO_TEXTS.pastedNote : DEMO_TEXTS.sourceNoteLatest;
}

/** The next-paste hint is shown exactly while the shown review is a paste. */
export function showsNextHint(current: PageState): boolean {
  return current.source === "pasted";
}
