import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ANSWERS, CATEGORIES, QUESTION_IDS, URGENCIES } from "../engine/types.js";
import {
  ABOUT_TEXTS,
  ANSWER_LABELS,
  CARD_LABELS,
  DECORATIONS,
  DEMO_TEXTS,
  EVIDENCE_LABELS,
  FLOW_TEXTS,
  FOLDER_TEXTS,
  HANDOVER_TEXTS,
  HOW_TEXTS,
  QUESTION_TEXTS,
  RECHECK_TEXTS,
  REVIEW_REQUEST,
  SHORT_ANSWERS,
  SHORT_YOKAI_LINES,
  STORY,
  TAGLINE,
} from "./page-texts.js";
import { FIX_BY_CATEGORY, REQUEST_FRAME } from "./requests.js";
import { URGENCY_LABELS, URGENCY_MEANINGS } from "./urgency.js";
import { SHORT_REASONS, WHY_TEXTS } from "./why.js";
import { YOKAI, YOKAI_ORDER } from "./yokai.js";

// Files are found relative to this test file, whatever the working directory is.
function readRepoFile(relativePath: string): string {
  const path = fileURLToPath(new URL(relativePath, import.meta.url));
  return readFileSync(path, "utf8").replace(/\r\n/g, "\n");
}

const textsLines = readRepoFile("../../docs/en/texts.md").split("\n");
const indexHtml = readRepoFile("../../index.html");
const styleCss = readRepoFile("../demo/style.css");

// The value of a custom property in the first :root block of style.css, with CSS comments removed.
function styleRootProperty(name: string): string | undefined {
  const root = /:root\s*\{([^}]*)\}/.exec(styleCss.replace(/\/\*[\s\S]*?\*\//g, ""));
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`(?:^|[;{\\s])${escaped}\\s*:\\s*([^;]*);`).exec(root?.[1] ?? "");
  return match?.[1]?.trim();
}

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
  sourceNoteLatest: "source-note-latest",
  group1Empty: "group-1-empty",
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

// The rows of the table whose header row is exactly `header`, without the header and the separator.
// Stops at the first line that is not a table row. Every row must have as many cells as the header.
function tableRows(lines: readonly string[], header: readonly string[]): readonly (readonly string[])[] {
  const start = lines.indexOf(row(...header));
  if (start === -1) {
    throw new Error(`Table with header ${row(...header)} not found`);
  }
  const rows: (readonly string[])[] = [];
  for (const line of lines.slice(start + 2)) {
    const cells = cellsOf(line);
    if (cells === undefined) {
      break;
    }
    if (cells.length !== header.length) {
      throw new Error(`Row "${line}" does not have ${header.length} cells`);
    }
    rows.push(cells);
  }
  return rows;
}

// Key → text for a "| Key | Text |" style table.
function keyTexts(rows: readonly (readonly string[])[]): ReadonlyMap<string, string> {
  return new Map(rows.map((cells) => [cells[0] ?? "", cells[1] ?? ""]));
}

describe("yokai texts", () => {
  const rows = tableRows(section("Yokai (one per category)"), [
    "category",
    "Yokai",
    "Japanese name",
    "Colour",
    "What happens?",
  ]);

  it("the Yokai table has one row per category and nothing else", () => {
    expect(rows.map((cells) => cells[0]).sort()).toEqual([...CATEGORIES].sort());
  });

  // The Colour column is checked against style.css in task 12 of the demo-redesign spec.
  it.each(CATEGORIES)("YOKAI row for %s matches texts.md (name, Japanese name, what happens)", (category) => {
    const cells = rows.find((candidate) => candidate[0] === category);
    const yokai = YOKAI[category];
    expect(cells?.[1]).toBe(yokai.name);
    expect(cells?.[2]).toBe(yokai.japaneseName);
    expect(cells?.[4]).toBe(yokai.whatHappens);
  });

  it.each(CATEGORIES)(
    "15.3, 11.2: the Colour cell for %s equals --color-yokai-<category> in :root of style.css",
    (category) => {
      const cells = rows.find((candidate) => candidate[0] === category);
      const tableColour = cells?.[3];
      const cssColour = styleRootProperty(`--color-yokai-${category}`);
      expect(tableColour, `Colour cell for ${category}`).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(cssColour, `--color-yokai-${category} is missing from :root in style.css`).toBeDefined();
      expect(cssColour?.toLowerCase()).toBe(tableColour?.toLowerCase());
    },
  );

  it("all 9 yokai names are different", () => {
    const names = CATEGORIES.map((category) => YOKAI[category].name);
    expect(names).toHaveLength(9);
    expect(new Set(names).size).toBe(9);
  });

  it("all 9 Japanese names are different", () => {
    const names = CATEGORIES.map((category) => YOKAI[category].japaneseName);
    expect(new Set(names).size).toBe(9);
  });

  it("YOKAI_ORDER holds every category exactly once", () => {
    expect(YOKAI_ORDER).toHaveLength(CATEGORIES.length);
    expect([...YOKAI_ORDER].sort()).toEqual([...CATEGORIES].sort());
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

describe("tagline and story", () => {
  it("TAGLINE is a whole line in the Tagline section", () => {
    expect(section("Tagline")).toContain(TAGLINE);
  });

  it("STORY is a whole line in the Story section", () => {
    expect(section("Story (opening line for README, description and video)")).toContain(STORY);
  });
});

// Texts the page no longer shows. They stay in texts.md, word for word, for the README, the description and the video.
const REMOVED_TEXT_LINES: readonly (readonly [string, string])[] = [
  ["Hook", "127 review comments are a night parade of yokai. Only 8 of them need to be banished."],
  ["Hook", row("hook-many", "{total} review comments are a night parade of yokai. Only {count} of them need to be banished.")],
  ["Hook", row("hook-one", "{total} review comments are a night parade of yokai. Only 1 of them needs to be banished.")],
  ["Hook", row("hook-none", "{total} review comments are a night parade of yokai. None of them need to be banished now.")],
  ["Demo page: top of the page", row("counter-total-caption", "review comments")],
  ["Demo page: top of the page", row("counter-now-caption", "to banish now")],
  ["Demo page: top of the page", row("lanterns-caption", "A lantern lights up for each yokai you need to banish now.")],
  ["Demo page: top of the page", row("step-1-title", "Ask your AI")],
  ["Demo page: top of the page", row("step-1-line", "for a review of your app")],
  ["Demo page: top of the page", row("step-2-title", "Answer 6 questions")],
  ["Demo page: top of the page", row("step-2-line", "about how your app is used")],
  ["Demo page: top of the page", row("step-3-title", "Banish the urgent ones")],
  ["Demo page: top of the page", row("step-3-line", "by handing the requests to your AI")],
  ["Demo page: top of the page", row("step-4-title", "Check again")],
  ["Demo page: top of the page", row("step-4-line", "to see which yokai are gone")],
  ["Demo page: top of the page", row("step-label", "Step {n}")],
  ["Demo page: top of the page", row("step-label-two", "Steps {a} and {b}")],
  ["Demo page: top of the page", row("wakes-up", "Wakes up:")],
  ["Demo page", row("sample-note", "This page uses a sample review of an imaginary app.")],
  ["Demo page", row("summary", "With these answers: {count} of {total} review comments need to be banished now.")],
  ["Demo page", row("summary-one", "With these answers: 1 of {total} review comments needs to be banished now.")],
  ["Demo page", row("questions-heading", "Answer 6 questions about your app")],
  ["Demo page", row("questions-note", "\"Not sure\" counts as \"Yes\". The cards move as soon as you change an answer.")],
  [
    "Demo page",
    row(
      "paste-next-hint",
      "After your AI fixes these, ask it for a new review and paste it here. You will see which yokai are gone. To start over, reload the page.",
    ),
  ],
  ["Demo page", row("back-to-sample", "Back to the sample")],
];

// The Demo page keys the page no longer shows (written out in REMOVED_TEXT_LINES).
const REMOVED_DEMO_KEYS: readonly string[] = [
  "sample-note",
  "summary",
  "summary-one",
  "questions-heading",
  "questions-note",
  "paste-next-hint",
  "back-to-sample",
];

describe("removed texts stay in texts.md (1.4)", () => {
  it.each(REMOVED_TEXT_LINES)('section "%s" still has the line %s', (heading, line) => {
    expect(section(heading)).toContain(line);
  });
});

const WHY_KEYS: Readonly<Record<keyof typeof WHY_TEXTS, string>> = {
  heading: "why-heading",
  raised: "why-raised",
  raisedUnsure: "why-now-unsure",
  raisedBoth: "why-now-both",
  high: "why-high",
  capped: "why-capped",
  harmlessHigh: "why-harmless-high",
  harmless: "why-harmless",
  movedUp: "why-moved-up",
  movedUpUnsure: "moved-up-unsure",
  movedUpBoth: "moved-up-both",
  asRated: "why-as-rated",
  aiHighMark: "ai-high-mark",
};

const HANDOVER_KEYS: Readonly<Record<keyof typeof HANDOVER_TEXTS, string>> = {
  showFullRequest: "show-full-request",
  showLess: "show-less",
  copyAllButton: "copy-all-button",
  copyAllCopied: "copy-all-copied",
  copyAllIntro: "copy-all-intro",
  copyAllSeparator: "copy-all-separator",
};

const RECHECK_KEYS: Readonly<Record<keyof typeof RECHECK_TEXTS, string>> = {
  sampleButton: "recheck-sample-button",
  heading: "recheck-heading",
  count: "recheck-count",
  summary: "recheck-summary",
  summaryOne: "recheck-summary-one",
  summaryAll: "recheck-summary-all",
  none: "recheck-none",
  note: "recheck-note",
  stampBanished: "stamp-banished",
  stampWeaker: "stamp-weaker",
  stampStronger: "stamp-stronger",
  stampStillHere: "stamp-still-here",
  stampNew: "stamp-new",
};

const ABOUT_KEYS: Readonly<Record<keyof typeof ABOUT_TEXTS, string>> = {
  heading: "about-japanese-heading",
  shinmei: "about-shinmei",
  harai: "about-harai",
  talisman: "about-talisman",
  numbers: "about-numbers",
  names: "about-names",
};

// Checks that a "| Key | Text |" table holds exactly the constant's texts, word for word.
function describeKeyTable<T extends Readonly<Record<string, string>>>(
  title: string,
  heading: string,
  texts: T,
  keys: Readonly<Record<keyof T, string>>,
): void {
  describe(title, () => {
    const table = keyTexts(tableRows(section(heading), ["Key", "Text"]));

    it.each(keysOf(keys))(`%s matches texts.md`, (key) => {
      expect(table.get(keys[key])).toBe(texts[key]);
    });

    it("the table has no keys without a constant", () => {
      expect([...table.keys()].sort()).toEqual(Object.values(keys).sort());
    });
  });
}

describeKeyTable("why texts", "Demo page: why texts", WHY_TEXTS, WHY_KEYS);
describeKeyTable("handing over texts", "Demo page: handing over", HANDOVER_TEXTS, HANDOVER_KEYS);
describeKeyTable("check again texts", "Demo page: check again", RECHECK_TEXTS, RECHECK_KEYS);

const FOLDER_KEYS: Readonly<Record<keyof typeof FOLDER_TEXTS, string>> = {
  lead: "folder-lead",
  needsAi: "folder-needs-ai",
  button: "folder-button",
  drop: "folder-drop",
  privacy: "folder-privacy",
  browserNote: "folder-browser-note",
  reading: "folder-reading",
  notFolder: "folder-not-folder",
  done: "folder-done",
  doneOne: "folder-done-one",
  answersFilled: "folder-answers-filled",
  empty: "folder-empty",
  unreadable: "folder-unreadable",
  unreadableOne: "folder-unreadable-one",
  rulesFound: "rules-found",
  rulesNone: "rules-none",
  requestRules: "request-rules",
  hintFound: "hint-found",
  hintNone: "hint-none",
  hintQ6: "hint-q6",
};
const LABEL_KEYS: Readonly<Record<keyof typeof EVIDENCE_LABELS, string>> = {
  emailField: "label-email-field",
  phoneField: "label-phone-field",
  addressField: "label-address-field",
  password: "label-password",
  deploy: "label-deploy",
  externalCall: "label-external-call",
};
describeKeyTable("folder texts", "Demo page: your app's folder", FOLDER_TEXTS, FOLDER_KEYS);
describeKeyTable("folder labels", "Demo page: folder labels", EVIDENCE_LABELS, LABEL_KEYS);

const FLOW_KEYS: Readonly<Record<keyof typeof FLOW_TEXTS, string>> = {
  moodsHeading: "moods-heading",
  moodsLead: "moods-lead",
  mood1Line: "mood-1-line",
  mood2Line: "mood-2-line",
  mood3Line: "mood-3-line",
  nineHeading: "nine-heading",
  exampleNote: "example-note",
  exampleButton: "example-button",
  awakeEmpty: "awake-empty",
  resultsEmpty: "results-empty",
  resultsHeadingExample: "results-heading-example",
  awakeMaybeLine: "awake-maybe-line",
  exampleSourceNote: "example-source-note",
  wokeHeading: "woke-heading",
  wokeLead: "woke-lead",
  wokeTag: "woke-tag",
  wokeMaybe: "woke-maybe",
  wokeYourAnswers: "woke-your-answers",
  answerUnsureMark: "answer-unsure-mark",
  asleepLine: "asleep-line",
  answersToggle: "answers-toggle",
  answersNote: "answers-note",
  resultsHeading: "results-heading",
  resultsGuide: "results-guide",
  recheckPasteLabel: "recheck-paste-label",
  recheckButton: "recheck-button",
  disclaimer: "disclaimer",
};
describeKeyTable("new flow texts", "Demo page: new flow", FLOW_TEXTS, FLOW_KEYS);

// The lines of a "### " part inside a "## " section, from its heading up to the next heading of any level.
function subsection(sectionHeading: string, heading: string): readonly string[] {
  const lines = section(sectionHeading);
  const start = lines.indexOf(`### ${heading}`);
  if (start === -1) {
    throw new Error(`"### ${heading}" not found under "## ${sectionHeading}" in docs/en/texts.md`);
  }
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith("#"));
  return end === -1 ? rest : rest.slice(0, end);
}

describe("new flow tables (14.1, 14.2)", () => {
  const shortAnswers = tableRows(subsection("Demo page: new flow", "Short answers"), ["Question", "Short answer"]);
  const shortLines = tableRows(subsection("Demo page: new flow", "Short yokai lines"), ["category", "Short line"]);
  const answersTable = keyTexts(shortAnswers);
  const linesTable = keyTexts(shortLines);

  it.each(QUESTION_IDS)("SHORT_ANSWERS for %s matches texts.md", (question) => {
    expect(answersTable.get(question)).toBe(SHORT_ANSWERS[question]);
  });

  it("the Short answers table has exactly Q1 to Q6, once each", () => {
    expect(shortAnswers.map((cells) => cells[0])).toEqual([...QUESTION_IDS]);
    expect(Object.keys(SHORT_ANSWERS).sort()).toEqual([...QUESTION_IDS].sort());
  });

  it.each(CATEGORIES)("SHORT_YOKAI_LINES for %s matches texts.md", (category) => {
    expect(linesTable.get(category)).toBe(SHORT_YOKAI_LINES[category]);
  });

  it("the Short yokai lines table has exactly the 9 categories, in the order of YOKAI_ORDER", () => {
    expect(shortLines.map((cells) => cells[0])).toEqual([...YOKAI_ORDER]);
    expect(Object.keys(SHORT_YOKAI_LINES).sort()).toEqual([...CATEGORIES].sort());
  });

  it('the section comes right after "Demo page: folder labels" and right before "Demo page: how it works"', () => {
    const headings = textsLines.filter((line) => line.startsWith("## "));
    const at = headings.indexOf("## Demo page: new flow");
    expect(at).toBeGreaterThan(0);
    expect(headings[at - 1]).toBe("## Demo page: folder labels");
    expect(headings[at + 1]).toBe("## Demo page: how it works");
  });
});

const HOW_KEYS: Readonly<Record<keyof typeof HOW_TEXTS, string>> = {
  button: "how-button",
  heading: "how-heading",
  step1: "how-step-1",
  step2: "how-step-2",
  step3: "how-step-3",
  step4: "how-step-4",
  example: "how-example",
  close: "how-close",
};
describeKeyTable("how it works texts", "Demo page: how it works", HOW_TEXTS, HOW_KEYS);

describe("how it works section (17.1, 17.4)", () => {
  it('comes right after "Demo page: new flow" and right before "Decorations (Japanese)"', () => {
    const headings = textsLines.filter((line) => line.startsWith("## "));
    const at = headings.indexOf("## Demo page: how it works");
    expect(at).toBeGreaterThan(0);
    expect(headings[at - 1]).toBe("## Demo page: new flow");
    expect(headings[at + 1]).toBe("## Decorations (Japanese)");
  });

  it("16.7: how-step-3 names the show button and the Banish now level with the page's own texts", () => {
    expect(HOW_TEXTS.step3).toContain(`press "${DEMO_TEXTS.pasteButton}".`);
    expect(HOW_TEXTS.step3).toContain(`Fix the ${URGENCY_LABELS[1]} yokai first`);
  });

  it('18.11: how-example names the example button by its first words, "Try the example"', () => {
    const quoted = /"([^"]+)"/.exec(HOW_TEXTS.example)?.[1];
    expect(quoted).toBe("Try the example");
    expect(FLOW_TEXTS.exampleButton.startsWith(`${quoted ?? "-"}:`)).toBe(true);
  });

  it("16.7: how-step-4 names the check again part with the page's own text", () => {
    expect(RECHECK_TEXTS.heading).toBe(FLOW_TEXTS.recheckButton);
    expect(HOW_TEXTS.step4).toContain(`under "${RECHECK_TEXTS.heading}"`);
  });
});

describe("short reasons", () => {
  const table = keyTexts(tableRows(section("Demo page: why texts"), ["Question", "Reason"]));

  it.each(QUESTION_IDS)("SHORT_REASONS for %s matches texts.md", (question) => {
    expect(table.get(question)).toBe(SHORT_REASONS[question]);
  });

  it("the Reasons table has exactly Q1 to Q6", () => {
    expect([...table.keys()]).toEqual([...QUESTION_IDS]);
  });
});

describe("decorations (Japanese)", () => {
  const lines = section("Decorations (Japanese)");
  const decorations = keyTexts(tableRows(lines, ["Key", "Text", "Where"]));
  const meanings = keyTexts(tableRows(lines, ["Key", "Text"]));

  it("DECORATIONS match the decorations table", () => {
    expect(decorations.get("title-kanji")).toBe(DECORATIONS.titleKanji);
    expect(decorations.get("seal")).toBe(DECORATIONS.seal);
    expect(decorations.get("talisman")).toBe(DECORATIONS.talisman);
  });

  it("the decorations table has exactly its four keys", () => {
    expect([...decorations.keys()].sort()).toEqual(["seal", "step-numbers", "talisman", "title-kanji"]);
  });

  it("DECORATIONS.titleKanjiGloss matches the English meanings table", () => {
    expect(meanings.get("title-kanji-gloss")).toBe(DECORATIONS.titleKanjiGloss);
  });

  it.each(keysOf(ABOUT_KEYS))("ABOUT_TEXTS.%s matches the English meanings table", (key) => {
    expect(meanings.get(ABOUT_KEYS[key])).toBe(ABOUT_TEXTS[key]);
  });

  it("the English meanings table has only the gloss and the about texts", () => {
    expect([...meanings.keys()].sort()).toEqual(["title-kanji-gloss", ...Object.values(ABOUT_KEYS)].sort());
  });
});

describe("demo page texts", () => {
  const lines = section("Demo page");

  it.each(keysOf(DEMO_KEYS))("DEMO_TEXTS.%s matches texts.md", (key) => {
    expect(lines).toContain(row(DEMO_KEYS[key], DEMO_TEXTS[key]));
  });

  it("every key in the Demo page table except page-heading and the removed keys has a DEMO_TEXTS entry", () => {
    const expected = tableKeys(lines).filter(
      (key) => key !== "page-heading" && !REMOVED_DEMO_KEYS.includes(key),
    );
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
