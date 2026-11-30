import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { assessComments, groupByUrgency } from "../engine/assess.js";
import {
  ANSWERS,
  CATEGORIES,
  type Answer,
  type Answers,
  type Category,
  type ReviewComment,
  type Severity,
} from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import {
  compareBanishNow,
  describeRecheckSummary,
  describeStamp,
  describeTileCount,
  type Comparison,
  type Stamp,
  type Tile,
} from "./recheck.js";
import { YOKAI_ORDER } from "./yokai.js";

// ---------------------------------------------------------------------------
// Helpers and oracles
// ---------------------------------------------------------------------------

const ALL_STAMPS: readonly Stamp[] = ["banished", "new", "weaker", "stronger", "still-here"];

const PLACEHOLDERS = ["{before}", "{after}", "{banished}", "{left}", "{count}", "{total}"] as const;

/** The three summary texts from texts.md, as patterns with any number where a placeholder is. */
const SUMMARY_PATTERNS = {
  many: /^\d+ of \d+ banished\. \d+ still need banishing\.$/,
  one: /^\d+ of \d+ banished\. 1 still needs banishing\.$/,
  all: /^All \d+ banished\. No yokai left to banish now\.$/,
} as const;

/** Which of the three summary texts a line is written in. */
function summaryKinds(text: string): (keyof typeof SUMMARY_PATTERNS)[] {
  return (Object.keys(SUMMARY_PATTERNS) as (keyof typeof SUMMARY_PATTERNS)[]).filter((kind) =>
    SUMMARY_PATTERNS[kind].test(text),
  );
}

/** The summary text the rules ask for, written out without the code's templates. */
function expectedSummary(comparison: Comparison): string {
  const { beforeTotal, afterTotal, banished } = comparison;
  if (beforeTotal === 0 && afterTotal === 0) {
    return "Nothing needs banishing now in either review.";
  }
  if (afterTotal === 0) {
    return `All ${beforeTotal} banished. No yokai left to banish now.`;
  }
  if (afterTotal === 1) {
    return `${banished} of ${beforeTotal} banished. 1 still needs banishing.`;
  }
  return `${banished} of ${beforeTotal} banished. ${afterTotal} still need banishing.`;
}

const ALL_NO: Answers = Object.freeze({ Q1: "No", Q2: "No", Q3: "No", Q4: "No", Q5: "No", Q6: "No" });

/** Banish now count per category, taken straight from the engine. */
function banishNowCounts(comments: readonly ReviewComment[], answers: Answers): Map<Category, number> {
  const counts = new Map<Category, number>();
  for (const comment of groupByUrgency(assessComments(comments, answers))[1]) {
    counts.set(comment.category, (counts.get(comment.category) ?? 0) + 1);
  }
  return counts;
}

/**
 * The five stamp cases written as conditions that do not overlap.
 * For a tile (before > 0 or after > 0) exactly one of them holds.
 */
const STAMP_CASES: Readonly<Record<Stamp, (before: number, after: number) => boolean>> = {
  "banished": (before, after) => before > 0 && after === 0,
  "new": (before, after) => before === 0 && after > 0,
  "weaker": (before, after) => after > 0 && after < before,
  "stronger": (before, after) => before > 0 && after > before,
  "still-here": (before, after) => before > 0 && after === before,
};

function matchingStamps(before: number, after: number): Stamp[] {
  return ALL_STAMPS.filter((stamp) => STAMP_CASES[stamp](before, after));
}

function comment(id: string, category: Category, severity: Severity = "high"): ReviewComment {
  return Object.freeze({
    id,
    title: `Title ${id}`,
    detail: `Detail ${id}`,
    file: "src/app.ts",
    severity,
    category,
  });
}

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------

/** Severity biased toward high so that Banish now is common. */
const severityArb: fc.Arbitrary<Severity> = fc.oneof(
  { arbitrary: fc.constant<Severity>("high"), weight: 4 },
  { arbitrary: fc.constant<Severity>("medium"), weight: 2 },
  { arbitrary: fc.constant<Severity>("low"), weight: 1 },
);

const SHARED_TEXTS = ["Same title", "src/api.ts", ""] as const;
const textArb = fc.oneof(fc.constantFrom(...SHARED_TEXTS), fc.string());

const commentArb: fc.Arbitrary<ReviewComment> = fc
  .record({
    id: fc.oneof(fc.constantFrom("R-001", "R-002", ""), fc.string()),
    title: textArb,
    detail: textArb,
    file: textArb,
    severity: severityArb,
    category: fc.constantFrom(...CATEGORIES),
  })
  .map((c) => Object.freeze(c));

/** A list that may be empty and may hold the same object more than once. */
const commentsArb: fc.Arbitrary<readonly ReviewComment[]> = fc.oneof(
  { arbitrary: fc.constant<readonly ReviewComment[]>(Object.freeze([])), weight: 1 },
  {
    arbitrary: fc
      .array(commentArb, { minLength: 1, maxLength: 10 })
      .chain((pool) =>
        fc
          .array(fc.nat({ max: pool.length - 1 }), { maxLength: 16 })
          .map((indices) => Object.freeze(indices.map((i) => pool[i] as ReviewComment))),
      ),
    weight: 6,
  },
);

const answerArb: fc.Arbitrary<Answer> = fc.constantFrom(...ANSWERS);

const answersArb: fc.Arbitrary<Answers> = fc
  .record({ Q1: answerArb, Q2: answerArb, Q3: answerArb, Q4: answerArb, Q5: answerArb, Q6: answerArb })
  .map((answers) => Object.freeze(answers));

/**
 * Two lists to compare. Half the time they are unrelated; the other half the shown list
 * is the earlier one with some comments dropped and some added, like a review after fixes.
 * The related case makes still-here, weaker and stronger common.
 */
const pairArb: fc.Arbitrary<{ earlier: readonly ReviewComment[]; shown: readonly ReviewComment[] }> = fc.oneof(
  fc.record({ earlier: commentsArb, shown: commentsArb }),
  commentsArb.chain((earlier) =>
    fc
      .record({
        keep: fc.array(fc.boolean(), { minLength: earlier.length, maxLength: earlier.length }),
        added: fc.array(commentArb, { maxLength: 4 }),
      })
      .map(({ keep, added }) => ({
        earlier,
        shown: Object.freeze([...earlier.filter((_, i) => keep[i]), ...added]),
      })),
  ),
);

const inputArb = fc.record({ pair: pairArb, answers: answersArb });

// ---------------------------------------------------------------------------
// Property 13
// ---------------------------------------------------------------------------

describe("Property 13: comparison counts (8.3, 8.4, 8.5)", () => {
  it("beforeTotal and afterTotal equal the Banish now counts from groupByUrgency(assessComments(...)) (8.3, 8.5)", () => {
    fc.assert(
      fc.property(inputArb, ({ pair, answers }) => {
        const result = compareBanishNow(pair.earlier, pair.shown, answers);
        expect(result.beforeTotal).toBe(groupByUrgency(assessComments(pair.earlier, answers))[1].length);
        expect(result.afterTotal).toBe(groupByUrgency(assessComments(pair.shown, answers))[1].length);
      }),
      pbtParams(),
    );
  });

  it("tiles follow YOKAI_ORDER and are exactly the categories with a Banish now count in either list, with the right counts (8.3)", () => {
    fc.assert(
      fc.property(inputArb, ({ pair, answers }) => {
        const before = banishNowCounts(pair.earlier, answers);
        const after = banishNowCounts(pair.shown, answers);
        const expected = YOKAI_ORDER.filter(
          (category) => (before.get(category) ?? 0) > 0 || (after.get(category) ?? 0) > 0,
        ).map((category) => ({
          category,
          before: before.get(category) ?? 0,
          after: after.get(category) ?? 0,
        }));
        const result = compareBanishNow(pair.earlier, pair.shown, answers);
        expect(result.tiles.map(({ category, before: b, after: a }) => ({ category, before: b, after: a }))).toEqual(
          expected,
        );
      }),
      pbtParams(),
    );
  });

  it("each stamp matches exactly one of banished, new, weaker, stronger and still-here, as the rules say (8.4)", () => {
    fc.assert(
      fc.property(inputArb, ({ pair, answers }) => {
        for (const tile of compareBanishNow(pair.earlier, pair.shown, answers).tiles) {
          const matches = matchingStamps(tile.before, tile.after);
          expect(matches).toHaveLength(1);
          expect(tile.stamp).toBe(matches[0]);
        }
      }),
      pbtParams(),
    );
  });

  it("the five stamp cases do not overlap and cover every possible tile (8.4)", () => {
    fc.assert(
      fc.property(fc.nat({ max: 50 }), fc.nat({ max: 50 }), (before, after) => {
        fc.pre(before > 0 || after > 0);
        expect(matchingStamps(before, after)).toHaveLength(1);
      }),
      pbtParams(),
    );
  });

  it("the generated data reaches all five stamps (8.4)", () => {
    // fc.sample with a fixed seed, so this check does not depend on PBT_NUM_RUNS.
    const seen = new Set<Stamp>();
    for (const { pair, answers } of fc.sample(inputArb, { numRuns: 300, seed: 13 })) {
      for (const tile of compareBanishNow(pair.earlier, pair.shown, answers).tiles) {
        seen.add(tile.stamp);
      }
    }
    expect([...seen].sort()).toEqual([...ALL_STAMPS].sort());
  });

  it("banished equals the sum of max(0, before - after) (8.5)", () => {
    fc.assert(
      fc.property(inputArb, ({ pair, answers }) => {
        const before = banishNowCounts(pair.earlier, answers);
        const after = banishNowCounts(pair.shown, answers);
        const expected = CATEGORIES.reduce(
          (sum, category) => sum + Math.max(0, (before.get(category) ?? 0) - (after.get(category) ?? 0)),
          0,
        );
        expect(compareBanishNow(pair.earlier, pair.shown, answers).banished).toBe(expected);
      }),
      pbtParams(),
    );
  });

  it("comparing a list with itself gives only still-here and 0 banished (8.4, 8.5)", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        const result = compareBanishNow(comments, comments, answers);
        expect(result.tiles.every((tile) => tile.stamp === "still-here")).toBe(true);
        expect(result.banished).toBe(0);
        expect(result.afterTotal).toBe(result.beforeTotal);
      }),
      pbtParams(),
    );
  });

  it("comparing a list with [] gives only banished and banished === beforeTotal (8.4, 8.5)", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        const result = compareBanishNow(comments, [], answers);
        expect(result.tiles.every((tile) => tile.stamp === "banished")).toBe(true);
        expect(result.banished).toBe(result.beforeTotal);
        expect(result.afterTotal).toBe(0);
      }),
      pbtParams(),
    );
  });

  it("comparing [] with a list gives only new (8.4, 8.5)", () => {
    fc.assert(
      fc.property(commentsArb, answersArb, (comments, answers) => {
        const result = compareBanishNow([], comments, answers);
        expect(result.tiles.every((tile) => tile.stamp === "new")).toBe(true);
        expect(result.banished).toBe(0);
        expect(result.beforeTotal).toBe(0);
      }),
      pbtParams(),
    );
  });

  it("describeRecheckSummary gives recheck-none exactly when both totals are 0 (8.5)", () => {
    const none = "Nothing needs banishing now in either review.";
    fc.assert(
      fc.property(inputArb, ({ pair, answers }) => {
        const result = compareBanishNow(pair.earlier, pair.shown, answers);
        const bothZero = result.beforeTotal === 0 && result.afterTotal === 0;
        expect(describeRecheckSummary(result) === none).toBe(bothZero);
        expect(describeRecheckSummary(result)).toBe(expectedSummary(result));
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Summary by what is left at Banish now
// ---------------------------------------------------------------------------

describe("recheck summary by what is left: all, one or many", () => {
  it("0 left: recheck-summary-all", () => {
    const comparison: Comparison = { tiles: [], beforeTotal: 4, afterTotal: 0, banished: 4 };
    expect(describeRecheckSummary(comparison)).toBe("All 4 banished. No yokai left to banish now.");
  });

  it("1 left: recheck-summary-one", () => {
    const comparison: Comparison = { tiles: [], beforeTotal: 4, afterTotal: 1, banished: 3 };
    expect(describeRecheckSummary(comparison)).toBe("3 of 4 banished. 1 still needs banishing.");
  });

  it("2 or more left: recheck-summary, as before", () => {
    const comparison: Comparison = { tiles: [], beforeTotal: 8, afterTotal: 2, banished: 6 };
    expect(describeRecheckSummary(comparison)).toBe("6 of 8 banished. 2 still need banishing.");
  });

  it("with real comparisons, exactly one of the three texts is chosen, and the right one", () => {
    fc.assert(
      fc.property(inputArb, ({ pair, answers }) => {
        const result = compareBanishNow(pair.earlier, pair.shown, answers);
        fc.pre(result.beforeTotal > 0 || result.afterTotal > 0);
        const text = describeRecheckSummary(result);
        const kinds = summaryKinds(text);
        expect(kinds).toHaveLength(1);
        expect(kinds[0]).toBe(result.afterTotal === 0 ? "all" : result.afterTotal === 1 ? "one" : "many");
        expect(text).toBe(expectedSummary(result));
      }),
      pbtParams(),
    );
  });

  it("with any counts, exactly one of the three texts is chosen, and the right one", () => {
    const countArb = fc.nat({ max: 10_000 });
    fc.assert(
      fc.property(countArb, countArb, countArb, (beforeTotal, afterTotal, banished) => {
        fc.pre(beforeTotal > 0 || afterTotal > 0);
        const comparison: Comparison = { tiles: [], beforeTotal, afterTotal, banished };
        const text = describeRecheckSummary(comparison);
        const kinds = summaryKinds(text);
        expect(kinds).toHaveLength(1);
        expect(kinds[0]).toBe(afterTotal === 0 ? "all" : afterTotal === 1 ? "one" : "many");
        expect(text).toBe(expectedSummary(comparison));
      }),
      pbtParams(),
    );
  });

  it("the generated comparisons reach all three texts", () => {
    // fc.sample with a fixed seed, so this check does not depend on PBT_NUM_RUNS.
    const seen = new Set<string>();
    for (const { pair, answers } of fc.sample(inputArb, { numRuns: 300, seed: 13 })) {
      const result = compareBanishNow(pair.earlier, pair.shown, answers);
      if (result.beforeTotal > 0 || result.afterTotal > 0) {
        seen.add(summaryKinds(describeRecheckSummary(result))[0] ?? "none");
      }
    }
    expect([...seen].sort()).toEqual(["all", "many", "one"]);
  });
});

// ---------------------------------------------------------------------------
// Property 10 for the check again texts
// ---------------------------------------------------------------------------

describe("Property 10: no placeholders left in tile counts and the summary (2.6)", () => {
  it("tile counts and the summary never contain {before}, {after}, {banished}, {left} or {count}", () => {
    fc.assert(
      fc.property(inputArb, ({ pair, answers }) => {
        const result = compareBanishNow(pair.earlier, pair.shown, answers);
        const texts = [describeRecheckSummary(result), ...result.tiles.map(describeTileCount)];
        for (const text of texts) {
          for (const placeholder of PLACEHOLDERS) {
            expect(text).not.toContain(placeholder);
          }
        }
      }),
      pbtParams(),
    );
  });

  it("hand-built tiles and comparisons with any counts leave no placeholders", () => {
    const countArb = fc.nat({ max: 1000 });
    fc.assert(
      fc.property(countArb, countArb, countArb, (a, b, c) => {
        const tile: Tile = { category: "logic-bug", before: a, after: b, stamp: "still-here" };
        const comparison: Comparison = { tiles: [tile], beforeTotal: a, afterTotal: b, banished: c };
        for (const text of [describeTileCount(tile), describeRecheckSummary(comparison)]) {
          for (const placeholder of PLACEHOLDERS) {
            expect(text).not.toContain(placeholder);
          }
        }
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Examples with the exact texts from texts.md
// ---------------------------------------------------------------------------

describe("Examples: check again texts from texts.md (8.4, 8.5)", () => {
  it("shows each of the five stamps at least once (8.3, 8.4)", () => {
    // All answers No, so every high comment is at Banish now and nothing is raised.
    const earlier = [
      comment("A1", "secret-exposure"),
      comment("A2", "secret-exposure"),
      comment("B1", "vulnerability"),
      comment("B2", "vulnerability"),
      comment("C1", "logic-bug"),
      comment("D1", "no-timeout"),
      comment("X1", "harmless"),
      comment("X2", "outdated-code"),
    ];
    const shown = [
      comment("B3", "vulnerability"),
      comment("C2", "logic-bug"),
      comment("C3", "logic-bug"),
      comment("D2", "no-timeout"),
      comment("E1", "performance"),
      comment("E2", "performance", "medium"),
    ];
    const result = compareBanishNow(earlier, shown, ALL_NO);
    expect(result).toEqual({
      tiles: [
        { category: "secret-exposure", before: 2, after: 0, stamp: "banished" },
        { category: "vulnerability", before: 2, after: 1, stamp: "weaker" },
        { category: "logic-bug", before: 1, after: 2, stamp: "stronger" },
        { category: "no-timeout", before: 1, after: 1, stamp: "still-here" },
        { category: "performance", before: 0, after: 1, stamp: "new" },
      ],
      beforeTotal: 6,
      afterTotal: 5,
      banished: 3,
    });
    expect(describeRecheckSummary(result)).toBe("3 of 6 banished. 5 still need banishing.");
    expect(result.tiles.map(describeTileCount)).toEqual([
      "At Banish now: 2 → 0",
      "At Banish now: 2 → 1",
      "At Banish now: 1 → 2",
      "At Banish now: 1 → 1",
      "At Banish now: 0 → 1",
    ]);
  });

  it("tile count reads \"At Banish now: 2 → 1\" (8.4)", () => {
    const tile: Tile = { category: "vulnerability", before: 2, after: 1, stamp: "weaker" };
    expect(describeTileCount(tile)).toBe("At Banish now: 2 → 1");
  });

  it("summary reads \"6 of 8 banished. 2 still need banishing.\" (8.5)", () => {
    const comparison: Comparison = { tiles: [], beforeTotal: 8, afterTotal: 2, banished: 6 };
    expect(describeRecheckSummary(comparison)).toBe("6 of 8 banished. 2 still need banishing.");
  });

  it("recheck-none when both reviews have nothing at Banish now (8.5)", () => {
    const result = compareBanishNow(
      [comment("L1", "logic-bug", "low"), comment("H1", "harmless")],
      [comment("M1", "unclear-naming")],
      ALL_NO,
    );
    expect(result).toEqual({ tiles: [], beforeTotal: 0, afterTotal: 0, banished: 0 });
    expect(describeRecheckSummary(result)).toBe("Nothing needs banishing now in either review.");
    expect(describeRecheckSummary(compareBanishNow([], [], ALL_NO))).toBe(
      "Nothing needs banishing now in either review.",
    );
  });

  it("recheck-summary-all is used, not recheck-none, when only the earlier review had Banish now (8.5)", () => {
    const result = compareBanishNow([comment("A1", "secret-exposure")], [], ALL_NO);
    expect(describeRecheckSummary(result)).toBe("All 1 banished. No yokai left to banish now.");
  });

  it.each([
    ["banished", "BANISHED"],
    ["weaker", "WEAKER"],
    ["stronger", "STRONGER"],
    ["still-here", "STILL HERE"],
    ["new", "NEW"],
  ] as const)("describeStamp(%s) is %s (8.4)", (stamp, label) => {
    expect(describeStamp(stamp)).toBe(label);
  });
});
