import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { explainComments, type ExplainedComment } from "../engine/assess.js";
import {
  ANSWERS,
  CATEGORIES,
  QUESTION_IDS,
  SEVERITIES,
  URGENCIES,
  type Answers,
  type Category,
  type QuestionId,
  type ReviewComment,
  type Severity,
  type Urgency,
} from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import { SHORT_REASONS, describeWhy, joinReasons, type WhyCase } from "./why.js";

// ---------------------------------------------------------------------------
// Expected texts, written out from docs/en/texts.md ("Demo page: why texts")
// ---------------------------------------------------------------------------

const TEXT_HARMLESS_HIGH =
  "The AI rated this high, but it is only about how the code looks. It cannot hurt anyone.";
const TEXT_HARMLESS = "Only about how the code looks. It cannot hurt anyone.";
const TEXT_CAPPED =
  "The AI rated this high, but it cannot hurt your users or your money, so it can wait.";
const TEXT_HIGH = "The AI rated it high, and it can hurt your users, your money or your app.";

/** Placeholders listed in design.md, property 10. */
const PLACEHOLDERS = [
  "{reasons}",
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

/** Explanations from the real engine. */
const engineExplainedArb: fc.Arbitrary<readonly ExplainedComment[]> = fc
  .tuple(commentsArb, answersArb)
  .map(([comments, answers]) => explainComments(comments, answers));

/** Explanations built by the test's rule model: raisedBy is any ordered subset of the questions that raise the category. */
const modelExplainedArb: fc.Arbitrary<ExplainedComment> = commentArb.chain((comment) => {
  const raising = QUESTION_IDS.filter((q) => RAISES[q].includes(comment.category));
  return fc
    .subarray(raising)
    .map((raisedBy) => modelExplanation(comment, raisedBy));
});

/** Any ExplainedComment-shaped value, even ones the rules cannot produce. */
const anyExplainedArb: fc.Arbitrary<ExplainedComment> = fc.record({
  comment: commentArb,
  urgency: fc.constantFrom(...URGENCIES),
  raisedBy: fc.subarray([...QUESTION_IDS]),
  capped: fc.boolean(),
});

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

// ---------------------------------------------------------------------------
// Property tests
// ---------------------------------------------------------------------------

describe("describeWhy properties", () => {
  it("Property 8: one why case per comment, as in the table (engine explanations) (2.1)", () => {
    fc.assert(
      fc.property(engineExplainedArb, (items) => {
        for (const x of items) {
          const why = describeWhy(x);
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
      fc.property(modelExplainedArb, (x) => {
        const why = describeWhy(x);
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
      fc.property(anyExplainedArb, (x) => {
        expect(describeWhy(x).case).toBe(expectedCase(x));
      }),
      pbtParams(),
    );
  });

  it("Property 10: no placeholder is left in any why text (2.6)", () => {
    const check = (x: ExplainedComment): void => {
      const { text } = describeWhy(x);
      for (const placeholder of PLACEHOLDERS) {
        expect(text).not.toContain(placeholder);
      }
      expect(text).not.toMatch(/\{[a-z]+\}/);
    };
    fc.assert(
      fc.property(engineExplainedArb, (items) => items.forEach(check)),
      pbtParams(),
    );
    fc.assert(fc.property(modelExplainedArb, check), pbtParams());
    fc.assert(fc.property(anyExplainedArb, check), pbtParams());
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
});

// ---------------------------------------------------------------------------
// One example per case (2.1, 2.2)
// ---------------------------------------------------------------------------

describe("describeWhy examples, one per case (2.1)", () => {
  it("case 1 harmless-high: harmless rated high", () => {
    const yes: Answers = { Q1: "Yes", Q2: "Yes", Q3: "Yes", Q4: "Yes", Q5: "Yes", Q6: "Yes" };
    expect(describeWhy(explainOne(comment("high", "harmless"), yes))).toEqual({
      case: "harmless-high",
      text: TEXT_HARMLESS_HIGH,
    });
  });

  it("case 2 harmless: harmless rated medium or low", () => {
    for (const severity of ["medium", "low"] as const) {
      expect(describeWhy(explainOne(comment(severity, "harmless"), ALL_NO))).toEqual({
        case: "harmless",
        text: TEXT_HARMLESS,
      });
    }
  });

  it("case 3 capped: unclear-naming and outdated-code rated high", () => {
    for (const category of ["unclear-naming", "outdated-code"] as const) {
      const x = explainOne(comment("high", category), ALL_NO);
      expect(x.urgency).toBe(2);
      expect(describeWhy(x)).toEqual({ case: "capped", text: TEXT_CAPPED });
    }
  });

  it("case 4 raised: level 1 with reasons, joined in Q1 to Q6 order (2.2)", () => {
    const answers: Answers = { ...ALL_NO, Q3: "Yes", Q1: "Not sure", Q2: "Yes" };
    expect(describeWhy(explainOne(comment("medium", "vulnerability"), answers))).toEqual({
      case: "raised",
      text: "You said other people use it, it takes personal details and it handles money. That makes this urgent.",
    });
  });

  it("case 5 high: level 1 without reasons", () => {
    expect(describeWhy(explainOne(comment("high", "secret-exposure"), ALL_NO))).toEqual({
      case: "high",
      text: TEXT_HIGH,
    });
  });

  it("case 6 moved-up: moved up but not to level 1", () => {
    const answers: Answers = { ...ALL_NO, Q6: "Not sure" };
    expect(describeWhy(explainOne(comment("low", "performance"), answers))).toEqual({
      case: "moved-up",
      text: "Moved up: you said many people may use it.",
    });
  });

  it("case 7 as-rated: no answer raises it, severity is filled in", () => {
    expect(describeWhy(explainOne(comment("medium", "logic-bug"), ALL_NO))).toEqual({
      case: "as-rated",
      text: "The AI rated it medium. None of your answers make it more urgent.",
    });
    expect(describeWhy(explainOne(comment("low", "no-timeout"), ALL_NO))).toEqual({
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
    expect(describeWhy(explainOne(rokurokubi, SAMPLE_ANSWERS))).toEqual({
      case: "raised",
      text: "You said it connects to other services and it collects from other websites. That makes this urgent.",
    });
  });

  it("with Q5 = No, only Q4 is named", () => {
    expect(describeWhy(explainOne(rokurokubi, { ...SAMPLE_ANSWERS, Q5: "No" }))).toEqual({
      case: "raised",
      text: "You said it connects to other services. That makes this urgent.",
    });
  });
});
