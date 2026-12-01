import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The style sheet is found from this test file, whatever the working directory is.
const styleCssPath = fileURLToPath(new URL("./style.css", import.meta.url));

// The 9 categories, written out so this test does not depend on other folders.
const YOKAI_CATEGORIES = [
  "secret-exposure",
  "vulnerability",
  "logic-bug",
  "no-timeout",
  "excessive-scraping",
  "performance",
  "outdated-code",
  "unclear-naming",
  "harmless",
] as const;
type YokaiCategory = (typeof YOKAI_CATEGORIES)[number];

// The colour table in design.md, "Look (style.css)": property name without "--color-", and its value.
const DESIGN_COLOURS = {
  bg: "#06060c",
  surface: "#101120",
  "surface-2": "#141528",
  "why-bg": "#1c1018",
  "request-bg": "#05050a",
  text: "#eeeaf6",
  muted: "#bdb8d6",
  "request-text": "#d9d4ee",
  now: "#ff5d4d",
  soon: "#f5b942",
  leave: "#7fa89a",
  mist: "#9cc5b8",
  lantern: "#f2a65a",
  "button-text": "#1a1022",
  paper: "#f3e6c4",
  "paper-shade": "#e6d3a4",
  "paper-ink": "#a3221a",
  "badge-ink": "#1a0505",
  focus: "#ffd166",
  border: "#6c6a9c",
  "yokai-secret-exposure": "#ff6b6b",
  "yokai-vulnerability": "#c792ea",
  "yokai-logic-bug": "#ff9f43",
  "yokai-no-timeout": "#4dd0e1",
  "yokai-excessive-scraping": "#a3e635",
  "yokai-performance": "#b0a990",
  "yokai-outdated-code": "#d4a373",
  "yokai-unclear-naming": "#e5e7eb",
  "yokai-harmless": "#f9a8d4",
} as const;
type ColourName = keyof typeof DESIGN_COLOURS;
const COLOUR_NAMES = Object.keys(DESIGN_COLOURS) as ColourName[];

// The card tint in design.md: the yokai colour mixed 7 % into --color-surface-2.
const DESIGN_CARD_TINT = "7%";

function yokaiColourName(category: YokaiCategory): ColourName {
  return `yokai-${category}`;
}

// A background is either a colour from :root or the card body of one yokai.
type Background = { readonly colour: ColourName } | { readonly tint: YokaiCategory };

interface Pair {
  readonly foreground: ColourName;
  readonly background: Background;
  readonly minimum: number;
}

// WCAG 2.2 level AA: 4.5 for text, 3 for focus indicators and control borders.
const TEXT_MINIMUM = 4.5;
const NON_TEXT_MINIMUM = 3;

const SOLID_SURFACES: readonly ColourName[] = ["bg", "surface", "surface-2"];
const CARD_TINTS: readonly Background[] = YOKAI_CATEGORIES.map((category) => ({ tint: category }));

function pairs(
  foregrounds: readonly ColourName[],
  backgrounds: readonly (ColourName | Background)[],
  minimum: number,
): Pair[] {
  return foregrounds.flatMap((foreground) =>
    backgrounds.map((background) => ({
      foreground,
      background: typeof background === "string" ? { colour: background } : background,
      minimum,
    })),
  );
}

// The pairs in design.md, "Testing strategy", Contrast.
const TEXT_PAIRS: readonly Pair[] = [
  ...pairs(["text", "muted"], [...SOLID_SURFACES, "why-bg", ...CARD_TINTS], TEXT_MINIMUM),
  ...pairs(["request-text"], ["request-bg"], TEXT_MINIMUM),
  ...pairs(["now", "soon", "leave", "mist", "lantern"], SOLID_SURFACES, TEXT_MINIMUM),
  ...pairs(["now"], ["why-bg"], TEXT_MINIMUM),
  ...YOKAI_CATEGORIES.flatMap((category) =>
    pairs([yokaiColourName(category)], [...SOLID_SURFACES, { tint: category }], TEXT_MINIMUM),
  ),
  ...pairs(["button-text"], ["lantern"], TEXT_MINIMUM),
  ...pairs(["paper-ink"], ["paper", "paper-shade"], TEXT_MINIMUM),
  ...pairs(["badge-ink"], ["now"], TEXT_MINIMUM),
];

const NON_TEXT_PAIRS: readonly Pair[] = pairs(["focus", "border"], SOLID_SURFACES, NON_TEXT_MINIMUM);

function backgroundLabel(background: Background): string {
  return "colour" in background ? background.colour : `the ${background.tint} card tint`;
}

// ---------- WCAG 2 formula ----------

// Channels from 0 to 255. Mixed colours keep fractions, as browsers do before painting.
type Rgb = readonly [number, number, number];

const HEX_COLOUR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

// Accepts #rgb and #rrggbb only; anything else is a test failure, not a guess.
function parseHex(value: string): Rgb {
  if (!HEX_COLOUR.test(value)) {
    throw new Error(`"${value}" is not a 3-digit or 6-digit hex colour`);
  }
  const digits = value.slice(1);
  const full =
    digits.length === 3
      ? digits
          .split("")
          .map((digit) => digit + digit)
          .join("")
      : digits;
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
}

// sRGB channel (0 to 255) to linear light, as in the WCAG 2 definition of relative luminance.
function linearChannel(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance([r, g, b]: Rgb): number {
  return 0.2126 * linearChannel(r) + 0.7152 * linearChannel(g) + 0.0722 * linearChannel(b);
}

function contrastRatioRgb(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

function contrastRatio(a: string, b: string): number {
  return contrastRatioRgb(parseHex(a), parseHex(b));
}

// CSS color-mix(in srgb, first share, second): each gamma-encoded sRGB channel is
// first × share + second × (1 − share). Both colours are opaque, so no alpha weighting is needed.
function mixInSrgb(first: Rgb, share: number, second: Rgb): Rgb {
  return [
    first[0] * share + second[0] * (1 - share),
    first[1] * share + second[1] * (1 - share),
    first[2] * share + second[2] * (1 - share),
  ];
}

// "7%" → 0.07. Only a plain percentage from 0 % to 100 % is accepted.
function parsePercentage(value: string): number {
  const match = /^(\d+(?:\.\d+)?)%$/.exec(value);
  if (match === null) {
    throw new Error(`"${value}" is not a percentage such as 7%`);
  }
  const share = Number(match[1]) / 100;
  if (share > 1) {
    throw new Error(`"${value}" is more than 100%`);
  }
  return share;
}

// ---------- Reading style.css ----------

const styleCss = readFileSync(styleCssPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// The custom properties declared in the first :root block.
function readRootProperties(css: string): ReadonlyMap<string, string> {
  const root = /:root\s*\{([^}]*)\}/.exec(css);
  if (root === null) {
    throw new Error("style.css has no :root block");
  }
  const body = root[1] ?? "";
  const properties = new Map<string, string>();
  for (const match of body.matchAll(/(--[A-Za-z0-9-]+)\s*:\s*([^;]*);/g)) {
    const name = match[1];
    const value = match[2];
    if (name !== undefined && value !== undefined) {
      properties.set(name, value.trim());
    }
  }
  return properties;
}

// The body of the first rule whose selector is exactly `selector`, with runs of white space made single spaces.
function ruleBody(css: string, selector: string): string | undefined {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  return match?.[1]?.replace(/\s+/g, " ").trim();
}

const rootProperties = readRootProperties(styleCss);

function rawColour(name: ColourName): string | undefined {
  return rootProperties.get(`--color-${name}`);
}

// Fails with a message naming the property when it is missing or not a hex colour.
function colour(name: ColourName): string {
  const value = rawColour(name);
  if (value === undefined) {
    throw new Error(`--color-${name} is missing from :root in style.css`);
  }
  if (!HEX_COLOUR.test(value)) {
    throw new Error(`--color-${name} in style.css is "${value}", not a 3-digit or 6-digit hex colour`);
  }
  return value;
}

function cardTintShare(): number {
  const value = rootProperties.get("--card-tint");
  if (value === undefined) {
    throw new Error("--card-tint is missing from :root in style.css");
  }
  return parsePercentage(value);
}

// The card body as style.css paints it: the yokai colour mixed --card-tint into --color-surface-2.
function cardTint(category: YokaiCategory): Rgb {
  return mixInSrgb(parseHex(colour(yokaiColourName(category))), cardTintShare(), parseHex(colour("surface-2")));
}

function backgroundRgb(background: Background): Rgb {
  return "colour" in background ? parseHex(colour(background.colour)) : cardTint(background.tint);
}

// ---------- Tests ----------

describe("WCAG contrast formula", () => {
  it("gives 21 for black on white", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 10);
  });

  it("gives 1 for a colour on itself", () => {
    expect(contrastRatio("#1a1d3a", "#1a1d3a")).toBe(1);
  });

  it("gives about 4.48 for #777777 on white (just below 4.5)", () => {
    const ratio = contrastRatio("#777777", "#ffffff");
    expect(ratio).toBeCloseTo(4.48, 2);
    expect(ratio).toBeLessThan(4.5);
  });

  it("gives about 4.54 for #767676 on white (just above 4.5)", () => {
    const ratio = contrastRatio("#767676", "#ffffff");
    expect(ratio).toBeCloseTo(4.54, 2);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  it("does not depend on the order of the two colours", () => {
    expect(contrastRatio("#ffffff", "#777777")).toBe(contrastRatio("#777777", "#ffffff"));
  });

  it("reads 3-digit hex the same as the 6-digit form", () => {
    expect(contrastRatio("#fff", "#000")).toBe(contrastRatio("#ffffff", "#000000"));
    expect(contrastRatio("#abc", "#123")).toBe(contrastRatio("#aabbcc", "#112233"));
  });

  it("rejects values that are not 3-digit or 6-digit hex colours", () => {
    for (const value of ["", "fff", "#ff", "#ffff", "#fffffff", "#ggg", "red", "rgb(0, 0, 0)", "#ffffff80"]) {
      expect(() => parseHex(value), value).toThrow();
    }
  });
});

describe("color-mix in srgb", () => {
  it("0 % gives the second colour and 100 % gives the first", () => {
    expect(mixInSrgb([255, 0, 10], 0, [1, 2, 3])).toEqual([1, 2, 3]);
    expect(mixInSrgb([255, 0, 10], 1, [1, 2, 3])).toEqual([255, 0, 10]);
  });

  it("mixes the encoded channels, not linear light (white 50 % into black is 127.5 per channel)", () => {
    expect(mixInSrgb([255, 255, 255], 0.5, [0, 0, 0])).toEqual([127.5, 127.5, 127.5]);
  });

  it("7 % of #ff0000 into #000000 gives a red channel of 17.85", () => {
    const [r, g, b] = mixInSrgb(parseHex("#ff0000"), 0.07, parseHex("#000000"));
    expect(r).toBeCloseTo(17.85, 10);
    expect(g).toBe(0);
    expect(b).toBe(0);
  });

  it("reads percentages and rejects anything else", () => {
    expect(parsePercentage("7%")).toBeCloseTo(0.07, 12);
    expect(parsePercentage("12.5%")).toBeCloseTo(0.125, 12);
    for (const value of ["7", "0.07", "7 %", "-7%", "101%", "var(--x)"]) {
      expect(() => parsePercentage(value), value).toThrow();
    }
  });
});

describe("colour properties in style.css", () => {
  it.each(COLOUR_NAMES)("14.3: --color-%s is in :root as a 3-digit or 6-digit hex colour", (name) => {
    const value = rawColour(name);
    expect(value, `--color-${name} is missing from :root in style.css`).toBeDefined();
    expect(value, `--color-${name} is "${value}", not a 3-digit or 6-digit hex colour`).toMatch(HEX_COLOUR);
  });

  it.each(COLOUR_NAMES)("11.2, 11.3: --color-%s has the value in the design.md colour table", (name) => {
    expect(rawColour(name)?.toLowerCase()).toBe(DESIGN_COLOURS[name]);
  });

  it("11.1: --color-moon is no longer in :root", () => {
    expect(rootProperties.has("--color-moon")).toBe(false);
  });

  it("14.3: --card-tint in :root is 7%, as in design.md", () => {
    expect(rootProperties.get("--card-tint")).toBe(DESIGN_CARD_TINT);
  });
});

describe("card tint in style.css", () => {
  it("11.2, 14.3: the .card background mixes --c by --card-tint into --color-surface-2 in srgb", () => {
    const body = ruleBody(styleCss, ".card");
    expect(body, "style.css has no .card rule").toBeDefined();
    expect(body).toContain(
      "color-mix(in srgb, var(--c, var(--color-lantern)) var(--card-tint), var(--color-surface-2))",
    );
  });

  it.each(YOKAI_CATEGORIES)("11.2: .yokai-%s sets --c to its own yokai colour", (category) => {
    expect(ruleBody(styleCss, `.yokai-${category}`)).toBe(`--c: var(--color-yokai-${category});`);
  });
});

describe("text contrast is at least 4.5:1", () => {
  it.each(TEXT_PAIRS.map((pair) => [pair.foreground, backgroundLabel(pair.background), pair] as const))(
    "14.2, 14.3: %s on %s",
    (_foreground, _background, { foreground, background, minimum }) => {
      const ratio = contrastRatioRgb(parseHex(colour(foreground)), backgroundRgb(background));
      expect(
        ratio,
        `--color-${foreground} on ${backgroundLabel(background)} is ${ratio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(minimum);
    },
  );
});

// ---------- New flow parts: pairs read from the rules in style.css ----------

// One declaration block of style.css: its selectors (each trimmed, white space made single) and its declarations.
interface CssRule {
  readonly selectors: readonly string[];
  readonly declarations: readonly (readonly [string, string])[];
}

function normaliseSelector(selector: string): string {
  return selector.replace(/\s+/g, " ").trim();
}

// Every innermost block, including those inside @media and @container, so a colour set for a narrow screen counts too.
function readRules(css: string): readonly CssRule[] {
  const rules: CssRule[] = [];
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectorText = match[1] ?? "";
    const body = match[2] ?? "";
    const declarations: (readonly [string, string])[] = [];
    for (const part of body.split(";")) {
      const colon = part.indexOf(":");
      if (colon > 0) {
        declarations.push([part.slice(0, colon).trim(), part.slice(colon + 1).replace(/\s+/g, " ").trim()]);
      }
    }
    rules.push({ selectors: selectorText.split(",").map(normaliseSelector), declarations });
  }
  return rules;
}

const cssRules = readRules(styleCss);

// Every value style.css gives `properties` in a rule whose selector list holds exactly `selector`, in file order.
function declaredValues(selector: string, properties: readonly string[]): string[] {
  const wanted = normaliseSelector(selector);
  return cssRules
    .filter((rule) => rule.selectors.includes(wanted))
    .flatMap((rule) =>
      rule.declarations.filter(([property]) => properties.includes(property)).map(([, value]) => value),
    );
}

// The last layer of a background list: the colour painted under the images and gradients above it.
function lastBackgroundLayer(value: string): string {
  let depth = 0;
  let start = 0;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char === "(") depth += 1;
    else if (char === ")") depth -= 1;
    else if (char === "," && depth === 0) start = index + 1;
  }
  return value.slice(start).trim();
}

function rootHex(name: string, context: string): string {
  const value = rootProperties.get(`--color-${name}`);
  if (value === undefined || !HEX_COLOUR.test(value)) {
    throw new Error(`${context}: --color-${name} is not a hex colour in :root`);
  }
  return value;
}

// var(--color-x), or var(--c, var(--color-x)) for an element inside .yokai-<category>. Anything else is a failure:
// the new parts use the colour properties of :root only.
function resolveColour(value: string, category: YokaiCategory | undefined, context: string): string {
  const plain = /^var\(--color-([a-z0-9-]+)\)$/.exec(value);
  if (plain?.[1] !== undefined) {
    return rootHex(plain[1], context);
  }
  const yokai = /^var\(--c, ?var\(--color-([a-z0-9-]+)\)\)$/.exec(value);
  if (yokai !== null) {
    if (category === undefined) {
      throw new Error(`${context}: "${value}" needs a yokai category`);
    }
    const [own] = declaredValues(`.yokai-${category}`, ["--c"]);
    if (own === undefined) {
      throw new Error(`${context}: .yokai-${category} sets no --c`);
    }
    return resolveColour(own, undefined, `${context} (.yokai-${category})`);
  }
  throw new Error(`${context}: "${value}" is not a colour property of :root`);
}

// The text colours of an element: the values of `color` in the first selector of `chain` that sets one
// (the element itself first, then the elements it inherits from).
function textColours(chain: readonly string[], category: YokaiCategory | undefined): string[] {
  for (const selector of chain) {
    const values = declaredValues(selector, ["color"]);
    if (values.length > 0) {
      return values.map((value) => resolveColour(value, category, `color of ${selector}`));
    }
  }
  throw new Error(`none of ${chain.join(" / ")} sets color in style.css`);
}

// The backgrounds an element's text sits on: the first selector of `chain` with a background that is not transparent
// (the element itself first, then the boxes around it). Every such value counts.
function backgroundColours(chain: readonly string[], category: YokaiCategory | undefined): string[] {
  for (const selector of chain) {
    const values = declaredValues(selector, ["background", "background-color"])
      .map(lastBackgroundLayer)
      .filter((value) => value !== "transparent");
    if (values.length > 0) {
      return values.map((value) => resolveColour(value, category, `background of ${selector}`));
    }
  }
  throw new Error(`none of ${chain.join(" / ")} sets a background in style.css`);
}

interface FlowPair {
  readonly name: string;
  /**
   * The element's own selectors (most specific first), then the boxes around it, out to body.
   * The text colour is the first `color` on this chain (inheritance), the background the first background
   * that is not transparent.
   */
  readonly chain: readonly string[];
  /** For `var(--c, ...)`: the yokai-<category> class on the entry. */
  readonly category?: YokaiCategory;
}

const MAIN = ["main", "body"];
const MOOD_BOX = [".mood", "#mood-list", "#moods", ...MAIN];
const NINE_BOX = [".nine-entry", "#nine-list", "#nine", ...MAIN];
const AWAKE_PART = ["#awake", "#howto", ...MAIN];
const AWAKE_BOX = [".awake-entry", "#awake-list", ...AWAKE_PART];
const ANSWERS_BOX = ["details#answers", ...AWAKE_PART];
const GROUP_BOX = ["details.group > summary", "details.group", "#results", ...MAIN];

function flow(name: string, ...chain: string[]): FlowPair {
  return { name, chain };
}

// The pairs of design.md, "Testing strategy", contrast.test.ts, new flow parts. One row per pair.
const FLOW_PAIRS: readonly FlowPair[] = [
  // muted on bg
  flow("moods-lead", "#moods-lead", "#moods", ...MAIN),
  flow("example-note", "#example-note", "#example", "#folder", "#howto", ...MAIN),
  flow("awake-empty", "#awake-empty", ...AWAKE_PART),
  flow("example-source-note", "#example-source-note", "#results-view", "#results", ...MAIN),
  flow("awake maybe line", "#awake-maybe-line", "#awake-view", ...AWAKE_PART),
  // 20.6: the count numbers, now in the body font, on their count boxes.
  ...([1, 2, 3] as const).map((level) =>
    flow(
      `count number, level ${level}`,
      `.counters .level-${level} .counter-number`,
      ".counters .counter",
      "#counters",
      "#results-view",
      "#results",
      ...MAIN,
    ),
  ),
  // results-empty sits in the dashed box, on the surface colour of the folder drop area.
  flow("results-empty", "#results-empty-text", ".empty-box", "#results", ...MAIN),
  flow("results-guide", "#results-guide", "#results", ...MAIN),
  flow("disclaimer", "#disclaimer", "footer", "body"),
  flow("asleep line", "#asleep-line", ...AWAKE_PART),
  // now, soon, leave on surface
  flow("mood label, level 1", ".mood-label.level-1", ".mood-label", ...MOOD_BOX),
  flow("mood label, level 2", ".mood-label.level-2", ".mood-label", ...MOOD_BOX),
  flow("mood label, level 3", ".mood-label.level-3", ".mood-label", ...MOOD_BOX),
  // muted on surface
  flow("mood line", ".mood-line", ...MOOD_BOX),
  flow("nine short line", ".nine-line", ...NINE_BOX),
  flow("answers-note", "#answers-note", ...ANSWERS_BOX),
  // each yokai colour on surface, then on surface-2
  ...YOKAI_CATEGORIES.map((category) => ({ ...flow(`nine name, ${category}`, ".nine-name", ...NINE_BOX), category })),
  ...YOKAI_CATEGORIES.map((category) => ({ ...flow(`awake name, ${category}`, ".awake-name", ...AWAKE_BOX), category })),
  // red and yellow on surface-2
  flow("woke-tag on an awake yokai (red)", ".woke-tag", ...AWAKE_BOX),

  // muted on surface-2
  flow("short line in an awake entry", ".awake-line", ...AWAKE_BOX),
  flow("answers line in an awake entry", ".awake-answers", ...AWAKE_BOX),
  // text on bg and surface
  flow("h2 headings on the page (moods, nine, results, check again)", "h2", ...MAIN),
  flow("h3 headings on the page (woke-heading, Banish now)", "h3", ...MAIN),
  flow("h3 group headings in the Banish soon and Leave it be boxes", "details.group > summary h3", "h3", ...GROUP_BOX),
  flow("answers toggle", "#answers > summary", "details#answers > summary", ...ANSWERS_BOX),
  flow(
    "answers toggle under the pointer",
    "details#answers > summary:hover",
    "#answers > summary",
    "details#answers > summary",
    ...ANSWERS_BOX,
  ),
];

describe("new flow parts: text contrast read from the style rules is at least 4.5:1", () => {
  it.each(FLOW_PAIRS.map((pair) => [pair.name, pair] as const))("11.2, 13.5, 13.6: %s", (_name, pair) => {
    const texts = textColours(pair.chain, pair.category);
    const backgrounds = backgroundColours(pair.chain, pair.category);
    for (const text of texts) {
      for (const background of backgrounds) {
        const ratio = contrastRatio(text, background);
        expect(ratio, `${pair.name}: ${text} on ${background} is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
          TEXT_MINIMUM,
        );
      }
    }
  });

  it("13.5: the pairs above are the ones design.md names (muted, now, soon, leave, text and yokai colours)", () => {
    const colourOf = (pair: FlowPair): string[] => textColours(pair.chain, pair.category);
    const backgroundOf = (pair: FlowPair): string[] => backgroundColours(pair.chain, pair.category);
    const byName = new Map(FLOW_PAIRS.map((pair) => [pair.name, pair] as const));
    const expectations: readonly (readonly [string, ColourName, ColourName])[] = [
      ["moods-lead", "muted", "bg"],
      ["example-note", "muted", "bg"],
      ["awake-empty", "muted", "bg"],
      ["results-empty", "muted", "surface"],
      ["count number, level 1", "now", "surface-2"],
      ["count number, level 2", "soon", "surface-2"],
      ["count number, level 3", "leave", "surface-2"],
      ["example-source-note", "muted", "bg"],
      ["awake maybe line", "muted", "bg"],
      ["results-guide", "muted", "bg"],
      ["disclaimer", "muted", "bg"],
      ["asleep line", "muted", "bg"],
      ["mood label, level 1", "now", "surface"],
      ["mood label, level 2", "soon", "surface"],
      ["mood label, level 3", "leave", "surface"],
      ["mood line", "muted", "surface"],
      ["nine short line", "muted", "surface"],
      ["answers-note", "muted", "surface"],
      ["woke-tag on an awake yokai (red)", "now", "surface-2"],

      ["short line in an awake entry", "muted", "surface-2"],
      ["answers line in an awake entry", "muted", "surface-2"],
      ["h2 headings on the page (moods, nine, results, check again)", "text", "bg"],
      ["h3 headings on the page (woke-heading, Banish now)", "text", "bg"],
      ["h3 group headings in the Banish soon and Leave it be boxes", "text", "surface"],
      ["answers toggle", "text", "surface"],
      ["answers toggle under the pointer", "text", "surface-2"],
    ];
    for (const [name, text, background] of expectations) {
      const pair = byName.get(name);
      expect(pair, name).toBeDefined();
      if (pair === undefined) continue;
      expect(colourOf(pair), name).toEqual([colour(text)]);
      expect(backgroundOf(pair), name).toEqual([colour(background)]);
    }
    for (const category of YOKAI_CATEGORIES) {
      for (const [prefix, background] of [
        ["nine name", "surface"],
        ["awake name", "surface-2"],
      ] as const) {
        const pair = byName.get(`${prefix}, ${category}`);
        expect(pair).toBeDefined();
        if (pair === undefined) continue;
        expect(colourOf(pair)).toEqual([colour(yokaiColourName(category))]);
        expect(backgroundOf(pair)).toEqual([colour(background)]);
      }
    }
  });

  it("13.5: the woke-tag has a transparent background, so its text sits on the awake entry", () => {
    expect(declaredValues(".woke-tag", ["background", "background-color"])).toEqual(["transparent"]);
  });

  it("20.4: nothing in the awake part is faded any more (only yokai woken by a Yes have an entry)", () => {
    const faded = cssRules
      .filter((rule) => rule.declarations.some(([property]) => property === "opacity"))
      .flatMap((rule) => rule.selectors)
      .filter((selector) => selector.includes("awake") || selector.includes("woke"));
    expect(faded).toEqual([]);
  });

  it("20.6: the count numbers keep their level colours on the count boxes", () => {
    for (const [level, name] of [[1, "now"], [2, "soon"], [3, "leave"]] as const) {
      expect(declaredValues(`.counters .level-${level} .counter-number`, ["color"])).toEqual([`var(--color-${name})`]);
    }
  });
});

// ---------- How it works: pairs read from the rules in style.css ----------

const HOW_BOX = [".how-body", "#how"];
const HOW_PAIRS: readonly (readonly [FlowPair, ColourName, ColourName])[] = [
  [flow("how-heading", "#how-heading", ...HOW_BOX), "text", "surface-2"],
  [flow("how steps", "#how-steps", ...HOW_BOX), "text", "surface-2"],
  [flow("how step numbers", "#how-steps li::marker", ...HOW_BOX), "lantern", "surface-2"],
  [flow("how-example", "#how-example", ...HOW_BOX), "muted", "surface-2"],
  [flow("how-close", "button", ".how-actions", ...HOW_BOX), "lantern", "surface-2"],
  [flow("how-close under the pointer", "button:hover", ".how-actions", ...HOW_BOX), "button-text", "lantern"],
  [flow("how button in the title row", "#how-button", "button", ".title-row", "header", "body"), "lantern", "bg"],
  [flow("how button under the pointer", "button:hover", ".title-row", "header", "body"), "button-text", "lantern"],
];

describe("how dialog: text contrast read from the style rules is at least 4.5:1", () => {
  it.each(HOW_PAIRS.map(([pair, text, background]) => [pair.name, pair, text, background] as const))(
    "16.11: %s",
    (_name, pair, text, background) => {
      const texts = textColours(pair.chain, pair.category);
      const backgrounds = backgroundColours(pair.chain, pair.category);
      expect(texts, pair.name).toEqual([colour(text)]);
      expect(backgrounds, pair.name).toEqual([colour(background)]);
      const ratio = contrastRatio(colour(text), colour(background));
      expect(ratio, `${pair.name}: ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(TEXT_MINIMUM);
    },
  );
});

describe("focus outline and border contrast is at least 3:1", () => {
  it.each(NON_TEXT_PAIRS.map((pair) => [pair.foreground, backgroundLabel(pair.background), pair] as const))(
    "14.2, 14.3: %s on %s",
    (_foreground, _background, { foreground, background, minimum }) => {
      const ratio = contrastRatioRgb(parseHex(colour(foreground)), backgroundRgb(background));
      expect(
        ratio,
        `--color-${foreground} on ${backgroundLabel(background)} is ${ratio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(minimum);
    },
  );
});
