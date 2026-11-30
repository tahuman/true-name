import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The folder scanner must stay pure (requirement 2.9): it imports only its own rules and the engine's types,
// and uses nothing from the browser, Node.js, randomness or the current time.

const FILES = ["folder-scan.ts", "folder-rules.ts"] as const;

function source(name: string): string {
  return readFileSync(fileURLToPath(new URL(`./${name}`, import.meta.url)), "utf8");
}

const IMPORT_LINE = /^\s*(import|export)\b[^;]*?\bfrom\s*(["'])([^"']*)\2/gm;

const FORBIDDEN = [
  "document", "window", "navigator", "localStorage", "sessionStorage", "indexedDB", "console", "process",
  "XMLHttpRequest", "WebSocket", "Date", "setTimeout", "setInterval",
];

describe.each(FILES)("%s", (name) => {
  const text = source(name);

  it("imports only ./folder-rules.js and types from ../engine/types.js", () => {
    for (const match of text.matchAll(IMPORT_LINE)) {
      const statement = match[0];
      const target = match[3];
      if (target === "./folder-rules.js") {
        continue;
      }
      expect(target, statement).toBe("../engine/types.js");
      expect(statement, statement).toMatch(/^\s*(import|export) type\b/);
    }
  });

  it("has no dynamic import or require call", () => {
    expect(text).not.toMatch(/\bimport\s*\(/);
    expect(text).not.toMatch(/\brequire\(/);
  });

  it.each(FORBIDDEN)("does not use %s", (word) => {
    expect(text).not.toMatch(new RegExp(`\\b${word}\\b`));
  });

  it("does not use Math.random", () => {
    expect(text).not.toContain("Math.random");
  });
});

describe("folder-rules.ts", () => {
  it("names the call functions as data only; folder-scan.ts never names them", () => {
    expect(source("folder-rules.ts")).toContain('"axios"');
    expect(source("folder-scan.ts")).not.toMatch(/\baxios\b/);
    expect(source("folder-scan.ts")).not.toMatch(/\bfetch\b/);
    // In folder-rules.ts the word appears only inside the CALL_FUNCTIONS list, as a quoted name.
    expect(source("folder-rules.ts").replace('"fetch",', "")).not.toMatch(/\bfetch\b/);
  });
});
