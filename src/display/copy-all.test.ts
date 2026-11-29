import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pbtParams } from "../test-support/num-runs.js";
import { buildCopyAllText, describeCopyAllButton, describeCopyAllCopied } from "./copy-all.js";

// ---------------------------------------------------------------------------
// Expected texts, written out from docs/en/texts.md ("Demo page: handing over")
// ---------------------------------------------------------------------------

function expectedIntro(count: number): string {
  return (
    `Please fix these ${count} problems in my app, one at a time, in this order. ` +
    "After each one, explain what you changed in simple words, then go on to the next."
  );
}

function expectedSeparator(n: number, count: number): string {
  return `--- ${n} of ${count} ---`;
}

/**
 * The copy-all layout from texts.md and design.md, built independently of the implementation:
 * intro, an empty line, then per request its separator line followed by the request,
 * with an empty line between requests.
 */
function expectedCopyAll(requests: readonly string[]): string {
  if (requests.length === 0) {
    return "";
  }
  const count = requests.length;
  let text = `${expectedIntro(count)}\n`;
  requests.forEach((request, index) => {
    text += `\n${expectedSeparator(index + 1, count)}\n${request}`;
    if (index < count - 1) {
      text += "\n";
    }
  });
  return text;
}

/** Placeholders the copy-all texts use (design.md, property 10). */
const PLACEHOLDERS = ["{count}", "{n}"] as const;

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------

/** Pieces that could confuse a placeholder fill or a string replacement. */
const TRICKY_PIECES = [
  "{n}",
  "{count}",
  "{N}",
  "{ count }",
  "$&",
  "$1",
  "$$",
  "$`",
  "$'",
  "\n",
  "\r\n",
  "\n\n",
  "",
  " ",
  "--- 1 of 2 ---",
  "x",
] as const;

const requestArb: fc.Arbitrary<string> = fc.oneof(
  fc.constantFrom(...TRICKY_PIECES),
  fc.string(),
  fc.array(fc.constantFrom(...TRICKY_PIECES), { maxLength: 8 }).map((parts) => parts.join("")),
);

const requestsArb = fc.array(requestArb, { minLength: 1, maxLength: 12 });

/** Requests without braces, so any placeholder left in the text must come from the frame. */
const braceFreeRequestsArb = fc.array(
  fc.string().map((s) => s.replaceAll(/[{}]/g, "")),
  { minLength: 1, maxLength: 12 },
);

const countArb = fc.integer({ min: 0, max: 100_000 });

// ---------------------------------------------------------------------------
// Property 11
// ---------------------------------------------------------------------------

describe("buildCopyAllText", () => {
  it("property 11 (3.3): copy-all is the requests, in order, framed", () => {
    fc.assert(
      fc.property(requestsArb, (requests) => {
        const text = buildCopyAllText(requests);
        expect(text).toBe(expectedCopyAll(requests));

        // Each request appears in order, right after its own separator line.
        let cursor = 0;
        requests.forEach((request, index) => {
          const block = `${expectedSeparator(index + 1, requests.length)}\n${request}`;
          const at = text.indexOf(block, cursor);
          expect(at).toBeGreaterThanOrEqual(cursor);
          cursor = at + block.length;
        });
      }),
      pbtParams(),
    );
  });

  it("property 11 (3.3): an empty list gives an empty text", () => {
    expect(buildCopyAllText([])).toBe("");
  });

  it("property 11 (3.3): does not change the request list", () => {
    fc.assert(
      fc.property(requestsArb, (requests) => {
        const copy = [...requests];
        buildCopyAllText(Object.freeze(requests));
        expect(requests).toEqual(copy);
      }),
      pbtParams(),
    );
  });

  it("3.3: two requests give exactly the text laid out in texts.md", () => {
    const first =
      'A code review found this problem in src/api.ts:\n"API key is written directly in the code"\n' +
      "The key for the payment service is in src/api.ts line 12.\n\n" +
      "Move the secret key out of the code into a safe setting that is not shared publicly, " +
      "and tell me how to set it. Tell me if I should replace the key with a new one.\n\n" +
      "Do not change anything else. When you are done, explain what you changed in simple words.";
    const second =
      'A code review found this problem in src/fetch.ts:\n"No time limit on the price request"\n' +
      "The call in src/fetch.ts line 8 waits forever.\n\n" +
      "Make every request to another service or website give up after a reasonable time " +
      "(for example, 10 seconds) and show a friendly message instead of freezing.\n\n" +
      "Do not change anything else. When you are done, explain what you changed in simple words.";

    const expected =
      "Please fix these 2 problems in my app, one at a time, in this order. " +
      "After each one, explain what you changed in simple words, then go on to the next.\n" +
      "\n" +
      "--- 1 of 2 ---\n" +
      'A code review found this problem in src/api.ts:\n' +
      '"API key is written directly in the code"\n' +
      "The key for the payment service is in src/api.ts line 12.\n" +
      "\n" +
      "Move the secret key out of the code into a safe setting that is not shared publicly, " +
      "and tell me how to set it. Tell me if I should replace the key with a new one.\n" +
      "\n" +
      "Do not change anything else. When you are done, explain what you changed in simple words.\n" +
      "\n" +
      "--- 2 of 2 ---\n" +
      "A code review found this problem in src/fetch.ts:\n" +
      '"No time limit on the price request"\n' +
      "The call in src/fetch.ts line 8 waits forever.\n" +
      "\n" +
      "Make every request to another service or website give up after a reasonable time " +
      "(for example, 10 seconds) and show a friendly message instead of freezing.\n" +
      "\n" +
      "Do not change anything else. When you are done, explain what you changed in simple words.";

    expect(buildCopyAllText([first, second])).toBe(expected);
  });

  it("3.3: placeholder-like text inside a request is kept as written", () => {
    expect(buildCopyAllText(["{n} $& {count}", "$1"])).toBe(
      "Please fix these 2 problems in my app, one at a time, in this order. " +
        "After each one, explain what you changed in simple words, then go on to the next.\n" +
        "\n--- 1 of 2 ---\n{n} $& {count}\n" +
        "\n--- 2 of 2 ---\n$1",
    );
  });
});

// ---------------------------------------------------------------------------
// Property 10 for the copy-all texts
// ---------------------------------------------------------------------------

describe("copy-all placeholders", () => {
  it("property 10 (2.6): no {count} or {n} is left in the copy-all frame", () => {
    fc.assert(
      fc.property(braceFreeRequestsArb, (requests) => {
        const text = buildCopyAllText(requests);
        for (const placeholder of PLACEHOLDERS) {
          expect(text).not.toContain(placeholder);
        }
      }),
      pbtParams(),
    );
  });

  it("property 10 (2.6): the intro and every separator are filled, whatever the requests hold", () => {
    fc.assert(
      fc.property(requestsArb, (requests) => {
        const text = buildCopyAllText(requests);
        const count = requests.length;
        const introLine = text.slice(0, text.indexOf("\n"));
        expect(introLine).toBe(expectedIntro(count));
        for (const placeholder of PLACEHOLDERS) {
          expect(introLine).not.toContain(placeholder);
        }
        for (let n = 1; n <= count; n += 1) {
          expect(text).toContain(`\n${expectedSeparator(n, count)}\n`);
        }
      }),
      pbtParams(),
    );
  });

  it("property 10 (2.6): no {count} or {n} is left in the button and copied texts", () => {
    fc.assert(
      fc.property(countArb, (count) => {
        for (const text of [describeCopyAllButton(count), describeCopyAllCopied(count)]) {
          for (const placeholder of PLACEHOLDERS) {
            expect(text).not.toContain(placeholder);
          }
          expect(text).toContain(`${count}`);
        }
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Button and copied texts
// ---------------------------------------------------------------------------

describe("describeCopyAllButton", () => {
  it("3.1: gives the copy-all-button text with the count, e.g. 8", () => {
    expect(describeCopyAllButton(8)).toBe("Copy all 8 requests");
  });

  it("3.1: gives the copy-all-button text with the count 2", () => {
    expect(describeCopyAllButton(2)).toBe("Copy all 2 requests");
  });
});

describe("describeCopyAllCopied", () => {
  it("3.4: gives the copy-all-copied text with the count, e.g. 8", () => {
    expect(describeCopyAllCopied(8)).toBe("Copied all 8! Paste them to the AI that built your app.");
  });

  it("3.4: gives the copy-all-copied text with the count 2", () => {
    expect(describeCopyAllCopied(2)).toBe("Copied all 2! Paste them to the AI that built your app.");
  });
});
