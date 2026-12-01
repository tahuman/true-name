import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { DEMO_TEXTS, FLOW_TEXTS } from "../display/page-texts.js";
import { compareBanishNow, describeRecheckSummary } from "../display/recheck.js";
import { ANSWERS, CATEGORIES, QUESTION_IDS, SEVERITIES } from "../engine/types.js";
import type { Answer, Answers, ReviewComment } from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import {
  afterExample,
  afterFolder,
  afterPaste,
  afterRecheckPaste,
  afterSampleRecheck,
  describeView,
  fillUnanswered,
  hasChosenAnswer,
  sourceNoteText,
  startState,
} from "./page-state.js";
import type { ChosenAnswers, PageState, PageView, Source } from "./page-state.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function comment(
  id: string,
  severity: ReviewComment["severity"],
  category: ReviewComment["category"],
): ReviewComment {
  return Object.freeze({ id, title: `Title ${id}`, detail: `Detail ${id}`, file: "server.js", severity, category });
}

function list(...comments: ReviewComment[]): readonly ReviewComment[] {
  return Object.freeze(comments);
}

const EXAMPLE = list(comment("S-1", "high", "secret-exposure"), comment("S-2", "low", "harmless"));
const AFTER_FIX = list(comment("S-2", "low", "harmless"));

const USER_ANSWERS: Answers = Object.freeze({
  Q1: "Yes", Q2: "Yes", Q3: "No", Q4: "Yes", Q5: "No", Q6: "Not sure",
});

// First review: at Banish now with USER_ANSWERS are vulnerability (high), secret-exposure (medium, raised by Q2)
// and logic-bug (medium, raised by Q1). performance (low, raised by Q6) is at Banish soon.
const FIRST = list(
  comment("1", "high", "vulnerability"),
  comment("2", "medium", "secret-exposure"),
  comment("3", "medium", "logic-bug"),
  comment("4", "low", "performance"),
);
// Second review: at Banish now with USER_ANSWERS are vulnerability (medium, raised) and no-timeout (medium, raised by Q4).
// logic-bug (low, raised) is at Banish soon.
const SECOND = list(
  comment("1", "medium", "vulnerability"),
  comment("2", "low", "logic-bug"),
  comment("3", "medium", "no-timeout"),
);

const EMPTY_VIEW: PageView = {
  results: false,
  checkAgain: false,
  sampleRecheck: false,
  resultsHeading: FLOW_TEXTS.resultsHeading,
  exampleNote: false,
};
// 20.7: example-source-note only while the example (or the after-fix example) is shown.
const EXAMPLE_VIEW: PageView = {
  results: true,
  checkAgain: true,
  sampleRecheck: true,
  resultsHeading: FLOW_TEXTS.resultsHeadingExample,
  exampleNote: true,
};
const OWN_VIEW: PageView = {
  results: true,
  checkAgain: true,
  sampleRecheck: false,
  resultsHeading: FLOW_TEXTS.resultsHeading,
  exampleNote: false,
};

function isEmptyState(current: PageState): boolean {
  return (
    current.source === "none" &&
    current.comments.length === 0 &&
    current.earlier === null &&
    current.earlierSource === null &&
    current.lastPaste === null
  );
}

// ---------------------------------------------------------------------------
// The states of Requirement 19.1 (Feature: new-flow)
// ---------------------------------------------------------------------------

describe("page state: what each state shows (19.1)", () => {
  it("18.1: the page opens empty: no review, no results view, no check again part, heading Your yokai", () => {
    const opened = startState();
    expect(isEmptyState(opened)).toBe(true);
    expect(Object.isFrozen(opened)).toBe(true);
    expect(Object.isFrozen(opened.comments)).toBe(true);
    expect(describeView(opened)).toEqual(EMPTY_VIEW);
    expect(sourceNoteText(opened)).toBe("");
  });

  it("18.3: the example button shows the example with its heading, check again and the sample re-check button", () => {
    const shown = afterExample(startState(), EXAMPLE);
    expect(shown).toEqual({ source: "sample", comments: EXAMPLE, earlier: null, earlierSource: null, lastPaste: null });
    expect(shown.comments).toBe(EXAMPLE);
    expect(describeView(shown)).toEqual(EXAMPLE_VIEW);
    expect(sourceNoteText(shown)).toBe("");
  });

  it("18.3: the sample re-check keeps the example heading and the sample re-check button", () => {
    const recheck = afterSampleRecheck(afterExample(startState(), EXAMPLE), EXAMPLE, AFTER_FIX);
    expect(recheck.source).toBe("after-fix");
    expect(recheck.earlier).toBe(EXAMPLE);
    expect(describeView(recheck)).toEqual(EXAMPLE_VIEW);
  });

  it("18.4: a folder read with nothing pasted gives the empty state, from the start, the example and the after-fix example", () => {
    const fromStart = afterFolder(startState());
    const fromExample = afterFolder(afterExample(startState(), EXAMPLE));
    const fromAfterFix = afterFolder(afterSampleRecheck(afterExample(startState(), EXAMPLE), EXAMPLE, AFTER_FIX));
    for (const next of [fromStart, fromExample, fromAfterFix]) {
      expect(isEmptyState(next)).toBe(true);
      expect(describeView(next)).toEqual(EMPTY_VIEW);
    }
  });

  it("18.5: Show my yokai shows the paste with Your yokai, check again and no sample re-check button", () => {
    const pasted = afterPaste(afterFolder(startState()), FIRST);
    expect(pasted).toEqual({ source: "pasted", comments: FIRST, earlier: null, earlierSource: null, lastPaste: FIRST });
    expect(describeView(pasted)).toEqual(OWN_VIEW);
    expect(sourceNoteText(pasted)).toBe(DEMO_TEXTS.pastedNote);
  });

  it("18.5: Show my yokai while the example is shown replaces it with the paste", () => {
    const pasted = afterPaste(afterExample(startState(), EXAMPLE), FIRST);
    expect(pasted.comments).toBe(FIRST);
    expect(describeView(pasted)).toEqual(OWN_VIEW);
  });

  it("18.4: a folder read while the user's review is shown keeps it, with its comparison", () => {
    const rechecked = afterRecheckPaste(afterPaste(startState(), FIRST), SECOND);
    const next = afterFolder(rechecked);
    expect(next).not.toBe(rechecked);
    expect(next).toEqual(rechecked);
    expect(next.comments).toBe(SECOND);
    expect(next.earlier).toBe(FIRST);
    expect(describeView(next)).toEqual(OWN_VIEW);
  });

  it("18.4: a folder read with a remembered paste behind the after-fix example shows that paste, with no comparison", () => {
    const recheck = afterSampleRecheck(afterPaste(startState(), FIRST), EXAMPLE, AFTER_FIX);
    expect(recheck.lastPaste).toBe(FIRST);
    const next = afterFolder(recheck);
    expect(next).toEqual({ source: "pasted", comments: FIRST, earlier: null, earlierSource: null, lastPaste: FIRST });
    expect(describeView(next)).toEqual(OWN_VIEW);
  });

  it("9.2: Check again after a paste compares with that paste and shows source-note-latest", () => {
    const rechecked = afterRecheckPaste(afterPaste(startState(), FIRST), SECOND);
    expect(rechecked).toEqual({
      source: "pasted",
      comments: SECOND,
      earlier: FIRST,
      earlierSource: "pasted",
      lastPaste: SECOND,
    });
    expect(describeView(rechecked)).toEqual(OWN_VIEW);
    expect(sourceNoteText(rechecked)).toBe(DEMO_TEXTS.sourceNoteLatest);

    const comparison = compareBanishNow(rechecked.earlier ?? [], rechecked.comments, USER_ANSWERS);
    expect(comparison.tiles).toEqual([
      { category: "secret-exposure", before: 1, after: 0, stamp: "banished" },
      { category: "vulnerability", before: 1, after: 1, stamp: "still-here" },
      { category: "logic-bug", before: 1, after: 0, stamp: "banished" },
      { category: "no-timeout", before: 0, after: 1, stamp: "new" },
    ]);
    expect(describeRecheckSummary(comparison)).toBe("2 of 3 banished. 2 still need banishing.");
  });

  it("9.2: Check again while the example is shown compares with the example and shows pasted-note", () => {
    const rechecked = afterRecheckPaste(afterExample(startState(), EXAMPLE), SECOND);
    expect(rechecked.earlier).toBe(EXAMPLE);
    expect(rechecked.earlierSource).toBe("sample");
    expect(sourceNoteText(rechecked)).toBe(DEMO_TEXTS.pastedNote);
    expect(describeView(rechecked)).toEqual(OWN_VIEW);
  });

  it("Check again in the empty state (not reachable on the page) shows the paste with nothing to compare", () => {
    const rechecked = afterRecheckPaste(startState(), SECOND);
    expect(rechecked).toEqual({ source: "pasted", comments: SECOND, earlier: null, earlierSource: null, lastPaste: SECOND });
  });

  it("7.3: Show my yokai after a check again forgets the comparison", () => {
    const rechecked = afterRecheckPaste(afterPaste(startState(), FIRST), SECOND);
    const third = list(comment("9", "low", "harmless"));
    const next = afterPaste(rechecked, third);
    expect(next.earlier).toBeNull();
    expect(next.earlierSource).toBeNull();
    expect(next.lastPaste).toBe(third);
  });

  it("18.3, 18.6: the example button after a check again forgets the comparison and the last paste", () => {
    const rechecked = afterRecheckPaste(afterPaste(startState(), FIRST), SECOND);
    const shown = afterExample(rechecked, EXAMPLE);
    expect(shown).toEqual(afterExample(startState(), EXAMPLE));
    expect(describeView(shown)).toEqual(EXAMPLE_VIEW);
    // Nothing is remembered now, so a folder read empties the results again.
    expect(isEmptyState(afterFolder(shown))).toBe(true);
  });

  it("no input list is changed and every state is a new frozen object", () => {
    const opened = startState();
    const states = [
      afterExample(opened, EXAMPLE),
      afterPaste(opened, FIRST),
      afterRecheckPaste(opened, SECOND),
      afterSampleRecheck(opened, EXAMPLE, AFTER_FIX),
      afterFolder(opened),
    ];
    for (const next of states) {
      expect(next).not.toBe(opened);
      expect(Object.isFrozen(next)).toBe(true);
    }
    expect(isEmptyState(opened)).toBe(true);
    expect(EXAMPLE.map((item) => item.id)).toEqual(["S-1", "S-2"]);
    expect(FIRST.map((item) => item.id)).toEqual(["1", "2", "3", "4"]);
    expect(SECOND.map((item) => item.id)).toEqual(["1", "2", "3"]);
  });
});

describe("chosen answers (18.7, 18.9)", () => {
  it("no chosen answer: every question counts as Not sure", () => {
    expect(hasChosenAnswer({})).toBe(false);
    expect(fillUnanswered({})).toEqual({
      Q1: "Not sure", Q2: "Not sure", Q3: "Not sure", Q4: "Not sure", Q5: "Not sure", Q6: "Not sure",
    });
  });

  it("chosen answers are kept and only the unanswered ones become Not sure", () => {
    const chosen: ChosenAnswers = { Q2: "No", Q6: "Yes" };
    expect(hasChosenAnswer(chosen)).toBe(true);
    expect(fillUnanswered(chosen)).toEqual({
      Q1: "Not sure", Q2: "No", Q3: "Not sure", Q4: "Not sure", Q5: "Not sure", Q6: "Yes",
    });
  });

  const chosenArb: fc.Arbitrary<ChosenAnswers> = fc.record(
    {
      Q1: fc.constantFrom<Answer>(...ANSWERS),
      Q2: fc.constantFrom<Answer>(...ANSWERS),
      Q3: fc.constantFrom<Answer>(...ANSWERS),
      Q4: fc.constantFrom<Answer>(...ANSWERS),
      Q5: fc.constantFrom<Answer>(...ANSWERS),
      Q6: fc.constantFrom<Answer>(...ANSWERS),
    },
    { requiredKeys: [] },
  );

  it("for any chosen answers: answered questions keep their answer, the rest are Not sure, the input is unchanged", () => {
    fc.assert(
      fc.property(chosenArb, (chosen) => {
        const before = JSON.stringify(chosen);
        const filled = fillUnanswered(chosen);
        for (const question of QUESTION_IDS) {
          expect(filled[question]).toBe(chosen[question] ?? "Not sure");
        }
        expect(hasChosenAnswer(chosen)).toBe(QUESTION_IDS.some((question) => question in chosen));
        expect(Object.isFrozen(filled)).toBe(true);
        expect(JSON.stringify(chosen)).toBe(before);
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Feature: new-flow, Property 7: Page state follows the example, paste, check again, sample re-check and folder rules
// ---------------------------------------------------------------------------

const commentArb: fc.Arbitrary<ReviewComment> = fc.record({
  id: fc.string({ maxLength: 6 }),
  title: fc.string({ maxLength: 12 }),
  detail: fc.string({ maxLength: 12 }),
  file: fc.string({ maxLength: 8 }),
  severity: fc.constantFrom(...SEVERITIES),
  category: fc.constantFrom(...CATEGORIES),
});

/** A review list. Not frozen, so a change by the page state would show up in the snapshot check. */
const reviewArb: fc.Arbitrary<ReviewComment[]> = fc.array(commentArb, { maxLength: 4 });

type Action =
  | { readonly kind: "example" }
  | { readonly kind: "paste"; readonly review: ReviewComment[] }
  | { readonly kind: "recheck"; readonly review: ReviewComment[] }
  | { readonly kind: "sample-recheck" }
  | { readonly kind: "folder" };

const actionArb: fc.Arbitrary<Action> = fc.oneof(
  fc.constant<Action>({ kind: "example" }),
  reviewArb.map((review): Action => ({ kind: "paste", review })),
  reviewArb.map((review): Action => ({ kind: "recheck", review })),
  fc.constant<Action>({ kind: "sample-recheck" }),
  fc.constant<Action>({ kind: "folder" }),
);

/** What the state must hold after an action (design.md, transition table changed by Requirement 18). */
interface Expected {
  readonly source: Source;
  readonly comments: readonly ReviewComment[] | "empty";
  readonly earlier: readonly ReviewComment[] | null;
  readonly earlierSource: Source | null;
  readonly lastPaste: readonly ReviewComment[] | null;
}

const EMPTY_EXPECTED: Expected = { source: "none", comments: "empty", earlier: null, earlierSource: null, lastPaste: null };

function expectedAfter(
  before: PageState,
  action: Action,
  example: readonly ReviewComment[],
  afterFix: readonly ReviewComment[],
): Expected {
  switch (action.kind) {
    case "example":
      return { source: "sample", comments: example, earlier: null, earlierSource: null, lastPaste: null };
    case "paste":
      return { source: "pasted", comments: action.review, earlier: null, earlierSource: null, lastPaste: action.review };
    case "recheck":
      if (before.lastPaste !== null) {
        return { source: "pasted", comments: action.review, earlier: before.lastPaste, earlierSource: "pasted", lastPaste: action.review };
      }
      return before.source === "none"
        ? { source: "pasted", comments: action.review, earlier: null, earlierSource: null, lastPaste: action.review }
        : { source: "pasted", comments: action.review, earlier: before.comments, earlierSource: before.source, lastPaste: action.review };
    case "sample-recheck":
      return { source: "after-fix", comments: afterFix, earlier: example, earlierSource: "sample", lastPaste: before.lastPaste };
    case "folder":
      if (before.source === "pasted") {
        return {
          source: before.source,
          comments: before.comments,
          earlier: before.earlier,
          earlierSource: before.earlierSource,
          lastPaste: before.lastPaste,
        };
      }
      return before.lastPaste !== null
        ? { source: "pasted", comments: before.lastPaste, earlier: null, earlierSource: null, lastPaste: before.lastPaste }
        : EMPTY_EXPECTED;
  }
}

function apply(
  current: PageState,
  action: Action,
  example: readonly ReviewComment[],
  afterFix: readonly ReviewComment[],
): PageState {
  switch (action.kind) {
    case "example":
      return afterExample(current, example);
    case "paste":
      return afterPaste(current, action.review);
    case "recheck":
      return afterRecheckPaste(current, action.review);
    case "sample-recheck":
      return afterSampleRecheck(current, example, afterFix);
    case "folder":
      return afterFolder(current);
  }
}

function expectedNote(expected: Expected): string {
  if (expected.source !== "pasted") {
    return "";
  }
  return expected.earlierSource === "pasted" ? DEMO_TEXTS.sourceNoteLatest : DEMO_TEXTS.pastedNote;
}

function expectedView(source: Source): PageView {
  if (source === "none") return EMPTY_VIEW;
  if (source === "pasted") return OWN_VIEW;
  return EXAMPLE_VIEW;
}

/** Checks one state against the expected fields, by identity for every list. */
function checkState(actual: PageState, expected: Expected): void {
  expect(actual.source).toBe(expected.source);
  if (expected.comments === "empty") {
    expect(actual.comments).toEqual([]);
  } else {
    expect(actual.comments).toBe(expected.comments);
  }
  expect(actual.earlier).toBe(expected.earlier);
  expect(actual.earlierSource).toBe(expected.earlierSource);
  expect(actual.lastPaste).toBe(expected.lastPaste);
  expect(actual.earlier === null).toBe(actual.earlierSource === null);
  expect(Object.isFrozen(actual)).toBe(true);
  expect(sourceNoteText(actual)).toBe(expectedNote(expected));
  expect(describeView(actual)).toEqual(expectedView(expected.source));
}

describe("Feature: new-flow, Property 7: Page state follows the example, paste, check again, sample re-check and folder rules", () => {
  it("every action sequence from the empty state matches the model (18.3, 18.4, 18.5, 18.8, 19.2)", () => {
    fc.assert(
      fc.property(reviewArb, reviewArb, fc.array(actionArb, { maxLength: 12 }), (example, afterFix, actions) => {
        const inputs: readonly (readonly ReviewComment[])[] = [
          example,
          afterFix,
          ...actions.flatMap((action) => ("review" in action ? [action.review] : [])),
        ];
        const snapshots = inputs.map((review) => JSON.stringify(review));

        let current = startState();
        checkState(current, EMPTY_EXPECTED);
        // A review of the user's is remembered when one is shown or kept as the last paste.
        for (const action of actions) {
          const expected = expectedAfter(current, action, example, afterFix);
          const next = apply(current, action, example, afterFix);
          expect(next).not.toBe(current);
          checkState(next, expected);
          if (action.kind === "folder") {
            // 19.2: after a folder read the page is empty exactly when no review of the user is remembered.
            const remembered = current.source === "pasted" || current.lastPaste !== null;
            expect(isEmptyState(next)).toBe(!remembered);
          }
          current = next;
        }

        // No input list is changed.
        expect(inputs.map((review) => JSON.stringify(review))).toEqual(snapshots);
      }),
      pbtParams(),
    );
  });
});
