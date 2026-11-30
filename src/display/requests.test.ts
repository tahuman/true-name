import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CATEGORIES, SEVERITIES, type ReviewComment } from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import { buildRequest, FIX_BY_CATEGORY } from "./requests.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Freezes a comment, so any change to it throws in strict mode. */
function freezeComment(comment: ReviewComment): ReviewComment {
  return Object.freeze({ ...comment });
}

/**
 * The expected request, written out from the frame in docs/en/texts.md
 * ("Request templates"), independent of REQUEST_FRAME and fill.
 */
function expectedRequest(comment: ReviewComment): string {
  return `A code review found this problem in ${comment.file}:
"${comment.title}"
${comment.detail}

${FIX_BY_CATEGORY[comment.category]}

Do not change anything else. When you are done, explain what you changed in simple words.`;
}

/** The vulnerability fix line from docs/en/texts.md (own-recheck spec), written out. */
const NEW_VULNERABILITY_FIX =
  "Close this gap so that no stranger can misuse the app or reach data that is not theirs. If you see the same gap in other places, tell me where, but fix only this one.";

/** The vulnerability fix line before the own-recheck spec. It must not come back. */
const OLD_VULNERABILITY_FIX =
  "Make sure people cannot see or change data that is not theirs. Check every place where this can happen, not only this one.";

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------

/** Pieces that a naive or repeated replacement would misread. */
const TRICKY_PIECES = [
  "{fix}",
  "{title}",
  "{file}",
  "{detail}",
  "{id}",
  "{severity}",
  "$&",
  "$1",
  "$$",
  "$'",
  "$`",
  "$<name>",
  "{",
  "}",
  "\n",
  "\r\n",
  "\"",
] as const;

/**
 * Text that often holds placeholders, replacement patterns and line breaks,
 * mixed with ordinary strings. Can be empty.
 */
const trickyTextArb: fc.Arbitrary<string> = fc.oneof(
  { arbitrary: fc.string(), weight: 1 },
  {
    arbitrary: fc
      .array(fc.oneof(fc.constantFrom(...TRICKY_PIECES), fc.string({ maxLength: 5 })), { maxLength: 12 })
      .map((parts) => parts.join("")),
    weight: 4,
  },
);

const commentArb: fc.Arbitrary<ReviewComment> = fc
  .record({
    id: trickyTextArb,
    title: trickyTextArb,
    detail: trickyTextArb,
    file: trickyTextArb,
    severity: fc.constantFrom(...SEVERITIES),
    category: fc.constantFrom(...CATEGORIES),
  })
  .map(freezeComment);

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("buildRequest", () => {
  it("gives the exact request for the example comment in product.md", () => {
    const comment = freezeComment({
      id: "R-001",
      title: "API key is written directly in the code",
      detail: "The key for the payment service is in src/api.ts line 12.",
      file: "src/api.ts",
      severity: "high",
      category: "secret-exposure",
    });

    expect(buildRequest(comment)).toBe(
      "A code review found this problem in src/api.ts:\n" +
        "\"API key is written directly in the code\"\n" +
        "The key for the payment service is in src/api.ts line 12.\n" +
        "\n" +
        "Move the secret key out of the code into a safe setting that is not shared publicly, and tell me how to set it. Tell me if I should replace the key with a new one.\n" +
        "\n" +
        "Do not change anything else. When you are done, explain what you changed in simple words.",
    );
  });

  it("keeps a title holding {fix} and $& exactly as written", () => {
    const comment = freezeComment({
      id: "R-002",
      title: "Shows {fix} and $& on the page",
      detail: "Line 3 prints {title} and $1.",
      file: "src/{file}.ts",
      severity: "low",
      category: "harmless",
    });

    expect(buildRequest(comment)).toBe(
      "A code review found this problem in src/{file}.ts:\n" +
        "\"Shows {fix} and $& on the page\"\n" +
        "Line 3 prints {title} and $1.\n" +
        "\n" +
        "No fix is needed. If you want, make a small clean-up, but do not change how the app works.\n" +
        "\n" +
        "Do not change anything else. When you are done, explain what you changed in simple words.",
    );
  });

  it("5.1, 5.2: gives the exact request for a vulnerability comment, with the new fix line", () => {
    const comment = freezeComment({
      id: "1",
      title: "One malformed request URL crashes the whole server",
      detail: "The URL is parsed outside the try block, so one bad request stops the server.",
      file: "server.js",
      severity: "high",
      category: "vulnerability",
    });

    expect(buildRequest(comment)).toBe(
      "A code review found this problem in server.js:\n" +
        "\"One malformed request URL crashes the whole server\"\n" +
        "The URL is parsed outside the try block, so one bad request stops the server.\n" +
        "\n" +
        "Close this gap so that no stranger can misuse the app or reach data that is not theirs. If you see the same gap in other places, tell me where, but fix only this one.\n" +
        "\n" +
        "Do not change anything else. When you are done, explain what you changed in simple words.",
    );
  });

  it("5.2 (property 7): every vulnerability request has the new fix line and not the old one", () => {
    const vulnerabilityArb = commentArb.map((comment) => freezeComment({ ...comment, category: "vulnerability" }));
    fc.assert(
      fc.property(vulnerabilityArb, (comment) => {
        const request = buildRequest(comment);
        expect(request).toContain(NEW_VULNERABILITY_FIX);
        // The comment text cannot bring the old line in: the generator never writes it.
        expect(request).not.toContain(OLD_VULNERABILITY_FIX);
      }),
      pbtParams(),
    );
  });

  it("The request is the frame filled in, exactly.", () => {
    fc.assert(
      fc.property(commentArb, (comment) => {
        expect(buildRequest(comment)).toBe(expectedRequest(comment));
      }),
      pbtParams(),
    );
  });
});
