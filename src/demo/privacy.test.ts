import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// All paths are found from this test file, whatever the working directory is.
const demoDir = fileURLToPath(new URL(".", import.meta.url));
const displayDir = fileURLToPath(new URL("../display/", import.meta.url));
const indexHtmlPath = fileURLToPath(new URL("../../index.html", import.meta.url));
const styleCssPath = fileURLToPath(new URL("./style.css", import.meta.url));
const washiSvgPath = fileURLToPath(new URL("./washi.svg", import.meta.url));

interface SourceFile {
  // Shown in failure messages, for example "demo/main.ts".
  readonly label: string;
  readonly path: string;
}

// Every non-test TypeScript file in a folder, found by listing it.
// Declaration files (such as vite-env.d.ts) are included: they are page code too.
function listSources(dir: string, folder: string): SourceFile[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
    .sort()
    .map((name) => ({ label: `${folder}/${name}`, path: join(dir, name) }));
}

const demoFiles = listSources(demoDir, "demo");
const displayFiles = listSources(displayDir, "display");
const pageFiles = [...demoFiles, ...displayFiles];

function lineOf(source: string, index: number): number {
  return source.slice(0, index).split("\n").length;
}

// Whole words that point at storage, network requests, logging, address changes or writing HTML.
// This is a plain text scan, so code comments and strings count too.
const FORBIDDEN_WORDS: readonly string[] = [
  "localStorage",
  "sessionStorage",
  "indexedDB",
  "cookie",
  "fetch",
  "XMLHttpRequest",
  "sendBeacon",
  "WebSocket",
  "EventSource",
  "console",
  "pushState",
  "replaceState",
  "innerHTML",
  "outerHTML",
  "insertAdjacentHTML",
];

function forbiddenWords(source: string): string[] {
  const findings: { line: number; word: string }[] = [];
  for (const word of FORBIDDEN_WORDS) {
    for (const match of source.matchAll(new RegExp(`\\b${word}\\b`, "g"))) {
      findings.push({ line: lineOf(source, match.index ?? 0), word });
    }
  }
  return findings.sort((a, b) => a.line - b.line).map((f) => `line ${f.line}: ${f.word}`);
}

// Text that would load something from another site.
const OUTSIDE_LOADS: readonly string[] = ["http:", "https:", "@import", "url("];

// style.css may load its own files with a relative url(), so url( is not on this list; "//" is,
// because it starts an address on another site (for example //fonts.example.com/x.css).
const STYLE_OUTSIDE_LOADS: readonly string[] = ["http:", "https:", "//", "@import"];

function outsideLoads(source: string, texts: readonly string[] = OUTSIDE_LOADS): string[] {
  const findings: { line: number; text: string }[] = [];
  const lower = source.toLowerCase();
  for (const text of texts) {
    let index = lower.indexOf(text);
    while (index !== -1) {
      findings.push({ line: lineOf(source, index), text });
      index = lower.indexOf(text, index + 1);
    }
  }
  return findings.sort((a, b) => a.line - b.line).map((f) => `line ${f.line}: ${f.text}`);
}

// A relative path to a file in the same folder: "./" then a plain file name, with no scheme, no "//" and no "..".
const RELATIVE_FILE = /^\.\/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+$/;

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

// Every url(...) in a style sheet, with its line and the path inside, without quote marks.
function styleUrls(css: string): { line: number; path: string }[] {
  return [...css.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gi)].map((match) => ({
    line: lineOf(css, match.index ?? 0),
    path: match[2] ?? "",
  }));
}

describe("page code privacy", () => {
  it("scans a non-empty list of page files that includes main.ts, render.ts, copy.ts and samples.ts", () => {
    expect(pageFiles.length).toBeGreaterThan(0);
    expect(displayFiles.length).toBeGreaterThan(0);
    const demoNames = demoFiles.map((file) => file.label);
    for (const name of ["main.ts", "render.ts", "copy.ts", "samples.ts"]) {
      expect(demoNames).toContain(`demo/${name}`);
    }
  });

  it.each(pageFiles.map((file) => [file.label, file.path] as const))(
    "%s uses no storage, network, console, address change or HTML-writing words",
    (label, path) => {
      const problems = forbiddenWords(readFileSync(path, "utf8"));
      expect(problems, `${label}\n${problems.join("\n")}`).toEqual([]);
    },
  );
});

describe("index.html paste box", () => {
  const html = readFileSync(indexHtmlPath, "utf8");

  it("has no <form", () => {
    expect(html.toLowerCase()).not.toContain("<form");
  });

  it('has a <textarea> with autocomplete="off", spellcheck="false" and autocapitalize="off"', () => {
    const openingTags = [...html.matchAll(/<textarea\b[^>]*>/gi)].map((match) => match[0]);
    expect(openingTags.length).toBeGreaterThan(0);
    for (const tag of openingTags) {
      expect(tag).toMatch(/\sautocomplete="off"/);
      expect(tag).toMatch(/\sspellcheck="false"/);
      expect(tag).toMatch(/\sautocapitalize="off"/);
    }
  });
});

describe("nothing is loaded from other sites", () => {
  // og:url and og:image must be full addresses for link previews. The page itself never loads them,
  // so only these two tags are left out of the scan (head.test.ts checks them).
  it("index.html contains no http:, https:, @import or url( outside the og:url and og:image tags", () => {
    const html = readFileSync(indexHtmlPath, "utf8").replace(
      /<meta\s+property="og:(?:url|image)"\s+content="[^"]*"\s*\/?>/g,
      "",
    );
    const problems = outsideLoads(html);
    expect(problems, problems.join("\n")).toEqual([]);
  });

  it("13.1, 13.2: src/demo/style.css contains no http:, https:, // or @import", () => {
    const problems = outsideLoads(readFileSync(styleCssPath, "utf8"), STYLE_OUTSIDE_LOADS);
    expect(problems, problems.join("\n")).toEqual([]);
  });

  it("13.1, 13.2: every url( in src/demo/style.css is a relative path to a file next to it", () => {
    const targets = styleUrls(readFileSync(styleCssPath, "utf8"));
    expect(targets.map((target) => target.path)).toContain("./washi.svg");
    for (const { line, path } of targets) {
      expect(path, `line ${line}: url(${path}) is not a relative path such as ./washi.svg`).toMatch(RELATIVE_FILE);
      expect(existsSync(join(demoDir, path)), `line ${line}: ${path} does not exist next to style.css`).toBe(true);
    }
  });

  it("13.1: src/demo/washi.svg has no <script, no on...= attribute and no http other than the SVG namespace", () => {
    const svg = readFileSync(washiSvgPath, "utf8");
    expect(svg.toLowerCase()).not.toContain("<script");
    expect(svg).not.toMatch(/\son[a-z]+\s*=/i);
    expect(svg).toContain(`xmlns="${SVG_NAMESPACE}"`);
    expect(svg.split(SVG_NAMESPACE).join("").toLowerCase()).not.toContain("http");
  });
});

// Every non-test TypeScript file under src/, folder by folder (src/ and its subfolders, at any depth).
const srcDir = fileURLToPath(new URL("../", import.meta.url));

function listAllSources(dir: string, folder: string): SourceFile[] {
  const here = listSources(dir, folder);
  const below = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .flatMap((name) => listAllSources(join(dir, name), folder === "" ? name : `${folder}/${name}`));
  return [...here, ...below];
}

const allSourceFiles = listAllSources(srcDir, "");
const drawingLabel = "demo/drawing.ts";

function domParserLines(source: string): number[] {
  return [...source.matchAll(/\bDOMParser\b/g)].map((match) => lineOf(source, match.index ?? 0));
}

describe("DOMParser is used in one place only", () => {
  it("13.3: the scan covers source files from every folder under src/, including demo/drawing.ts", () => {
    const labels = allSourceFiles.map((file) => file.label);
    for (const folder of ["cli", "demo", "display", "engine", "input"]) {
      expect(labels.some((label) => label.startsWith(`${folder}/`)), folder).toBe(true);
    }
    expect(labels).toContain(drawingLabel);
    expect(labels.some((label) => label.endsWith(".test.ts"))).toBe(false);
  });

  it("13.3: demo/drawing.ts contains DOMParser", () => {
    const drawing = allSourceFiles.find((file) => file.label === drawingLabel);
    expect(drawing).toBeDefined();
    expect(domParserLines(readFileSync(drawing!.path, "utf8")).length).toBeGreaterThan(0);
  });

  it.each(
    allSourceFiles
      .filter((file) => file.label !== drawingLabel)
      .map((file) => [file.label, file.path] as const),
  )("13.3, 13.4: %s does not contain DOMParser", (label, path) => {
    const lines = domParserLines(readFileSync(path, "utf8"));
    expect(lines, `${label}: DOMParser on line(s) ${lines.join(", ")}`).toEqual([]);
  });

  it("13.3, 13.4: index.html does not contain DOMParser", () => {
    const lines = domParserLines(readFileSync(indexHtmlPath, "utf8"));
    expect(lines, `index.html: DOMParser on line(s) ${lines.join(", ")}`).toEqual([]);
  });
});
