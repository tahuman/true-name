import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ANSWERS, CATEGORIES, QUESTION_IDS, URGENCIES } from "../engine/types.js";
import {
  ANSWER_LABELS,
  CARD_LABELS,
  DEMO_TEXTS,
  HOOK,
  QUESTION_TEXTS,
  REVIEW_REQUEST,
  TAGLINE,
} from "./page-texts.js";
import { FIX_BY_CATEGORY, REQUEST_FRAME } from "./requests.js";
import { URGENCY_LABELS, URGENCY_MEANINGS } from "./urgency.js";
import { YOKAI } from "./yokai.js";

// Files are found relative to this test file, whatever the working directory is.
function readRepoFile(relativePath: string): string {
  const path = fileURLToPath(new URL(relativePath, import.meta.url));
  return readFileSync(path, "utf8").replace(/\r\n/g, "\n");
}

const textsLines = readRepoFile("../../docs/en/texts.md").split("\n");
const indexHtml = readRepoFile("../../index.html");

// The lines of a "## " section, from its heading up to the next "## " heading.
function section(heading: string): readonly string[] {
  const start = textsLines.indexOf(`## ${heading}`);
  if (start === -1) {
    throw new Error(`Section "## ${heading}" not found in docs/en/texts.md`);
  }
  const rest = textsLines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith("## "));
  return end === -1 ? rest : rest.slice(0, end);
}

// The content of the first fenced code block in a section, without the fences.
function firstCodeBlock(lines: readonly string[]): string {
  const open = lines.findIndex((line) => line.startsWith("```"));
  if (open === -1) {
    throw new Error("No code block found");
  }
  const close = lines.findIndex((line, i) => i > open && line.startsWith("```"));
  if (close === -1) {
    throw new Error("Code block is not closed");
  }
  return lines.slice(open + 1, close).join("\n");
}

function row(...cells: readonly string[]): string {
  return `| ${cells.join(" | ")} |`;
}

// Cells of a table row, or undefined when the line is not a row.
function cellsOf(line: string): readonly string[] | undefined {
  if (!line.startsWith("| ") || !line.endsWith(" |")) {
    return undefined;
  }
  return line.slice(2, -2).split(" | ");
}

// The "Key" column of a two-column table with a "| Key | Text |" header.
function tableKeys(lines: readonly string[]): readonly string[] {
  return lines
    .map(cellsOf)
    .filter((cells): cells is readonly string[] => cells !== undefined && cells.length === 2)
    .map((cells) => cells[0] ?? "")
    .filter((key) => key !== "Key" && !/^-+$/.test(key));
}

// The "Text" of a key row in a two-column table.
function tableText(lines: readonly string[], key: string): string | undefined {
  for (const line of lines) {
    const cells = cellsOf(line);
    if (cells !== undefined && cells.length === 2 && cells[0] === key) {
      return cells[1];
    }
  }
  return undefined;
}

// DEMO_TEXTS keys and the key each one has in the "Demo page" table of texts.md.
const DEMO_KEYS: Readonly<Record<keyof typeof DEMO_TEXTS, string>> = {
  sampleNote: "sample-note",
  summary: "summary",
  questionsHeading: "questions-heading",
  questionsNote: "questions-note",
  groupHeading: "group-heading",
  copyFailed: "copy-failed",
  howToHeading: "howto-heading",
  howToLead: "howto-lead",
  reviewCopyButton: "review-copy-button",
  reviewCopied: "review-copied",
  pasteLabel: "paste-label",
  pastePrivacy: "paste-privacy",
  pasteButton: "paste-button",
  pasteEmpty: "paste-empty",
  pasteProblemsHeading: "paste-problems-heading",
  pasteNotJson: "paste-not-json",
  pasteNotList: "paste-not-list",
  pasteTip: "paste-tip",
  pastedNote: "pasted-note",
  backToSample: "back-to-sample",
};

// CARD_LABELS keys and the "Part" each one has in the "Card labels" table.
const CARD_PARTS: Readonly<Record<keyof typeof CARD_LABELS, string>> = {
  whatHappens: "Plain explanation",
  whatToDo: "Request to the AI",
  copyButton: "Copy button",
  copied: "After copying",
};

function keysOf<T extends object>(value: T): (keyof T)[] {
  // Object.keys loses the key type; the records above have only these keys.
  return Object.keys(value) as (keyof T)[];
}

describe("yokai texts", () => {
  const lines = section("Yokai (one per category)");

  it.each(CATEGORIES)("YOKAI row for %s matches texts.md", (category) => {
    const yokai = YOKAI[category];
    expect(lines).toContain(row(category, yokai.name, yokai.whatHappens));
  });

  it("all 9 yokai names are different", () => {
    const names = CATEGORIES.map((category) => YOKAI[category].name);
    expect(names).toHaveLength(9);
    expect(new Set(names).size).toBe(9);
  });
});

describe("request texts", () => {
  const lines = section("Request templates (one per category)");

  it("REQUEST_FRAME equals the code block in texts.md", () => {
    expect(REQUEST_FRAME).toBe(firstCodeBlock(lines));
  });

  it.each(CATEGORIES)("FIX_BY_CATEGORY row for %s matches texts.md", (category) => {
    expect(lines).toContain(row(category, FIX_BY_CATEGORY[category]));
  });
});

describe("review request", () => {
  it("REVIEW_REQUEST equals the code block in texts.md", () => {
    expect(REVIEW_REQUEST).toBe(firstCodeBlock(section("Review request (users give this to their AI)")));
  });
});

describe("question texts", () => {
  const lines = section("Questions");

  it.each(QUESTION_IDS)("QUESTION_TEXTS entry for %s matches texts.md", (question) => {
    expect(lines).toContain(row(question, QUESTION_TEXTS[question]));
  });

  it("ANSWER_LABELS equal the answers in texts.md", () => {
    const answersLine = lines.find((line) => line.startsWith("Answers: "));
    expect(answersLine).toBeDefined();
    const listed = (answersLine ?? "").slice("Answers: ".length).split(" (")[0]?.split(" / ");
    expect(listed).toEqual(["Yes", "No", "Not sure"]);
    expect(ANSWERS.map((answer) => ANSWER_LABELS[answer])).toEqual(listed);
  });
});

describe("card labels", () => {
  const lines = section("Card labels");

  it.each(keysOf(CARD_PARTS))("CARD_LABELS.%s matches texts.md", (key) => {
    expect(lines).toContain(row(CARD_PARTS[key], CARD_LABELS[key]));
  });
});

describe("urgency texts", () => {
  const lines = section("Urgency levels");

  it.each(URGENCIES)("URGENCY_LABELS and URGENCY_MEANINGS for level %s match texts.md", (level) => {
    expect(lines).toContain(row(String(level), URGENCY_LABELS[level], URGENCY_MEANINGS[level]));
  });
});

describe("tagline and hook", () => {
  it("TAGLINE is a whole line in the Tagline section", () => {
    expect(section("Tagline")).toContain(TAGLINE);
  });

  it("HOOK is a whole line in the Hook section", () => {
    expect(section("Hook")).toContain(HOOK);
  });
});

describe("demo page texts", () => {
  const lines = section("Demo page");

  it.each(keysOf(DEMO_KEYS))("DEMO_TEXTS.%s matches texts.md", (key) => {
    expect(lines).toContain(row(DEMO_KEYS[key], DEMO_TEXTS[key]));
  });

  it("every key in the Demo page table except page-heading has a DEMO_TEXTS entry", () => {
    const expected = tableKeys(lines).filter((key) => key !== "page-heading");
    const covered = Object.values(DEMO_KEYS);
    expect([...covered].sort()).toEqual([...expected].sort());
  });
});

describe("index.html", () => {
  const pageHeading = tableText(section("Demo page"), "page-heading");

  it("texts.md has a page-heading text", () => {
    expect(pageHeading).toBeDefined();
    expect(pageHeading).not.toBe("");
  });

  it("<title> equals page-heading", () => {
    const match = /<title\b[^>]*>([^<]*)<\/title>/.exec(indexHtml);
    expect(match?.[1]).toBe(pageHeading);
  });

  it("<h1> equals page-heading", () => {
    const match = /<h1\b[^>]*>([^<]*)<\/h1>/.exec(indexHtml);
    expect(match?.[1]).toBe(pageHeading);
  });

  it("meta description equals the tagline", () => {
    const match = /<meta\s+name="description"\s+content="([^"]*)"/.exec(indexHtml);
    expect(match?.[1]).toBe(TAGLINE);
    expect(section("Tagline")).toContain(match?.[1]);
  });
});
