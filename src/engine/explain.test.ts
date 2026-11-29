import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pbtParams } from "../test-support/num-runs.js";
import { assessComments, explainComments } from "./assess.js";
import {
  ANSWERS,
  CATEGORIES,
  QUESTION_IDS,
  SEVERITIES,
  URGENCIES,
  type Answer,
  type Answers,
  type Category,
  type QuestionId,
  type ReviewComment,
  type Severity,
} from "./types.js";

// ---------------------------------------------------------------------------
// Oracles written out from product.md (not imported from rules.ts)
// ---------------------------------------------------------------------------

/** "Questions and the categories they raise" in product.md. */
const CATEGORIES_RAISED_BY: Readonly<Record<QuestionId, readonly Category[]>> = {
  Q1: ["vulnerability", "logic-bug"],
  Q2: ["vulnerability", "secret-exposure"],
  Q3: ["vulnerability", "secret-exposure", "logic-bug"],
  Q4: ["secret-exposure", "no-timeout"],
  Q5: ["excessive-scraping", "no-timeout"],
  Q6: ["performance"],
};

/** The questions that raise the category, in Q1 to Q6 order. "Not sure" counts as "Yes". */
function expectedRaisedBy(category: Category, answers: Answers): QuestionId[] {
  const order: readonly QuestionId[] = ["Q1", "Q2", "Q3", "Q4", "Q5", "Q6"];
  return order.filter(
    (q) =>
      (answers[q] === "Yes" || answers[q] === "Not sure") && CATEGORIES_RAISED_BY[q].includes(category),
  );
}

/**
 * Whether the category's limit decides the level, as written in design.md property 4:
 * harmless with severity high or medium, or unclear-naming / outdated-code with severity high.
 * It depends on severity and category only: no question raises harmless, unclear-naming or
 * outdated-code (see CATEGORIES_RAISED_BY), so the answers never move them toward their limit.
 */
function expectedCapped(severity: Severity, category: Category): boolean {
  if (category === "harmless") {
    return severity === "high" || severity === "medium";
  }
  if (category === "unclear-naming" || category === "outdated-code") {
    return severity === "high";
  }
  return false;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Freezes a value and everything inside it. */
function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Reflect.ownKeys(value)) {
      deepFreeze((value as Record<PropertyKey, unknown>)[key]);
    }
  }
  return value;
}

function freezeAnswers(answers: Answers): Answers {
  return Object.freeze({ ...answers });
}

/** Swaps "Yes" and "Not sure" for the given questions. "No" stays "No". */
function swapYesAndNotSure(answers: Answers, questions: readonly QuestionId[]): Answers {
  const swapped: Record<QuestionId, Answer> = { ...answers };
  for (const q of questions) {
    if (swapped[q] === "Yes") {
      swapped[q] = "Not sure";
    } else if (swapped[q] === "Not sure") {
      swapped[q] = "Yes";
    }
  }
  return freezeAnswers(swapped);
}

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------

/** A few fixed ids so that different comments often share the same id. */
const SHARED_IDS = ["R-001", "R-002", ""] as const;

const commentArb: fc.Arbitrary<ReviewComment> = fc
  .record({
    id: fc.oneof(fc.constantFrom(...SHARED_IDS), fc.string()),
    title: fc.string(),
    detail: fc.string(),
    file: fc.string(),
    severity: fc.constantFrom(...SEVERITIES),
    category: fc.constantFrom(...CATEGORIES),
  })
  .map((comment) => Object.freeze(comment));

/**
 * A deeply frozen list of comments. Built from a pool and a list of indices into it,
 * so the same object can appear more than once. The list may be empty.
 */
const commentsArb: fc.Arbitrary<readonly ReviewComment[]> = fc.oneof(
  { arbitrary: fc.constant(deepFreeze<readonly ReviewComment[]>([])), weight: 1 },
  {
    arbitrary: fc
      .array(commentArb, { minLength: 1, maxLength: 8 })
      .chain((pool) =>
        fc
          .array(fc.nat({ max: pool.length - 1 }), { maxLength: 20 })
          .map((indices) => deepFreeze(indices.map((i) => pool[i] as ReviewComment))),
      ),
    weight: 9,
  },
);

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

const allNoAnswers: Answers = freezeAnswers({
  Q1: "No", Q2: "No", Q3: "No", Q4: "No", Q5: "No", Q6: "No",
});

const questionArb: fc.Arbitrary<QuestionId> = fc.constantFrom(...QUESTION_IDS);

// ---------------------------------------------------------------------------
// Property tests
// ---------------------------------------------------------------------------

describe("explainComments properties", () => {
  it("Property 1 (1.1, 1.2): one item per input in order, the same comment object, and the level of assessComments", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        const explained = explainComments(comments, answers);
        const assessed = assessComments(comments, answers);

        expect(explained).toHaveLength(comments.length);
        explained.forEach((item, i) => {
          expect(item.comment).toBe(comments[i]);
          expect(URGENCIES).toContain(item.urgency);
          expect(item.urgency).toBe(assessed[i]?.urgency);
        });
      }),
      pbtParams(),
    );
  });

  it("Property 2 (1.3): raisedBy is exactly the raising questions whose categories include the comment's, in Q1 to Q6 order", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        explainComments(comments, answers).forEach((item) => {
          expect([...item.raisedBy]).toEqual(expectedRaisedBy(item.comment.category, answers));
          expect(new Set(item.raisedBy).size).toBe(item.raisedBy.length);
        });
      }),
      pbtParams(),
    );
  });

  it("Property 3 (1.4): no reasons when every answer is No", () => {
    fc.assert(
      fc.property(commentsArb, (comments) => {
        for (const item of explainComments(comments, allNoAnswers)) {
          expect(item.raisedBy).toEqual([]);
        }
      }),
      pbtParams(),
    );
  });

  it("Property 4 (1.5): capped is true exactly as the category limits say", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        for (const item of explainComments(comments, answers)) {
          const { severity, category } = item.comment;
          expect(item.capped).toBe(expectedCapped(severity, category));
        }
      }),
      pbtParams(),
    );
  });

  it('Property 5 (1.7): swapping "Yes" and "Not sure" on any questions gives deep-equal results', () => {
    fc.assert(
      fc.property(
        commentsArb,
        answersArb,
        fc.subarray([...QUESTION_IDS]),
        (comments, answers, questions) => {
          const original = explainComments(comments, answers);
          const swapped = explainComments(comments, swapYesAndNotSure(answers, questions));
          expect(swapped).toStrictEqual(original);
        },
      ),
      pbtParams(),
    );
  });

  it("Property 6 (1.3): changing any answer from No to Yes never removes a reason", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, questionArb, (comments, answers, q) => {
        const before = explainComments(comments, freezeAnswers({ ...answers, [q]: "No" }));
        const after = explainComments(comments, freezeAnswers({ ...answers, [q]: "Yes" }));

        expect(after).toHaveLength(before.length);
        after.forEach((item, i) => {
          for (const reason of before[i]?.raisedBy ?? []) {
            expect(item.raisedBy).toContain(reason);
          }
        });
      }),
      pbtParams(),
    );
  });

  it("Property 7 (1.7): deterministic and does not change its deeply frozen inputs", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        deepFreeze(answers);
        const snapshot = structuredClone({ comments: [...comments], answers: { ...answers } });

        // Frozen inputs make any write throw in strict mode, so these calls also check that nothing is changed.
        const first = explainComments(comments, answers);
        const second = explainComments(comments, answers);
        expect(second).toStrictEqual(first);

        const copy = deepFreeze(structuredClone({ comments: [...comments], answers: { ...answers } }));
        const fromCopy = explainComments(copy.comments, copy.answers);
        expect(fromCopy).toStrictEqual(first);

        expect({ comments: [...comments], answers: { ...answers } }).toStrictEqual(snapshot);
      }),
      pbtParams(),
    );
  });
});
