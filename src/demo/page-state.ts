import { DEMO_TEXTS, FLOW_TEXTS } from "../display/page-texts.js";
import { QUESTION_IDS } from "../engine/types.js";
import type { Answers, ReviewComment } from "../engine/types.js";

// What the demo page shows, what it compares it with, and which paste it remembers.
// Pure: no DOM, no storage, no network. Comment lists are kept by identity, never copied or changed.

/**
 * Where the shown review comes from: nothing yet (the empty state), the example, the after-fix example
 * or the user's pasted review.
 */
export type Source = "none" | "sample" | "after-fix" | "pasted";

export interface PageState {
  readonly source: Source;
  /** The shown review. Empty in the empty state. */
  readonly comments: readonly ReviewComment[];
  /** What the check again panel compares the shown review with; null hides the panel. */
  readonly earlier: readonly ReviewComment[] | null;
  /** Where `earlier` came from; null exactly when `earlier` is null. */
  readonly earlierSource: Source | null;
  /**
   * The most recent successful paste from either paste box; null when the page opens and after
   * the example button. Memory only.
   */
  readonly lastPaste: readonly ReviewComment[] | null;
}

/** The shown review of the empty state. */
const EMPTY: readonly ReviewComment[] = Object.freeze([]);

function state(
  source: Source,
  comments: readonly ReviewComment[],
  earlier: readonly ReviewComment[] | null,
  earlierSource: Source | null,
  lastPaste: readonly ReviewComment[] | null,
): PageState {
  return Object.freeze({ source, comments, earlier, earlierSource, lastPaste });
}

/** The page opens empty: no review, nothing to compare and no paste. Nothing from the example is shown. */
export function startState(): PageState {
  return state("none", EMPTY, null, null, null);
}

/** The example button: the example, with the comparison and the last paste forgotten. */
export function afterExample(_current: PageState, example: readonly ReviewComment[]): PageState {
  return state("sample", example, null, null, null);
}

/** "Show my yokai" with a paste that loaded without problems: shows the paste, with no comparison. */
export function afterPaste(_current: PageState, pasted: readonly ReviewComment[]): PageState {
  return state("pasted", pasted, null, null, pasted);
}

/**
 * "Check again" with a paste that loaded without problems: the paste is compared with the last paste,
 * or with the shown review when there is no last paste, and becomes the last paste.
 * In the empty state there is nothing to compare with (the page hides the check again part there).
 */
export function afterRecheckPaste(current: PageState, pasted: readonly ReviewComment[]): PageState {
  if (current.lastPaste !== null) {
    return state("pasted", pasted, current.lastPaste, "pasted", pasted);
  }
  if (current.source === "none") {
    return state("pasted", pasted, null, null, pasted);
  }
  return state("pasted", pasted, current.comments, current.source, pasted);
}

/** "Try a re-check with the sample": the example compared with the after-fix example. The last paste is kept. */
export function afterSampleRecheck(
  current: PageState,
  sample: readonly ReviewComment[],
  afterFix: readonly ReviewComment[],
): PageState {
  return state("after-fix", afterFix, sample, "sample", current.lastPaste);
}

/**
 * A folder was read. The user's own review stays as it is. Otherwise the example is never left on screen
 * as if it were the user's app: the last paste is shown (no comparison) when there is one, else the empty state.
 */
export function afterFolder(current: PageState): PageState {
  if (current.source === "pasted") {
    return state(current.source, current.comments, current.earlier, current.earlierSource, current.lastPaste);
  }
  if (current.lastPaste !== null) {
    return state("pasted", current.lastPaste, null, null, current.lastPaste);
  }
  return startState();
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

/** Which parts of the results and check again the page shows for a state. */
export interface PageView {
  /** The results view (guide, count row, source note, groups); false shows only the heading and results-empty. */
  readonly results: boolean;
  /** The whole check again part. */
  readonly checkAgain: boolean;
  /** The sample re-check button: only while the example (or the after-fix example) is shown. */
  readonly sampleRecheck: boolean;
  /** results-heading-example while the example is shown, results-heading otherwise. */
  readonly resultsHeading: string;
  /** example-source-note under results-guide: only while the example (or the after-fix example) is shown. */
  readonly exampleNote: boolean;
}

export function describeView(current: PageState): PageView {
  const shown = current.source !== "none";
  const example = current.source === "sample" || current.source === "after-fix";
  return Object.freeze({
    results: shown,
    checkAgain: shown,
    sampleRecheck: example,
    resultsHeading: example ? FLOW_TEXTS.resultsHeadingExample : FLOW_TEXTS.resultsHeading,
    exampleNote: example,
  });
}

/** The chosen answers: a question with no key is unanswered. */
export type ChosenAnswers = Readonly<Partial<Answers>>;

/**
 * The answers the engine gets: Not sure for every unanswered question, so a review sorted before every
 * question is answered is never less urgent than the answers could make it ("Not sure" counts as "Yes").
 */
export function fillUnanswered(chosen: ChosenAnswers): Answers {
  return Object.freeze({
    Q1: chosen.Q1 ?? "Not sure",
    Q2: chosen.Q2 ?? "Not sure",
    Q3: chosen.Q3 ?? "Not sure",
    Q4: chosen.Q4 ?? "Not sure",
    Q5: chosen.Q5 ?? "Not sure",
    Q6: chosen.Q6 ?? "Not sure",
  });
}

/** True when at least one question has a chosen answer. */
export function hasChosenAnswer(chosen: ChosenAnswers): boolean {
  return QUESTION_IDS.some((question) => chosen[question] !== undefined);
}
