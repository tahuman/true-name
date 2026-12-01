import { existsSync, readFileSync } from "node:fs";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildCardGroups } from "../display/cards.js";
import { describeHints } from "../display/folder.js";
import { compareBanishNow, describeRecheckSummary } from "../display/recheck.js";
import { YOKAI } from "../display/yokai.js";
import type { Answers, QuestionId } from "../engine/types.js";
import { scanFolder } from "../input/folder-scan.js";
import type { EvidenceKind } from "../input/folder-scan.js";
import { pbtParams } from "../test-support/num-runs.js";
import { afterExample, fillUnanswered, startState } from "./page-state.js";
import { loadSamples, parseExampleEvidence } from "./samples.js";

// Example tests for the Moonlight Bakery example (new-flow spec, Requirements 6.3, 8.5, 9.7, 10.2, 10.4, 10.5).

function repoFile(path: string): URL {
  return new URL(`../../${path}`, import.meta.url);
}

function readRepoText(path: string): string {
  return readFileSync(repoFile(path), "utf8");
}

/** The example answers, written out from the requirements glossary. */
const EXAMPLE_ANSWERS: Answers = {
  Q1: "Yes",
  Q2: "Yes",
  Q3: "Not sure",
  Q4: "Yes",
  Q5: "Not sure",
  Q6: "Not sure",
};

/** The example hints, written out from the requirements glossary. */
const EXAMPLE_HINTS: Readonly<Record<QuestionId, readonly string[]>> = {
  Q1: ["Found a password check in server.js."],
  Q2: ["Found a phone number field in server.js."],
  Q3: ["Nothing found in the code. Answer No only if you are sure."],
  Q4: ["Found a call to api.sendgrid.com in server.js."],
  Q5: ["Nothing found in the code. Answer No only if you are sure."],
  Q6: ["True Name cannot tell this from the code. Please answer it yourself."],
};

describe("loadSamples: the example files", () => {
  it("10.3, 10.5: does not throw", () => {
    expect(() => loadSamples()).not.toThrow();
  });

  it("10.5: the example review has 15 comments and the after-fix review has 20", () => {
    const { comments, afterFix } = loadSamples();
    expect(comments).toHaveLength(15);
    expect(afterFix).toHaveLength(20);
  });

  it("10.2: the answers equal samples/bakery-answers.json read as plain JSON, and the example answers", () => {
    const { answers } = loadSamples();
    expect(answers).toEqual(JSON.parse(readRepoText("samples/bakery-answers.json")));
    expect(answers).toEqual(EXAMPLE_ANSWERS);
  });
});

describe("example hints", () => {
  it("6.3, 10.2: describeHints of the example evidence equals the example hint table", () => {
    const { evidence } = loadSamples();
    expect(describeHints({ evidence })).toEqual(EXAMPLE_HINTS);
  });

  it("10.2: samples/bakery-evidence.json holds no hint text", () => {
    const text = readRepoText("samples/bakery-evidence.json");
    for (const words of ["Found", "Nothing found", "cannot tell"]) {
      expect(text).not.toContain(words);
    }
  });

  it("10.2, 10.6: the scanner gives the same evidence and answers for a server.js like the bakery app's", () => {
    const serverJs = [
      'const http = require("http");',
      "function askForPassword(res) {",
      '  res.writeHead(401, { "WWW-Authenticate": \'Basic realm="admin"\' });',
      "  res.end();",
      "}",
      "const orderForm = `",
      '  <form method="post" action="/order">',
      '    <input type="tel" name="phone">',
      "  </form>`;",
      "async function sendMail(body) {",
      '  return fetch("https://api.sendgrid.com/v3/mail/send", { method: "POST", body });',
      "}",
      "http.createServer(() => {}).listen(3000);",
      "",
    ].join("\n");
    const scan = scanFolder("moonlight-bakery", [{ path: "server.js", size: serverJs.length, text: serverJs }]);
    const { evidence, answers } = loadSamples();
    for (const question of ["Q1", "Q2", "Q3", "Q4", "Q5"] as const) {
      expect(scan.evidence[question]).toEqual(evidence[question]);
    }
    expect(scan.answers).toEqual(answers);
  });
});

describe("what the example button shows (18.3, 18.10, 19.3)", () => {
  it("the page opens with no review and no answers, so no card at any level", () => {
    const opened = startState();
    const groups = buildCardGroups(opened.comments, fillUnanswered({}));
    expect(groups.map((group) => group.cards.length)).toEqual([0, 0, 0]);
  });

  it("the example button shows 15 comments: 4 at Banish now, 8 at Banish soon, 3 at Leave it be", () => {
    const { comments, answers } = loadSamples();
    const shown = afterExample(startState(), comments);
    // The page passes the example answers through fillUnanswered; they answer every question, so nothing changes.
    const filled = fillUnanswered(answers);
    expect(filled).toEqual(answers);
    const groups = buildCardGroups(shown.comments, filled);
    expect(shown.comments).toHaveLength(15);
    expect(groups.map((group) => group.cards.length)).toEqual([4, 8, 3]);
  });
});

describe("the example review with the example answers", () => {
  it("8.5: 4 at Banish now (3 Nurarihyon, 1 Amanojaku), 8 at Banish soon, 3 at Leave it be", () => {
    const { comments, answers } = loadSamples();
    const groups = buildCardGroups(comments, answers);
    expect(groups.map((group) => group.cards.length)).toEqual([4, 8, 3]);
    const banishNow = groups[0]?.cards.map((card) => card.comment.category) ?? [];
    expect(banishNow.filter((category) => category === "vulnerability")).toHaveLength(3);
    expect(banishNow.filter((category) => category === "logic-bug")).toHaveLength(1);
    expect(YOKAI.vulnerability.name).toBe("Nurarihyon");
    expect(YOKAI["logic-bug"].name).toBe("Amanojaku");
  });

  it("9.7: the sample re-check gives Nurarihyon 3 → 0 BANISHED and Amanojaku 1 → 1 STILL HERE", () => {
    const { comments, answers, afterFix } = loadSamples();
    const comparison = compareBanishNow(comments, afterFix, answers);
    expect(comparison.tiles).toEqual([
      { category: "vulnerability", before: 3, after: 0, stamp: "banished" },
      { category: "logic-bug", before: 1, after: 1, stamp: "still-here" },
    ]);
    expect(describeRecheckSummary(comparison)).toBe("3 of 4 banished. 1 still needs banishing.");
  });
});

describe("bundled files", () => {
  it("10.4: samples.ts imports exactly the four bakery files", () => {
    const source = readRepoText("src/demo/samples.ts");
    const imported = [...source.matchAll(/from\s+"\.\.\/\.\.\/samples\/([^"?]+)(?:\?raw)?"/g)].map((m) => m[1]);
    expect(imported.sort()).toEqual([
      "bakery-answers.json",
      "bakery-evidence.json",
      "bakery-review-1.json",
      "bakery-review-2.json",
    ]);
    for (const name of ["review.json", "answers.json", "review-after.json"]) {
      expect(source).not.toContain(`samples/${name}`);
    }
  });

  it("10.4: samples/review.json and samples/answers.json stay; samples/review-after.json is gone", () => {
    expect(existsSync(repoFile("samples/review.json"))).toBe(true);
    expect(existsSync(repoFile("samples/answers.json"))).toBe(true);
    expect(existsSync(repoFile("samples/review-after.json"))).toBe(false);
  });
});

// Feature: new-flow, Property 8: Example evidence round trip and rejection
// **Validates: Requirements 10.2, 10.5**
describe("parseExampleEvidence (property 8)", () => {
  /** The evidence kinds, written out here so the test does not rely on the list in samples.ts. */
  const KINDS: readonly EvidenceKind[] = [
    "email-field",
    "phone-field",
    "address-field",
    "password",
    "deploy",
    "library",
    "external-call",
  ];
  const FILE_QUESTIONS = ["Q1", "Q2", "Q3", "Q4", "Q5"] as const;
  type FileQuestion = (typeof FILE_QUESTIONS)[number];
  interface RawItem {
    kind: unknown;
    name: unknown;
    file: unknown;
  }
  type RawRecord = Record<string, unknown>;

  const itemArb: fc.Arbitrary<RawItem> = fc.record({
    kind: fc.constantFrom(...KINDS),
    name: fc.string(),
    file: fc.string(),
  });
  const recordArb: fc.Arbitrary<Record<FileQuestion, RawItem[]>> = fc.record({
    Q1: fc.array(itemArb, { maxLength: 4 }),
    Q2: fc.array(itemArb, { maxLength: 4 }),
    Q3: fc.array(itemArb, { maxLength: 4 }),
    Q4: fc.array(itemArb, { maxLength: 4 }),
    Q5: fc.array(itemArb, { maxLength: 4 }),
  });
  const questionArb = fc.constantFrom(...FILE_QUESTIONS);
  const notTextArb: fc.Arbitrary<unknown> = fc.oneof(
    fc.integer(),
    fc.boolean(),
    fc.constant(null),
    fc.array(fc.string(), { maxLength: 2 }),
    fc.dictionary(fc.string(), fc.string(), { maxKeys: 2 }),
  );

  /** Sets an own, enumerable key, also for names such as "__proto__". */
  function setKey(target: RawRecord, key: string, value: unknown): void {
    Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
  }

  /** One change that breaks the shape, applied to a copy of the record, giving the text to read. */
  type Break = (record: Record<FileQuestion, RawItem[]>) => string;
  const copyOf = (record: Record<FileQuestion, RawItem[]>): RawRecord =>
    JSON.parse(JSON.stringify(record)) as RawRecord;

  const breakArb: fc.Arbitrary<{ label: string; apply: Break }> = fc.oneof(
    questionArb.map((question) => ({
      label: `missing ${question}`,
      apply: (record: Record<FileQuestion, RawItem[]>) => {
        const copy = copyOf(record);
        delete copy[question];
        return JSON.stringify(copy);
      },
    })),
    fc
      .tuple(
        fc.string().filter((key) => !(FILE_QUESTIONS as readonly string[]).includes(key)),
        fc.array(itemArb, { maxLength: 2 }),
      )
      .map(([key, value]) => ({
        label: `extra key ${JSON.stringify(key)}`,
        apply: (record: Record<FileQuestion, RawItem[]>) => {
          const copy = copyOf(record);
          setKey(copy, key, value);
          return JSON.stringify(copy);
        },
      })),
    fc.array(itemArb, { maxLength: 2 }).map((value) => ({
      label: "Q6 present",
      apply: (record: Record<FileQuestion, RawItem[]>) => JSON.stringify({ ...copyOf(record), Q6: value }),
    })),
    fc
      .tuple(questionArb, fc.string().filter((kind) => !(KINDS as readonly string[]).includes(kind)), fc.nat())
      .map(([question, kind, at]) => ({
        label: `unknown kind ${JSON.stringify(kind)} in ${question}`,
        apply: (record: Record<FileQuestion, RawItem[]>) => {
          const copy = copyOf(record);
          const list = copy[question] as RawItem[];
          list.splice(at % (list.length + 1), 0, { kind, name: "", file: "server.js" });
          return JSON.stringify(copy);
        },
      })),
    fc
      .tuple(questionArb, fc.constantFrom("kind", "name", "file"), notTextArb, itemArb, fc.nat())
      .map(([question, field, value, item, at]) => ({
        label: `non-text ${field} in ${question}`,
        apply: (record: Record<FileQuestion, RawItem[]>) => {
          const copy = copyOf(record);
          const list = copy[question] as RawItem[];
          list.splice(at % (list.length + 1), 0, { ...item, [field]: value });
          return JSON.stringify(copy);
        },
      })),
    fc
      .tuple(
        questionArb,
        fc.oneof(
          fc.integer(),
          fc.boolean(),
          fc.constant(null),
          fc.string(),
          fc.dictionary(fc.string(), fc.string(), { maxKeys: 2 }),
        ),
      )
      .map(([question, value]) => ({
        label: `${question} is not a list`,
        apply: (record: Record<FileQuestion, RawItem[]>) => {
          const copy = copyOf(record);
          copy[question] = value;
          return JSON.stringify(copy);
        },
      })),
    fc.nat().map((cut) => ({
      label: "not JSON (cut short)",
      apply: (record: Record<FileQuestion, RawItem[]>) => {
        const text = JSON.stringify(record);
        return text.slice(0, cut % text.length);
      },
    })),
  );

  it("gives the same items with their question, and an empty Q6", () => {
    fc.assert(
      fc.property(recordArb, (record) => {
        const parsed = parseExampleEvidence(JSON.stringify(record));
        expect(parsed).not.toBeNull();
        for (const question of FILE_QUESTIONS) {
          expect(parsed?.[question]).toEqual(
            record[question].map((item) => ({ question, kind: item.kind, name: item.name, file: item.file })),
          );
        }
        expect(parsed?.Q6).toEqual([]);
        expect(Object.keys(parsed ?? {}).sort()).toEqual(["Q1", "Q2", "Q3", "Q4", "Q5", "Q6"]);
        expect(Object.isFrozen(parsed)).toBe(true);
      }),
      pbtParams(),
    );
  });

  it("gives null when one change breaks the shape", () => {
    fc.assert(
      fc.property(recordArb, breakArb, (record, broken) => {
        const text = broken.apply(record);
        expect(parseExampleEvidence(text), broken.label).toBeNull();
      }),
      pbtParams(),
    );
  });
});
