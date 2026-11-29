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
