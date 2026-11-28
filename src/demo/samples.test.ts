import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assessComments, groupByUrgency } from "../engine/assess.js";
import { buildCardGroups } from "../display/cards.js";
import { HOOK } from "../display/page-texts.js";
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
});
