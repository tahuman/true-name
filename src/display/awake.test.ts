import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CATEGORIES } from "../engine/types.js";
import type { Answer, Answers, Category, QuestionId } from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import { describeAwake, splitAwake, wakingQuestions } from "./awake.js";

// ---------------------------------------------------------------------------
// Shared generators and models for the property tests (Properties 1 to 6)
// ---------------------------------------------------------------------------

/** One answer: Yes, No or Not sure, written out here rather than imported. */
const answerArb: fc.Arbitrary<Answer> = fc.constantFrom<Answer>("Yes", "No", "Not sure");

/** Answers to Q1 to Q6, each picked from Yes, No and Not sure. */
const answersArb: fc.Arbitrary<Answers> = fc.record({
  Q1: answerArb,
  Q2: answerArb,
  Q3: answerArb,
  Q4: answerArb,
  Q5: answerArb,
  Q6: answerArb,
});

/** Yokai order, written out from design.md (the rows of "Short yokai lines"). */
const MODEL_YOKAI_ORDER: readonly Category[] = [
  "secret-exposure",
  "vulnerability",
  "logic-bug",
  "no-timeout",
  "excessive-scraping",
  "performance",
  "outdated-code",
  "unclear-naming",
  "harmless",
];

/** English yokai names, written out from the "Yokai" table of docs/en/texts.md. */
const MODEL_NAMES: Readonly<Record<Category, string>> = {
  "harmless": "Zashiki-warashi",
  "unclear-naming": "Noppera-bō",
  "outdated-code": "Tsukumogami",
  "logic-bug": "Amanojaku",
  "vulnerability": "Nurarihyon",
  "no-timeout": "Rokurokubi",
  "secret-exposure": "Mokumokuren",
  "excessive-scraping": "Gaki",
  "performance": "Nurikabe",
};

/** True when `list` keeps the relative order of MODEL_YOKAI_ORDER. */
function inYokaiOrder(list: readonly Category[]): boolean {
  const places = list.map((category) => MODEL_YOKAI_ORDER.indexOf(category));
  return places.every((place, i) => place >= 0 && (i === 0 || places[i - 1]! < place));
}

/** asleep-line written out: "Still asleep: " + names joined with ", " and " and " before the last, + ".". */
function modelAsleepLine(categories: readonly Category[]): string {
  const names = categories.map((category) => MODEL_NAMES[category]);
  const joined =
    names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `Still asleep: ${joined}.`;
}

// ---------------------------------------------------------------------------
// Answers used by the examples
// ---------------------------------------------------------------------------

/** The example answers (samples/bakery-answers.json), written out. */
const EXAMPLE_ANSWERS: Answers = {
  Q1: "Yes",
  Q2: "Yes",
  Q3: "Not sure",
  Q4: "Yes",
  Q5: "Not sure",
  Q6: "Not sure",
};

const ALL_NO: Answers = { Q1: "No", Q2: "No", Q3: "No", Q4: "No", Q5: "No", Q6: "No" };

// ---------------------------------------------------------------------------
// Examples (Requirements 5.3, 5.4, 5.9)
// ---------------------------------------------------------------------------

describe("describeAwake with the example answers", () => {
  const view = describeAwake(EXAMPLE_ANSWERS);

  it("wakes Mokumokuren, Nurarihyon, Amanojaku, Rokurokubi, Gaki and Nurikabe, in yokai order", () => {
    expect(view.awake.map((entry) => entry.name)).toEqual([
      "Mokumokuren",
      "Nurarihyon",
      "Amanojaku",
      "Rokurokubi",
      "Gaki",
      "Nurikabe",
    ]);
  });

  it("marks only Gaki and Nurikabe as maybe-awake", () => {
    expect(view.awake.filter((entry) => entry.maybe).map((entry) => entry.name)).toEqual([
      "Gaki",
      "Nurikabe",
    ]);
  });

  it("writes the short line and the answers line of every awake yokai word for word", () => {
    expect(
      view.awake.map((entry) => ({
        category: entry.category,
        shortLine: entry.shortLine,
        answersLine: entry.answersLine,
      })),
    ).toEqual([
      {
        category: "secret-exposure",
        shortLine: "Someone can see your keys.",
        answersLine: "Your answers: personal details · money (not sure) · other services",
      },
      {
        category: "vulnerability",
        shortLine: "Strangers can see your data.",
        answersLine: "Your answers: others use it · personal details · money (not sure)",
      },
      {
        category: "logic-bug",
        shortLine: "The app does something you did not mean.",
        answersLine: "Your answers: others use it · money (not sure)",
      },
      {
        category: "no-timeout",
        shortLine: "The app waits forever and freezes.",
        answersLine: "Your answers: other services · other websites (not sure)",
      },
      {
        category: "excessive-scraping",
        shortLine: "Grabs too much and gets you banned.",
        answersLine: "Your answers: other websites (not sure)",
      },
      {
        category: "performance",
        shortLine: "The road gets blocked when more people come.",
        answersLine: "Your answers: many people (not sure)",
      },
    ]);
  });

  it("puts Tsukumogami, Noppera-bō and Zashiki-warashi in the asleep line", () => {
    expect(view.asleep).toEqual(["outdated-code", "unclear-naming", "harmless"]);
    expect(view.asleepLine).toBe("Still asleep: Tsukumogami, Noppera-bō and Zashiki-warashi.");
  });

  it("gives Amanojaku the waking questions Q1 and Q3, with the unsure mark after the Q3 short answer only", () => {
    expect(wakingQuestions("logic-bug", EXAMPLE_ANSWERS)).toEqual(["Q1", "Q3"]);
    const amanojaku = view.awake.find((entry) => entry.category === "logic-bug");
    expect(amanojaku?.wakingQuestions).toEqual(["Q1", "Q3"]);
    expect(amanojaku?.maybe).toBe(false);
    expect(amanojaku?.answersLine).toBe("Your answers: others use it · money (not sure)");
    expect(amanojaku?.answersLine.split("(not sure)")).toHaveLength(2);
  });
});

describe("describeAwake with every answer No", () => {
  const view = describeAwake(ALL_NO);

  it("wakes no yokai", () => {
    expect(view.awake).toEqual([]);
  });

  it("names all 9 yokai in the asleep line, in yokai order", () => {
    expect(view.asleep).toEqual([
      "secret-exposure",
      "vulnerability",
      "logic-bug",
      "no-timeout",
      "excessive-scraping",
      "performance",
      "outdated-code",
      "unclear-naming",
      "harmless",
    ]);
    expect(view.asleepLine).toBe(
      "Still asleep: Mokumokuren, Nurarihyon, Amanojaku, Rokurokubi, Gaki, Nurikabe, Tsukumogami, Noppera-bō and Zashiki-warashi.",
    );
  });
});

// ---------------------------------------------------------------------------
// Feature: new-flow, Property 1: Awake and asleep split the nine yokai, in yokai order
// **Validates: Requirements 15.1, 5.2, 5.6**
// ---------------------------------------------------------------------------

describe("Feature: new-flow, Property 1: Awake and asleep split the nine yokai, in yokai order", () => {
  it("every category is in exactly one list, both lists follow yokai order, and the asleep line names the asleep yokai", () => {
    fc.assert(
      fc.property(answersArb, (answers) => {
        const view = describeAwake(answers);
        const awake = view.awake.map((entry) => entry.category);
        const asleep = view.asleep;

        // Exactly one list per category, and the two lists together hold the 9 categories.
        for (const category of CATEGORIES) {
          const inAwake = awake.filter((c) => c === category).length;
          const inAsleep = asleep.filter((c) => c === category).length;
          expect(inAwake + inAsleep).toBe(1);
        }
        expect(awake.length + asleep.length).toBe(9);

        // Each list in yokai order.
        expect(inYokaiOrder(awake)).toBe(true);
        expect(inYokaiOrder(asleep)).toBe(true);

        // Each awake entry carries the name of its own yokai.
        for (const entry of view.awake) {
          expect(entry.name).toBe(MODEL_NAMES[entry.category]);
        }

        // The asleep line names exactly the asleep yokai, in that order.
        expect(view.asleepLine).toBe(modelAsleepLine(asleep));
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Feature: new-flow, Property 2: Awake exactly with a waking question; maybe-awake exactly when all are Not sure
// **Validates: Requirements 15.2, 5.3, 5.4, 5.7**
// ---------------------------------------------------------------------------

/** Questions in the order Q1 to Q6, written out. */
const MODEL_QUESTIONS: readonly QuestionId[] = ["Q1", "Q2", "Q3", "Q4", "Q5", "Q6"];

/** The question-to-category table of product.md, written out here rather than imported from rules.ts. */
const MODEL_RAISED_BY: Readonly<Record<QuestionId, readonly Category[]>> = {
  Q1: ["vulnerability", "logic-bug"],
  Q2: ["vulnerability", "secret-exposure"],
  Q3: ["vulnerability", "secret-exposure", "logic-bug"],
  Q4: ["secret-exposure", "no-timeout"],
  Q5: ["excessive-scraping", "no-timeout"],
  Q6: ["performance"],
};

/** The model's waking questions: answered Yes or Not sure, and raising the category, in the order Q1 to Q6. */
function modelWakingQuestions(category: Category, answers: Answers): QuestionId[] {
  return MODEL_QUESTIONS.filter(
    (question) =>
      (answers[question] === "Yes" || answers[question] === "Not sure") &&
      MODEL_RAISED_BY[question].includes(category),
  );
}

describe("Feature: new-flow, Property 2: Awake exactly with a waking question; maybe-awake exactly when all are Not sure", () => {
  it("matches the model of the product.md table for any answers and any category", () => {
    fc.assert(
      fc.property(answersArb, fc.constantFrom<Category>(...CATEGORIES), (answers, category) => {
        const expected = modelWakingQuestions(category, answers);
        const view = describeAwake(answers);
        const entry = view.awake.find((e) => e.category === category);

        // wakingQuestions on its own follows the model, in the order Q1 to Q6.
        expect([...wakingQuestions(category, answers)]).toEqual(expected);

        // Awake exactly when the model gives at least one waking question.
        expect(entry !== undefined).toBe(expected.length > 0);
        expect(view.asleep.includes(category)).toBe(expected.length === 0);

        if (entry !== undefined) {
          expect([...entry.wakingQuestions]).toEqual(expected);
          // Maybe-awake exactly when every waking question is answered Not sure.
          expect(entry.maybe).toBe(expected.every((question) => answers[question] === "Not sure"));
        }
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Feature: new-flow, Property 3: Three yokai never wake
// **Validates: Requirements 15.3**
// ---------------------------------------------------------------------------

/** The categories that no question raises, written out from product.md. */
const NEVER_AWAKE: readonly Category[] = ["harmless", "unclear-naming", "outdated-code"];

describe("Feature: new-flow, Property 3: Three yokai never wake", () => {
  it("harmless, unclear-naming and outdated-code are always asleep and never awake", () => {
    fc.assert(
      fc.property(answersArb, (answers) => {
        const view = describeAwake(answers);
        const awake = view.awake.map((entry) => entry.category);
        for (const category of NEVER_AWAKE) {
          expect(view.asleep).toContain(category);
          expect(awake).not.toContain(category);
        }
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Feature: new-flow, Property 4: Raising an answer never puts a yokai to sleep
// **Validates: Requirements 15.4**
// ---------------------------------------------------------------------------

describe("Feature: new-flow, Property 4: Raising an answer never puts a yokai to sleep", () => {
  it("changing an answer from No to Yes or Not sure keeps every awake yokai awake", () => {
    fc.assert(
      fc.property(
        answersArb,
        fc.constantFrom<QuestionId>(...MODEL_QUESTIONS),
        fc.constantFrom<Answer>("Yes", "Not sure"),
        (answers, question, raised) => {
          // The chosen question is answered No before and raised after; the other answers stay.
          const before: Answers = { ...answers, [question]: "No" };
          const after: Answers = { ...answers, [question]: raised };

          const awakeBefore = describeAwake(before).awake.map((entry) => entry.category);
          const awakeAfter = describeAwake(after).awake.map((entry) => entry.category);

          for (const category of awakeBefore) {
            expect(awakeAfter).toContain(category);
          }
        },
      ),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Feature: new-flow, Property 5: Not sure and Yes wake the same yokai
// **Validates: Requirements 15.5**
// ---------------------------------------------------------------------------

/** Which of Q1 to Q6 swap Yes and Not sure: one flag per question. */
const swapsArb: fc.Arbitrary<Readonly<Record<QuestionId, boolean>>> = fc.record({
  Q1: fc.boolean(),
  Q2: fc.boolean(),
  Q3: fc.boolean(),
  Q4: fc.boolean(),
  Q5: fc.boolean(),
  Q6: fc.boolean(),
});

/** Turns Yes into Not sure and Not sure into Yes for every flagged question; No stays No. */
function swapYesAndNotSure(answers: Answers, swaps: Readonly<Record<QuestionId, boolean>>): Answers {
  const swapped = { ...answers };
  for (const question of MODEL_QUESTIONS) {
    if (!swaps[question]) continue;
    if (answers[question] === "Yes") swapped[question] = "Not sure";
    else if (answers[question] === "Not sure") swapped[question] = "Yes";
  }
  return swapped;
}

describe("Feature: new-flow, Property 5: Not sure and Yes wake the same yokai", () => {
  it("swapping any number of Yes and Not sure answers keeps the awake yokai and their waking questions", () => {
    fc.assert(
      fc.property(answersArb, swapsArb, (answers, swaps) => {
        const swapped = swapYesAndNotSure(answers, swaps);

        // Only maybe and the answers line may differ, so compare category and waking questions only.
        const awakeOf = (a: Answers) =>
          describeAwake(a).awake.map((entry) => ({
            category: entry.category,
            wakingQuestions: [...entry.wakingQuestions],
          }));

        expect(awakeOf(swapped)).toEqual(awakeOf(answers));
        expect(describeAwake(swapped).asleep).toEqual(describeAwake(answers).asleep);
        expect(describeAwake(swapped).asleepLine).toBe(describeAwake(answers).asleepLine);
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Feature: new-flow, Property 6: The lines are written exactly, with no braces left, from the answers only
// **Validates: Requirements 15.5, 5.3, 5.6, 5.7**
// ---------------------------------------------------------------------------

/** The "Short answers" table of docs/en/texts.md, written out. */
const MODEL_SHORT_ANSWERS: Readonly<Record<QuestionId, string>> = {
  Q1: "others use it",
  Q2: "personal details",
  Q3: "money",
  Q4: "other services",
  Q5: "other websites",
  Q6: "many people",
};

/** answer-unsure-mark, written out from docs/en/texts.md. */
const MODEL_UNSURE_MARK = "(not sure)";

/** woke-your-answers written out: "Your answers: " + short answers joined with " · ", Not sure ones marked. */
function modelAnswersLine(questions: readonly QuestionId[], answers: Answers): string {
  const parts = questions.map((question) =>
    answers[question] === "Not sure"
      ? `${MODEL_SHORT_ANSWERS[question]} ${MODEL_UNSURE_MARK}`
      : MODEL_SHORT_ANSWERS[question],
  );
  return `Your answers: ${parts.join(" · ")}`;
}

describe("Feature: new-flow, Property 6: The lines are written exactly, with no braces left, from the answers only", () => {
  it("writes every answers line and the asleep line exactly, leaves no braces, and depends on the answers only", () => {
    fc.assert(
      fc.property(answersArb, (answers) => {
        const copy: Answers = { ...answers };
        const view = describeAwake(answers);

        for (const entry of view.awake) {
          const expected = modelAnswersLine(modelWakingQuestions(entry.category, answers), answers);
          expect(entry.answersLine).toBe(expected);
          expect(entry.answersLine).not.toMatch(/[{}]/);
        }

        expect(view.asleepLine).toBe(modelAsleepLine(view.asleep));
        expect(view.asleepLine).not.toMatch(/[{}]/);

        // Same answers give the same view, and the answers object is left as it was.
        expect(describeAwake(answers)).toEqual(view);
        expect(answers).toEqual(copy);
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// The awake split for display (Requirement 20.4): Yes yokai as entries, Not sure yokai in one line
// ---------------------------------------------------------------------------

const MAYBE_LINE_START = "Also awake because an answer is Not sure (Not sure counts as Yes): ";

describe("splitAwake: examples (20.4, 21.1)", () => {
  it("the example answers give four entries and Gaki and Nurikabe in the maybe line", () => {
    const split = splitAwake(describeAwake(EXAMPLE_ANSWERS));
    expect(split.entries.map((entry) => entry.name)).toEqual(["Mokumokuren", "Nurarihyon", "Amanojaku", "Rokurokubi"]);
    expect(split.maybe.map((entry) => entry.name)).toEqual(["Gaki", "Nurikabe"]);
    expect(split.maybeLine).toBe(`${MAYBE_LINE_START}Gaki and Nurikabe.`);
  });

  it("only Not sure answers give no entries and the six wakeable yokai in the maybe line", () => {
    const allNotSure: Answers = { Q1: "Not sure", Q2: "Not sure", Q3: "Not sure", Q4: "Not sure", Q5: "Not sure", Q6: "Not sure" };
    const split = splitAwake(describeAwake(allNotSure));
    expect(split.entries).toEqual([]);
    expect(split.maybeLine).toBe(
      `${MAYBE_LINE_START}Mokumokuren, Nurarihyon, Amanojaku, Rokurokubi, Gaki and Nurikabe.`,
    );
  });

  it("every answer No gives no awake yokai: no entries and no maybe line (the page shows awake-empty)", () => {
    const view = describeAwake(ALL_NO);
    const split = splitAwake(view);
    expect(view.awake).toEqual([]);
    expect(split.entries).toEqual([]);
    expect(split.maybe).toEqual([]);
    expect(split.maybeLine).toBe("");
  });

  it("one Yes and the rest Not sure: the Yes yokai are entries, the others are in the line", () => {
    const answers: Answers = { Q1: "Not sure", Q2: "Not sure", Q3: "Not sure", Q4: "Yes", Q5: "Not sure", Q6: "Not sure" };
    const split = splitAwake(describeAwake(answers));
    // Q4 wakes secret-exposure and no-timeout.
    expect(split.entries.map((entry) => entry.category)).toEqual(["secret-exposure", "no-timeout"]);
    expect(split.maybe.map((entry) => entry.category)).toEqual([
      "vulnerability",
      "logic-bug",
      "excessive-scraping",
      "performance",
    ]);
  });
});

describe("Feature: new-flow, Property 9: The awake split shows Yes yokai as entries and Not sure yokai in one line", () => {
  it("for any answers, entries and the line split the awake yokai by maybe, in yokai order, with no braces left", () => {
    fc.assert(
      fc.property(answersArb, (answers) => {
        const view = describeAwake(answers);
        const split = splitAwake(view);
        const order = (entries: readonly { category: Category }[]): number[] =>
          entries.map((entry) => MODEL_YOKAI_ORDER.indexOf(entry.category));
        const sorted = (indexes: number[]): number[] => [...indexes].sort((a, b) => a - b);

        expect(split.entries).toEqual(view.awake.filter((entry) => !entry.maybe));
        expect(split.maybe).toEqual(view.awake.filter((entry) => entry.maybe));
        expect(split.entries.length + split.maybe.length).toBe(view.awake.length);
        expect(order(split.entries)).toEqual(sorted(order(split.entries)));
        expect(order(split.maybe)).toEqual(sorted(order(split.maybe)));
        // An entry has at least one waking question answered Yes.
        for (const entry of split.entries) {
          expect(entry.wakingQuestions.some((question) => answers[question] === "Yes")).toBe(true);
        }
        for (const entry of split.maybe) {
          expect(entry.wakingQuestions.every((question) => answers[question] === "Not sure")).toBe(true);
        }
        if (split.maybe.length === 0) {
          expect(split.maybeLine).toBe("");
        } else {
          const names = split.maybe.map((entry) => MODEL_NAMES[entry.category]);
          const joined = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
          expect(split.maybeLine).toBe(`${MAYBE_LINE_START}${joined}.`);
          expect(split.maybeLine).not.toMatch(/[{}]/);
        }
      }),
      pbtParams(),
    );
  });
});