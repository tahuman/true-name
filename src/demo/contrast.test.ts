import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The style sheet is found from this test file, whatever the working directory is.
const styleCssPath = fileURLToPath(new URL("./style.css", import.meta.url));

// The 10 colour properties in the table in design.md, "Look (style.css)".
const COLOUR_NAMES = [
  "bg",
  "surface",
  "text",
  "muted",
  "lantern",
  "moon",
  "mist",
  "button-text",
  "focus",
  "border",
] as const;
type ColourName = (typeof COLOUR_NAMES)[number];

interface Pair {
  readonly foreground: ColourName;
  readonly background: ColourName;
  readonly minimum: number;
}

// WCAG 2.2 level AA: 4.5 for text, 3 for focus indicators and control borders.
const TEXT_MINIMUM = 4.5;
const NON_TEXT_MINIMUM = 3;

const TEXT_PAIRS: readonly Pair[] = [
  { foreground: "text", background: "bg", minimum: TEXT_MINIMUM },
  { foreground: "text", background: "surface", minimum: TEXT_MINIMUM },
  { foreground: "muted", background: "bg", minimum: TEXT_MINIMUM },
  { foreground: "muted", background: "surface", minimum: TEXT_MINIMUM },
  { foreground: "lantern", background: "surface", minimum: TEXT_MINIMUM },
  { foreground: "moon", background: "surface", minimum: TEXT_MINIMUM },
  { foreground: "mist", background: "surface", minimum: TEXT_MINIMUM },
  { foreground: "button-text", background: "lantern", minimum: TEXT_MINIMUM },
];

const NON_TEXT_PAIRS: readonly Pair[] = [
  { foreground: "focus", background: "bg", minimum: NON_TEXT_MINIMUM },
  { foreground: "focus", background: "surface", minimum: NON_TEXT_MINIMUM },
  { foreground: "border", background: "bg", minimum: NON_TEXT_MINIMUM },
  { foreground: "border", background: "surface", minimum: NON_TEXT_MINIMUM },
];

// ---------- WCAG 2 formula ----------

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

function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(parseHex(a));
  const lb = relativeLuminance(parseHex(b));
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

// ---------- Reading style.css ----------

// The custom properties declared in the first :root block, with CSS comments removed.
function readRootProperties(css: string): ReadonlyMap<string, string> {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const root = /:root\s*\{([^}]*)\}/.exec(withoutComments);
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

const rootProperties = readRootProperties(readFileSync(styleCssPath, "utf8"));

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

describe("colour properties in style.css", () => {
  it.each(COLOUR_NAMES)("--color-%s is in :root as a 3-digit or 6-digit hex colour", (name) => {
    const value = rawColour(name);
    expect(value, `--color-${name} is missing from :root in style.css`).toBeDefined();
    expect(value, `--color-${name} is "${value}", not a 3-digit or 6-digit hex colour`).toMatch(HEX_COLOUR);
  });
});

describe("text contrast is at least 4.5:1", () => {
  it.each(TEXT_PAIRS)("$foreground on $background", ({ foreground, background, minimum }) => {
    const ratio = contrastRatio(colour(foreground), colour(background));
    expect(ratio, `--color-${foreground} on --color-${background} is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
      minimum,
    );
  });
});

describe("focus outline and border contrast is at least 3:1", () => {
  it.each(NON_TEXT_PAIRS)("$foreground on $background", ({ foreground, background, minimum }) => {
    const ratio = contrastRatio(colour(foreground), colour(background));
    expect(ratio, `--color-${foreground} on --color-${background} is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(
      minimum,
    );
  });
});
