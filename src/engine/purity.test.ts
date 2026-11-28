import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The engine folder is the folder this test file sits in, whatever the working directory is.
const engineDir = fileURLToPath(new URL(".", import.meta.url));

// Every non-test TypeScript file in the engine folder, found by listing it.
const engineFiles = readdirSync(engineDir, { withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => entry.name)
  .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
  .sort();

function readSource(name: string): string {
  return readFileSync(join(engineDir, name), "utf8");
}

function lineOf(source: string, index: number): number {
  return source.slice(0, index).split("\n").length;
}

interface Finding {
  readonly line: number;
  readonly text: string;
}

// Specifiers of `import ... from "x"` and `export ... from "x"` (also across several lines).
const FROM_PATTERN = /\bfrom\s*(["'`])([^"'`]*)\1/g;
// Side-effect imports: `import "x"`.
const BARE_IMPORT_PATTERN = /\bimport\s*(["'`])([^"'`]*)\1/g;
// Dynamic imports and type imports: `import("x")`. The raw argument is kept so that
// a non-literal argument is reported too.
const DYNAMIC_IMPORT_PATTERN = /\bimport\s*\(\s*([^)]*?)\s*\)/g;
const STRING_LITERAL = /^(["'`])([^"'`]*)\1$/;

function badImports(source: string): Finding[] {
  const findings: Finding[] = [];
  for (const pattern of [FROM_PATTERN, BARE_IMPORT_PATTERN]) {
    for (const match of source.matchAll(pattern)) {
      const specifier = match[2] ?? "";
      if (!specifier.startsWith("./")) {
        findings.push({ line: lineOf(source, match.index ?? 0), text: match[0] });
      }
    }
  }
  for (const match of source.matchAll(DYNAMIC_IMPORT_PATTERN)) {
    const argument = match[1] ?? "";
    const literal = STRING_LITERAL.exec(argument);
    const specifier = literal?.[2];
    if (specifier === undefined || !specifier.startsWith("./")) {
      findings.push({ line: lineOf(source, match.index ?? 0), text: match[0] });
    }
  }
  return findings.sort((a, b) => a.line - b.line);
}

// Whole words that point at Node.js, the browser, randomness or the current time.
// This is a plain text scan, so comments and strings count too.
const FORBIDDEN_WORDS: readonly { readonly word: string; readonly pattern: RegExp }[] = [
  { word: "process", pattern: /\bprocess\b/g },
  { word: "require", pattern: /\brequire\b/g },
  { word: "Date", pattern: /\bDate\b/g },
  { word: "document", pattern: /\bdocument\b/g },
  { word: "window", pattern: /\bwindow\b/g },
  { word: "Math.random", pattern: /\bMath\.random\b/g },
];

function forbiddenWords(source: string): Finding[] {
  const findings: Finding[] = [];
  for (const { word, pattern } of FORBIDDEN_WORDS) {
    for (const match of source.matchAll(pattern)) {
      findings.push({ line: lineOf(source, match.index ?? 0), text: word });
    }
  }
  return findings.sort((a, b) => a.line - b.line);
}

function describeFindings(file: string, kind: string, findings: readonly Finding[]): string[] {
  return findings.map((finding) => `${file}:${finding.line}: ${kind} ${finding.text}`);
}

describe("engine purity", () => {
  it("scans a non-empty list of engine files that includes assess.ts", () => {
    expect(engineFiles.length).toBeGreaterThan(0);
    expect(engineFiles).toContain("assess.ts");
  });

  it.each(engineFiles)(
    "%s imports only from the engine folder and uses no Node.js, browser, random or time words",
    (file) => {
      const source = readSource(file);
      const problems = [
        ...describeFindings(file, "import not starting with ./:", badImports(source)),
        ...describeFindings(file, "forbidden word", forbiddenWords(source)),
      ];
      expect(problems, problems.join("\n")).toEqual([]);
    },
  );
});
