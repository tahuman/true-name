import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CATEGORIES, SEVERITIES, type ReviewComment } from "../engine/types.js";
import { parseComments } from "../input/comments.js";
import { describeProblem } from "../input/messages.js";
import type { CommentField, LoadProblem } from "../input/problems.js";
import { pbtParams } from "../test-support/num-runs.js";
import { DEMO_TEXTS } from "./page-texts.js";
import { checkPastedReview, type PasteCheck } from "./paste.js";

// ---------------------------------------------------------------------------
// Literal texts copied from docs/en/texts.md
// ---------------------------------------------------------------------------

const PASTE_EMPTY = "Paste your AI's answer into the box first.";
const PASTE_PROBLEMS_HEADING = "Problems in the text you pasted:";
const PASTE_NOT_JSON =
  "This text could not be read as review comments. It may have extra words before or after the list, or part of the list may be missing.";
const PASTE_NOT_LIST =
  "This text should hold a list of review comments that starts with [ and ends with ].";
const PASTE_TIP =
  "To fix this, give the review request to your AI again and paste only the list it returns. You can also show these messages to your AI and ask it to correct the list.";

const FIELDS: readonly CommentField[] = ["id", "title", "detail", "file", "severity", "category"];
const PLACEHOLDERS = ["{label}", "{position}", "{field}", "{value}", "{path}"] as const;

/** The example comment from product.md. */
const EXAMPLE: ReviewComment = {
  id: "R-001",
  title: "API key is written directly in the code",
  detail: "The key for the payment service is in src/api.ts line 12.",
  file: "src/api.ts",
  severity: "high",
  category: "secret-exposure",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function problemsCheck(check: PasteCheck): {
  heading: string;
  messages: readonly string[];
  tip: string;
} {
  if (check.ok || check.kind !== "problems") {
    throw new Error(`Expected problems, got: ${JSON.stringify(check)}`);
  }
  return check;
}

/** The message the paste check should give for one problem from parseComments. */
function expectedMessage(problem: LoadProblem): string {
  switch (problem.kind) {
    case "comments-not-json":
      return DEMO_TEXTS.pasteNotJson;
    case "comments-not-list":
      return DEMO_TEXTS.pasteNotList;
    default:
      return describeProblem(problem, "");
  }
}

function countOf(text: string, part: string): number {
  return text.split(part).length - 1;
}

/** Text written by the user that a message may quote: the comment's id and the value. */
function userParts(problem: LoadProblem): string[] {
  const parts: string[] = [];
  if ("comment" in problem && problem.comment.id !== undefined) {
    parts.push(problem.comment.id);
  }
  if ("value" in problem) {
    parts.push(problem.value);
  }
  return parts;
}

/**
 * Number of a placeholder left unfilled in a message: occurrences in the message
 * minus those that come from the user's own text quoted in it.
 */
function leftover(message: string, problem: LoadProblem | undefined, placeholder: string): number {
  const fromUser = problem === undefined ? 0 : userParts(problem).reduce((n, p) => n + countOf(p, placeholder), 0);
  return countOf(message, placeholder) - fromUser;
}

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------

const whiteSpace = fc.stringOf(fc.constantFrom(" ", "\t", "\n", "\r\n"), { maxLength: 3 });

/** Text fields that are not blank, sometimes holding placeholder-like words. */
const textField = fc
  .tuple(
    whiteSpace,
    fc.oneof(
      fc.string({ minLength: 1 }),
      fc.string({ unit: "binary", minLength: 1 }),
      fc.constantFrom(...PLACEHOLDERS, "{label} {value}", "$&", "{fix}"),
    ),
    whiteSpace,
  )
  .map(([before, core, after]) => before + core + after)
  .filter((s) => s.trim() !== "");

/** Ids from a small pool, so that lists often hold the same id more than once. */
const idField = fc.oneof(fc.constantFrom("R-001", "R-002", " R-001 ", "{label}"), textField);

const validComment: fc.Arbitrary<ReviewComment> = fc.record({
  id: idField,
  title: textField,
  detail: textField,
  file: textField,
  severity: fc.constantFrom(...SEVERITIES),
  category: fc.constantFrom(...CATEGORIES),
});

/** Lists of valid comments, including the empty list and exact copies of earlier comments. */
const validComments: fc.Arbitrary<ReviewComment[]> = fc
  .tuple(fc.array(validComment, { maxLength: 6 }), fc.array(fc.nat(), { maxLength: 3 }))
  .map(([list, copies]) =>
    list.length === 0 ? list : [...list, ...copies.map((n) => list[n % list.length] as ReviewComment)],
  );

/** Changes the capital letters of a text at random. */
function recase(s: string): fc.Arbitrary<string> {
  return fc
    .array(fc.boolean(), { minLength: s.length, maxLength: s.length })
    .map((upper) => [...s].map((ch, i) => (upper[i] ? ch.toUpperCase() : ch.toLowerCase())).join(""));
}

/** Valid lists as plain objects, with random capital letters in severity and category. */
const recasedItems: fc.Arbitrary<Record<string, unknown>[]> = validComments.chain((list) =>
  fc
    .tuple(...list.map((c) => fc.tuple(recase(c.severity), recase(c.category))))
    .map((cases) =>
      list.map((c, i) => {
        const [severity, category] = cases[i] ?? [c.severity, c.category];
        return { ...c, severity, category };
      }),
    ),
);

/** Wrong values for a field: unknown words, wrong types and blank text. */
const wrongValue: fc.Arbitrary<unknown> = fc.oneof(
  fc.constantFrom("urgent", "critical", "Security", "logic_bug", " high", "{value}", "", "   "),
  fc.string(),
  fc.constantFrom(null, 12, true, ["text"], { a: "text" }),
);

/** A broken version of a non-empty list: a field removed or wrong, or an item that is not an object. */
const brokenItems: fc.Arbitrary<unknown[]> = recasedItems
  .filter((items) => items.length > 0)
  .chain((items) =>
    fc.record({
      items: fc.constant(items),
      index: fc.nat(items.length - 1),
      field: fc.constantFrom(...FIELDS),
      change: fc.oneof(
        fc.constant({ kind: "remove" as const }),
        wrongValue.map((value) => ({ kind: "replace" as const, value })),
        fc
          .constantFrom<unknown>(null, 7, "R-002", true, [])
          .map((value) => ({ kind: "not-object" as const, value })),
      ),
    }),
  )
  .map(({ items, index, field, change }) =>
    items.map((item, i): unknown => {
      if (i !== index) {
        return item;
      }
      if (change.kind === "not-object") {
        return change.value;
      }
      const copy: Record<string, unknown> = { ...item };
      if (change.kind === "remove") {
        delete copy[field];
      } else {
        copy[field] = change.value;
      }
      return copy;
    }),
  );

/** JSON text for a list, compact or indented, with \n or \r\n line breaks. */
function listText(items: readonly unknown[]): fc.Arbitrary<string> {
  return fc
    .record({ indent: fc.constantFrom(0, 2), crlf: fc.boolean() })
    .map(({ indent, crlf }) => {
      const json = JSON.stringify(items, null, indent);
      return crlf ? json.replaceAll("\n", "\r\n") : json;
    });
}

/** Wraps text in a ```json or plain ``` fence, or leaves it bare, with spaces around. */
function fenced(text: string): fc.Arbitrary<string> {
  return fc
    .record({
      fence: fc.constantFrom("```json", "```", "```JSON", null),
      lineBreak: fc.constantFrom("\n", "\r\n"),
      before: whiteSpace,
      after: whiteSpace,
    })
    .map(({ fence, lineBreak, before, after }) =>
      fence === null
        ? before + text + after
        : before + fence + lineBreak + text + lineBreak + "```" + after,
    );
}

/** Words an AI may write around the list. */
const words = fc.constantFrom("Here are the problems:", "Let me know if you need more.", "Sure!", "{label}");

const validPaste = recasedItems.chain(listText).chain(fenced);

const brokenPaste = fc.oneof(
  brokenItems.chain(listText).chain(fenced),
  // words before or after a (sometimes fenced) list
  fc
    .tuple(recasedItems.chain(listText).chain(fenced), words, fc.boolean())
    .map(([text, w, before]) => (before ? `${w}\n${text}` : `${text}\n${w}`)),
  // a list cut short
  recasedItems.chain(listText).chain((text) => fc.nat(text.length).map((n) => text.slice(0, n))),
  // JSON that is not a list
  fc.jsonValue().map((v) => JSON.stringify(v)).chain(fenced),
);

const arbitraryText = fc.oneof(fc.string(), fc.string({ unit: "binary" }), fc.json());

const anyPaste = fc.oneof(validPaste, brokenPaste, arbitraryText);

const blankText = fc.stringOf(fc.constantFrom(" ", "\t", "\r", "\n"));

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

describe("checkPastedReview: properties", () => {
  it("7. Pasted text is read exactly like the CLI's review file", () => {
    fc.assert(
      fc.property(
        anyPaste.filter((t) => t.trim() !== ""),
        (text) => {
          const check = checkPastedReview(text);
          const result = parseComments(text);
          expect(check.ok).toBe(result.ok);
          if (result.ok) {
            expect(check).toEqual({ ok: true, comments: result.value });
            return;
          }
          expect(check).toEqual({
            ok: false,
            kind: "problems",
            heading: DEMO_TEXTS.pasteProblemsHeading,
            messages: result.problems.map(expectedMessage),
            tip: DEMO_TEXTS.pasteTip,
          });
        },
      ),
      pbtParams(),
    );
  });

  it("7. Valid lists in code fences with random capital letters load", () => {
    fc.assert(
      fc.property(validPaste, (text) => {
        const result = parseComments(text);
        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(checkPastedReview(text)).toEqual({ ok: true, comments: result.value });
        }
      }),
      pbtParams(),
    );
  });

  it("8. Blank text is \"empty\"", () => {
    fc.assert(
      fc.property(blankText, (text) => {
        expect(checkPastedReview(text)).toEqual({
          ok: false,
          kind: "empty",
          message: DEMO_TEXTS.pasteEmpty,
        });
      }),
      pbtParams(),
    );
  });

  it("9. Checking never fails", () => {
    fc.assert(
      fc.property(fc.oneof(anyPaste, blankText), (text) => {
        let check: PasteCheck | undefined;
        expect(() => {
          check = checkPastedReview(text);
        }).not.toThrow();
        if (check === undefined) {
          throw new Error("checkPastedReview returned nothing");
        }
        if (check.ok) {
          expect(Array.isArray(check.comments)).toBe(true);
          return;
        }
        if (check.kind === "empty") {
          for (const placeholder of PLACEHOLDERS) {
            expect(check.message).not.toContain(placeholder);
          }
          return;
        }
        expect(check.messages.length).toBeGreaterThan(0);
        const result = parseComments(text);
        const problems = result.ok ? [] : result.problems;
        for (const placeholder of PLACEHOLDERS) {
          expect(check.heading).not.toContain(placeholder);
          expect(check.tip).not.toContain(placeholder);
          check.messages.forEach((message, i) => {
            expect(leftover(message, problems[i], placeholder), `${placeholder} in ${message}`).toBe(0);
          });
        }
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Examples
// ---------------------------------------------------------------------------

describe("checkPastedReview: examples", () => {
  it("loads the product.md example in a ```json fence with \\r\\n line breaks and severity \"High\"", () => {
    const json = JSON.stringify([{ ...EXAMPLE, severity: "High" }], null, 2).replaceAll("\n", "\r\n");
    const text = `\`\`\`json\r\n${json}\r\n\`\`\`\r\n`;
    expect(checkPastedReview(text)).toEqual({ ok: true, comments: [EXAMPLE] });
  });

  it("loads [] as no comments", () => {
    expect(checkPastedReview("[]")).toEqual({ ok: true, comments: [] });
  });

  it("gives the empty message for empty text", () => {
    expect(checkPastedReview("")).toEqual({ ok: false, kind: "empty", message: PASTE_EMPTY });
  });

  it("gives exactly the paste-not-json message for words before the list", () => {
    const text = `Here are the problems:\n${JSON.stringify([EXAMPLE], null, 2)}`;
    expect(checkPastedReview(text)).toEqual({
      ok: false,
      kind: "problems",
      heading: PASTE_PROBLEMS_HEADING,
      messages: [PASTE_NOT_JSON],
      tip: PASTE_TIP,
    });
  });

  it("gives exactly the paste-not-list message for {}", () => {
    expect(checkPastedReview("{}")).toEqual({
      ok: false,
      kind: "problems",
      heading: PASTE_PROBLEMS_HEADING,
      messages: [PASTE_NOT_LIST],
      tip: PASTE_TIP,
    });
  });

  it("gives the CLI's field-missing text for a comment without title", () => {
    const noTitle: Record<string, unknown> = { ...EXAMPLE };
    delete noTitle["title"];
    const check = problemsCheck(checkPastedReview(JSON.stringify([noTitle])));
    expect(check.messages).toEqual([
      'Comment 1 (R-001) has no "title". Every comment needs id, title, detail, file, severity and category.',
    ]);
  });

  it("gives the CLI's category-invalid text with the value as written for an unknown category", () => {
    const check = problemsCheck(checkPastedReview(JSON.stringify([{ ...EXAMPLE, category: "Security" }])));
    expect(check.messages).toEqual([
      'Comment 1 (R-001): "category" is "Security", which is not a known kind of problem. It must be one of: harmless, unclear-naming, outdated-code, logic-bug, vulnerability, no-timeout, secret-exposure, excessive-scraping, performance.',
    ]);
  });

  it("uses paste-problems-heading and paste-tip around the messages", () => {
    const check = problemsCheck(checkPastedReview("{}"));
    expect(check.heading).toBe(PASTE_PROBLEMS_HEADING);
    expect(check.tip).toBe(PASTE_TIP);
  });
});
