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
  /** Where `earlier` came from; null exactly when `earlier` is null. */
  readonly earlierSource: Source | null;
  /**
   * The most recent successful paste from either paste box; null when the page opens and after
   * "Back to the sample". Memory only.
   */
  readonly lastPaste: readonly ReviewComment[] | null;
}

function state(
  source: Source,
  comments: readonly ReviewComment[],
  earlier: readonly ReviewComment[] | null,
  earlierSource: Source | null,
  lastPaste: readonly ReviewComment[] | null,
): PageState {
  return Object.freeze({ source, comments, earlier, earlierSource, lastPaste });
}

/** The page opens on the sample, with nothing to compare and no paste. */
export function startState(sample: readonly ReviewComment[]): PageState {
  return state("sample", sample, null, null, null);
}

/** "Show my yokai" with a paste that loaded without problems: shows the paste, with no comparison. */
export function afterPaste(_current: PageState, pasted: readonly ReviewComment[]): PageState {
  return state("pasted", pasted, null, null, pasted);
}

/**
 * "Check again" with a paste that loaded without problems: the paste is compared with the last paste,
 * or with the shown review when there is no last paste, and becomes the last paste.
 */
export function afterRecheckPaste(current: PageState, pasted: readonly ReviewComment[]): PageState {
  if (current.lastPaste !== null) {
    return state("pasted", pasted, current.lastPaste, "pasted", pasted);
  }
  return state("pasted", pasted, current.comments, current.source, pasted);
}

/** "Try a re-check with the sample": the sample compared with the after-fix sample. The last paste is kept. */
export function afterSampleRecheck(
  current: PageState,
  sample: readonly ReviewComment[],
  afterFix: readonly ReviewComment[],
): PageState {
  return state("after-fix", afterFix, sample, "sample", current.lastPaste);
}

/** "Back to the sample": the sample, with the comparison and the last paste forgotten. */
export function afterBackToSample(_current: PageState, sample: readonly ReviewComment[]): PageState {
  return state("sample", sample, null, null, null);
}

/**
 * The source note: "" unless the shown review is a paste; source-note-latest when it is compared with an
 * earlier paste; pasted-note otherwise (no comparison, or a comparison with a review that was not pasted).
 */
export function sourceNoteText(current: PageState): string {
  if (current.source !== "pasted") {
    return "";
  }
  return current.earlierSource === "pasted" ? DEMO_TEXTS.sourceNoteLatest : DEMO_TEXTS.pastedNote;
}
