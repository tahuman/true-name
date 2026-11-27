import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pbtParams } from "../test-support/num-runs.js";
import { cleanText } from "./clean-text.js";

const BOM = "\uFEFF";

describe("cleanText: byte order mark (4.1)", () => {
  it("removes a leading byte order mark", () => {
    expect(cleanText(`${BOM}[1]`)).toBe("[1]");
  });

  it("removes a byte order mark before a fenced list", () => {
    expect(cleanText(`${BOM}\`\`\`json\n[1]\n\`\`\``)).toBe("[1]");
  });

  it("leaves text without a byte order mark as it is", () => {
    expect(cleanText("[1]")).toBe("[1]");
  });
});

describe("cleanText: outer white space (4.2, 4.5)", () => {
  it("removes spaces and tabs at both ends", () => {
    expect(cleanText(" \t [1] \t ")).toBe("[1]");
  });

  it("removes \\n line breaks at both ends", () => {
    expect(cleanText("\n\n[1]\n\n")).toBe("[1]");
  });

  it("removes \\r\\n line breaks at both ends", () => {
    expect(cleanText("\r\n\r\n[1]\r\n\r\n")).toBe("[1]");
  });

  it("removes white space left inside the fences after the fences are removed", () => {
    expect(cleanText("```json\r\n  \t[1]\t  \r\n```")).toBe("[1]");
  });

  it("returns an empty string for an empty string", () => {
    expect(cleanText("")).toBe("");
  });

  it("returns an empty string for white space only", () => {
    expect(cleanText(" \t\r\n ")).toBe("");
  });
});

describe("cleanText: opening code fence (4.3)", () => {
  it("removes an opening fence without a language word", () => {
    expect(cleanText("```\n[1]\n```")).toBe("[1]");
  });

  it("removes an opening fence with the language word json", () => {
    expect(cleanText("```json\n[1]\n```")).toBe("[1]");
  });

  it("removes an opening fence with the language word JSON", () => {
    expect(cleanText("```JSON\n[1]\n```")).toBe("[1]");
  });

  it("removes an opening fence with the language word javascript", () => {
    expect(cleanText('```javascript\n{ "Q1": "Yes" }\n```')).toBe('{ "Q1": "Yes" }');
  });

  it("removes a language word that is directly followed by the data", () => {
    expect(cleanText("```json[1]")).toBe("[1]");
    expect(cleanText("```json[1]```")).toBe("[1]");
  });

  it("removes a language word with digits, - and _", () => {
    expect(cleanText("```json5_x-y\n[1]\n```")).toBe("[1]");
  });

  it("does not take a word that is not directly after the backticks", () => {
    expect(cleanText("```  json\n[1]\n```")).toBe("json\n[1]");
  });

  it("removes an opening fence with \\r\\n line breaks", () => {
    expect(cleanText('```json\r\n[\r\n  {"a": 1}\r\n]\r\n```\r\n')).toBe('[\r\n  {"a": 1}\r\n]');
  });
});

describe("cleanText: closing code fence (4.4)", () => {
  it("removes a closing fence", () => {
    expect(cleanText("[1]\n```")).toBe("[1]");
  });

  it("removes a closing fence directly after the data", () => {
    expect(cleanText("[1]```")).toBe("[1]");
  });

  it("removes a closing fence followed by white space", () => {
    expect(cleanText("[1]\n```\n\n  ")).toBe("[1]");
  });
});

describe("cleanText: fence length", () => {
  it("removes fences of 4 backticks", () => {
    expect(cleanText("````json\n[1]\n````")).toBe("[1]");
  });

  it("removes fences of 6 backticks", () => {
    expect(cleanText("``````\n[1]\n``````")).toBe("[1]");
  });

  it("removes fences of different lengths on each side", () => {
    expect(cleanText("`````json\n[1]\n```")).toBe("[1]");
  });

  it("does not treat 2 backticks as a fence", () => {
    expect(cleanText("``[1]``")).toBe("``[1]``");
  });
});

describe("cleanText: fence on one side only", () => {
  it("removes an opening fence when there is no closing fence", () => {
    expect(cleanText("```json\n[1]")).toBe("[1]");
  });

  it("removes a closing fence when there is no opening fence", () => {
    expect(cleanText("[1]\n```\n")).toBe("[1]");
  });
});

describe("cleanText: text between the fences is not changed (4.6)", () => {
  it("keeps backticks inside the text", () => {
    const inner = '[{"title": "Uses ``` and ` inside"}]';
    expect(cleanText(`\`\`\`json\n${inner}\n\`\`\``)).toBe(inner);
  });

  it("keeps spaces inside the text", () => {
    const inner = '[ {  "id" :   "  R-001  " } ]';
    expect(cleanText(`\`\`\`json\n${inner}\n\`\`\``)).toBe(inner);
  });

  it("keeps \\n and \\r\\n line breaks inside the text", () => {
    const inner = '[\n  {"id": "R-001"},\r\n\r\n  {"id": "R-002"}\n]';
    expect(cleanText(`\`\`\`json\r\n${inner}\r\n\`\`\``)).toBe(inner);
  });

  it("removes at most one opening and one closing fence", () => {
    expect(cleanText("```\n```\n[1]\n```\n```")).toBe("```\n[1]\n```");
  });
});

describe("cleanText: words around the list are not removed (4.12)", () => {
  it("keeps words before the list", () => {
    const text = "Here are the problems:\n[1]";
    expect(cleanText(text)).toBe(text);
  });

  it("keeps words after the list", () => {
    const text = "[1]\nLet me know if you need more.";
    expect(cleanText(text)).toBe(text);
  });

  it("keeps words before a fenced list and only removes the closing fence", () => {
    expect(cleanText("Here are the problems:\n```json\n[1]\n```")).toBe(
      "Here are the problems:\n```json\n[1]",
    );
  });
});

// ---------------------------------------------------------------------------
// Property tests
// ---------------------------------------------------------------------------

/** Characters that are likely to hit edge cases: backticks, white space, BOM, letters, brackets. */
const trickyChar = fc.constantFrom(
  "`", " ", "\t", "\n", "\r", BOM, "j", "s", "o", "n", "J", "-", "_", "1", "[", "]", "{", "}", '"', ",", ":",
);

/** Any string: JSON text, printable text, full Unicode text and strings of tricky characters. */
const anyText = fc.oneof(
  fc.json(),
  fc.string(),
  fc.string({ unit: "binary" }),
  fc.stringOf(trickyChar, { maxLength: 30 }),
);

/** True when the first and last non-white-space characters are not backticks. */
function hasNoOuterBacktick(t: string): boolean {
  const trimmed = t.trim();
  return !trimmed.startsWith("`") && !trimmed.endsWith("`");
}

const outerWhiteSpace = fc.stringOf(fc.constantFrom(" ", "\t", "\n", "\r\n"), { maxLength: 5 });
const fence = fc.integer({ min: 3, max: 6 }).map((n) => "`".repeat(n));
const languageWord = fc.constantFrom("", "json", "JSON", "javascript");
const lineBreak = fc.constantFrom("\n", "\r\n");

/** Builds the pieces of a wrap around a text, as described in Requirement 4.7 and design property 4. */
const wrapParts = fc.record({
  bom: fc.boolean(),
  before: outerWhiteSpace,
  openFence: fence,
  language: languageWord,
  openBreak: lineBreak,
  closeBreak: lineBreak,
  closeFence: fence,
  after: outerWhiteSpace,
});

type WrapParts = typeof wrapParts extends fc.Arbitrary<infer P> ? P : never;

function wrap(t: string, p: WrapParts): string {
  return (
    (p.bom ? BOM : "") +
    p.before +
    p.openFence +
    p.language +
    p.openBreak +
    t +
    p.closeBreak +
    p.closeFence +
    p.after
  );
}

describe("cleanText: properties", () => {
  it("wrapping does not matter: cleanText(wrap(t)) equals cleanText(t) (4.7, design property 4)", () => {
    fc.assert(
      fc.property(anyText.filter(hasNoOuterBacktick), wrapParts, (t, parts) => {
        expect(cleanText(wrap(t, parts))).toBe(cleanText(t));
      }),
      pbtParams(),
    );
  });

  it("never throws for any string", () => {
    fc.assert(
      fc.property(anyText, (t) => {
        expect(() => cleanText(t)).not.toThrow();
      }),
      pbtParams(),
    );
  });

  it("is idempotent for strings that do not start or end with backticks after trimming", () => {
    fc.assert(
      fc.property(anyText.filter(hasNoOuterBacktick), (t) => {
        const once = cleanText(t);
        expect(cleanText(once)).toBe(once);
      }),
      pbtParams(),
    );
  });
});
