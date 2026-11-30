import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { DEMO_TEXTS } from "../display/page-texts.js";
import { compareBanishNow, describeRecheckSummary } from "../display/recheck.js";
import { CATEGORIES, SEVERITIES, type Answers, type ReviewComment } from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import {
  afterBackToSample,
  afterPaste,
  afterSampleRecheck,
  showsNextHint,
  sourceNoteText,
  startState,
  type PageState,
} from "./page-state.js";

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

const SAMPLE = list(comment("S-1", "high", "secret-exposure"), comment("S-2", "low", "harmless"));
const AFTER_FIX = list(comment("S-2", "low", "harmless"));

// The answers used for the real-review check in this spec.
const USER_ANSWERS: Answers = Object.freeze({
  Q1: "Yes", Q2: "Yes", Q3: "No", Q4: "Yes", Q5: "No", Q6: "Not sure",
});
const ALL_NO: Answers = Object.freeze({ Q1: "No", Q2: "No", Q3: "No", Q4: "No", Q5: "No", Q6: "No" });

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
// Examples (property 8)
// ---------------------------------------------------------------------------

describe("page state: examples", () => {
  it("2.3: the page opens on the sample with nothing to compare", () => {
    const opened = startState(SAMPLE);
    expect(opened).toEqual({ source: "sample", comments: SAMPLE, earlier: null, lastPaste: null });
    expect(sourceNoteText(opened)).toBe(DEMO_TEXTS.sampleNote);
    expect(showsNextHint(opened)).toBe(false);
  });

  it("1.2, 2.1, 2.4: a first paste has no comparison, shows pasted-note and the hint", () => {
    const first = afterPaste(startState(SAMPLE), FIRST);
    expect(first.source).toBe("pasted");
    expect(first.comments).toBe(FIRST);
    expect(first.earlier).toBeNull();
    expect(first.lastPaste).toBe(FIRST);
    expect(sourceNoteText(first)).toBe(DEMO_TEXTS.pastedNote);
    expect(showsNextHint(first)).toBe(true);
  });

  it("1.1, 1.4, 7.1: a second paste is compared with the first, yokai by yokai, with the current answers", () => {
    const second = afterPaste(afterPaste(startState(SAMPLE), FIRST), SECOND);
    expect(second.comments).toBe(SECOND);
    expect(second.earlier).toBe(FIRST);
    expect(second.lastPaste).toBe(SECOND);
    expect(sourceNoteText(second)).toBe(DEMO_TEXTS.sourceNoteLatest);
    expect(showsNextHint(second)).toBe(true);

    const comparison = compareBanishNow(second.earlier ?? [], second.comments, USER_ANSWERS);
    expect(comparison.tiles).toEqual([
      { category: "secret-exposure", before: 1, after: 0, stamp: "banished" },
      { category: "vulnerability", before: 1, after: 1, stamp: "still-here" },
      { category: "logic-bug", before: 1, after: 0, stamp: "banished" },
      { category: "no-timeout", before: 0, after: 1, stamp: "new" },
    ]);
    expect(describeRecheckSummary(comparison)).toBe("2 of 3 banished. 2 still need banishing.");
  });

  it("1.5: the same two pastes give a new comparison when the answers change", () => {
    const second = afterPaste(afterPaste(startState(SAMPLE), FIRST), SECOND);
    const comparison = compareBanishNow(second.earlier ?? [], second.comments, ALL_NO);
    expect(comparison.tiles).toEqual([{ category: "vulnerability", before: 1, after: 0, stamp: "banished" }]);
    expect(describeRecheckSummary(comparison)).toBe("All 1 banished. No yokai left to banish now.");
  });

  it("1.3: a third paste is compared with the second", () => {
    const third = list(comment("9", "low", "harmless"));
    const state = afterPaste(afterPaste(afterPaste(startState(SAMPLE), FIRST), SECOND), third);
    expect(state.earlier).toBe(SECOND);
    expect(state.lastPaste).toBe(third);
  });

  it("1.6, 7.1: Back to the sample forgets the comparison and the last paste", () => {
    const back = afterBackToSample(afterPaste(afterPaste(startState(SAMPLE), FIRST), SECOND), SAMPLE);
    expect(back).toEqual({ source: "sample", comments: SAMPLE, earlier: null, lastPaste: null });
    expect(sourceNoteText(back)).toBe(DEMO_TEXTS.sampleNote);
    expect(showsNextHint(back)).toBe(false);
    // The next paste counts as a first paste.
    const next = afterPaste(back, SECOND);
    expect(next.earlier).toBeNull();
    expect(sourceNoteText(next)).toBe(DEMO_TEXTS.pastedNote);
  });

  it("1.7: the sample re-check keeps the last paste, so the next paste is compared with it", () => {
    const recheck = afterSampleRecheck(afterPaste(startState(SAMPLE), FIRST), SAMPLE, AFTER_FIX);
    expect(recheck.source).toBe("after-fix");
    expect(recheck.comments).toBe(AFTER_FIX);
    expect(recheck.earlier).toBe(SAMPLE);
    expect(recheck.lastPaste).toBe(FIRST);
    expect(sourceNoteText(recheck)).toBe(DEMO_TEXTS.sampleNote);
    expect(showsNextHint(recheck)).toBe(false);
    const next = afterPaste(recheck, SECOND);
    expect(next.earlier).toBe(FIRST);
  });
});

// ---------------------------------------------------------------------------
// Properties 1, 2 and 3
// ---------------------------------------------------------------------------

const commentArb: fc.Arbitrary<ReviewComment> = fc
  .record({
    id: fc.string({ maxLength: 4 }),
    title: fc.string({ maxLength: 8 }),
    detail: fc.string({ maxLength: 8 }),
    file: fc.string({ maxLength: 8 }),
    severity: fc.constantFrom(...SEVERITIES),
    category: fc.constantFrom(...CATEGORIES),
  })
  .map((value) => Object.freeze(value));

type Action =
  | { readonly kind: "paste"; readonly comments: readonly ReviewComment[] }
  | { readonly kind: "recheck" }
  | { readonly kind: "back" };

const actionArb: fc.Arbitrary<Action> = fc.oneof(
  {
    weight: 3,
    arbitrary: fc
      .array(commentArb, { maxLength: 3 })
      .map((comments): Action => ({ kind: "paste", comments: Object.freeze(comments) })),
  },
  { weight: 1, arbitrary: fc.constant<Action>({ kind: "recheck" }) },
  { weight: 1, arbitrary: fc.constant<Action>({ kind: "back" }) },
);

function apply(current: PageState, action: Action): PageState {
  switch (action.kind) {
    case "paste":
      return afterPaste(current, action.comments);
    case "recheck":
      return afterSampleRecheck(current, SAMPLE, AFTER_FIX);
    case "back":
      return afterBackToSample(current, SAMPLE);
  }
}

describe("page state: properties", () => {
  it("1.1, 1.2, 1.3, 1.6, 1.7 (property 1): earlier is the paste before, by identity, as a simple model says", () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 12 }), (actions) => {
        let current = startState(SAMPLE);
        // The model: the most recent paste since the start or the last "back".
        let modelLastPaste: readonly ReviewComment[] | null = null;
        for (const action of actions) {
          current = apply(current, action);
          if (action.kind === "paste") {
            expect(current.source).toBe("pasted");
            expect(current.comments).toBe(action.comments);
            expect(current.earlier).toBe(modelLastPaste);
            expect(current.lastPaste).toBe(action.comments);
            modelLastPaste = action.comments;
          } else if (action.kind === "recheck") {
            expect(current.source).toBe("after-fix");
            expect(current.comments).toBe(AFTER_FIX);
            expect(current.earlier).toBe(SAMPLE);
            expect(current.lastPaste).toBe(modelLastPaste);
          } else {
            modelLastPaste = null;
            expect(current).toEqual({ source: "sample", comments: SAMPLE, earlier: null, lastPaste: null });
          }
        }
      }),
      pbtParams(),
    );
  });

  it("1.10 (property 2): no input is changed, and every result is a new frozen state", () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 12 }), (actions) => {
        let current = startState(SAMPLE);
        for (const action of actions) {
          const before = { ...current };
          const pasted = action.kind === "paste" ? [...action.comments] : null;
          const next = apply(current, action);
          expect(next).not.toBe(current);
          expect(Object.isFrozen(next)).toBe(true);
          expect({ ...current }).toEqual(before);
          expect(current.comments).toBe(before.comments);
          if (action.kind === "paste" && pasted !== null) {
            expect([...action.comments]).toEqual(pasted);
          }
          current = next;
        }
        expect([...SAMPLE].map((item) => item.id)).toEqual(["S-1", "S-2"]);
      }),
      pbtParams(),
    );
  });

  it("2.1, 2.2, 2.3, 2.4 (property 3): source note and hint follow the table in every state reached", () => {
    fc.assert(
      fc.property(fc.array(actionArb, { maxLength: 12 }), (actions) => {
        let current = startState(SAMPLE);
        for (const action of actions) {
          current = apply(current, action);
          const note = sourceNoteText(current);
          if (current.source !== "pasted") {
            expect(note).toBe(DEMO_TEXTS.sampleNote);
            expect(showsNextHint(current)).toBe(false);
          } else {
            expect(note).toBe(current.earlier === null ? DEMO_TEXTS.pastedNote : DEMO_TEXTS.sourceNoteLatest);
            expect(showsNextHint(current)).toBe(true);
          }
        }
      }),
      pbtParams(),
    );
  });
});
