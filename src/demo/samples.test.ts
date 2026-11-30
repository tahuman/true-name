import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assessComments, groupByUrgency } from "../engine/assess.js";
import { buildCardGroups, describeHook } from "../display/cards.js";
import { HOOK } from "../display/page-texts.js";
import { compareBanishNow, describeRecheckSummary } from "../display/recheck.js";
import { YOKAI } from "../display/yokai.js";
import type { Answers } from "../engine/types.js";
import { loadSamples } from "./samples.js";

// The sample answers file, read from disk next to the sources and parsed as plain JSON.
// samples/answers.json is written with the exact spellings ("Yes", "Not sure", "Q1" ...),
// so the parsed object can be compared directly with what parseAnswers returns.
function readSampleAnswersFile(): unknown {
  const url = new URL("../../samples/answers.json", import.meta.url);
  return JSON.parse(readFileSync(url, "utf8"));
}

// The two numbers in the hook text, in order: total comments, then comments to banish.
function hookNumbers(): number[] {
  return (HOOK.match(/\d+/g) ?? []).map(Number);
}

const EXPECTED_TOTAL = 127;
const EXPECTED_BANISH_NOW = 8;

describe("loadSamples", () => {
  it("does not throw", () => {
    expect(() => loadSamples()).not.toThrow();
  });

  it("returns 127 comments", () => {
    expect(loadSamples().comments).toHaveLength(EXPECTED_TOTAL);
  });

  it("returns the answers written in samples/answers.json", () => {
    expect(loadSamples().answers).toEqual(readSampleAnswersFile());
  });

  it("puts 8 cards at Banish now with the sample answers", () => {
    const { comments, answers } = loadSamples();
    const groups = buildCardGroups(comments, answers);
    const banishNow = groups.find((group) => group.urgency === 1);
    expect(banishNow?.cards).toHaveLength(EXPECTED_BANISH_NOW);
    // The engine on its own gives the same count.
    expect(groupByUrgency(assessComments(comments, answers))[1]).toHaveLength(EXPECTED_BANISH_NOW);
  });
});

describe("HOOK", () => {
  it("holds exactly two numbers, 127 and 8", () => {
    expect(hookNumbers()).toEqual([EXPECTED_TOTAL, EXPECTED_BANISH_NOW]);
  });

  it("gives the same numbers as the sample comments and the Banish now count", () => {
    const [total, banish] = hookNumbers();
    const { comments, answers } = loadSamples();
    const banishNow = buildCardGroups(comments, answers).find((group) => group.urgency === 1);
    expect(comments.length).toBe(total);
    expect(banishNow?.cards.length).toBe(banish);
  });

  it("3.5 (property 5): the page's hook for the sample and its answers is HOOK", () => {
    const { comments, answers } = loadSamples();
    const banishNow = buildCardGroups(comments, answers).find((group) => group.urgency === 1);
    expect(describeHook(comments.length, banishNow?.cards.length ?? 0)).toBe(HOOK);
  });
});

// The comments removed from the sample to make the after-fix sample (Requirement 9.1).
const REMOVED_IDS = ["R-009", "R-021", "R-034", "R-047", "R-062", "R-093"];
const EXPECTED_AFTER_FIX_TOTAL = 121;

describe("loadSamples: after-fix sample", () => {
  it("9.2, 9.7: loads the after-fix sample with 121 comments", () => {
    expect(() => loadSamples()).not.toThrow();
    expect(loadSamples().afterFix).toHaveLength(EXPECTED_AFTER_FIX_TOTAL);
  });

  it("9.1: equals the sample without exactly R-009, R-021, R-034, R-047, R-062 and R-093, in the same order", () => {
    const { comments, afterFix } = loadSamples();
    const removed = comments.filter((comment) => !afterFix.some((kept) => kept.id === comment.id));
    expect(removed.map((comment) => comment.id)).toEqual(REMOVED_IDS);
    const expected = comments.filter((comment) => !REMOVED_IDS.includes(comment.id));
    expect(afterFix).toEqual(expected);
  });

  it("9.5, 9.7: with the sample answers, 6 of 8 are banished and 2 are left", () => {
    const { comments, answers, afterFix } = loadSamples();
    const comparison = compareBanishNow(comments, afterFix, answers);
    expect(comparison.beforeTotal).toBe(8);
    expect(comparison.afterTotal).toBe(2);
    expect(comparison.banished).toBe(6);
    expect(describeRecheckSummary(comparison)).toBe("6 of 8 banished. 2 still need banishing.");
  });

  it("9.5, 9.7: Nurarihyon is weaker 2 → 1, Nurikabe is still here 1 → 1, every other yokai is banished", () => {
    const { comments, answers, afterFix } = loadSamples();
    const { tiles } = compareBanishNow(comments, afterFix, answers);
    expect(YOKAI.vulnerability.name).toBe("Nurarihyon");
    expect(YOKAI.performance.name).toBe("Nurikabe");
    expect(tiles.find((tile) => tile.category === "vulnerability")).toEqual({
      category: "vulnerability", before: 2, after: 1, stamp: "weaker",
    });
    expect(tiles.find((tile) => tile.category === "performance")).toEqual({
      category: "performance", before: 1, after: 1, stamp: "still-here",
    });
    const others = tiles.filter(
      (tile) => tile.category !== "vulnerability" && tile.category !== "performance",
    );
    expect(others.length).toBeGreaterThan(0);
    for (const tile of others) {
      expect(tile.after).toBe(0);
      expect(tile.stamp).toBe("banished");
    }
  });
});

describe("sample answers with Q5 = No", () => {
  it("16.2: Banish now has 7 comments and no Gaki (excessive-scraping)", () => {
    const { comments, answers } = loadSamples();
    const changed: Answers = { ...answers, Q5: "No" };
    const banishNow = groupByUrgency(assessComments(comments, changed))[1];
    expect(YOKAI["excessive-scraping"].name).toBe("Gaki");
    expect(banishNow).toHaveLength(7);
    expect(banishNow.filter((comment) => comment.category === "excessive-scraping")).toEqual([]);
  });
});