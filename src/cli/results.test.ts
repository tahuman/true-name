import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { UrgencyGroups } from "../engine/assess.js";
import {
  CATEGORIES,
  SEVERITIES,
  URGENCIES,
  type Category,
  type ReviewComment,
  type Severity,
} from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import { URGENCY_LABELS, URGENCY_MEANINGS, describeResults } from "./results.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** A frozen comment. Only id, title and file are shown; the rest is filler. */
function comment(
  id: string,
  title: string,
  file: string,
  severity: Severity = "high",
  category: Category = "logic-bug",
): ReviewComment {
  return Object.freeze({ id, title, detail: "Some detail.", file, severity, category });
}

/** Frozen groups: the object and each list are frozen. Comments must already be frozen. */
function groups(
  level1: readonly ReviewComment[],
  level2: readonly ReviewComment[],
  level3: readonly ReviewComment[],
): UrgencyGroups {
  return Object.freeze({
    1: Object.freeze([...level1]),
    2: Object.freeze([...level2]),
    3: Object.freeze([...level3]),
  });
}

const EMPTY = groups([], [], []);

// Texts copied literally from docs/en/texts.md, so a wording change in the code is caught.
const HEADING = "Your review comments, sorted by how soon they need fixing:";
const NOW_MEANING = "Fix before you publish. Left alone, it can hurt your users, your money or your app.";
const SOON_MEANING = "Fix before more people start using it.";
const LEAVE_MEANING = "Safe to leave as it is.";

const PLACEHOLDER = /\{(level|meaning|count|id|title|file)\}/;

// ---------------------------------------------------------------------------
// Labels and meanings
// ---------------------------------------------------------------------------

describe("URGENCY_LABELS and URGENCY_MEANINGS", () => {
  it("URGENCY_LABELS equals the labels in the 'Urgency levels' table of texts.md", () => {
    expect(URGENCY_LABELS).toEqual({
      1: "Banish now",
      2: "Banish soon",
      3: "Leave it be",
    });
  });

  it("URGENCY_MEANINGS equals the meanings in the 'Urgency levels' table of texts.md", () => {
    expect(URGENCY_MEANINGS).toEqual({
      1: "Fix before you publish. Left alone, it can hurt your users, your money or your app.",
      2: "Fix before more people start using it.",
      3: "Safe to leave as it is.",
    });
  });
});

// ---------------------------------------------------------------------------
// Full output and line order
// ---------------------------------------------------------------------------

describe("describeResults: full output", () => {
  it("lists heading, three counts, then each level's heading and comments in group order", () => {
    const input = groups(
      [
        comment("R-001", "API key is written directly in the code", "src/api.ts"),
        comment("R-004", "Anyone can read other users' orders", "src/orders.ts"),
      ],
      [comment("R-002", "No time limit when calling the payment service", "src/pay.ts", "medium")],
      [
        comment("R-007", "Variable named x", "src/util.ts", "low", "unclear-naming"),
        comment("R-003", "Old date library", "src/date.ts", "low", "outdated-code"),
        comment("R-009", "Extra blank line", "src/index.ts", "low", "harmless"),
      ],
    );

    expect(describeResults(input)).toEqual([
      "Your review comments, sorted by how soon they need fixing:",
      "Banish now: 2",
      "Banish soon: 1",
      "Leave it be: 3",
      "",
      "Banish now (2): Fix before you publish. Left alone, it can hurt your users, your money or your app.",
      "- R-001: API key is written directly in the code (src/api.ts)",
      "- R-004: Anyone can read other users' orders (src/orders.ts)",
      "",
      "Banish soon (1): Fix before more people start using it.",
      "- R-002: No time limit when calling the payment service (src/pay.ts)",
      "",
      "Leave it be (3): Safe to leave as it is.",
      "- R-007: Variable named x (src/util.ts)",
      "- R-003: Old date library (src/date.ts)",
      "- R-009: Extra blank line (src/index.ts)",
    ]);
  });

  it("keeps group order, not id order, within a level", () => {
    const input = groups(
      [comment("R-010", "B", "b.ts"), comment("R-002", "A", "a.ts"), comment("R-005", "C", "c.ts")],
      [],
      [],
    );
    expect(describeResults(input).slice(-3)).toEqual([
      "- R-010: B (b.ts)",
      "- R-002: A (a.ts)",
      "- R-005: C (c.ts)",
    ]);
  });
});

// ---------------------------------------------------------------------------
// Counts and empty levels
// ---------------------------------------------------------------------------

describe("describeResults: counts and empty levels", () => {
  it("with no comments at all, gives exactly the heading and three counts of 0", () => {
    expect(describeResults(EMPTY)).toEqual([
      HEADING,
      "Banish now: 0",
      "Banish soon: 0",
      "Leave it be: 0",
    ]);
  });

  it("with only level 3 filled, shows 0 for levels 1 and 2 and no heading or list for them", () => {
    const input = groups([], [], [comment("R-001", "Extra blank line", "src/index.ts", "low", "harmless")]);
    expect(describeResults(input)).toEqual([
      HEADING,
      "Banish now: 0",
      "Banish soon: 0",
      "Leave it be: 1",
      "",
      `Leave it be (1): ${LEAVE_MEANING}`,
      "- R-001: Extra blank line (src/index.ts)",
    ]);
  });

  it("with only level 1 filled, shows 0 for levels 2 and 3 and no heading or list for them", () => {
    const input = groups([comment("R-001", "Key in code", "src/api.ts")], [], []);
    expect(describeResults(input)).toEqual([
      HEADING,
      "Banish now: 1",
      "Banish soon: 0",
      "Leave it be: 0",
      "",
      `Banish now (1): ${NOW_MEANING}`,
      "- R-001: Key in code (src/api.ts)",
    ]);
  });

  it("with only level 2 empty, skips the level 2 block between levels 1 and 3", () => {
    const input = groups(
      [comment("R-001", "Key in code", "src/api.ts")],
      [],
      [comment("R-002", "Extra blank line", "src/index.ts", "low", "harmless")],
    );
    expect(describeResults(input)).toEqual([
      HEADING,
      "Banish now: 1",
      "Banish soon: 0",
      "Leave it be: 1",
      "",
      `Banish now (1): ${NOW_MEANING}`,
      "- R-001: Key in code (src/api.ts)",
      "",
      `Leave it be (1): ${LEAVE_MEANING}`,
      "- R-002: Extra blank line (src/index.ts)",
    ]);
    expect(describeResults(input).some((line) => line.includes(SOON_MEANING))).toBe(false);
  });

  it("shows counts larger than 9 as plain numbers", () => {
    const many = Array.from({ length: 12 }, (_, i) => comment(`R-${i}`, `T${i}`, `f${i}.ts`, "medium"));
    const lines = describeResults(groups([], many, []));
    expect(lines[2]).toBe("Banish soon: 12");
    expect(lines[5]).toBe(`Banish soon (12): ${SOON_MEANING}`);
  });
});

// ---------------------------------------------------------------------------
// Comment text shown as written
// ---------------------------------------------------------------------------

describe("describeResults: id, title and file are shown exactly as written", () => {
  it.each([
    ["{file}", "- R-001: Uses {file} here (src/a.ts)", "Uses {file} here"],
    ["{level}", "- R-001: Shows {level} wrongly (src/a.ts)", "Shows {level} wrongly"],
    ["{count} and {meaning}", "- R-001: {count} and {meaning} (src/a.ts)", "{count} and {meaning}"],
    ["{id} and {title}", "- R-001: {id} and {title} (src/a.ts)", "{id} and {title}"],
    ["$&", "- R-001: Price $& tax (src/a.ts)", "Price $& tax"],
    ["$1 and $$", "- R-001: Costs $1 or $$ (src/a.ts)", "Costs $1 or $$"],
    ["$` and $'", "- R-001: Odd $` and $' marks (src/a.ts)", "Odd $` and $' marks"],
  ])("a title containing %s", (_label, expected, title) => {
    const lines = describeResults(groups([comment("R-001", title, "src/a.ts")], [], []));
    expect(lines[lines.length - 1]).toBe(expected);
  });

  it("keeps leading and trailing spaces in id, title and file", () => {
    const lines = describeResults(groups([], [comment("  R-001 ", "  Title with spaces  ", " src/a.ts  ")], []));
    expect(lines[lines.length - 1]).toBe("-   R-001 :   Title with spaces   ( src/a.ts  )");
  });

  it("keeps placeholder-looking text in id and file", () => {
    const lines = describeResults(groups([], [], [comment("{title}", "Plain", "{id}/{file}.ts")]));
    expect(lines[lines.length - 1]).toBe("- {title}: Plain ({id}/{file}.ts)");
  });

  it("keeps non-ASCII text as written", () => {
    const lines = describeResults(groups([comment("R-1", "名前が分かりにくい — ü", "src/日本.ts")], [], []));
    expect(lines[lines.length - 1]).toBe("- R-1: 名前が分かりにくい — ü (src/日本.ts)");
  });
});

// ---------------------------------------------------------------------------
// No placeholder left
// ---------------------------------------------------------------------------

describe("describeResults: no placeholder left", () => {
  it("leaves no placeholder in any line when comment text has no braces (examples)", () => {
    const input = groups(
      [comment("R-001", "Key in code", "src/api.ts")],
      [comment("R-002", "No time limit", "src/pay.ts", "medium")],
      [comment("R-003", "Old library", "src/date.ts", "low", "outdated-code")],
    );
    for (const g of [input, EMPTY]) {
      for (const line of describeResults(g)) {
        expect(line).not.toMatch(PLACEHOLDER);
      }
    }
  });

  it("leaves no placeholder in any line when comment text has no braces (property)", () => {
    const braceFree = fc.string().filter((s) => !s.includes("{") && !s.includes("}"));
    const commentArb = fc
      .record({
        id: braceFree,
        title: braceFree,
        detail: fc.string(),
        file: braceFree,
        severity: fc.constantFrom(...SEVERITIES),
        category: fc.constantFrom(...CATEGORIES),
      })
      .map((c) => Object.freeze(c) as ReviewComment);
    const list = fc.array(commentArb, { maxLength: 5 });
    fc.assert(
      fc.property(list, list, list, (a, b, c) => {
        for (const line of describeResults(groups(a, b, c))) {
          expect(line).not.toMatch(PLACEHOLDER);
        }
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Input is not changed
// ---------------------------------------------------------------------------

describe("describeResults: does not change its input", () => {
  it("works on frozen groups and leaves them equal to a copy taken before", () => {
    const input = groups(
      [comment("R-001", "Key in code", "src/api.ts")],
      [comment("R-002", "No time limit", "src/pay.ts", "medium")],
      [],
    );
    const before = structuredClone(input);
    const firstItem = input[1][0];
    expect(() => describeResults(input)).not.toThrow();
    expect(input).toEqual(before);
    expect(input[1][0]).toBe(firstItem);
  });

  it("gives the same lines when called twice on the same groups", () => {
    const input = groups([comment("R-001", "Key in code", "src/api.ts")], [], []);
    expect(describeResults(input)).toEqual(describeResults(input));
  });
});

// ---------------------------------------------------------------------------
// Shape property
// ---------------------------------------------------------------------------

describe("describeResults: shape", () => {
  it("has 4 + 2 per non-empty level + 1 per comment lines, and count lines match group sizes", () => {
    const commentArb = fc
      .record({
        id: fc.string(),
        title: fc.string(),
        detail: fc.string(),
        file: fc.string(),
        severity: fc.constantFrom(...SEVERITIES),
        category: fc.constantFrom(...CATEGORIES),
      })
      .map((c) => Object.freeze(c) as ReviewComment);
    const list = fc.array(commentArb, { maxLength: 6 });
    fc.assert(
      fc.property(list, list, list, (a, b, c) => {
        const input = groups(a, b, c);
        const lines = describeResults(input);
        const nonEmpty = URGENCIES.filter((u) => input[u].length > 0).length;
        const total = a.length + b.length + c.length;
        expect(lines).toHaveLength(4 + nonEmpty * 2 + total);
        expect(lines[0]).toBe(HEADING);
        expect(lines[1]).toBe(`Banish now: ${a.length}`);
        expect(lines[2]).toBe(`Banish soon: ${b.length}`);
        expect(lines[3]).toBe(`Leave it be: ${c.length}`);
      }),
      pbtParams(),
    );
  });
});
