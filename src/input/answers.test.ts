import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ANSWERS, QUESTION_IDS, type Answer, type Answers, type QuestionId } from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import { parseAnswers } from "./answers.js";
import type { LoadProblem } from "./problems.js";
import type { LoadResult } from "./result.js";

const BOM = "\uFEFF";

const ALL_YES: Answers = { Q1: "Yes", Q2: "Yes", Q3: "Yes", Q4: "Yes", Q5: "Yes", Q6: "Yes" };
const MIXED: Answers = { Q1: "Yes", Q2: "No", Q3: "Not sure", Q4: "Yes", Q5: "No", Q6: "No" };

function answersOf(result: LoadResult<Answers>): Answers {
  if (!result.ok) {
    throw new Error(`Expected answers, got problems: ${JSON.stringify(result.problems)}`);
  }
  return result.value;
}

function problemsOf(result: LoadResult<Answers>): readonly LoadProblem[] {
  if (result.ok) {
    throw new Error(`Expected problems, got answers: ${JSON.stringify(result.value)}`);
  }
  return result.problems;
}

/** Builds answers file text from key/value pairs, keeping their order. */
function textOf(entries: ReadonlyArray<readonly [string, unknown]>): string {
  return JSON.stringify(Object.fromEntries(entries));
}

function entriesOf(answers: Answers): Array<[string, unknown]> {
  return QUESTION_IDS.map((q) => [q, answers[q]]);
}

// ---------------------------------------------------------------------------
// Requirement 3: Load the answers file
// ---------------------------------------------------------------------------

describe("parseAnswers: Requirement 3", () => {
  it("3.1 returns all 6 answers", () => {
    expect(parseAnswers(JSON.stringify(MIXED))).toEqual({ ok: true, value: MIXED });
  });

  it("3.1 returns exactly the 6 question keys", () => {
    const answers = answersOf(parseAnswers(JSON.stringify(MIXED)));
    expect(Object.keys(answers)).toEqual([...QUESTION_IDS]);
  });

  it("3.1 accepts the keys in any order", () => {
    const text = textOf([...entriesOf(MIXED)].reverse());
    expect(parseAnswers(text)).toEqual({ ok: true, value: MIXED });
  });

  it("3.2 keeps Not sure as its own value", () => {
    const allNotSure: Answers = {
      Q1: "Not sure", Q2: "Not sure", Q3: "Not sure", Q4: "Not sure", Q5: "Not sure", Q6: "Not sure",
    };
    expect(parseAnswers(JSON.stringify(allNotSure))).toEqual({ ok: true, value: allNotSure });
  });

  it.each(QUESTION_IDS)("3.3 reports answer-missing for %s", (question) => {
    const text = textOf(entriesOf(ALL_YES).filter(([q]) => q !== question));
    expect(problemsOf(parseAnswers(text))).toEqual([{ kind: "answer-missing", question }]);
  });

  it("3.3 reports one answer-missing problem for each missing question", () => {
    const text = textOf([["Q2", "Yes"], ["Q5", "No"]]);
    expect(problemsOf(parseAnswers(text))).toEqual([
      { kind: "answer-missing", question: "Q1" },
      { kind: "answer-missing", question: "Q3" },
      { kind: "answer-missing", question: "Q4" },
      { kind: "answer-missing", question: "Q6" },
    ]);
  });

  it("3.3 reports all 6 questions as missing for an empty object", () => {
    expect(problemsOf(parseAnswers("{}"))).toEqual(
      QUESTION_IDS.map((question) => ({ kind: "answer-missing", question })),
    );
  });

  it.each(["Maybe", "Y", "no way", "Notsure", "Not  sure", "Yes ", " No", ""])(
    "3.4 reports answer-invalid with the value %j as written",
    (value) => {
      const text = textOf([...entriesOf(ALL_YES), ["Q4", value]]);
      expect(problemsOf(parseAnswers(text))).toEqual([{ kind: "answer-invalid", question: "Q4", value }]);
    },
  );

  it.each([
    [true, "true"],
    [false, "false"],
    [1, "1"],
    [1.5, "1.5"],
    [null, "null"],
    [["Yes"], '["Yes"]'],
    [{ a: 1 }, '{"a":1}'],
  ])("3.4 stores the non-text answer %j as %j", (answer, value) => {
    const text = textOf([...entriesOf(ALL_YES), ["Q2", answer]]);
    expect(problemsOf(parseAnswers(text))).toEqual([{ kind: "answer-invalid", question: "Q2", value }]);
  });

  it.each(["Q7", "q0", "Q 1", " Q1", "Q1 ", "Q01", "question1", ""])(
    "3.5 reports question-unknown naming the key %j as written",
    (key) => {
      const text = textOf([...entriesOf(ALL_YES), [key, "Yes"]]);
      expect(problemsOf(parseAnswers(text))).toEqual([{ kind: "question-unknown", key }]);
    },
  );

  it("3.5 reports __proto__ as an unknown question", () => {
    const text = `{ "__proto__": "Yes", ${JSON.stringify(ALL_YES).slice(1)}`;
    expect(problemsOf(parseAnswers(text))).toEqual([{ kind: "question-unknown", key: "__proto__" }]);
  });

  it("3.5 reports __proto__ holding an object as an unknown question", () => {
    const text = `{ "__proto__": { "Q1": "Yes" }, ${JSON.stringify(ALL_YES).slice(1)}`;
    expect(problemsOf(parseAnswers(text))).toEqual([{ kind: "question-unknown", key: "__proto__" }]);
  });

  it.each([
    ["the same value", "Yes", "Yes"],
    ["different values", "Yes", "No"],
    ["bad values", "Maybe", true],
  ])("3.6 reports one answer-twice problem for Q1 and q1 with %s", (_name, first, second) => {
    const text = textOf([["Q1", first], ["q1", second], ...entriesOf(ALL_YES).slice(1)]);
    expect(problemsOf(parseAnswers(text))).toEqual([{ kind: "answer-twice", question: "Q1" }]);
  });

  it("3.6 reports one answer-twice problem when the file also repeats the same spelling", () => {
    // JSON keeps only the last "Q3", so this file has two keys for Q3: "Q3" and "q3".
    const text = '{"Q1": "Yes", "Q2": "Yes", "Q3": "Yes", "q3": "No", "Q3": "Maybe", "Q4": "Yes", "Q5": "Yes", "Q6": "Yes"}';
    expect(problemsOf(parseAnswers(text))).toEqual([{ kind: "answer-twice", question: "Q3" }]);
  });

  it("3.6 does not report the same spelling written twice, because JSON keeps only the last one", () => {
    const text = '{"Q1": "No", "Q1": "Yes", "Q2": "Yes", "Q3": "Yes", "Q4": "Yes", "Q5": "Yes", "Q6": "Yes"}';
    expect(parseAnswers(text)).toEqual({ ok: true, value: ALL_YES });
  });

  it("3.7 reports one answers-not-json problem for text that is not JSON", () => {
    expect(parseAnswers('{ "Q1": "Yes", "Q2": "No" ')).toEqual({
      ok: false,
      problems: [{ kind: "answers-not-json" }],
    });
    expect(parseAnswers("Q1: Yes\nQ2: No")).toEqual({ ok: false, problems: [{ kind: "answers-not-json" }] });
    expect(parseAnswers("")).toEqual({ ok: false, problems: [{ kind: "answers-not-json" }] });
  });

  it.each([
    ["a list", JSON.stringify([MIXED])],
    ["a text", '"Yes"'],
    ["a number", "6"],
    ["null", "null"],
    ["true", "true"],
  ])("3.7 reports one answers-not-object problem when the file holds %s", (_name, text) => {
    expect(parseAnswers(text)).toEqual({ ok: false, problems: [{ kind: "answers-not-object" }] });
  });

  it("3.8 reports every problem, unknown keys first and then Q1 to Q6, and returns no answers", () => {
    const text = textOf([
      ["Q2", "Maybe"],
      ["Q7", "Yes"],
      ["q1", "Yes"],
      ["Q1", "No"],
      ["extra", "x"],
      ["Q5", true],
      ["Q6", "Yes"],
      ["Q3", "Yes"],
    ]);
    const result = parseAnswers(text);
    expect(result.ok).toBe(false);
    expect("value" in result).toBe(false);
    expect(problemsOf(result)).toEqual([
      { kind: "question-unknown", key: "Q7" },
      { kind: "question-unknown", key: "extra" },
      { kind: "answer-twice", question: "Q1" },
      { kind: "answer-invalid", question: "Q2", value: "Maybe" },
      { kind: "answer-missing", question: "Q4" },
      { kind: "answer-invalid", question: "Q5", value: "true" },
    ]);
  });
});

// ---------------------------------------------------------------------------
// Requirement 4: Fix small slips automatically (answers file)
// ---------------------------------------------------------------------------

describe("parseAnswers: Requirement 4", () => {
  const json = JSON.stringify(MIXED, null, 2);

  it("4.1 accepts a file that starts with a byte order mark", () => {
    expect(parseAnswers(`${BOM}${json}`)).toEqual({ ok: true, value: MIXED });
  });

  it("4.2 accepts spaces, tabs and line breaks around the whole text", () => {
    expect(parseAnswers(` \t\r\n${json}\r\n\t `)).toEqual({ ok: true, value: MIXED });
  });

  it("4.3 to 4.5 accepts a ```json fence with \\r\\n line breaks", () => {
    const text = `\`\`\`json\r\n${json.replaceAll("\n", "\r\n")}\r\n\`\`\`\r\n`;
    expect(parseAnswers(text)).toEqual({ ok: true, value: MIXED });
  });

  it("4.3 accepts an opening fence without a closing fence", () => {
    expect(parseAnswers(`\`\`\`json\n${json}`)).toEqual({ ok: true, value: MIXED });
  });

  it("4.4 accepts a closing fence without an opening fence", () => {
    expect(parseAnswers(`${json}\n\`\`\``)).toEqual({ ok: true, value: MIXED });
  });

  it("4.9 and 4.10 return canonical keys and values for yes, NOT SURE, q3 and similar slips", () => {
    const text = textOf([
      ["q1", "yes"],
      ["Q2", "NO"],
      ["q3", "NOT SURE"],
      ["Q4", "YeS"],
      ["q5", "no"],
      ["Q6", "not sure"],
    ]);
    expect(parseAnswers(text)).toEqual({
      ok: true,
      value: { Q1: "Yes", Q2: "No", Q3: "Not sure", Q4: "Yes", Q5: "No", Q6: "Not sure" },
    });
  });

  it.each(["Notsure", "Not_sure", " Yes", "No ", "Not\tsure"])(
    "4.12 still reports the answer %j as a problem",
    (value) => {
      const text = textOf([...entriesOf(ALL_YES), ["Q6", value]]);
      expect(problemsOf(parseAnswers(text))).toEqual([{ kind: "answer-invalid", question: "Q6", value }]);
    },
  );

  it("4.12 still reports Q7 as a problem", () => {
    const text = textOf([...entriesOf(ALL_YES), ["Q7", "Yes"]]);
    expect(problemsOf(parseAnswers(text))).toEqual([{ kind: "question-unknown", key: "Q7" }]);
  });

  it("4.12 still reports the key \"Q 1\" as a problem, and Q1 as missing", () => {
    const text = textOf([["Q 1", "Yes"], ...entriesOf(ALL_YES).slice(1)]);
    expect(problemsOf(parseAnswers(text))).toEqual([
      { kind: "question-unknown", key: "Q 1" },
      { kind: "answer-missing", question: "Q1" },
    ]);
  });

  it("4.12 reports answers-not-json for words before the answers", () => {
    expect(parseAnswers(`My answers:\n${json}`)).toEqual({ ok: false, problems: [{ kind: "answers-not-json" }] });
  });
});

// ---------------------------------------------------------------------------
// Property tests
// ---------------------------------------------------------------------------

const answer = fc.constantFrom(...ANSWERS);

const validAnswers: fc.Arbitrary<Answers> = fc
  .tuple(answer, answer, answer, answer, answer, answer)
  .map(([q1, q2, q3, q4, q5, q6]) => ({ Q1: q1, Q2: q2, Q3: q3, Q4: q4, Q5: q5, Q6: q6 }));

/** The 6 questions in a random order, so key order varies in the generated files. */
const keyOrder = fc.shuffledSubarray([...QUESTION_IDS], { minLength: 6, maxLength: 6 });

function inOrder(answers: Answers, order: readonly QuestionId[]): Array<[string, unknown]> {
  return order.map((q) => [q, answers[q]]);
}

/** Changes the capital letters of a text at random. */
function recase(s: string): fc.Arbitrary<string> {
  return fc
    .array(fc.boolean(), { minLength: s.length, maxLength: s.length })
    .map((upper) => [...s].map((ch, i) => (upper[i] ? ch.toUpperCase() : ch.toLowerCase())).join(""));
}

const answerNearMisses = ANSWERS.flatMap((a) => [` ${a}`, `${a} `, a.replace(" ", ""), `${a}.`, `${a}\n`]);

/** Text whose lower-case form is not Yes, No or Not sure. May be empty. */
const notAnAnswer = fc
  .oneof(fc.constantFrom(...answerNearMisses), fc.string(), fc.string({ unit: "binary" }))
  .filter((s) => !ANSWERS.map((a) => a.toLowerCase()).includes(s.toLowerCase()));

const questionKeysLower = QUESTION_IDS.map((q) => q.toLowerCase());

/** Keys whose lower-case form is not q1 to q6. */
const unknownKey = fc
  .oneof(
    fc.constantFrom("Q7", "q0", "Q 1", " Q1", "Q1 ", "Q01", "__proto__", "toString", "constructor", ""),
    fc.string(),
    fc.string({ unit: "binary" }),
  )
  .filter((k) => !questionKeysLower.includes(k.toLowerCase()));

const whiteSpace = fc.stringOf(fc.constantFrom(" ", "\t", "\n", "\r\n"), { maxLength: 3 });

/** Any text for the property tests: valid answers, near-valid answers and random strings. */
const anyText = fc.oneof(
  fc.tuple(validAnswers, keyOrder).map(([a, order]) => textOf(inOrder(a, order))),
  validAnswers.map((a) => JSON.stringify(a, null, 2)),
  fc
    .tuple(validAnswers, unknownKey, fc.jsonValue())
    .map(([a, key, value]) => textOf([...entriesOf(a), [key, value]])),
  fc.dictionary(fc.oneof(fc.constantFrom(...QUESTION_IDS), fc.string()), fc.jsonValue()).map((d) => JSON.stringify(d)),
  fc.json(),
  fc.string(),
  fc.string({ unit: "binary" }),
  validAnswers.chain((a) => {
    const text = JSON.stringify(a);
    return fc.nat(text.length).map((n) => text.slice(0, n));
  }),
);

function hasNoOuterBacktick(t: string): boolean {
  const trimmed = t.trim();
  return !trimmed.startsWith("`") && !trimmed.endsWith("`");
}

const wrapParts = fc.record({
  bom: fc.boolean(),
  before: whiteSpace,
  openFence: fc.integer({ min: 3, max: 6 }).map((n) => "`".repeat(n)),
  language: fc.constantFrom("", "json", "JSON", "javascript"),
  openBreak: fc.constantFrom("\n", "\r\n"),
  closeBreak: fc.constantFrom("\n", "\r\n"),
  closeFence: fc.integer({ min: 3, max: 6 }).map((n) => "`".repeat(n)),
  after: whiteSpace,
});

type WrapParts = typeof wrapParts extends fc.Arbitrary<infer P> ? P : never;

function wrap(t: string, p: WrapParts): string {
  return (
    (p.bom ? BOM : "") + p.before + p.openFence + p.language + p.openBreak +
    t + p.closeBreak + p.closeFence + p.after
  );
}

describe("parseAnswers: properties", () => {
  it("3. Valid answers load unchanged", () => {
    fc.assert(
      fc.property(validAnswers, keyOrder, (answers, order) => {
        expect(parseAnswers(JSON.stringify(answers))).toEqual({ ok: true, value: answers });
        expect(parseAnswers(textOf(inOrder(answers, order)))).toEqual({ ok: true, value: answers });
      }),
      pbtParams(),
    );
  });

  it("4. Wrapping does not matter", () => {
    fc.assert(
      fc.property(anyText.filter(hasNoOuterBacktick), wrapParts, (t, parts) => {
        expect(parseAnswers(wrap(t, parts))).toEqual(parseAnswers(t));
      }),
      pbtParams(),
    );
  });

  it("5. Capital letters do not matter", () => {
    const recased = fc.tuple(validAnswers, keyOrder).chain(([answers, order]) =>
      fc
        .tuple(...order.map((q) => fc.tuple(recase(q), recase(answers[q]))))
        .map((entries) => ({ answers, order, entries })),
    );
    fc.assert(
      fc.property(recased, ({ answers, order, entries }) => {
        const canonical = parseAnswers(textOf(inOrder(answers, order)));
        expect(parseAnswers(textOf(entries))).toEqual(canonical);
        expect(parseAnswers(textOf(entries))).toEqual({ ok: true, value: answers });
      }),
      pbtParams(),
    );
  });

  it("6. Unknown values are still caught", () => {
    fc.assert(
      fc.property(validAnswers, fc.constantFrom(...QUESTION_IDS), notAnAnswer, (answers, question, value) => {
        const text = textOf(QUESTION_IDS.map((q) => [q, q === question ? value : answers[q]]));
        expect(parseAnswers(text)).toEqual({
          ok: false,
          problems: [{ kind: "answer-invalid", question, value }],
        });
      }),
      pbtParams(),
    );
  });

  it("7. Unknown questions are still caught", () => {
    fc.assert(
      fc.property(
        validAnswers,
        keyOrder,
        unknownKey,
        fc.jsonValue(),
        fc.nat(6),
        (answers, order, key, value, at) => {
          const entries: Array<[string, unknown]> = inOrder(answers, order);
          entries.splice(at, 0, [key, value]);
          expect(parseAnswers(textOf(entries))).toEqual({
            ok: false,
            problems: [{ kind: "question-unknown", key }],
          });
        },
      ),
      pbtParams(),
    );
  });

  it("9. Never crashes", () => {
    fc.assert(
      fc.property(fc.oneof(anyText, anyText.chain((t) => wrapParts.map((p) => wrap(t, p)))), (t) => {
        const result = parseAnswers(t);
        if (result.ok) {
          expect(Object.keys(result.value)).toEqual([...QUESTION_IDS]);
          expect(Object.values(result.value).every((a: Answer) => ANSWERS.includes(a))).toBe(true);
        } else {
          expect(result.problems.length).toBeGreaterThan(0);
        }
      }),
      pbtParams(),
    );
  });
});
