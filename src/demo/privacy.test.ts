import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// All paths are found from this test file, whatever the working directory is.
const demoDir = fileURLToPath(new URL(".", import.meta.url));
const displayDir = fileURLToPath(new URL("../display/", import.meta.url));
const indexHtmlPath = fileURLToPath(new URL("../../index.html", import.meta.url));
const styleCssPath = fileURLToPath(new URL("./style.css", import.meta.url));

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

function outsideLoads(source: string): string[] {
  const findings: { line: number; text: string }[] = [];
  const lower = source.toLowerCase();
  for (const text of OUTSIDE_LOADS) {
    let index = lower.indexOf(text);
    while (index !== -1) {
      findings.push({ line: lineOf(source, index), text });
      index = lower.indexOf(text, index + 1);
    }
  }
  return findings.sort((a, b) => a.line - b.line).map((f) => `line ${f.line}: ${f.text}`);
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
  it("index.html contains no http:, https:, @import or url(", () => {
    const problems = outsideLoads(readFileSync(indexHtmlPath, "utf8"));
    expect(problems, problems.join("\n")).toEqual([]);
  });

  // style.css is created by task 11. Until then this test is skipped; it starts checking once the file exists.
  const styleExists = existsSync(styleCssPath);
  it.skipIf(!styleExists)(
    "src/demo/style.css contains no http:, https:, @import or url( (skipped until style.css exists)",
    () => {
      const problems = outsideLoads(readFileSync(styleCssPath, "utf8"));
      expect(problems, problems.join("\n")).toEqual([]);
    },
  );
});
