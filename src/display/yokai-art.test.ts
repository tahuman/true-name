import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MOST_URGENT_ALLOWED } from "../engine/rules.js";
import { CATEGORIES, URGENCIES, type Category, type Urgency } from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import { drawYokai } from "./yokai-art.js";

// ---------------------------------------------------------------------------
// Generators and helpers
// ---------------------------------------------------------------------------

const PREFIX_PATTERN = /^[a-z][a-z0-9-]*$/;
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

const categoryArb = fc.constantFrom<Category>(...CATEGORIES);
const levelArb = fc.constantFrom<Urgency>(...URGENCIES);
const prefixArb = fc.stringMatching(PREFIX_PATTERN);
/** Characters allowed after the first one in a prefix, for building longer prefixes. */
const prefixTailArb = fc.stringMatching(/^[a-z0-9-]+$/);

/** Every pair of a category and a level, 27 in all. */
const ALL_PAIRS: readonly (readonly [Category, Urgency])[] = CATEGORIES.flatMap((category) =>
  URGENCIES.map((level) => [category, level] as const),
);

/** Values of every `id="..."` attribute, in order (duplicates kept). */
function idsOf(svg: string): string[] {
  return [...svg.matchAll(/\sid="([^"]*)"/g)].map((m) => m[1]!);
}

/** Targets of every `url(...)` reference, exactly as written. */
function urlTargetsOf(svg: string): string[] {
  return [...svg.matchAll(/url\(\s*([^)]*?)\s*\)/g)].map((m) => m[1]!);
}

/** Values of every `href` and `xlink:href` attribute, exactly as written. */
function hrefsOf(svg: string): string[] {
  return [...svg.matchAll(/\s(?:xlink:)?href\s*=\s*"([^"]*)"/g)].map((m) => m[1]!);
}

/** Levels the category can reach, from least to most urgent limit. */
function reachableLevels(category: Category): Urgency[] {
  return URGENCIES.filter((level) => level >= MOST_URGENT_ALLOWED[category]);
}

/**
 * Small tag-balance check (no XML parser is available in the node test environment
 * and no package is added for one). It checks that every start tag is closed in order,
 * that self-closing tags are recognised, and that `<` and `&` only appear as tag starts
 * or simple entities. Returns a problem description, or null when the text is balanced.
 */
function tagBalanceProblem(svg: string): string | null {
  const stack: string[] = [];
  const tagPattern = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g;
  let last = 0;
  for (const m of svg.matchAll(tagPattern)) {
    const between = svg.slice(last, m.index);
    if (between.includes("<")) return `stray "<" before index ${m.index}`;
    if (/&(?![a-z]+;|#\d+;|#x[0-9a-f]+;)/i.test(between)) return `stray "&" before index ${m.index}`;
    last = m.index + m[0].length;
    const [, closing, name, , selfClosing] = m;
    if (closing === "/") {
      const open = stack.pop();
      if (open !== name) return `</${name}> closes <${open ?? "nothing"}>`;
    } else if (selfClosing !== "/") {
      stack.push(name!);
    }
  }
  const rest = svg.slice(last);
  if (rest.includes("<")) return `stray "<" after the last tag`;
  if (stack.length > 0) return `unclosed <${stack.join("> <")}>`;
  return null;
}

// ---------------------------------------------------------------------------
// Property 14: drawings are well formed, safe and deterministic
// ---------------------------------------------------------------------------

describe("Property 14: drawings are well formed, safe and deterministic (10.1, 10.2, 10.3)", () => {
  it("property 14: the text starts with <svg, ends with </svg> and has the expected root attributes (10.1, 10.7)", () => {
    fc.assert(
      fc.property(categoryArb, levelArb, prefixArb, (category, level, prefix) => {
        const svg = drawYokai(category, level, prefix);
        expect(svg.startsWith("<svg")).toBe(true);
        expect(svg.endsWith("</svg>")).toBe(true);
        const root = svg.slice(0, svg.indexOf(">") + 1);
        expect(root).toContain(` viewBox="0 0 200 200"`);
        expect(root).toContain(` xmlns="${SVG_NAMESPACE}"`);
        expect(root).toContain(` aria-hidden="true"`);
        expect(root).toContain(` focusable="false"`);
        // Exactly one root svg element.
        expect(svg.match(/<svg[\s>]/g)).toHaveLength(1);
        expect(svg.match(/<\/svg>/g)).toHaveLength(1);
      }),
      pbtParams(),
    );
  });

  it("property 14: every drawing has balanced tags (no XML parser in the node environment) (10.1)", () => {
    for (const [category, level] of ALL_PAIRS) {
      expect(tagBalanceProblem(drawYokai(category, level, "t-")), `${category} at level ${level}`).toBeNull();
    }
  });

  it("property 14: the same inputs give the same text (10.3)", () => {
    fc.assert(
      fc.property(
        categoryArb, levelArb, prefixArb, categoryArb, levelArb, prefixArb,
        (category, level, prefix, otherCategory, otherLevel, otherPrefix) => {
          const first = drawYokai(category, level, prefix);
          // A different call in between must not change the next result.
          drawYokai(otherCategory, otherLevel, otherPrefix);
          expect(drawYokai(category, level, prefix)).toBe(first);
        },
      ),
      pbtParams(),
    );
  });

  it("property 14: every id starts with the prefix and ids are unique within one drawing (10.3)", () => {
    fc.assert(
      fc.property(categoryArb, levelArb, prefixArb, (category, level, prefix) => {
        const ids = idsOf(drawYokai(category, level, prefix));
        for (const id of ids) expect(id.startsWith(prefix)).toBe(true);
        expect(new Set(ids).size).toBe(ids.length);
      }),
      pbtParams(),
    );
  });

  it("property 14: every url(#x), href and xlink:href points to an id in the same text (10.1, 10.3)", () => {
    fc.assert(
      fc.property(categoryArb, levelArb, prefixArb, (category, level, prefix) => {
        const svg = drawYokai(category, level, prefix);
        const ids = new Set(idsOf(svg));
        for (const target of urlTargetsOf(svg)) {
          expect(target.startsWith("#"), `url(${target})`).toBe(true);
          expect(ids.has(target.slice(1)), `url(${target})`).toBe(true);
        }
        for (const href of hrefsOf(svg)) {
          expect(href.startsWith("#"), `href="${href}"`).toBe(true);
          expect(ids.has(href.slice(1)), `href="${href}"`).toBe(true);
        }
      }),
      pbtParams(),
    );
  });

  it("property 14: two different prefixes give no shared id, for any drawings (10.3)", () => {
    fc.assert(
      fc.property(
        prefixArb, prefixArb, categoryArb, levelArb, categoryArb, levelArb,
        (prefixA, prefixB, categoryA, levelA, categoryB, levelB) => {
          fc.pre(prefixA !== prefixB);
          const idsA = new Set(idsOf(drawYokai(categoryA, levelA, prefixA)));
          const shared = idsOf(drawYokai(categoryB, levelB, prefixB)).filter((id) => idsA.has(id));
          expect(shared).toEqual([]);
        },
      ),
      pbtParams(),
    );
  });

  it("property 14: a prefix and a longer prefix that starts with it give no shared id (10.3)", () => {
    // Pairs such as "a" and "a-" or "s" and "sh" are the ones that could collide by construction.
    fc.assert(
      fc.property(
        prefixArb, prefixTailArb, categoryArb, levelArb, categoryArb, levelArb,
        (prefix, tail, categoryA, levelA, categoryB, levelB) => {
          const idsA = new Set(idsOf(drawYokai(categoryA, levelA, prefix)));
          const shared = idsOf(drawYokai(categoryB, levelB, prefix + tail)).filter((id) => idsA.has(id));
          expect(shared).toEqual([]);
        },
      ),
      pbtParams(),
    );
  });

  it("property 14: hand-picked prefix pairs that share a start give no shared id across all drawings (10.3)", () => {
    const pairs: readonly (readonly [string, string])[] = [
      ["a", "a-"], ["s", "sh"], ["s", "sk"], ["b", "bl"], ["g", "gl"], ["u", "up"], ["x", "xs"], ["x-", "x-s"],
    ];
    for (const [short, long] of pairs) {
      const shortIds = new Set(ALL_PAIRS.flatMap(([c, l]) => idsOf(drawYokai(c, l, short))));
      const shared = ALL_PAIRS.flatMap(([c, l]) => idsOf(drawYokai(c, l, long))).filter((id) => shortIds.has(id));
      expect(shared, `prefixes "${short}" and "${long}"`).toEqual([]);
    }
  });

  it("property 14: no <script, no on...= attribute and no http except the SVG namespace (10.1, 10.7)", () => {
    fc.assert(
      fc.property(categoryArb, levelArb, prefixArb, (category, level, prefix) => {
        const svg = drawYokai(category, level, prefix);
        expect(svg.toLowerCase()).not.toContain("<script");
        expect(svg).not.toMatch(/\son[a-z]*\s*=/i);
        expect(svg.split(SVG_NAMESPACE).join("")).not.toMatch(/http/i);
        expect(svg.toLowerCase()).not.toContain("javascript:");
      }),
      pbtParams(),
    );
  });

  it("property 14: a level more urgent than MOST_URGENT_ALLOWED gives exactly the limit's drawing (10.2)", () => {
    fc.assert(
      fc.property(categoryArb, levelArb, prefixArb, (category, level, prefix) => {
        const limit = MOST_URGENT_ALLOWED[category];
        fc.pre(level < limit);
        expect(drawYokai(category, level, prefix)).toBe(drawYokai(category, limit, prefix));
      }),
      pbtParams(),
    );
  });

  it("property 14: every reachable level of every category has its own drawing (10.2)", () => {
    for (const category of CATEGORIES) {
      const drawings = reachableLevels(category).map((level) => drawYokai(category, level, "t-"));
      expect(new Set(drawings).size, category).toBe(drawings.length);
    }
  });

  it("property 14: an invalid prefix throws (examples) (10.3)", () => {
    const invalid = ["", "1a", "9", "A", "aB", "a_b", "_a", "a b", " a", "a ", "a\"", "\"a", "a'", "a<", "<a", "-a", "a.b", "a\n"];
    for (const prefix of invalid) {
      for (const [category, level] of ALL_PAIRS) {
        expect(() => drawYokai(category, level, prefix), JSON.stringify(prefix)).toThrow(Error);
      }
    }
  });

  it("property 14: any string that does not match /^[a-z][a-z0-9-]*$/ throws (10.3)", () => {
    fc.assert(
      fc.property(fc.string(), categoryArb, levelArb, (prefix, category, level) => {
        fc.pre(!PREFIX_PATTERN.test(prefix));
        expect(() => drawYokai(category, level, prefix)).toThrow(Error);
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Requirement 10.8: Nurikabe stays a plain stone wall
// ---------------------------------------------------------------------------

describe("Nurikabe drawing (10.8)", () => {
  it("has no face or limbs at any level (10.8)", () => {
    const faceOrLimbClasses = ["yk-eye", "yk-brow", "yk-mouth", "yk-tongue", "yk-arm-l", "yk-arm-r", "yk-claw", "pu"];
    for (const level of URGENCIES) {
      const svg = drawYokai("performance", level, "t-");
      const classes = [...svg.matchAll(/\sclass="([^"]*)"/g)].flatMap((m) => m[1]!.split(/\s+/));
      for (const name of faceOrLimbClasses) {
        expect(classes, `level ${level}`).not.toContain(name);
      }
    }
  });
});
