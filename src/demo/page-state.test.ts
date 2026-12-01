import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { DEMO_TEXTS } from "../display/page-texts.js";
import { compareBanishNow, describeRecheckSummary } from "../display/recheck.js";
import { CATEGORIES, SEVERITIES } from "../engine/types.js";
import type { Answers, ReviewComment } from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import {
  afterBackToSample,
  afterPaste,
  afterRecheckPaste,
  afterSampleRecheck,
  sourceNoteText,
  startState,
} from "./page-state.js";
import type { PageState, Source } from "./page-state.js";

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

// ---------------------------------------------------------------------------
// Examples (Feature: new-flow)
// ---------------------------------------------------------------------------

describe("page state: examples", () => {
  it("10.1: the page opens on the example with nothing to compare and no source note", () => {
    const opened = startState(EXAMPLE);
    expect(opened).toEqual({ source: "sample", comments: EXAMPLE, earlier: null, earlierSource: null, lastPaste: null });
    expect(Object.isFrozen(opened)).toBe(true);
    expect(sourceNoteText(opened)).toBe("");
  });

  it("7.3: Show my yokai shows the paste with no comparison and pasted-note", () => {
    const pasted = afterPaste(startState(EXAMPLE), FIRST);
    expect(pasted).toEqual({ source: "pasted", comments: FIRST, earlier: null, earlierSource: null, lastPaste: FIRST });
    expect(pasted.comments).toBe(FIRST);
    expect(pasted.lastPaste).toBe(FIRST);
    expect(sourceNoteText(pasted)).toBe(DEMO_TEXTS.pastedNote);
  });

  it("7.3: Show my yokai after a check again forgets the comparison", () => {
    const rechecked = afterRecheckPaste(afterPaste(startState(EXAMPLE), FIRST), SECOND);
    expect(rechecked.earlier).toBe(FIRST);
    const third = list(comment("9", "low", "harmless"));
    const next = afterPaste(rechecked, third);
    expect(next.comments).toBe(third);
    expect(next.earlier).toBeNull();
    expect(next.earlierSource).toBeNull();
    expect(next.lastPaste).toBe(third);
    expect(sourceNoteText(next)).toBe(DEMO_TEXTS.pastedNote);
  });

  it("9.2: check again from the example compares with the example and shows pasted-note", () => {
    const rechecked = afterRecheckPaste(startState(EXAMPLE), SECOND);
    expect(rechecked.source).toBe("pasted");
    expect(rechecked.comments).toBe(SECOND);
    expect(rechecked.earlier).toBe(EXAMPLE);
    expect(rechecked.earlierSource).toBe("sample");
    expect(rechecked.lastPaste).toBe(SECOND);
    expect(sourceNoteText(rechecked)).toBe(DEMO_TEXTS.pastedNote);
  });

  it("9.2: check again after a paste compares with that paste and shows source-note-latest", () => {
    const rechecked = afterRecheckPaste(afterPaste(startState(EXAMPLE), FIRST), SECOND);
    expect(rechecked.source).toBe("pasted");
    expect(rechecked.comments).toBe(SECOND);
    expect(rechecked.earlier).toBe(FIRST);
    expect(rechecked.earlierSource).toBe("pasted");
    expect(rechecked.lastPaste).toBe(SECOND);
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

  it("9.2: a second check again compares with the first check again paste", () => {
    const third = list(comment("9", "low", "harmless"));
    const state = afterRecheckPaste(afterRecheckPaste(startState(EXAMPLE), FIRST), third);
    expect(state.earlier).toBe(FIRST);
    expect(state.earlierSource).toBe("pasted");
    expect(state.lastPaste).toBe(third);
  });

  it("9.4: the sample re-check keeps the last paste, and a check again after it compares with that paste", () => {
    const recheck = afterSampleRecheck(afterPaste(startState(EXAMPLE), FIRST), EXAMPLE, AFTER_FIX);
    expect(recheck).toEqual({
      source: "after-fix",
      comments: AFTER_FIX,
      earlier: EXAMPLE,
      earlierSource: "sample",
      lastPaste: FIRST,
    });
    expect(recheck.lastPaste).toBe(FIRST);
    expect(sourceNoteText(recheck)).toBe("");

    const next = afterRecheckPaste(recheck, SECOND);
    expect(next.comments).toBe(SECOND);
    expect(next.earlier).toBe(FIRST);
    expect(next.earlierSource).toBe("pasted");
    expect(sourceNoteText(next)).toBe(DEMO_TEXTS.sourceNoteLatest);
  });

  it("9.2, 9.4: check again after the sample re-check with no paste compares with the after-fix example", () => {
    const recheck = afterSampleRecheck(startState(EXAMPLE), EXAMPLE, AFTER_FIX);
    expect(recheck.lastPaste).toBeNull();
    const next = afterRecheckPaste(recheck, SECOND);
    expect(next.earlier).toBe(AFTER_FIX);
    expect(next.earlierSource).toBe("after-fix");
    expect(sourceNoteText(next)).toBe(DEMO_TEXTS.pastedNote);
  });

  it("8.4: Back to the sample forgets the comparison and the last paste", () => {
    const rechecked = afterRecheckPaste(afterPaste(startState(EXAMPLE), FIRST), SECOND);
    const back = afterBackToSample(rechecked, EXAMPLE);
    expect(back).toEqual(startState(EXAMPLE));
    expect(back.comments).toBe(EXAMPLE);
    expect(sourceNoteText(back)).toBe("");
    // The next check again compares with the example, since nothing was pasted since.
    const next = afterRecheckPaste(back, SECOND);
    expect(next.earlier).toBe(EXAMPLE);
    expect(next.earlierSource).toBe("sample");
  });

  it("no input list is changed and every state is a new frozen object", () => {
    const opened = startState(EXAMPLE);
    const states = [
      afterPaste(opened, FIRST),
      afterRecheckPaste(opened, SECOND),
      afterSampleRecheck(opened, EXAMPLE, AFTER_FIX),
      afterBackToSample(opened, EXAMPLE),
    ];
    for (const next of states) {
      expect(next).not.toBe(opened);
      expect(Object.isFrozen(next)).toBe(true);
    }
    expect(opened).toEqual({ source: "sample", comments: EXAMPLE, earlier: null, earlierSource: null, lastPaste: null });
    expect(EXAMPLE.map((item) => item.id)).toEqual(["S-1", "S-2"]);
    expect(FIRST.map((item) => item.id)).toEqual(["1", "2", "3", "4"]);
    expect(SECOND.map((item) => item.id)).toEqual(["1", "2", "3"]);
  });
});

// ---------------------------------------------------------------------------
// Feature: new-flow, Property 7: Page state follows the paste, check again, sample re-check and back rules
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
  | { readonly kind: "paste"; readonly review: ReviewComment[] }
  | { readonly kind: "recheck"; readonly review: ReviewComment[] }
  | { readonly kind: "sample-recheck" }
  | { readonly kind: "back" };

const actionArb: fc.Arbitrary<Action> = fc.oneof(
  reviewArb.map((review): Action => ({ kind: "paste", review })),
  reviewArb.map((review): Action => ({ kind: "recheck", review })),
  fc.constant<Action>({ kind: "sample-recheck" }),
  fc.constant<Action>({ kind: "back" }),
);

/** The simple model of the page: the shown review with where it came from, and the last paste. */
interface Model {
  readonly shown: readonly ReviewComment[];
  readonly shownSource: Source;
  readonly lastPaste: readonly ReviewComment[] | null;
}

/** What the state must hold after an action, worked out from the model before it (design.md, transition table). */
interface Expected {
  readonly source: Source;
  readonly comments: readonly ReviewComment[];
  readonly earlier: readonly ReviewComment[] | null;
  readonly earlierSource: Source | null;
  readonly lastPaste: readonly ReviewComment[] | null;
}

function expectedAfter(
  model: Model,
  action: Action,
  example: readonly ReviewComment[],
  afterFix: readonly ReviewComment[],
): Expected {
  switch (action.kind) {
    case "paste":
      return { source: "pasted", comments: action.review, earlier: null, earlierSource: null, lastPaste: action.review };
    case "recheck":
      return model.lastPaste !== null
        ? { source: "pasted", comments: action.review, earlier: model.lastPaste, earlierSource: "pasted", lastPaste: action.review }
        : { source: "pasted", comments: action.review, earlier: model.shown, earlierSource: model.shownSource, lastPaste: action.review };
    case "sample-recheck":
      return { source: "after-fix", comments: afterFix, earlier: example, earlierSource: "sample", lastPaste: model.lastPaste };
    case "back":
      return { source: "sample", comments: example, earlier: null, earlierSource: null, lastPaste: null };
  }
}

function apply(
  current: PageState,
  action: Action,
  example: readonly ReviewComment[],
  afterFix: readonly ReviewComment[],
): PageState {
  switch (action.kind) {
    case "paste":
      return afterPaste(current, action.review);
    case "recheck":
      return afterRecheckPaste(current, action.review);
    case "sample-recheck":
      return afterSampleRecheck(current, example, afterFix);
    case "back":
      return afterBackToSample(current, example);
  }
}

function expectedNote(expected: Expected): string {
  if (expected.source !== "pasted") {
    return "";
  }
  return expected.earlierSource === "pasted" ? DEMO_TEXTS.sourceNoteLatest : DEMO_TEXTS.pastedNote;
}

/** Checks one state against the expected fields, by identity for every list. */
function checkState(actual: PageState, expected: Expected): void {
  expect(actual.source).toBe(expected.source);
  expect(actual.comments).toBe(expected.comments);
  expect(actual.earlier).toBe(expected.earlier);
  expect(actual.earlierSource).toBe(expected.earlierSource);
  expect(actual.lastPaste).toBe(expected.lastPaste);
  expect(actual.earlier === null).toBe(actual.earlierSource === null);
  expect(Object.isFrozen(actual)).toBe(true);
  expect(sourceNoteText(actual)).toBe(expectedNote(expected));
}

describe("Feature: new-flow, Property 7: Page state follows the paste, check again, sample re-check and back rules", () => {
  it("every action sequence from the start state matches the model (7.3, 8.4, 9.2, 9.4)", () => {
    fc.assert(
      fc.property(reviewArb, reviewArb, fc.array(actionArb, { maxLength: 12 }), (example, afterFix, actions) => {
        const inputs: readonly (readonly ReviewComment[])[] = [
          example,
          afterFix,
          ...actions.flatMap((action) => ("review" in action ? [action.review] : [])),
        ];
        const snapshots = inputs.map((review) => JSON.stringify(review));

        const start = startState(example);
        checkState(start, { source: "sample", comments: example, earlier: null, earlierSource: null, lastPaste: null });

        let current = start;
        let model: Model = { shown: example, shownSource: "sample", lastPaste: null };
        for (const action of actions) {
          const expected = expectedAfter(model, action, example, afterFix);
          const next = apply(current, action, example, afterFix);
          expect(next).not.toBe(current);
          checkState(next, expected);
          if (action.kind === "back") {
            expect(next).toEqual(startState(example));
          }
          current = next;
          model = { shown: expected.comments, shownSource: expected.source, lastPaste: expected.lastPaste };
        }

        // No input list is changed.
        expect(inputs.map((review) => JSON.stringify(review))).toEqual(snapshots);
      }),
      pbtParams(),
    );
  });
});
