import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pbtParams } from "../test-support/num-runs.js";
import {
  assessComments,
  groupByUrgency,
  type AssessedComment,
  type UrgencyGroups,
} from "./assess.js";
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
  type Urgency,
} from "./types.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Freezes a comment, so any change to it throws in strict mode. */
function freezeComment(comment: ReviewComment): ReviewComment {
  return Object.freeze({ ...comment });
}

/** Freezes the list itself. The comments in it must already be frozen. */
function freezeList(comments: readonly ReviewComment[]): readonly ReviewComment[] {
  return Object.freeze([...comments]);
}

function freezeAnswers(answers: Answers): Answers {
  return Object.freeze({ ...answers });
}

/**
 * Groups assessed comments after freezing the list and each item, so groupByUrgency
 * cannot change its input either. The comments inside are already frozen.
 */
function groupFrozen(assessed: readonly AssessedComment[]): UrgencyGroups {
  return groupByUrgency(Object.freeze(assessed.map((item) => Object.freeze({ ...item }))));
}

/** Deep copy of a comment list and answers, frozen again like the originals. */
function frozenCopy(
  comments: readonly ReviewComment[],
  answers: Answers,
): { comments: readonly ReviewComment[]; answers: Answers } {
  const copied = structuredClone({ comments: [...comments], answers: { ...answers } });
  return {
    // Freeze the cloned objects in place, so objects shared in the clone stay shared.
    comments: freezeList(copied.comments.map((comment) => Object.freeze(comment))),
    answers: freezeAnswers(copied.answers),
  };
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
  .map(freezeComment);

/**
 * A frozen list of frozen comments. Built from a pool and a list of indices into it,
 * so the same object can appear more than once. The list may be empty.
 */
const commentsArb: fc.Arbitrary<readonly ReviewComment[]> = fc.oneof(
  { arbitrary: fc.constant(freezeList([])), weight: 1 },
  {
    arbitrary: fc
      .array(commentArb, { minLength: 1, maxLength: 8 })
      .chain((pool) =>
        fc
          .array(fc.nat({ max: pool.length - 1 }), { maxLength: 20 })
          .map((indices) => freezeList(indices.map((i) => pool[i] as ReviewComment))),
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

const questionArb: fc.Arbitrary<QuestionId> = fc.constantFrom(...QUESTION_IDS);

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
// Property tests
// ---------------------------------------------------------------------------

describe("engine properties", () => {
  it("Every output comment comes from the input. Nothing is added or dropped.", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        const assessed = assessComments(comments, answers);

        expect(assessed).toHaveLength(comments.length);
        assessed.forEach((item, i) => {
          expect(item.comment).toBe(comments[i]);
          expect(URGENCIES).toContain(item.urgency);
        });

        const groups = groupFrozen(assessed);
        expect(Object.keys(groups).sort()).toEqual(["1", "2", "3"]);

        let total = 0;
        for (const level of URGENCIES) {
          // The input objects with this level, in input order, each as often as in the input.
          const expected = comments.filter((_, i) => assessed[i]?.urgency === level);
          const group = groups[level];
          expect(group).toHaveLength(expected.length);
          group.forEach((comment, j) => {
            expect(comment).toBe(expected[j]);
          });
          total += group.length;
        }
        expect(total).toBe(comments.length);
      }),
      pbtParams(),
    );
  });

  it("Changing any answer from No to Yes never lowers the urgency of any comment.", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, questionArb, (comments, answers, q) => {
        const withNo = freezeAnswers({ ...answers, [q]: "No" });
        const withYes = freezeAnswers({ ...answers, [q]: "Yes" });

        const before = assessComments(comments, withNo);
        const after = assessComments(comments, withYes);

        expect(after).toHaveLength(before.length);
        after.forEach((item, i) => {
          const previous = before[i];
          expect(previous).toBeDefined();
          // A smaller number is more urgent, so the level may only stay or get smaller.
          expect(item.urgency).toBeLessThanOrEqual(previous?.urgency ?? 0);
        });
      }),
      pbtParams(),
    );
  });

  it('"Not sure" and "Yes" give exactly the same result.', () => {
    fc.assert(
      fc.property(
        commentsArb,
        answersArb,
        fc.subarray([...QUESTION_IDS]),
        (comments, answers, questions) => {
          const swapped = swapYesAndNotSure(answers, questions);

          const original = assessComments(comments, answers);
          const result = assessComments(comments, swapped);

          expect(result).toStrictEqual(original);
          expect(groupFrozen(result)).toStrictEqual(groupFrozen(original));
        },
      ),
      pbtParams(),
    );
  });

  it('`harmless` always ends up as "Leave it be".', () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        for (const item of assessComments(comments, answers)) {
          if (item.comment.category === "harmless") {
            expect(item.urgency).toBe(3);
          }
        }
      }),
      pbtParams(),
    );
  });

  it('`unclear-naming` and `outdated-code` never end up as "Banish now".', () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        for (const item of assessComments(comments, answers)) {
          if (item.comment.category === "unclear-naming" || item.comment.category === "outdated-code") {
            expect(item.urgency).not.toBe(1);
          }
        }
      }),
      pbtParams(),
    );
  });

  it("The same input always gives the same output.", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        const first = assessComments(comments, answers);
        const second = assessComments(comments, answers);
        expect(second).toStrictEqual(first);

        const copy = frozenCopy(comments, answers);
        const fromCopy = assessComments(copy.comments, copy.answers);
        expect(fromCopy).toStrictEqual(first);

        const groupsFirst = groupFrozen(first);
        expect(groupFrozen(first)).toStrictEqual(groupsFirst);
        expect(groupFrozen(second)).toStrictEqual(groupsFirst);
        expect(groupFrozen(fromCopy)).toStrictEqual(groupsFirst);
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Example-test helpers
// ---------------------------------------------------------------------------

/** A frozen comment with fixed text fields, unless overridden. */
function makeComment(
  severity: Severity,
  category: Category,
  overrides: Partial<ReviewComment> = {},
): ReviewComment {
  return freezeComment({
    id: "R-001",
    title: "A problem",
    detail: "Some detail.",
    file: "src/app.ts",
    severity,
    category,
    ...overrides,
  });
}

/** Frozen answers with the same answer for all six questions. */
function allAnswers(answer: Answer): Answers {
  return freezeAnswers({ Q1: answer, Q2: answer, Q3: answer, Q4: answer, Q5: answer, Q6: answer });
}

/** Frozen answers with "No" everywhere except the given questions. */
function answersWith(answer: Answer, questions: readonly QuestionId[]): Answers {
  const answers: Record<QuestionId, Answer> = { ...allAnswers("No") };
  for (const q of questions) {
    answers[q] = answer;
  }
  return freezeAnswers(answers);
}

/** The level of a single comment assessed alone. */
function levelOf(comment: ReviewComment, answers: Answers): Urgency | undefined {
  const assessed = assessComments(freezeList([comment]), answers);
  expect(assessed).toHaveLength(1);
  return assessed[0]?.urgency;
}

// ---------------------------------------------------------------------------
// Example tests
// ---------------------------------------------------------------------------

describe("expected levels with all answers No and all answers Yes", () => {
  // Copied from "Expected levels", first table, in design.md.
  // Columns: high No, high Yes, medium No, medium Yes, low No, low Yes.
  const table: readonly (readonly [Category, Urgency, Urgency, Urgency, Urgency, Urgency, Urgency])[] = [
    ["harmless", 3, 3, 3, 3, 3, 3],
    ["unclear-naming", 2, 2, 2, 2, 3, 3],
    ["outdated-code", 2, 2, 2, 2, 3, 3],
    ["logic-bug", 1, 1, 2, 1, 3, 2],
    ["vulnerability", 1, 1, 2, 1, 3, 2],
    ["no-timeout", 1, 1, 2, 1, 3, 2],
    ["secret-exposure", 1, 1, 2, 1, 3, 2],
    ["excessive-scraping", 1, 1, 2, 1, 3, 2],
    ["performance", 1, 1, 2, 1, 3, 2],
  ];

  const cases = table.flatMap(([category, highNo, highYes, mediumNo, mediumYes, lowNo, lowYes]) => [
    { category, severity: "high" as const, answer: "No" as const, expected: highNo },
    { category, severity: "high" as const, answer: "Yes" as const, expected: highYes },
    { category, severity: "medium" as const, answer: "No" as const, expected: mediumNo },
    { category, severity: "medium" as const, answer: "Yes" as const, expected: mediumYes },
    { category, severity: "low" as const, answer: "No" as const, expected: lowNo },
    { category, severity: "low" as const, answer: "Yes" as const, expected: lowYes },
  ]);

  it("covers all 27 severity and category pairs, each with all No and all Yes", () => {
    expect(cases).toHaveLength(54);
  });

  it.each(cases)(
    "$category, severity $severity, all answers $answer → level $expected",
    ({ category, severity, answer, expected }) => {
      expect(levelOf(makeComment(severity, category), allAnswers(answer))).toBe(expected);
    },
  );
});

describe("expected levels with one question answered Yes, for a medium comment", () => {
  // Copied from "Expected levels", second table, in design.md. Columns: Q1 to Q6.
  const table: readonly (readonly [Category, Urgency, Urgency, Urgency, Urgency, Urgency, Urgency])[] = [
    ["harmless", 3, 3, 3, 3, 3, 3],
    ["unclear-naming", 2, 2, 2, 2, 2, 2],
    ["outdated-code", 2, 2, 2, 2, 2, 2],
    ["logic-bug", 1, 2, 1, 2, 2, 2],
    ["vulnerability", 1, 1, 1, 2, 2, 2],
    ["no-timeout", 2, 2, 2, 1, 1, 2],
    ["secret-exposure", 2, 1, 1, 1, 2, 2],
    ["excessive-scraping", 2, 2, 2, 2, 1, 2],
    ["performance", 2, 2, 2, 2, 2, 1],
  ];

  const cases = table.flatMap(([category, q1, q2, q3, q4, q5, q6]) =>
    (
      [
        ["Q1", q1],
        ["Q2", q2],
        ["Q3", q3],
        ["Q4", q4],
        ["Q5", q5],
        ["Q6", q6],
      ] as const
    ).map(([question, expected]) => ({ category, question, expected })),
  );

  it("covers every category for every question", () => {
    expect(cases).toHaveLength(54);
  });

  it.each(cases)(
    "$category, severity medium, only $question Yes → level $expected",
    ({ category, question, expected }) => {
      expect(levelOf(makeComment("medium", category), answersWith("Yes", [question]))).toBe(expected);
    },
  );
});

describe("urgency rule edges", () => {
  it("several questions raising the same category still move it up only one level", () => {
    const comment = makeComment("low", "vulnerability");
    expect(levelOf(comment, answersWith("Yes", ["Q1", "Q2", "Q3"]))).toBe(2);
  });

  it.each([
    { category: "logic-bug" as const, questions: ["Q1"] as const },
    { category: "vulnerability" as const, questions: ["Q1", "Q2", "Q3"] as const },
    { category: "no-timeout" as const, questions: ["Q4", "Q5"] as const },
    { category: "secret-exposure" as const, questions: ["Q2"] as const },
    { category: "excessive-scraping" as const, questions: ["Q5"] as const },
    { category: "performance" as const, questions: ["Q6"] as const },
  ])("$category with severity high, raised by $questions, stays level 1", ({ category, questions }) => {
    expect(levelOf(makeComment("high", category), answersWith("Yes", questions))).toBe(1);
  });

  it.each([
    { category: "vulnerability" as const, severity: "low" as const, question: "Q1" as const, expected: 2 },
    { category: "secret-exposure" as const, severity: "medium" as const, question: "Q4" as const, expected: 1 },
    { category: "performance" as const, severity: "low" as const, question: "Q6" as const, expected: 2 },
  ])(
    '"Not sure" alone on $question raises $category with severity $severity like "Yes" → level $expected',
    ({ category, severity, question, expected }) => {
      const comment = makeComment(severity, category);
      expect(levelOf(comment, answersWith("Not sure", [question]))).toBe(expected);
      expect(levelOf(comment, answersWith("Yes", [question]))).toBe(expected);
    },
  );
});

describe("levels depend only on severity, category and answers", () => {
  // low vulnerability, raised by Q1 → level 2.
  const answers = answersWith("Yes", ["Q1"]);
  const base = makeComment("low", "vulnerability");

  it("the base comment is level 2", () => {
    expect(levelOf(base, answers)).toBe(2);
  });

  it.each([
    { field: "id", value: "R-999" },
    { field: "id", value: "" },
    { field: "title", value: "Severity is high, category harmless" },
    { field: "title", value: "" },
    { field: "detail", value: "high medium low secret-exposure {file} $&" },
    { field: "detail", value: "" },
    { field: "file", value: "harmless.ts" },
    { field: "file", value: "" },
  ] as const)('changing $field to "$value" keeps level 2', ({ field, value }) => {
    expect(levelOf(makeComment("low", "vulnerability", { [field]: value }), answers)).toBe(2);
  });

  const others: readonly ReviewComment[] = [
    makeComment("high", "harmless", { id: "R-101" }),
    makeComment("medium", "logic-bug", { id: "R-102" }),
    makeComment("high", "performance", { id: "R-103" }),
  ];

  it.each([0, 1, 2, 3])("the comment at position %i in a list of four is level 2", (position) => {
    const list = [...others];
    list.splice(position, 0, base);
    const assessed = assessComments(freezeList(list), answers);
    expect(assessed).toHaveLength(4);
    expect(assessed[position]?.comment).toBe(base);
    expect(assessed[position]?.urgency).toBe(2);
  });
});

describe("empty list", () => {
  it("assessComments returns an empty list", () => {
    expect(assessComments(freezeList([]), allAnswers("Yes"))).toEqual([]);
  });

  it("groupByUrgency returns three empty groups", () => {
    expect(groupByUrgency(Object.freeze([]))).toStrictEqual({ 1: [], 2: [], 3: [] });
  });

  it("groupByUrgency of an assessed empty list returns three empty groups", () => {
    expect(groupFrozen(assessComments(freezeList([]), allAnswers("No")))).toStrictEqual({
      1: [],
      2: [],
      3: [],
    });
  });
});

describe("grouping a mixed list", () => {
  it("each group holds the expected comments in input order", () => {
    // Only Q4 is Yes: it raises secret-exposure and no-timeout.
    const answers = answersWith("Yes", ["Q4"]);
    const a = makeComment("high", "harmless", { id: "A" }); // 3: harmless is always 3
    const b = makeComment("low", "secret-exposure", { id: "B" }); // 2: raised from 3
    const c = makeComment("medium", "no-timeout", { id: "C" }); // 1: raised from 2
    const d = makeComment("high", "unclear-naming", { id: "D" }); // 2: limited from 1
    const e = makeComment("low", "performance", { id: "E" }); // 3: not raised
    const f = makeComment("high", "vulnerability", { id: "F" }); // 1: starts at 1
    const g = makeComment("medium", "logic-bug", { id: "G" }); // 2: not raised

    const groups = groupFrozen(assessComments(freezeList([a, b, c, d, e, f, g]), answers));

    expect(Object.keys(groups).sort()).toEqual(["1", "2", "3"]);
    expect(groups[1]).toHaveLength(2);
    expect(groups[1][0]).toBe(c);
    expect(groups[1][1]).toBe(f);
    expect(groups[2]).toHaveLength(3);
    expect(groups[2][0]).toBe(b);
    expect(groups[2][1]).toBe(d);
    expect(groups[2][2]).toBe(g);
    expect(groups[3]).toHaveLength(2);
    expect(groups[3][0]).toBe(a);
    expect(groups[3][1]).toBe(e);
  });
});
