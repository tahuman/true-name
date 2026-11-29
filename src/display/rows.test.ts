import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  ANSWERS,
  CATEGORIES,
  SEVERITIES,
  type Answer,
  type Answers,
  type ReviewComment,
} from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import { buildCardGroups, type Card } from "./cards.js";
import { orderLeaveItBe } from "./rows.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function freezeComment(comment: ReviewComment): ReviewComment {
  return Object.freeze({ ...comment });
}

function freezeAnswers(answers: Answers): Answers {
  return Object.freeze({ ...answers });
}

const ALL_NO: Answers = freezeAnswers({
  Q1: "No",
  Q2: "No",
  Q3: "No",
  Q4: "No",
  Q5: "No",
  Q6: "No",
});

/** Counts how many times each object appears, by identity. */
function countByIdentity<T>(items: readonly T[]): Map<T, number> {
  const counts = new Map<T, number>();
  for (const item of items) {
    counts.set(item, (counts.get(item) ?? 0) + 1);
  }
  return counts;
}

function isHigh(card: Card): boolean {
  return card.comment.severity === "high";
}

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------

/** A few fixed values so that different comments often look the same. */
const SHARED_TEXTS = ["R-001", "Same title", "src/api.ts", ""] as const;
const textArb = fc.oneof(fc.constantFrom(...SHARED_TEXTS), fc.string());

const commentArb: fc.Arbitrary<ReviewComment> = fc
  .record({
    id: textArb,
    title: textArb,
    detail: textArb,
    file: textArb,
    severity: fc.constantFrom(...SEVERITIES),
    category: fc.constantFrom(...CATEGORIES),
  })
  .map(freezeComment);

const answerArb: fc.Arbitrary<Answer> = fc.constantFrom(...ANSWERS);
const answersArb: fc.Arbitrary<Answers> = fc
  .record({
    Q1: answerArb,
    Q2: answerArb,
    Q3: answerArb,
    Q4: answerArb,
    Q5: answerArb,
    Q6: answerArb,
  })
  .map(freezeAnswers);

/**
 * A frozen list of real cards, built with buildCardGroups.
 * The pool holds the cards of every group (so high and non-high cards both appear often),
 * and the list picks from it by index, so the same card object can appear more than once.
 * Look-alike cards come from comments that were copied. The list may be empty.
 */
const cardsArb: fc.Arbitrary<readonly Card[]> = fc
  .tuple(fc.array(commentArb, { maxLength: 10 }), answersArb)
  .chain(([base, answers]) =>
    fc
      .array(fc.nat({ max: Math.max(0, base.length - 1) }), { maxLength: base.length === 0 ? 0 : 3 })
      .map((copyOf) =>
        buildCardGroups(
          [...base, ...copyOf.map((i) => freezeComment(base[i] as ReviewComment))],
          answers,
        ).flatMap((group) => group.cards),
      ),
  )
  .chain((pool) =>
    pool.length === 0
      ? fc.constant(Object.freeze([]) as readonly Card[])
      : fc
          .array(fc.nat({ max: pool.length - 1 }), { maxLength: 20 })
          .map((indices) => Object.freeze(indices.map((i) => pool[i] as Card))),
  );

/** The Leave it be group as the page builds it. */
const leaveItBeArb: fc.Arbitrary<readonly Card[]> = fc
  .tuple(fc.array(commentArb, { maxLength: 15 }), answersArb)
  .map(([comments, answers]) => buildCardGroups(comments, answers)[2]?.cards ?? []);

// ---------------------------------------------------------------------------
// Property 12
// ---------------------------------------------------------------------------

function checkLeaveItBeOrder(input: readonly Card[]): void {
  const before = [...input];
  const result = orderLeaveItBe(input);

  // A permutation: same length, same objects, same number of times each.
  expect(result).toHaveLength(input.length);
  const expected = countByIdentity(input);
  const actual = countByIdentity(result);
  expect(actual.size).toBe(expected.size);
  for (const [card, count] of expected) {
    expect(actual.get(card)).toBe(count);
  }

  // Every high card comes before every other card.
  const firstOther = result.findIndex((card) => !isHigh(card));
  if (firstOther !== -1) {
    expect(result.slice(firstOther).some(isHigh)).toBe(false);
  }

  // Within each part, the input order is kept.
  const highPart = result.filter(isHigh);
  const otherPart = result.filter((card) => !isHigh(card));
  expect(highPart).toHaveLength(input.filter(isHigh).length);
  input.filter(isHigh).forEach((card, i) => expect(highPart[i]).toBe(card));
  input.filter((card) => !isHigh(card)).forEach((card, i) => expect(otherPart[i]).toBe(card));

  // The input is not changed.
  expect(input).toHaveLength(before.length);
  before.forEach((card, i) => expect(input[i]).toBe(card));
}

describe("orderLeaveItBe properties", () => {
  it("Property 12: Leave it be order. orderLeaveItBe returns a permutation of its input; every high card comes before every other card; within each part the input order is kept (5.4)", () => {
    fc.assert(fc.property(cardsArb, checkLeaveItBeOrder), pbtParams());
  });

  it("Property 12 on the real Leave it be group: same order rules, input not changed (5.4)", () => {
    fc.assert(
      fc.property(leaveItBeArb, (cards) => {
        const frozen = Object.freeze([...cards]);
        checkLeaveItBeOrder(frozen);
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Examples
// ---------------------------------------------------------------------------

describe("orderLeaveItBe examples", () => {
  function comment(id: string, severity: ReviewComment["severity"], category: ReviewComment["category"]): ReviewComment {
    return freezeComment({ id, title: `Title ${id}`, detail: `Detail ${id}`, file: "src/app.ts", severity, category });
  }

  it("puts the AI-rated-high comments first, each part in input order (5.4)", () => {
    const comments = Object.freeze([
      comment("R-001", "low", "logic-bug"),
      comment("R-002", "high", "harmless"),
      comment("R-003", "medium", "harmless"),
      comment("R-004", "low", "performance"),
      comment("R-005", "high", "harmless"),
    ]);
    const leaveItBe = buildCardGroups(comments, ALL_NO)[2]?.cards ?? [];
    expect(leaveItBe.map((card) => card.comment.id)).toEqual([
      "R-001",
      "R-002",
      "R-003",
      "R-004",
      "R-005",
    ]);
    expect(orderLeaveItBe(leaveItBe).map((card) => card.comment.id)).toEqual([
      "R-002",
      "R-005",
      "R-001",
      "R-003",
      "R-004",
    ]);
  });

  it("returns an empty list for an empty list (5.4)", () => {
    expect(orderLeaveItBe(Object.freeze([]))).toEqual([]);
  });
});
