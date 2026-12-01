import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { QUESTION_IDS } from "../engine/types.js";
import type { QuestionId } from "../engine/types.js";
import { EVIDENCE_RULES } from "../input/folder-rules.js";
import type { Evidence, FolderScan } from "../input/folder-scan.js";
import { pbtParams } from "../test-support/num-runs.js";
import {
  buildReviewRequest,
  describeFolderResult,
  describeHints,
  describeLabel,
  splitAnswersFilled,
} from "./folder.js";
import { FOLDER_TEXTS, REVIEW_REQUEST } from "./page-texts.js";

// Properties 6, 7 and 10 in design.md, and examples.

const LAST_LINE = "Output only the JSON.";

const pathArb = fc
  .array(fc.stringMatching(/^[A-Za-z0-9._-]{1,8}$/), { minLength: 1, maxLength: 3 })
  .map((parts) => parts.join("/"));

const evidenceArb = (question: QuestionId): fc.Arbitrary<Evidence> =>
  fc.oneof(
    fc.record({
      question: fc.constant(question),
      kind: fc.constantFrom<Evidence["kind"]>("email-field", "phone-field", "address-field", "password", "deploy"),
      name: fc.constant(""),
      file: pathArb,
    }),
    fc.record({
      question: fc.constant(question),
      kind: fc.constant<Evidence["kind"]>("library"),
      name: fc.constantFrom(...EVIDENCE_RULES.filter((row) => row.kind === "library").map((row) => row.name)),
      file: pathArb,
    }),
    fc.record({
      question: fc.constant(question),
      kind: fc.constant<Evidence["kind"]>("external-call"),
      name: fc.stringMatching(/^[a-z0-9]{1,8}\.[a-z]{2,4}$/),
      file: pathArb,
    }),
  );

const scanArb: fc.Arbitrary<FolderScan> = fc
  .record({
    name: fc.stringMatching(/^[A-Za-z0-9 _-]{0,12}$/),
    readCount: fc.nat({ max: 50 }),
    unreadableCount: fc.nat({ max: 5 }),
    hasCode: fc.boolean(),
    ruleFiles: fc.uniqueArray(pathArb, { maxLength: 4 }),
    Q1: fc.array(evidenceArb("Q1"), { maxLength: 3 }),
    Q2: fc.array(evidenceArb("Q2"), { maxLength: 3 }),
    Q3: fc.array(evidenceArb("Q3"), { maxLength: 3 }),
    Q4: fc.array(evidenceArb("Q4"), { maxLength: 3 }),
    Q5: fc.array(evidenceArb("Q5"), { maxLength: 3 }),
  })
  .map(({ Q1, Q2, Q3, Q4, Q5, hasCode, readCount, ...rest }) => ({
    ...rest,
    hasCode,
    readCount: hasCode ? Math.max(1, readCount) : readCount,
    evidence: { Q1, Q2, Q3, Q4, Q5, Q6: [] },
    answers: {
      Q1: Q1.length > 0 ? "Yes" : "Not sure",
      Q2: Q2.length > 0 ? "Yes" : "Not sure",
      Q3: Q3.length > 0 ? "Yes" : "Not sure",
      Q4: Q4.length > 0 ? "Yes" : "Not sure",
      Q5: Q5.length > 0 ? "Yes" : "Not sure",
      Q6: "Not sure",
    },
  }));

const PLACEHOLDER = /\{(count|name|files|label|file|host)\}/;

describe("property 6: the review request (3.2, 3.3, 3.4, 3.7)", () => {
  it("without rule files it is the review request as it is", () => {
    expect(buildReviewRequest([])).toBe(REVIEW_REQUEST);
  });

  it("with rule files, request-rules goes just before the last line, which stays Output only the JSON.", () => {
    fc.assert(
      fc.property(fc.uniqueArray(pathArb, { minLength: 1, maxLength: 5 }), (files) => {
        const lines = buildReviewRequest(files).split("\n");
        const original = REVIEW_REQUEST.split("\n");
        expect(lines).toHaveLength(original.length + 1);
        expect(lines[lines.length - 1]).toBe(LAST_LINE);
        expect(lines.slice(0, -2)).toEqual(original.slice(0, -1));
        const rules = lines[lines.length - 2] ?? "";
        expect(rules.startsWith("Follow this project's rules in ")).toBe(true);
        expect(rules.endsWith(". They decide how far this review goes.")).toBe(true);
        for (const file of files) {
          expect(rules).toContain(file);
        }
        expect(rules).not.toMatch(PLACEHOLDER);
      }),
      pbtParams(),
    );
  });

  it.each([
    [["CLAUDE.md"], "Follow this project's rules in CLAUDE.md. They decide how far this review goes."],
    [["AGENTS.md", "CLAUDE.md"], "Follow this project's rules in AGENTS.md and CLAUDE.md. They decide how far this review goes."],
    [
      [".kiro/steering/product.md", ".kiro/steering/tech.md", "CLAUDE.md"],
      "Follow this project's rules in .kiro/steering/product.md, .kiro/steering/tech.md and CLAUDE.md. They decide how far this review goes.",
    ],
  ])("%j", (files, line) => {
    expect(buildReviewRequest(files)).toBe(
      [
        "Please review the code of this app. List every problem you find as a JSON array.",
        "Each item must have: id, title, detail, file, severity (high/medium/low),",
        "and category (one of: harmless, unclear-naming, outdated-code, logic-bug,",
        "vulnerability, no-timeout, secret-exposure, excessive-scraping, performance).",
        line,
        LAST_LINE,
      ].join("\n"),
    );
  });
});

describe("property 7: hints (4.1, 4.2, 4.3, 4.5)", () => {
  it("one hint-found line per evidence, or hint-none; Q6 always hint-q6", () => {
    fc.assert(
      fc.property(scanArb, (scan) => {
        const hints = describeHints(scan);
        for (const question of QUESTION_IDS) {
          const lines = hints[question];
          if (question === "Q6") {
            expect(lines).toEqual(["True Name cannot tell this from the code. Please answer it yourself."]);
            continue;
          }
          const found = scan.evidence[question];
          if (found.length === 0) {
            expect(lines).toEqual(["Nothing found in the code. Answer No only if you are sure."]);
          } else {
            expect(lines).toEqual(found.map((item) => `Found ${describeLabel(item)} in ${item.file}.`));
          }
          for (const line of lines) {
            expect(line).not.toMatch(PLACEHOLDER);
          }
        }
      }),
      pbtParams(),
    );
  });

  it.each([
    ["email-field", "", "Found an email field in a.html."],
    ["phone-field", "", "Found a phone number field in a.html."],
    ["address-field", "", "Found an address field in a.html."],
    ["password", "", "Found a password check in a.html."],
    ["deploy", "", "Found a setting for putting the app online in a.html."],
    ["external-call", "api.sendgrid.com", "Found a call to api.sendgrid.com in a.html."],
    ["library", "Stripe", "Found Stripe in a.html."],
  ] as const)("%s %s", (kind, name, line) => {
    const scan: FolderScan = {
      name: "x",
      readCount: 1,
      unreadableCount: 0,
      hasCode: true,
      ruleFiles: [],
      evidence: { Q1: [{ question: "Q1", kind, name, file: "a.html" }], Q2: [], Q3: [], Q4: [], Q5: [], Q6: [] },
      answers: { Q1: "Yes", Q2: "Not sure", Q3: "Not sure", Q4: "Not sure", Q5: "Not sure", Q6: "Not sure" },
    };
    const hints = describeHints(scan);
    expect(hints.Q1).toEqual([line]);
  });
});

describe("property 10: the folder result (6.1, 6.2, 6.3)", () => {
  it("first line, unreadable line and rules line follow the scan", () => {
    fc.assert(
      fc.property(scanArb, (scan) => {
        const lines = describeFolderResult(scan);
        const first = lines[0];
        if (!scan.hasCode) {
          expect(first).toBe("No code files were found in this folder.");
        } else if (scan.readCount === 1) {
          expect(first).toBe(`Looked at 1 file in ${scan.name}.`);
        } else {
          expect(first).toBe(`Looked at ${scan.readCount} files in ${scan.name}.`);
        }
        // With code, folder-answers-filled comes right after folder-done; without code it is not shown.
        if (scan.hasCode) {
          expect(lines[1]).toBe("Answers were filled in from your code. Check or change them below.");
        } else {
          expect(lines).not.toContain("Answers were filled in from your code. Check or change them below.");
        }
        const rest = lines.slice(scan.hasCode ? 2 : 1);
        const unreadable =
          scan.unreadableCount === 0
            ? []
            : scan.unreadableCount === 1
              ? ["1 file could not be read and was left out."]
              : [`${scan.unreadableCount} files could not be read and were left out.`];
        expect(rest.slice(0, unreadable.length)).toEqual(unreadable);
        const rules = rest.slice(unreadable.length);
        if (!scan.hasCode) {
          expect(rules).toEqual([]);
        } else if (scan.ruleFiles.length === 0) {
          expect(rules).toEqual(["No project rules found. Your AI will review the whole app."]);
        } else {
          expect(rules).toHaveLength(1);
          expect(rules[0]?.startsWith("Your AI will follow these rules: ")).toBe(true);
        }
        for (const line of lines) {
          expect(line).not.toMatch(PLACEHOLDER);
        }
      }),
      pbtParams(),
    );
  });

  it("an example with code and two rule files", () => {
    expect(
      describeFolderResult({
        name: "my-app",
        readCount: 12,
        unreadableCount: 0,
        hasCode: true,
        ruleFiles: ["AGENTS.md", "CLAUDE.md"],
        evidence: { Q1: [], Q2: [], Q3: [], Q4: [], Q5: [], Q6: [] },
        answers: { Q1: "Not sure", Q2: "Not sure", Q3: "Not sure", Q4: "Not sure", Q5: "Not sure", Q6: "Not sure" },
      }),
    ).toEqual([
      "Looked at 12 files in my-app.",
      "Answers were filled in from your code. Check or change them below.",
      "Your AI will follow these rules: AGENTS.md and CLAUDE.md",
    ]);
  });

  it("folder-answers-filled splits around one \"Check or change them\" and joins back to the whole text", () => {
    const parts = splitAnswersFilled();
    expect(parts).toEqual({
      before: "Answers were filled in from your code. ",
      link: "Check or change them",
      after: " below.",
    });
    expect(`${parts.before}${parts.link}${parts.after}`).toBe(FOLDER_TEXTS.answersFilled);
  });
});
