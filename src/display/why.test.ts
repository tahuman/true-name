import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { explainComments, type ExplainedComment } from "../engine/assess.js";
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
} from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import { SHORT_REASONS, describeWhy, joinReasons, joinUnsureReasons, type WhyCase } from "./why.js";

// ---------------------------------------------------------------------------
// Expected texts, written out from docs/en/texts.md ("Demo page: why texts")
// ---------------------------------------------------------------------------

const TEXT_HARMLESS_HIGH =
  "The AI rated this high, but it is only about how the code looks. It cannot hurt anyone.";
const TEXT_HARMLESS = "Only about how the code looks. It cannot hurt anyone.";
const TEXT_CAPPED =
  "The AI rated this high, but it cannot hurt your users or your money, so it can wait.";
const TEXT_HIGH = "The AI rated it high, and it can hurt your users, your money or your app.";

/** Placeholders listed in design.md, property 10, and the ones of the Not sure texts. */
const PLACEHOLDERS = [
  "{reasons}",
  "{clauses}",
  "{yes-clauses}",
  "{unsure-clauses}",
  "{severity}",
  "{count}",
  "{n}",
  "{before}",
  "{after}",
  "{banished}",
  "{left}",
] as const;

// ---------------------------------------------------------------------------
// Rule model, written out from product.md (not imported from rules.ts)
// ---------------------------------------------------------------------------

const RAISES: Readonly<Record<QuestionId, readonly Category[]>> = {
  Q1: ["vulnerability", "logic-bug"],
  Q2: ["vulnerability", "secret-exposure"],
  Q3: ["vulnerability", "secret-exposure", "logic-bug"],
  Q4: ["secret-exposure", "no-timeout"],
  Q5: ["excessive-scraping", "no-timeout"],
  Q6: ["performance"],
};

const START: Readonly<Record<Severity, Urgency>> = { high: 1, medium: 2, low: 3 };

/** Most urgent level a category may reach. */
const LIMIT: Readonly<Record<Category, Urgency>> = {
  harmless: 3,
  "unclear-naming": 2,
  "outdated-code": 2,
  "logic-bug": 1,
  vulnerability: 1,
  "no-timeout": 1,
  "secret-exposure": 1,
  "excessive-scraping": 1,
  performance: 1,
};

/** Builds an explanation that follows the urgency rules, for given raising questions. */
function modelExplanation(
  comment: ReviewComment,
  raisedBy: readonly QuestionId[],
): ExplainedComment {
  const start = START[comment.severity];
  const moved: Urgency = raisedBy.length > 0 ? (start === 3 ? 2 : 1) : start;
  const limit = LIMIT[comment.category];
  return {
    comment,
    urgency: moved >= limit ? moved : limit,
    raisedBy,
    capped: moved < limit,
  };
}

/** Oracle: applies the rows of the why-case table in design.md in order. */
function expectedCase(x: ExplainedComment): WhyCase {
  if (x.comment.category === "harmless" && x.comment.severity === "high") return "harmless-high";
  if (x.comment.category === "harmless") return "harmless";
  if (x.capped) return "capped";
  if (x.urgency === 1 && x.raisedBy.length > 0) return "raised";
  if (x.urgency === 1) return "high";
  if (x.raisedBy.length > 0) return "moved-up";
  return "as-rated";
}

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------

const SHARED_TEXTS = ["Same title", "src/api.ts", "", "{reasons}", "{severity}", "$&"] as const;
const textArb = fc.oneof(fc.constantFrom(...SHARED_TEXTS), fc.string());

const commentArb: fc.Arbitrary<ReviewComment> = fc.record({
  id: fc.oneof(fc.constantFrom("R-001", "R-002", ""), fc.string()),
  title: textArb,
  detail: textArb,
  file: textArb,
  severity: fc.constantFrom(...SEVERITIES),
  category: fc.constantFrom(...CATEGORIES),
});

/** Comment lists, including the empty list and repeated comments. */
const commentsArb: fc.Arbitrary<readonly ReviewComment[]> = fc.oneof(
  fc.constant([]),
  fc.array(commentArb, { maxLength: 20 }),
  commentArb.chain((c) => fc.array(fc.constant(c), { minLength: 2, maxLength: 5 })),
);

const answersArb: fc.Arbitrary<Answers> = fc.record(
  Object.fromEntries(QUESTION_IDS.map((q) => [q, fc.constantFrom(...ANSWERS)])) as Record<
    QuestionId,
    fc.Arbitrary<(typeof ANSWERS)[number]>
  >,
);

/** Answers where every question gets one of `allowed`. */
function answersFrom(allowed: readonly Answer[]): fc.Arbitrary<Answers> {
  return fc.record(
    Object.fromEntries(QUESTION_IDS.map((q) => [q, fc.constantFrom(...allowed)])) as Record<
      QuestionId,
      fc.Arbitrary<Answer>
    >,
  );
}

/** Explanations from the real engine, with the answers they were made with. */
function engineExplainedFrom(
  answers: fc.Arbitrary<Answers>,
): fc.Arbitrary<{ readonly items: readonly ExplainedComment[]; readonly answers: Answers }> {
  return fc
    .tuple(commentsArb, answers)
    .map(([comments, a]) => ({ items: explainComments(comments, a), answers: a }));
}

const engineExplainedArb = engineExplainedFrom(answersArb);

/**
 * Explanations built by the test's rule model, with the answers they were made with:
 * raisedBy is the questions answered Yes or Not sure that raise the category, in Q1 to Q6 order.
 */
const modelExplainedArb: fc.Arbitrary<{ readonly x: ExplainedComment; readonly answers: Answers }> = fc
  .tuple(commentArb, answersArb)
  .map(([comment, answers]) => {
    const raisedBy = QUESTION_IDS.filter(
      (q) => RAISES[q].includes(comment.category) && answers[q] !== "No",
    );
    return { x: modelExplanation(comment, raisedBy), answers };
  });

/** Any ExplainedComment-shaped value, even ones the rules cannot produce, with any answers. */
const anyExplainedArb: fc.Arbitrary<{ readonly x: ExplainedComment; readonly answers: Answers }> =
  fc.record({
    x: fc.record({
      comment: commentArb,
      urgency: fc.constantFrom(...URGENCIES),
      raisedBy: fc.subarray([...QUESTION_IDS]),
      capped: fc.boolean(),
    }),
    answers: answersArb,
  });

/** Join written out from texts.md: ", " between items, `word` before the last one. */
function joinModel(items: readonly string[], word: "and" | "or"): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${word} ${items[items.length - 1]}`;
}

/**
 * Oracle for the raised and moved-up texts, written out from texts.md.
 * Yes reasons go after "you said", Not sure reasons after "you were not sure whether".
 */
function expectedRaisedText(x: ExplainedComment, answers: Answers, whyCase: "raised" | "moved-up"): string {
  const yes = joinModel(
    x.raisedBy.filter((q) => answers[q] !== "Not sure").map((q) => SHORT_REASONS[q]),
    "and",
  );
  const unsure = joinModel(
    x.raisedBy.filter((q) => answers[q] === "Not sure").map((q) => SHORT_REASONS[q]),
    "or",
  );
  if (whyCase === "raised") {
    if (unsure === "") return `You said ${yes}. That makes this urgent.`;
    if (yes === "") return `You were not sure whether ${unsure}. That makes this urgent.`;
    return `You said ${yes}. You were not sure whether ${unsure}. That makes this urgent.`;
  }
  if (unsure === "") return `Moved up: you said ${yes}.`;
  if (yes === "") return `Moved up: you were not sure whether ${unsure}.`;
  return `Moved up: you said ${yes}, and you were not sure whether ${unsure}.`;
}

/** The part after "You said" / "you said", up to the end of that clause; null when there is none. */
function saidPart(text: string): string | null {
  const match = /^(?:You said |Moved up: you said )(.*?)(?:, and you were not sure|\. |\.$)/.exec(text);
  return match?.[1] ?? null;
}

/** The part after "not sure whether", up to the end of that sentence; null when there is none. */
function unsurePart(text: string): string | null {
  const match = /not sure whether (.*?)\.(?: |$)/.exec(text);
  return match?.[1] ?? null;
}

const ALL_NO: Answers = { Q1: "No", Q2: "No", Q3: "No", Q4: "No", Q5: "No", Q6: "No" };

function comment(severity: Severity, category: Category): ReviewComment {
  return {
    id: "R-100",
    title: "A title",
    detail: "A detail.",
    file: "src/app.ts",
    severity,
    category,
  };
}

function explainOne(c: ReviewComment, answers: Answers): ExplainedComment {
  const [explained] = explainComments([c], answers);
  if (explained === undefined) throw new Error("explainComments returned no item");
  return explained;
}

/** The why of one comment, explained and described with the same answers. */
function whyOf(c: ReviewComment, answers: Answers): ReturnType<typeof describeWhy> {
  return describeWhy(explainOne(c, answers), answers);
}

// ---------------------------------------------------------------------------
// Property tests
// ---------------------------------------------------------------------------

describe("describeWhy properties", () => {
  it("Property 8: one why case per comment, as in the table (engine explanations) (2.1)", () => {
    fc.assert(
      fc.property(engineExplainedArb, ({ items, answers }) => {
        for (const x of items) {
          const why = describeWhy(x, answers);
          expect(why.case).toBe(expectedCase(x));
          if (x.urgency === 1) {
            expect(["raised", "high"]).toContain(why.case);
          }
        }
      }),
      pbtParams(),
    );
  });

  it("Property 8: one why case per comment, as in the table (rule-consistent explanations) (2.1)", () => {
    fc.assert(
      fc.property(modelExplainedArb, ({ x, answers }) => {
        const why = describeWhy(x, answers);
        expect(why.case).toBe(expectedCase(x));
        if (x.urgency === 1) {
          expect(["raised", "high"]).toContain(why.case);
        }
      }),
      pbtParams(),
    );
  });

  it("Property 8: the table rows apply in order even for any explanation-shaped value (2.1)", () => {
    fc.assert(
      fc.property(anyExplainedArb, ({ x, answers }) => {
        expect(describeWhy(x, answers).case).toBe(expectedCase(x));
      }),
      pbtParams(),
    );
  });

  it("Property 10: no placeholder is left in any why text (2.6)", () => {
    const check = (x: ExplainedComment, answers: Answers): void => {
      const { text } = describeWhy(x, answers);
      for (const placeholder of PLACEHOLDERS) {
        expect(text).not.toContain(placeholder);
      }
      expect(text).not.toMatch(/\{[a-z-]+\}/);
    };
    fc.assert(
      fc.property(engineExplainedArb, ({ items, answers }) => items.forEach((x) => check(x, answers))),
      pbtParams(),
    );
    fc.assert(fc.property(modelExplainedArb, ({ x, answers }) => check(x, answers)), pbtParams());
    fc.assert(fc.property(anyExplainedArb, ({ x, answers }) => check(x, answers)), pbtParams());
  });
});

describe("describeWhy: Yes and Not sure are written apart", () => {
  /** The raised and moved-up items of one engine run. */
  function raisedItems(items: readonly ExplainedComment[], answers: Answers) {
    return items
      .map((x) => ({ x, why: describeWhy(x, answers) }))
      .filter(
        (item): item is { x: ExplainedComment; why: { case: "raised" | "moved-up"; text: string } } =>
          item.why.case === "raised" || item.why.case === "moved-up",
      );
  }

  it("Yes only: the texts are why-raised and why-moved-up, as before", () => {
    fc.assert(
      fc.property(engineExplainedFrom(answersFrom(["Yes", "No"])), ({ items, answers }) => {
        for (const { x, why } of raisedItems(items, answers)) {
          const reasons = joinModel(x.raisedBy.map((q) => SHORT_REASONS[q]), "and");
          expect(why.text).toBe(
            why.case === "raised"
              ? `You said ${reasons}. That makes this urgent.`
              : `Moved up: you said ${reasons}.`,
          );
        }
      }),
      pbtParams(),
    );
  });

  it("Not sure only: the texts are why-now-unsure and moved-up-unsure, joined with \"or\"", () => {
    fc.assert(
      fc.property(engineExplainedFrom(answersFrom(["Not sure", "No"])), ({ items, answers }) => {
        for (const { x, why } of raisedItems(items, answers)) {
          const clauses = joinModel(x.raisedBy.map((q) => SHORT_REASONS[q]), "or");
          expect(why.text).toBe(
            why.case === "raised"
              ? `You were not sure whether ${clauses}. That makes this urgent.`
              : `Moved up: you were not sure whether ${clauses}.`,
          );
          expect(why.text).not.toMatch(/you said/i);
        }
      }),
      pbtParams(),
    );
  });

  // Categories raised by two or more questions, so that one comment can be raised by both answers.
  const MULTI = CATEGORIES.filter((c) => QUESTION_IDS.filter((q) => RAISES[q].includes(c)).length >= 2);

  /** A comment of a MULTI category with answers where at least one raising question is Yes and one is Not sure. */
  const bothArb = fc
    .record({
      severity: fc.constantFrom(...SEVERITIES),
      category: fc.constantFrom(...MULTI),
      others: answersArb,
      seed: fc.array(fc.boolean(), { minLength: 6, maxLength: 6 }),
    })
    .chain(({ severity, category, others, seed }) => {
      const raising = QUESTION_IDS.filter((q) => RAISES[q].includes(category));
      return fc.integer({ min: 0, max: raising.length - 1 }).chain((yesAt) =>
        fc.integer({ min: 0, max: raising.length - 2 }).map((unsureStep) => {
          const unsureAt = (yesAt + 1 + unsureStep) % raising.length;
          const answers: Record<QuestionId, Answer> = { ...others };
          raising.forEach((q, i) => {
            answers[q] =
              i === yesAt ? "Yes" : i === unsureAt ? "Not sure" : seed[i] === true ? "Yes" : "Not sure";
          });
          return { c: comment(severity, category), answers: answers as Answers };
        }),
      );
    });

  it("both: the texts are why-now-both and moved-up-both", () => {
    fc.assert(
      fc.property(bothArb, ({ c, answers }) => {
        const x = explainOne(c, answers);
        const why = describeWhy(x, answers);
        // MULTI categories have no cap, so a raised comment is always "raised" or "moved-up".
        if (why.case !== "raised" && why.case !== "moved-up") {
          throw new Error(`Expected raised or moved-up, got ${why.case}`);
        }
        expect(why.text).toBe(expectedRaisedText(x, answers, why.case));
        expect(why.text).toMatch(/you said .* you were not sure whether /i);
      }),
      pbtParams(),
    );
  });

  it("any answers: the text follows texts.md, and \"you said\" never names a Not sure question", () => {
    fc.assert(
      fc.property(engineExplainedArb, ({ items, answers }) => {
        for (const { x, why } of raisedItems(items, answers)) {
          expect(why.text).toBe(expectedRaisedText(x, answers, why.case));
          const said = saidPart(why.text);
          const unsure = unsurePart(why.text);
          for (const q of x.raisedBy) {
            const reason = SHORT_REASONS[q];
            if (answers[q] === "Not sure") {
              expect(said ?? "").not.toContain(reason);
              expect(unsure ?? "").toContain(reason);
            } else {
              expect(said ?? "").toContain(reason);
              expect(unsure ?? "").not.toContain(reason);
            }
          }
        }
      }),
      pbtParams(),
    );
  });

  it("any explanation-shaped value: \"you said\" never names a Not sure question", () => {
    fc.assert(
      fc.property(anyExplainedArb, ({ x, answers }) => {
        const said = saidPart(describeWhy(x, answers).text) ?? "";
        for (const q of x.raisedBy) {
          if (answers[q] === "Not sure") {
            expect(said).not.toContain(SHORT_REASONS[q]);
          }
        }
      }),
      pbtParams(),
    );
  });
});

describe("joinReasons properties", () => {
  const reasonsArb = fc
    .shuffledSubarray(Object.values(SHORT_REASONS), { minLength: 1 })
    .map((list) => list as readonly string[]);

  it("Property 9: reasons are joined correctly (2.2)", () => {
    fc.assert(
      fc.property(reasonsArb, (reasons) => {
        const joined = joinReasons(reasons);
        const expected =
          reasons.length === 1
            ? reasons[0]
            : `${reasons.slice(0, -1).join(", ")} and ${reasons[reasons.length - 1]}`;
        expect(joined).toBe(expected);

        // Each reason appears exactly once, in the given order.
        let from = 0;
        for (const reason of reasons) {
          const at = joined.indexOf(reason, from);
          expect(at).toBeGreaterThanOrEqual(from);
          expect(joined.indexOf(reason, at + 1)).toBe(-1);
          from = at + reason.length;
        }
      }),
      pbtParams(),
    );
  });

  it("Property 9: examples with one, two and three reasons (2.2)", () => {
    expect(joinReasons(["other people use it"])).toBe("other people use it");
    expect(joinReasons(["other people use it", "it handles money"])).toBe(
      "other people use it and it handles money",
    );
    expect(
      joinReasons(["other people use it", "it takes personal details", "it handles money"]),
    ).toBe("other people use it, it takes personal details and it handles money");
  });

  it("joinUnsureReasons joins with \", \" and \" or \"", () => {
    fc.assert(
      fc.property(reasonsArb, (reasons) => {
        expect(joinUnsureReasons(reasons)).toBe(joinModel(reasons, "or"));
      }),
      pbtParams(),
    );
    expect(joinUnsureReasons(["it handles money"])).toBe("it handles money");
    expect(
      joinUnsureReasons(["other people use it", "it takes personal details", "it handles money"]),
    ).toBe("other people use it, it takes personal details or it handles money");
  });
});

// ---------------------------------------------------------------------------
// One example per case (2.1, 2.2)
// ---------------------------------------------------------------------------

describe("describeWhy examples, one per case (2.1)", () => {
  it("case 1 harmless-high: harmless rated high", () => {
    const yes: Answers = { Q1: "Yes", Q2: "Yes", Q3: "Yes", Q4: "Yes", Q5: "Yes", Q6: "Yes" };
    expect(whyOf(comment("high", "harmless"), yes)).toEqual({
      case: "harmless-high",
      text: TEXT_HARMLESS_HIGH,
    });
  });

  it("case 2 harmless: harmless rated medium or low", () => {
    for (const severity of ["medium", "low"] as const) {
      expect(whyOf(comment(severity, "harmless"), ALL_NO)).toEqual({
        case: "harmless",
        text: TEXT_HARMLESS,
      });
    }
  });

  it("case 3 capped: unclear-naming and outdated-code rated high", () => {
    for (const category of ["unclear-naming", "outdated-code"] as const) {
      const x = explainOne(comment("high", category), ALL_NO);
      expect(x.urgency).toBe(2);
      expect(describeWhy(x, ALL_NO)).toEqual({ case: "capped", text: TEXT_CAPPED });
    }
  });

  it("case 4 raised: level 1 with reasons, joined in Q1 to Q6 order (2.2)", () => {
    const answers: Answers = { ...ALL_NO, Q3: "Yes", Q1: "Yes", Q2: "Yes" };
    expect(whyOf(comment("medium", "vulnerability"), answers)).toEqual({
      case: "raised",
      text: "You said other people use it, it takes personal details and it handles money. That makes this urgent.",
    });
  });

  it("case 4 raised, Not sure only: why-now-unsure, joined with \"or\"", () => {
    const answers: Answers = { ...ALL_NO, Q1: "Not sure", Q2: "Not sure", Q3: "Not sure" };
    expect(whyOf(comment("medium", "vulnerability"), answers)).toEqual({
      case: "raised",
      text: "You were not sure whether other people use it, it takes personal details or it handles money. That makes this urgent.",
    });
  });

  it("case 4 raised, Yes and Not sure: why-now-both", () => {
    const answers: Answers = { ...ALL_NO, Q3: "Yes", Q1: "Not sure", Q2: "Yes" };
    expect(whyOf(comment("medium", "vulnerability"), answers)).toEqual({
      case: "raised",
      text: "You said it takes personal details and it handles money. You were not sure whether other people use it. That makes this urgent.",
    });
  });

  it("case 5 high: level 1 without reasons", () => {
    expect(whyOf(comment("high", "secret-exposure"), ALL_NO)).toEqual({
      case: "high",
      text: TEXT_HIGH,
    });
  });

  it("case 6 moved-up: moved up but not to level 1", () => {
    const answers: Answers = { ...ALL_NO, Q6: "Yes" };
    expect(whyOf(comment("low", "performance"), answers)).toEqual({
      case: "moved-up",
      text: "Moved up: you said many people may use it.",
    });
  });

  it("case 6 moved-up, Not sure only: moved-up-unsure", () => {
    const answers: Answers = { ...ALL_NO, Q6: "Not sure" };
    expect(whyOf(comment("low", "performance"), answers)).toEqual({
      case: "moved-up",
      text: "Moved up: you were not sure whether many people may use it.",
    });
  });

  it("case 6 moved-up, Yes and Not sure: moved-up-both", () => {
    const answers: Answers = { ...ALL_NO, Q1: "Yes", Q2: "Not sure", Q3: "Not sure" };
    expect(whyOf(comment("low", "vulnerability"), answers)).toEqual({
      case: "moved-up",
      text: "Moved up: you said other people use it, and you were not sure whether it takes personal details or it handles money.",
    });
  });

  it("case 7 as-rated: no answer raises it, severity is filled in", () => {
    expect(whyOf(comment("medium", "logic-bug"), ALL_NO)).toEqual({
      case: "as-rated",
      text: "The AI rated it medium. None of your answers make it more urgent.",
    });
    expect(whyOf(comment("low", "no-timeout"), ALL_NO)).toEqual({
      case: "as-rated",
      text: "The AI rated it low. None of your answers make it more urgent.",
    });
  });
});

// ---------------------------------------------------------------------------
// Rokurokubi examples from design.md ("New texts")
// ---------------------------------------------------------------------------

describe("describeWhy Rokurokubi examples (2.1, 2.2)", () => {
  // The sample answers from samples/answers.json.
  const SAMPLE_ANSWERS: Answers = {
    Q1: "Yes",
    Q2: "Yes",
    Q3: "Yes",
    Q4: "Yes",
    Q5: "Yes",
    Q6: "Not sure",
  };
  // Like R-062 in samples/review.json: a no-timeout comment rated medium.
  const rokurokubi = comment("medium", "no-timeout");

  it("with the sample answers, Q4 and Q5 are both named", () => {
    expect(whyOf(rokurokubi, SAMPLE_ANSWERS)).toEqual({
      case: "raised",
      text: "You said it connects to other services and it collects from other websites. That makes this urgent.",
    });
  });

  it("with Q5 = No, only Q4 is named", () => {
    expect(whyOf(rokurokubi, { ...SAMPLE_ANSWERS, Q5: "No" })).toEqual({
      case: "raised",
      text: "You said it connects to other services. That makes this urgent.",
    });
  });
});
