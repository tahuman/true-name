import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ANSWERS, CATEGORIES, QUESTION_IDS, SEVERITIES } from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import { matchIgnoringCase } from "./match.js";

describe("matchIgnoringCase: examples", () => {
  it("returns the entry for an exact match", () => {
    expect(matchIgnoringCase("high", SEVERITIES)).toBe("high");
    expect(matchIgnoringCase("logic-bug", CATEGORIES)).toBe("logic-bug");
    expect(matchIgnoringCase("Not sure", ANSWERS)).toBe("Not sure");
    expect(matchIgnoringCase("Q3", QUESTION_IDS)).toBe("Q3");
  });

  it("returns the canonical entry when only capital letters differ (4.8 to 4.10)", () => {
    expect(matchIgnoringCase("High", SEVERITIES)).toBe("high");
    expect(matchIgnoringCase("LOGIC-BUG", CATEGORIES)).toBe("logic-bug");
    expect(matchIgnoringCase("not sure", ANSWERS)).toBe("Not sure");
    expect(matchIgnoringCase("NOT SURE", ANSWERS)).toBe("Not sure");
    expect(matchIgnoringCase("yes", ANSWERS)).toBe("Yes");
    expect(matchIgnoringCase("q3", QUESTION_IDS)).toBe("Q3");
  });

  it("does not trim spaces (4.12)", () => {
    expect(matchIgnoringCase(" high", SEVERITIES)).toBeUndefined();
    expect(matchIgnoringCase("high ", SEVERITIES)).toBeUndefined();
    expect(matchIgnoringCase("Not  sure", ANSWERS)).toBeUndefined();
  });

  it("does not accept other spellings (4.12)", () => {
    expect(matchIgnoringCase("logic_bug", CATEGORIES)).toBeUndefined();
    expect(matchIgnoringCase("Notsure", ANSWERS)).toBeUndefined();
    expect(matchIgnoringCase("Q 1", QUESTION_IDS)).toBeUndefined();
    expect(matchIgnoringCase("Q7", QUESTION_IDS)).toBeUndefined();
  });

  it("returns undefined for an empty string", () => {
    expect(matchIgnoringCase("", SEVERITIES)).toBeUndefined();
    expect(matchIgnoringCase("", CATEGORIES)).toBeUndefined();
    expect(matchIgnoringCase("", ANSWERS)).toBeUndefined();
    expect(matchIgnoringCase("", QUESTION_IDS)).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Property tests
// ---------------------------------------------------------------------------

/** The real allowed lists from the shared types. */
const ALLOWED_LISTS: readonly (readonly string[])[] = [SEVERITIES, CATEGORIES, ANSWERS, QUESTION_IDS];

const allowedList = fc.constantFrom(...ALLOWED_LISTS);

/** An allowed list together with one of its entries. */
const listAndEntry = allowedList.chain((list) =>
  fc.constantFrom(...list).map((entry) => ({ list, entry })),
);

/** Changes the capital letters of `text`, one flag per character (true = upper case). */
function changeCase(text: string, upper: readonly boolean[]): string {
  return [...text]
    .map((ch, i) => (upper[i % Math.max(upper.length, 1)] ? ch.toUpperCase() : ch.toLowerCase()))
    .join("");
}

/** Strings that look close to allowed entries: entries with small edits, plus any text. */
const nearMissOrAnyText = fc.oneof(
  fc.string(),
  fc.string({ unit: "binary" }),
  listAndEntry.chain(({ entry }) =>
    fc.oneof(
      fc.constant(` ${entry}`),
      fc.constant(`${entry} `),
      fc.constant(entry.replaceAll("-", "_")),
      fc.constant(entry.replaceAll(" ", "")),
      fc.constant(entry.slice(0, -1)),
      fc.string({ maxLength: 3 }).map((extra) => entry + extra),
      fc.string({ maxLength: 3 }).map((extra) => extra + entry),
    ),
  ),
);

describe("matchIgnoringCase: properties", () => {
  it("changing the capital letters of an allowed entry returns that entry", () => {
    fc.assert(
      fc.property(listAndEntry, fc.array(fc.boolean(), { minLength: 1 }), ({ list, entry }, upper) => {
        expect(matchIgnoringCase(changeCase(entry, upper), list)).toBe(entry);
      }),
      pbtParams(),
    );
  });

  it("returns undefined for any string whose lower-case form is not a lower-cased entry", () => {
    fc.assert(
      fc.property(allowedList, nearMissOrAnyText, (list, value) => {
        fc.pre(!list.some((entry) => entry.toLowerCase() === value.toLowerCase()));
        expect(matchIgnoringCase(value, list)).toBeUndefined();
      }),
      pbtParams(),
    );
  });
});
