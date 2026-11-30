import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { assessComments, groupByUrgency } from "../engine/assess.js";
import {
  ANSWERS,
  CATEGORIES,
  QUESTION_IDS,
  SEVERITIES,
  URGENCIES,
  type Answer,
  type Answers,
  type QuestionId,
  type ReviewComment,
} from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import {
  buildCardGroups,
  describeGroupHeading,
  describeHook,
  describeSummary,
  type CardGroup,
} from "./cards.js";
import { HOOK } from "./page-texts.js";
import { buildRequest } from "./requests.js";
import { URGENCY_LABELS, URGENCY_MEANINGS } from "./urgency.js";
import { YOKAI } from "./yokai.js";
import { explainComments } from "../engine/assess.js";
import { describeWhy } from "./why.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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

/** Counts how many times each object appears, by identity. */
function countByIdentity(items: readonly ReviewComment[]): Map<ReviewComment, number> {
  const counts = new Map<ReviewComment, number>();
  for (const item of items) {
    counts.set(item, (counts.get(item) ?? 0) + 1);
  }
  return counts;
}

const PLACEHOLDERS = ["{total}", "{count}", "{level}"] as const;

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------

/** A few fixed values so that different comments often look the same. */
const SHARED_IDS = ["R-001", "R-002", ""] as const;
const SHARED_TEXTS = ["Same title", "src/api.ts", ""] as const;

const textArb = fc.oneof(fc.constantFrom(...SHARED_TEXTS), fc.string());

const commentArb: fc.Arbitrary<ReviewComment> = fc
  .record({
    id: fc.oneof(fc.constantFrom(...SHARED_IDS), fc.string()),
    title: textArb,
    detail: textArb,
    file: textArb,
    severity: fc.constantFrom(...SEVERITIES),
    category: fc.constantFrom(...CATEGORIES),
  })
  .map(freezeComment);

/**
 * A frozen list of frozen comments. Built from a pool and a list of indices into it,
 * so the same object can appear more than once. Pool entries may also be copies of
 * each other (different objects, equal content). The list may be empty.
 */
const commentsArb: fc.Arbitrary<readonly ReviewComment[]> = fc.oneof(
  { arbitrary: fc.constant(freezeList([])), weight: 1 },
  {
    arbitrary: fc
      .array(commentArb, { minLength: 1, maxLength: 8 })
      .chain((base) =>
        fc
          .array(fc.nat({ max: base.length - 1 }), { maxLength: 3 })
          .map((copyOf) => [...base, ...copyOf.map((i) => freezeComment(base[i] as ReviewComment))]),
      )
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

const questionsArb: fc.Arbitrary<QuestionId[]> = fc.subarray([...QUESTION_IDS]);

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
// Property tests (design.md "Correctness properties")
// ---------------------------------------------------------------------------

describe("buildCardGroups properties", () => {
  it("Property 1: Every comment is on exactly one card.", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        const groups = buildCardGroups(comments, answers);

        expect(groups.map((group) => group.urgency)).toEqual([...URGENCIES]);

        const onCards = groups.flatMap((group) => group.cards.map((card) => card.comment));
        expect(onCards).toHaveLength(comments.length);

        const expected = countByIdentity(comments);
        const actual = countByIdentity(onCards);
        expect(actual.size).toBe(expected.size);
        for (const [comment, count] of expected) {
          expect(actual.get(comment)).toBe(count);
        }
      }),
      pbtParams(),
    );
  });

  it("Property 1 example: the same comment object listed twice gives two cards", () => {
    const comment = freezeComment({
      id: "R-001",
      title: "API key is written directly in the code",
      detail: "The key for the payment service is in src/api.ts line 12.",
      file: "src/api.ts",
      severity: "high",
      category: "secret-exposure",
    });
    const lookAlike = freezeComment(comment);
    const comments = freezeList([comment, lookAlike, comment]);
    const answers = freezeAnswers({ Q1: "No", Q2: "No", Q3: "No", Q4: "No", Q5: "No", Q6: "No" });

    const cards = buildCardGroups(comments, answers).flatMap((group) => group.cards);

    expect(cards).toHaveLength(3);
    expect(cards.filter((card) => card.comment === comment)).toHaveLength(2);
    expect(cards.filter((card) => card.comment === lookAlike)).toHaveLength(1);
  });

  it("Property 2: Cards follow the engine.", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        const groups = buildCardGroups(comments, answers);
        const engineGroups = groupByUrgency(assessComments(comments, answers));

        expect(groups).toHaveLength(URGENCIES.length);
        URGENCIES.forEach((level, i) => {
          const group = groups[i] as CardGroup;
          expect(group.urgency).toBe(level);
          expect(group.label).toBe(URGENCY_LABELS[level]);
          expect(group.meaning).toBe(URGENCY_MEANINGS[level]);

          const expected = engineGroups[level];
          expect(group.cards).toHaveLength(expected.length);
          group.cards.forEach((card, j) => {
            expect(card.comment).toBe(expected[j]);
            expect(card.urgency).toBe(group.urgency);
            expect(card.urgencyLabel).toBe(group.label);
          });
        });
      }),
      pbtParams(),
    );
  });

  it('Property 3: "Not sure" and "Yes" give the same cards (only the wording of the why text may differ).', () => {
    // The why text says "you said" for Yes and "you were not sure whether" for Not sure,
    // so it is left out here; its case, and everything else on the card, stays the same.
    const withoutWhyText = (groups: ReturnType<typeof buildCardGroups>) =>
      groups.map((group) => ({
        ...group,
        cards: group.cards.map((card) => ({ ...card, why: { case: card.why.case } })),
      }));
    fc.assert(
      fc.property(commentsArb, answersArb, questionsArb, (comments, answers, questions) => {
        const swapped = swapYesAndNotSure(answers, questions);
        expect(withoutWhyText(buildCardGroups(comments, swapped))).toEqual(
          withoutWhyText(buildCardGroups(comments, answers)),
        );
      }),
      pbtParams(),
    );
  });

  it("Property 4: Each card shows its category's yokai (and the comment's request).", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        for (const group of buildCardGroups(comments, answers)) {
          for (const card of group.cards) {
            const yokai = YOKAI[card.comment.category];
            expect(card.yokaiName).toBe(yokai.name);
            expect(card.whatHappens).toBe(yokai.whatHappens);
            expect(card.request).toBe(buildRequest(card.comment));
          }
        }
      }),
      pbtParams(),
    );
  });

  it("Property 6: Same input, same output.", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        const before = structuredClone({ comments: [...comments], answers: { ...answers } });

        const first = buildCardGroups(comments, answers);
        const second = buildCardGroups(comments, answers);
        const copy = frozenCopy(comments, answers);
        const fromCopy = buildCardGroups(copy.comments, copy.answers);

        expect(second).toEqual(first);
        expect(fromCopy).toEqual(first);

        // The inputs are not changed (they are frozen, and their content is the same as before).
        expect([...comments]).toEqual(before.comments);
        expect({ ...answers }).toEqual(before.answers);
        expect(Object.isFrozen(comments)).toBe(true);
        expect(Object.isFrozen(answers)).toBe(true);
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Examples
// ---------------------------------------------------------------------------

describe("buildCardGroups examples", () => {
  it("an empty list gives three empty groups with the urgency labels", () => {
    const answers = freezeAnswers({ Q1: "Yes", Q2: "No", Q3: "Not sure", Q4: "No", Q5: "No", Q6: "Yes" });
    const groups = buildCardGroups(freezeList([]), answers);

    expect(groups.map((group) => group.urgency)).toEqual([1, 2, 3]);
    expect(groups.map((group) => group.label)).toEqual([
      URGENCY_LABELS[1],
      URGENCY_LABELS[2],
      URGENCY_LABELS[3],
    ]);
    expect(groups.map((group) => group.meaning)).toEqual([
      URGENCY_MEANINGS[1],
      URGENCY_MEANINGS[2],
      URGENCY_MEANINGS[3],
    ]);
    for (const group of groups) {
      expect(group.cards).toEqual([]);
    }
  });
});

describe("describeSummary", () => {
  it("fills in the total and the Banish now count", () => {
    expect(describeSummary(127, 8)).toBe(
      "With these answers: 8 of 127 review comments need to be banished now.",
    );
  });

  it("4.2: uses summary with 0 and with 2 or more", () => {
    expect(describeSummary(20, 0)).toBe("With these answers: 0 of 20 review comments need to be banished now.");
    expect(describeSummary(20, 2)).toBe("With these answers: 2 of 20 review comments need to be banished now.");
  });

  it("4.1: uses summary-one, with \"needs\", for exactly 1", () => {
    expect(describeSummary(20, 1)).toBe("With these answers: 1 of 20 review comments needs to be banished now.");
  });

  it("4.1, 4.2 (property 6): summary-one for 1, summary for every other count, with no placeholder left", () => {
    fc.assert(
      fc.property(fc.nat({ max: 100_000 }), fc.nat({ max: 100_000 }), (total, banishNow) => {
        const text = describeSummary(total, banishNow);
        for (const placeholder of PLACEHOLDERS) {
          expect(text).not.toContain(placeholder);
        }
        expect(text).toBe(
          banishNow === 1
            ? `With these answers: 1 of ${total} review comments needs to be banished now.`
            : `With these answers: ${banishNow} of ${total} review comments need to be banished now.`,
        );
      }),
      pbtParams(),
    );
  });
});

describe("describeHook", () => {
  it("3.5 (property 5): with 127 and 8 it is the hook line for the README, word for word", () => {
    expect(describeHook(127, 8)).toBe(HOOK);
    expect(describeHook(127, 8)).toBe(
      "127 review comments are a night parade of yokai. Only 8 of them need to be banished.",
    );
  });

  it("3.2: uses hook-none for 0", () => {
    expect(describeHook(15, 0)).toBe(
      "15 review comments are a night parade of yokai. None of them need to be banished now.",
    );
  });

  it("3.3: uses hook-one for 1", () => {
    expect(describeHook(20, 1)).toBe(
      "20 review comments are a night parade of yokai. Only 1 of them needs to be banished.",
    );
  });

  it("3.4: uses hook-many for 2 or more", () => {
    expect(describeHook(15, 2)).toBe(
      "15 review comments are a night parade of yokai. Only 2 of them need to be banished.",
    );
  });

  it("3.2, 3.3, 3.4, 3.7 (property 4): picks the text by count and leaves no braces", () => {
    const pairArb = fc
      .nat({ max: 100_000 })
      .chain((total) => fc.tuple(fc.constant(total), fc.nat({ max: total })));
    fc.assert(
      fc.property(pairArb, ([total, banishNow]) => {
        const text = describeHook(total, banishNow);
        expect(text).not.toMatch(/[{}]/);
        const start = `${total} review comments are a night parade of yokai. `;
        if (banishNow === 0) {
          expect(text).toBe(`${start}None of them need to be banished now.`);
        } else if (banishNow === 1) {
          expect(text).toBe(`${start}Only 1 of them needs to be banished.`);
        } else {
          expect(text).toBe(`${start}Only ${banishNow} of them need to be banished.`);
        }
      }),
      pbtParams(),
    );
  });
});

describe("describeGroupHeading", () => {
  it("fills in the label and the number of cards", () => {
    const answers = freezeAnswers({ Q1: "No", Q2: "No", Q3: "No", Q4: "No", Q5: "No", Q6: "No" });
    const groups = buildCardGroups(freezeList([]), answers);
    expect(groups.map(describeGroupHeading)).toEqual([
      "Banish now (0)",
      "Banish soon (0)",
      "Leave it be (0)",
    ]);
  });

  it("leaves no placeholder and contains the group's label and card count", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        for (const group of buildCardGroups(comments, answers)) {
          const text = describeGroupHeading(group);
          for (const placeholder of PLACEHOLDERS) {
            expect(text).not.toContain(placeholder);
          }
          expect(text).toBe(`${URGENCY_LABELS[group.urgency]} (${group.cards.length})`);
        }
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Property 16 (demo-redesign): new card fields
// ---------------------------------------------------------------------------

describe("buildCardGroups new fields (demo-redesign)", () => {
  it("Property 16: every card's why equals describeWhy of its explanation, and japaneseName is its yokai's Japanese name (2.1, 15.6)", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        const explained = explainComments(comments, answers);
        const groups = buildCardGroups(comments, answers);
        for (const group of groups) {
          // The cards of a group match, in order, the input positions whose explanation has that level.
          const positions = explained
            .map((item, index) => ({ item, index }))
            .filter(({ item }) => item.urgency === group.urgency);
          expect(group.cards).toHaveLength(positions.length);
          group.cards.forEach((card, j) => {
            const { item, index } = positions[j] as (typeof positions)[number];
            expect(card.comment).toBe(comments[index]);
            expect(card.comment).toBe(item.comment);
            expect(card.why).toEqual(describeWhy(item, answers));
            expect(card.japaneseName).toBe(YOKAI[card.comment.category].japaneseName);
          });
        }
      }),
      pbtParams(),
    );
  });

  it("Property 16 example: a raised Banish now card and a high harmless Leave it be card (2.1, 15.6)", () => {
    const raised = freezeComment({
      id: "R-001",
      title: "API key is written directly in the code",
      detail: "The key for the payment service is in src/api.ts line 12.",
      file: "src/api.ts",
      severity: "medium",
      category: "secret-exposure",
    });
    const harmless = freezeComment({
      id: "R-002",
      title: "Extra blank lines",
      detail: "There are extra blank lines in src/app.ts.",
      file: "src/app.ts",
      severity: "high",
      category: "harmless",
    });
    const answers = freezeAnswers({ Q1: "No", Q2: "Yes", Q3: "No", Q4: "Not sure", Q5: "No", Q6: "No" });
    const groups = buildCardGroups(freezeList([raised, harmless]), answers);
    const now = groups[0]?.cards ?? [];
    const leave = groups[2]?.cards ?? [];
    expect(now).toHaveLength(1);
    expect(now[0]?.japaneseName).toBe("目目連");
    expect(now[0]?.why).toEqual({
      case: "raised",
      text: "You said it takes personal details. You were not sure whether it connects to other services. That makes this urgent.",
    });
    expect(leave).toHaveLength(1);
    expect(leave[0]?.japaneseName).toBe("座敷わらし");
    expect(leave[0]?.why).toEqual({
      case: "harmless-high",
      text: "The AI rated this high, but it is only about how the code looks. It cannot hurt anyone.",
    });
  });
});
