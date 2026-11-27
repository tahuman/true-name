import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pbtParams } from "../test-support/num-runs.js";
import { describeFileProblems, describeLoaded, describeProblem, describeUsage } from "./messages.js";
import type { AnswersProblem, CommentsProblem, LoadProblem } from "./problems.js";

type Kind = LoadProblem["kind"];

/**
 * One sample per problem kind. The mapped type makes type checking fail when a
 * new kind is added to LoadProblem without a sample here.
 */
const SAMPLES: { readonly [K in Kind]: Extract<LoadProblem, { kind: K }> } = {
  "file-not-found": { kind: "file-not-found" },
  "file-unreadable": { kind: "file-unreadable" },
  "comments-not-json": { kind: "comments-not-json" },
  "comments-not-list": { kind: "comments-not-list" },
  "comment-not-object": { kind: "comment-not-object", comment: { position: 4 } },
  "field-missing": { kind: "field-missing", comment: { position: 3, id: "R-003" }, field: "title" },
  "field-not-text": { kind: "field-not-text", comment: { position: 5 }, field: "detail" },
  "field-empty": { kind: "field-empty", comment: { position: 6, id: "R-006" }, field: "file" },
  "severity-invalid": { kind: "severity-invalid", comment: { position: 7, id: "R-007" }, value: "urgent" },
  "category-invalid": { kind: "category-invalid", comment: { position: 8 }, value: "logic_bug" },
  "answers-not-json": { kind: "answers-not-json" },
  "answers-not-object": { kind: "answers-not-object" },
  "answer-missing": { kind: "answer-missing", question: "Q2" },
  "answer-invalid": { kind: "answer-invalid", question: "Q4", value: "Maybe" },
  "answer-twice": { kind: "answer-twice", question: "Q5" },
  "question-unknown": { kind: "question-unknown", key: "Q7" },
};

const ALL_SAMPLES: readonly LoadProblem[] = Object.values(SAMPLES);

const PLACEHOLDERS = ["{path}", "{label}", "{position}", "{field}", "{value}", "{question}", "{key}", "{count}"];

const PATH = "my-review.json";

const TIP =
  "To fix this, give the review request to your AI again and put only the list it returns into this file. You can also show these messages to your AI and ask it to correct the list.";

function expectNoPlaceholders(text: string): void {
  for (const placeholder of PLACEHOLDERS) {
    expect(text).not.toContain(placeholder);
  }
}

describe("describeProblem: every problem kind", () => {
  it("has one sample per kind, stored under its own kind", () => {
    for (const [kind, sample] of Object.entries(SAMPLES)) {
      expect(sample.kind).toBe(kind);
    }
    expect(ALL_SAMPLES).toHaveLength(16);
  });

  it.each(ALL_SAMPLES.map((p) => [p.kind, p] as const))("%s produces a non-empty message", (_kind, problem) => {
    expect(describeProblem(problem, PATH).trim()).not.toBe("");
  });

  it.each(ALL_SAMPLES.map((p) => [p.kind, p] as const))("%s leaves no placeholder unfilled", (_kind, problem) => {
    expectNoPlaceholders(describeProblem(problem, PATH));
  });

  it("keeps the literal braces that are part of the texts", () => {
    expect(describeProblem(SAMPLES["comment-not-object"], PATH)).toContain("start with { and end with }");
    expect(describeProblem(SAMPLES["answers-not-json"], PATH)).toContain(
      '{ "Q1": "Yes", "Q2": "No", "Q3": "Not sure", "Q4": "No", "Q5": "No", "Q6": "Yes" }',
    );
  });
});

describe("describeProblem: details appear in the message", () => {
  it("names the file as the user typed it for file problems", () => {
    const path = "..\\My Files\\review (1).json";
    expect(describeProblem(SAMPLES["file-not-found"], path)).toContain(`"${path}"`);
    expect(describeProblem(SAMPLES["file-unreadable"], path)).toContain(`"${path}"`);
  });

  it("shows the position for a comment that is not an object", () => {
    expect(describeProblem(SAMPLES["comment-not-object"], PATH)).toContain("Comment 4 ");
  });

  it("shows the label as position and id when the comment has an id", () => {
    const message = describeProblem(
      { kind: "field-missing", comment: { position: 3, id: "R-003" }, field: "title" },
      PATH,
    );
    expect(message).toContain("Comment 3 (R-003) ");
  });

  it("shows the label as just the position when the comment has no id", () => {
    const message = describeProblem({ kind: "field-missing", comment: { position: 3 }, field: "id" }, PATH);
    expect(message).toContain("Comment 3 has");
    expect(message).not.toContain("(");
  });

  it("shows the field name", () => {
    expect(describeProblem(SAMPLES["field-missing"], PATH)).toContain('"title"');
    expect(describeProblem(SAMPLES["field-not-text"], PATH)).toContain('"detail"');
    expect(describeProblem(SAMPLES["field-empty"], PATH)).toContain('"file"');
  });

  it("shows the value as written", () => {
    expect(describeProblem(SAMPLES["severity-invalid"], PATH)).toContain('"urgent"');
    expect(describeProblem(SAMPLES["category-invalid"], PATH)).toContain('"logic_bug"');
    expect(describeProblem(SAMPLES["answer-invalid"], PATH)).toContain('"Maybe"');
    expect(describeProblem({ kind: "severity-invalid", comment: { position: 1 }, value: " High " }, PATH)).toContain(
      '" High "',
    );
  });

  it("shows the question", () => {
    expect(describeProblem(SAMPLES["answer-missing"], PATH)).toContain("Q2");
    expect(describeProblem(SAMPLES["answer-invalid"], PATH)).toContain("Q4");
    expect(describeProblem(SAMPLES["answer-twice"], PATH)).toContain("Q5");
  });

  it("shows the unknown key", () => {
    expect(describeProblem(SAMPLES["question-unknown"], PATH)).toContain('"Q7"');
  });

  it("gives the same message for answers-not-json and answers-not-object", () => {
    expect(describeProblem(SAMPLES["answers-not-json"], PATH)).toBe(
      describeProblem(SAMPLES["answers-not-object"], PATH),
    );
  });
});

describe("describeProblem: exact texts from texts.md", () => {
  it("severity-invalid matches texts.md word for word", () => {
    expect(describeProblem(SAMPLES["severity-invalid"], PATH)).toBe(
      'Comment 7 (R-007): "severity" is "urgent". It must be high, medium or low.',
    );
  });

  it("answer-missing matches texts.md word for word", () => {
    expect(describeProblem(SAMPLES["answer-missing"], PATH)).toBe(
      'There is no answer for Q2. Add "Q2": "Yes", "No" or "Not sure".',
    );
  });
});

describe("describeProblem: values are inserted as written", () => {
  it.each(["{key}", "{label}", "$&", "$1", "$$", "$`", "$'", "{value}{value}", "a{b}c"])(
    "inserts %j without treating it as a pattern",
    (value) => {
      expect(describeProblem({ kind: "severity-invalid", comment: { position: 2 }, value }, PATH)).toBe(
        `Comment 2: "severity" is "${value}". It must be high, medium or low.`,
      );
      expect(describeProblem({ kind: "question-unknown", key: value }, PATH)).toBe(
        `"${value}" is not one of the questions. Use only Q1 to Q6.`,
      );
    },
  );

  it("for any string value, the severity-invalid message contains the value exactly once as written", () => {
    const tricky = fc.constantFrom("{key}", "{value}", "{label}", "$&", "$1", "$$", "$`", "$'", "{", "}");
    const value = fc
      .array(fc.oneof(fc.string(), tricky), { maxLength: 5 })
      .map((parts) => parts.join(""));
    fc.assert(
      fc.property(value, fc.integer({ min: 1, max: 10_000 }), (v, position) => {
        const prefix = `Comment ${position}: "severity" is "`;
        const suffix = '". It must be high, medium or low.';
        const message = describeProblem({ kind: "severity-invalid", comment: { position }, value: v }, PATH);
        // Exact equality with the frame around the value means the value is
        // present exactly once, unchanged, in the place texts.md gives it.
        expect(message).toBe(prefix + v + suffix);
      }),
      pbtParams(),
    );
  });
});

describe("describeFileProblems", () => {
  const commentsProblems: readonly CommentsProblem[] = [
    SAMPLES["comments-not-list"],
    SAMPLES["field-missing"],
    SAMPLES["severity-invalid"],
  ];
  const answersProblems: readonly AnswersProblem[] = [SAMPLES["answer-missing"], SAMPLES["question-unknown"]];

  it.each(["comments", "answers"] as const)("gives one line naming the file when it is missing (%s)", (source) => {
    const lines = describeFileProblems("review.json", source, [SAMPLES["file-not-found"]]);
    expect(lines).toEqual([describeProblem(SAMPLES["file-not-found"], "review.json")]);
    expect(lines[0]).toContain('"review.json"');
  });

  it.each(["comments", "answers"] as const)("gives one line naming the file when it is unreadable (%s)", (source) => {
    const lines = describeFileProblems("folder", source, [SAMPLES["file-unreadable"]]);
    expect(lines).toEqual([describeProblem(SAMPLES["file-unreadable"], "folder")]);
    expect(lines[0]).toContain('"folder"');
  });

  it("gives heading, one line per problem in order, then the tip for the review file", () => {
    const lines = describeFileProblems("review.json", "comments", commentsProblems);
    expect(lines).toEqual([
      'Problems in "review.json":',
      ...commentsProblems.map((p) => describeProblem(p, "review.json")),
      TIP,
    ]);
  });

  it("gives heading and one line per problem in order, with no tip, for the answers file", () => {
    const lines = describeFileProblems("answers.json", "answers", answersProblems);
    expect(lines).toEqual([
      'Problems in "answers.json":',
      ...answersProblems.map((p) => describeProblem(p, "answers.json")),
    ]);
    expect(lines).not.toContain(TIP);
  });

  it("leaves no placeholder unfilled in any line", () => {
    for (const line of [
      ...describeFileProblems("review.json", "comments", commentsProblems),
      ...describeFileProblems("answers.json", "answers", answersProblems),
    ]) {
      expectNoPlaceholders(line);
    }
  });
});

describe("describeUsage", () => {
  it("returns two non-empty lines", () => {
    const lines = describeUsage();
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line.trim()).not.toBe("");
    }
  });
});

describe("describeLoaded", () => {
  it.each([0, 1, 127])("includes the count %i", (count) => {
    const message = describeLoaded(count);
    expect(message).toContain(`Review comments: ${count}.`);
    expectNoPlaceholders(message);
  });

  it("matches texts.md word for word", () => {
    expect(describeLoaded(12)).toBe("Your files are ready. Review comments: 12. Questions answered: 6 of 6.");
  });
});
