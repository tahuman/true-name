import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CATEGORIES, SEVERITIES, type ReviewComment } from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import { checkParsedComments, parseComments } from "./comments.js";
import type { CommentField, LoadProblem } from "./problems.js";
import type { LoadResult } from "./result.js";

const BOM = "\uFEFF";
const FIELDS: readonly CommentField[] = ["id", "title", "detail", "file", "severity", "category"];

function commentsOf(result: LoadResult<ReviewComment[]>): ReviewComment[] {
  if (!result.ok) {
    throw new Error(`Expected comments, got problems: ${JSON.stringify(result.problems)}`);
  }
  return result.value;
}

function problemsOf(result: LoadResult<ReviewComment[]>): readonly LoadProblem[] {
  if (result.ok) {
    throw new Error(`Expected problems, got comments: ${JSON.stringify(result.value)}`);
  }
  return result.problems;
}

function sample(n: number): ReviewComment {
  return {
    id: `R-00${n}`,
    title: `Title ${n}`,
    detail: `Detail ${n}`,
    file: `src/file${n}.ts`,
    severity: "high",
    category: "logic-bug",
  };
}

/** A comment as a plain object, so tests can remove or replace fields freely. */
function raw(n: number, changes: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...sample(n), ...changes };
}

function without(item: Record<string, unknown>, field: string): Record<string, unknown> {
  const copy = { ...item };
  delete copy[field];
  return copy;
}

// ---------------------------------------------------------------------------
// Requirement 1: Load the review file
// ---------------------------------------------------------------------------

describe("parseComments: Requirement 1", () => {
  it("1.1 returns every comment of a valid list, in the same order", () => {
    const list = [sample(1), sample(2), sample(3)];
    expect(parseComments(JSON.stringify(list))).toEqual({ ok: true, value: list });
  });

  it("1.2 returns an empty list without any problem for an empty array", () => {
    expect(parseComments("[]")).toEqual({ ok: true, value: [] });
  });

  it("1.2 returns an empty list for an empty array with spaces inside", () => {
    expect(parseComments("[ \n ]")).toEqual({ ok: true, value: [] });
  });

  it("1.3 ignores extra fields and drops them from the output", () => {
    const text = JSON.stringify([raw(1, { line: 12, tags: ["a"], Severity: "low", note: null })]);
    const comments = commentsOf(parseComments(text));
    expect(comments).toEqual([sample(1)]);
    expect(Object.keys(comments[0] ?? {}).sort()).toEqual([...FIELDS].sort());
  });

  it("1.4 accepts two comments with the same id", () => {
    const first = sample(1);
    const second = { ...sample(2), id: first.id };
    expect(parseComments(JSON.stringify([first, second]))).toEqual({ ok: true, value: [first, second] });
  });

  it("1.4 accepts two identical comments", () => {
    const list = [sample(1), sample(1)];
    expect(parseComments(JSON.stringify(list))).toEqual({ ok: true, value: list });
  });

  it("1.5 reports one comments-not-json problem for text that is not JSON", () => {
    const text = JSON.stringify([sample(1), sample(2)]).slice(0, -10);
    expect(parseComments(text)).toEqual({ ok: false, problems: [{ kind: "comments-not-json" }] });
  });

  it("1.5 reports comments-not-json for an empty file", () => {
    expect(parseComments("")).toEqual({ ok: false, problems: [{ kind: "comments-not-json" }] });
    expect(parseComments(" \r\n ")).toEqual({ ok: false, problems: [{ kind: "comments-not-json" }] });
  });

  it.each([
    ["an object", JSON.stringify(sample(1))],
    ["a text", '"hello"'],
    ["a number", "42"],
    ["null", "null"],
    ["true", "true"],
  ])("1.6 reports one comments-not-list problem when the file holds %s", (_name, text) => {
    expect(parseComments(text)).toEqual({ ok: false, problems: [{ kind: "comments-not-list" }] });
  });
});

// ---------------------------------------------------------------------------
// Requirement 2: Check each review comment
// ---------------------------------------------------------------------------

describe("parseComments: Requirement 2", () => {
  it.each([
    ["null", null],
    ["a number", 7],
    ["a text", "R-002"],
    ["true", true],
    ["a list", [sample(2)]],
  ])("2.1 reports comment-not-object when an item is %s", (_name, item) => {
    const text = JSON.stringify([sample(1), item, sample(3)]);
    expect(problemsOf(parseComments(text))).toEqual([
      { kind: "comment-not-object", comment: { position: 2 } },
    ]);
  });

  it.each(FIELDS.filter((f) => f !== "id"))("2.2 reports field-missing naming %s", (field) => {
    const text = JSON.stringify([without(raw(1), field)]);
    expect(problemsOf(parseComments(text))).toEqual([
      { kind: "field-missing", comment: { position: 1, id: "R-001" }, field },
    ]);
  });

  it("2.2 reports field-missing naming id, without an id in the reference", () => {
    const text = JSON.stringify([without(raw(1), "id")]);
    expect(problemsOf(parseComments(text))).toEqual([
      { kind: "field-missing", comment: { position: 1 }, field: "id" },
    ]);
  });

  it("2.2 reports one field-missing problem per missing field for an empty object", () => {
    expect(problemsOf(parseComments("[{}]"))).toEqual(
      FIELDS.map((field) => ({ kind: "field-missing", comment: { position: 1 }, field })),
    );
  });

  it.each(
    FIELDS.filter((f) => f !== "id").flatMap((field) =>
      [12, null, true, ["text"], { a: "text" }].map((value) => [field, value] as const),
    ),
  )("2.3 reports field-not-text naming %s when it is %j", (field, value) => {
    const text = JSON.stringify([raw(1, { [field]: value })]);
    expect(problemsOf(parseComments(text))).toEqual([
      { kind: "field-not-text", comment: { position: 1, id: "R-001" }, field },
    ]);
  });

  it.each([
    ["true", true],
    ["false", false],
    ["null", null],
    ["a list", [1]],
    ["an object", { a: 1 }],
  ])("2.3 reports field-not-text naming id, without an id in the reference, when it is %s", (_name, id) => {
    const text = JSON.stringify([raw(1, { id })]);
    expect(problemsOf(parseComments(text))).toEqual([
      { kind: "field-not-text", comment: { position: 1 }, field: "id" },
    ]);
  });

  it.each(
    FIELDS.filter((f) => f !== "id").flatMap((field) =>
      ["", "   ", " \t\n "].map((value) => [field, value] as const),
    ),
  )("2.4 reports field-empty naming %s when it is %j", (field, value) => {
    const text = JSON.stringify([raw(1, { [field]: value })]);
    expect(problemsOf(parseComments(text))).toEqual([
      { kind: "field-empty", comment: { position: 1, id: "R-001" }, field },
    ]);
  });

  it("2.4 reports field-empty naming id, without an id in the reference", () => {
    const text = JSON.stringify([raw(1, { id: "  " })]);
    expect(problemsOf(parseComments(text))).toEqual([
      { kind: "field-empty", comment: { position: 1 }, field: "id" },
    ]);
  });

  it.each(["urgent", "HIGHEST", "critical", "mid"])(
    "2.5 reports severity-invalid with the value %j as written",
    (value) => {
      const text = JSON.stringify([raw(1, { severity: value })]);
      expect(problemsOf(parseComments(text))).toEqual([
        { kind: "severity-invalid", comment: { position: 1, id: "R-001" }, value },
      ]);
    },
  );

  it.each(["security", "Logic Bug", "BUG", "timeout"])(
    "2.6 reports category-invalid with the value %j as written",
    (value) => {
      const text = JSON.stringify([raw(1, { category: value })]);
      expect(problemsOf(parseComments(text))).toEqual([
        { kind: "category-invalid", comment: { position: 1, id: "R-001" }, value },
      ]);
    },
  );

  it("2.7 reports the problems of several bad comments together, in item order, and returns no comments", () => {
    const text = JSON.stringify([
      raw(1),
      null,
      without(raw(3), "severity"),
      raw(4),
      raw(5, { category: "Security" }),
    ]);
    const result = parseComments(text);
    expect(result.ok).toBe(false);
    expect("value" in result).toBe(false);
    expect(problemsOf(result)).toEqual([
      { kind: "comment-not-object", comment: { position: 2 } },
      { kind: "field-missing", comment: { position: 3, id: "R-003" }, field: "severity" },
      { kind: "category-invalid", comment: { position: 5, id: "R-005" }, value: "Security" },
    ]);
  });

  it("2.7 reports one problem per bad field of one comment, in field order", () => {
    // Keys are written in a different order from the field order on purpose.
    const text =
      '[{"category": "logic_bug", "severity": "urgent", "file": "src/a.ts", "detail": "   ", "id": true}]';
    expect(problemsOf(parseComments(text))).toEqual([
      { kind: "field-not-text", comment: { position: 1 }, field: "id" },
      { kind: "field-missing", comment: { position: 1 }, field: "title" },
      { kind: "field-empty", comment: { position: 1 }, field: "detail" },
      { kind: "severity-invalid", comment: { position: 1 }, value: "urgent" },
      { kind: "category-invalid", comment: { position: 1 }, value: "logic_bug" },
    ]);
  });

  it("2.8 identifies a comment by its position counting from 1 and by its id", () => {
    const text = JSON.stringify([raw(1), raw(2), raw(3, { id: "X-9", severity: "none" })]);
    expect(problemsOf(parseComments(text))).toEqual([
      { kind: "severity-invalid", comment: { position: 3, id: "X-9" }, value: "none" },
    ]);
  });

  it("2.8 keeps the id in the reference as written, with its spaces", () => {
    const text = JSON.stringify([raw(1, { id: " R-001 ", severity: "none" })]);
    expect(problemsOf(parseComments(text))).toEqual([
      { kind: "severity-invalid", comment: { position: 1, id: " R-001 " }, value: "none" },
    ]);
  });

  it("2.8 leaves out the id when the comment has no usable id", () => {
    const text = JSON.stringify([
      without(raw(1, { severity: "none" }), "id"),
      raw(2, { id: "", severity: "none" }),
      raw(3, { id: true, severity: "none" }),
    ]);
    expect(problemsOf(parseComments(text))).toEqual([
      { kind: "field-missing", comment: { position: 1 }, field: "id" },
      { kind: "severity-invalid", comment: { position: 1 }, value: "none" },
      { kind: "field-empty", comment: { position: 2 }, field: "id" },
      { kind: "severity-invalid", comment: { position: 2 }, value: "none" },
      { kind: "field-not-text", comment: { position: 3 }, field: "id" },
      { kind: "severity-invalid", comment: { position: 3 }, value: "none" },
    ]);
  });
});

// ---------------------------------------------------------------------------
// Requirement 4: Fix small slips automatically (review file)
// ---------------------------------------------------------------------------

describe("parseComments: Requirement 4", () => {
  const list = [sample(1), sample(2)];
  const json = JSON.stringify(list, null, 2);

  it("4.1 accepts a file that starts with a byte order mark", () => {
    expect(parseComments(`${BOM}${json}`)).toEqual({ ok: true, value: list });
  });

  it("4.2 accepts spaces, tabs and line breaks around the whole text", () => {
    expect(parseComments(` \t\r\n${json}\n\t `)).toEqual({ ok: true, value: list });
  });

  it("4.3 to 4.5 accepts a ```json fence with \\r\\n line breaks", () => {
    const text = `\`\`\`json\r\n${json.replaceAll("\n", "\r\n")}\r\n\`\`\`\r\n`;
    expect(parseComments(text)).toEqual({ ok: true, value: list });
  });

  it("4.3 accepts an opening fence without a closing fence", () => {
    expect(parseComments(`\`\`\`json\n${json}`)).toEqual({ ok: true, value: list });
  });

  it("4.4 accepts a closing fence without an opening fence", () => {
    expect(parseComments(`${json}\n\`\`\``)).toEqual({ ok: true, value: list });
  });

  it("4.6 does not remove a second pair of fences", () => {
    const text = `\`\`\`\n\`\`\`json\n${json}\n\`\`\`\n\`\`\``;
    expect(parseComments(text)).toEqual({ ok: false, problems: [{ kind: "comments-not-json" }] });
  });

  it.each([
    ["High", "high"],
    ["HIGH", "high"],
    ["MeDiUm", "medium"],
    ["LOW", "low"],
  ])("4.8 accepts severity %j and returns %j", (written, canonical) => {
    const text = JSON.stringify([raw(1, { severity: written })]);
    expect(commentsOf(parseComments(text))).toEqual([{ ...sample(1), severity: canonical }]);
  });

  it.each([
    ["LOGIC-BUG", "logic-bug"],
    ["Secret-Exposure", "secret-exposure"],
    ["HARMLESS", "harmless"],
    ["No-Timeout", "no-timeout"],
  ])("4.8 accepts category %j and returns %j", (written, canonical) => {
    const text = JSON.stringify([raw(1, { category: written })]);
    expect(commentsOf(parseComments(text))).toEqual([{ ...sample(1), category: canonical }]);
  });

  it.each([" high", "high ", "hi gh", "\thigh"])(
    "4.12 still reports severity %j as a problem",
    (value) => {
      const text = JSON.stringify([raw(1, { severity: value })]);
      expect(problemsOf(parseComments(text))).toEqual([
        { kind: "severity-invalid", comment: { position: 1, id: "R-001" }, value },
      ]);
    },
  );

  it.each(["logic_bug", "LOGIC_BUG", " logic-bug", "logicbug"])(
    "4.12 still reports category %j as a problem",
    (value) => {
      const text = JSON.stringify([raw(1, { category: value })]);
      expect(problemsOf(parseComments(text))).toEqual([
        { kind: "category-invalid", comment: { position: 1, id: "R-001" }, value },
      ]);
    },
  );

  it("4.12 reports comments-not-json for words before the list", () => {
    expect(parseComments(`Here are the problems:\n${json}`)).toEqual({
      ok: false,
      problems: [{ kind: "comments-not-json" }],
    });
  });

  it("4.12 reports comments-not-json for words before a fenced list", () => {
    expect(parseComments(`Here are the problems:\n\`\`\`json\n${json}\n\`\`\``)).toEqual({
      ok: false,
      problems: [{ kind: "comments-not-json" }],
    });
  });

  it("4.12 reports comments-not-json for words after the list", () => {
    expect(parseComments(`${json}\nLet me know if you need more.`)).toEqual({
      ok: false,
      problems: [{ kind: "comments-not-json" }],
    });
  });

  it("4.13 keeps id, title, detail and file exactly as written, with their spaces and capital letters", () => {
    const comment: ReviewComment = {
      id: "  r-001 ",
      title: " API Key  is written\tdirectly ",
      detail: "Line one\nLine two  ",
      file: " SRC/Api.TS ",
      severity: "high",
      category: "secret-exposure",
    };
    expect(commentsOf(parseComments(JSON.stringify([comment])))).toEqual([comment]);
  });
});

// ---------------------------------------------------------------------------
// Property tests
// ---------------------------------------------------------------------------

const whiteSpace = fc.stringOf(fc.constantFrom(" ", "\t", "\n", "\r\n"), { maxLength: 3 });

/** Text that is not blank, sometimes with spaces around it and mixed capital letters. */
const textField = fc
  .tuple(
    whiteSpace,
    fc.oneof(fc.string({ minLength: 1 }), fc.string({ unit: "binary", minLength: 1 })),
    whiteSpace,
  )
  .map(([before, core, after]) => before + core + after)
  .filter((s) => s.trim() !== "");

/** Ids from a small pool, so that arrays often hold the same id more than once. */
const idField = fc.oneof(fc.constantFrom("R-001", "R-002", " R-001 ", "r-001"), textField);

const validComment: fc.Arbitrary<ReviewComment> = fc.record({
  id: idField,
  title: textField,
  detail: textField,
  file: textField,
  severity: fc.constantFrom(...SEVERITIES),
  category: fc.constantFrom(...CATEGORIES),
});

/** Arrays of valid comments, including the empty array and exact copies of earlier comments. */
const validComments: fc.Arbitrary<ReviewComment[]> = fc
  .tuple(fc.array(validComment, { maxLength: 8 }), fc.array(fc.nat(), { maxLength: 4 }))
  .map(([list, copies]) =>
    list.length === 0 ? list : [...list, ...copies.map((n) => list[n % list.length] as ReviewComment)],
  );

const extraKey = fc
  .oneof(
    fc.string(),
    fc.constantFrom("__proto__", "toString", "constructor", "hasOwnProperty", "Severity", "ID", "line"),
  )
  .filter((k) => !(FIELDS as readonly string[]).includes(k));

const extraEntries = fc.array(fc.tuple(extraKey, fc.jsonValue()), { maxLength: 4 });

/** Changes the capital letters of a text at random. */
function recase(s: string): fc.Arbitrary<string> {
  return fc
    .array(fc.boolean(), { minLength: s.length, maxLength: s.length })
    .map((upper) => [...s].map((ch, i) => (upper[i] ? ch.toUpperCase() : ch.toLowerCase())).join(""));
}

/** Text whose lower-case form is not one of the allowed values, and that is not blank. */
function notAllowed(allowed: readonly string[]): fc.Arbitrary<string> {
  const lower = allowed.map((a) => a.toLowerCase());
  const nearMisses = allowed.flatMap((a) => [
    ` ${a}`,
    `${a} `,
    a.replaceAll("-", "_"),
    a.replaceAll("-", ""),
    `${a}\n`,
    a.slice(1),
  ]);
  return fc
    .oneof(fc.constantFrom(...nearMisses), fc.string({ minLength: 1 }), fc.string({ unit: "binary", minLength: 1 }))
    .filter((s) => s.trim() !== "" && !lower.includes(s.toLowerCase()));
}

/** Any text for the property tests: JSON, near-valid lists and random strings. */
const anyText = fc.oneof(
  validComments.map((list) => JSON.stringify(list)),
  validComments.map((list) => JSON.stringify(list, null, 2)),
  fc.json(),
  fc.jsonValue().map((v) => JSON.stringify(v)),
  fc.string(),
  fc.string({ unit: "binary" }),
  validComments.chain((list) => {
    const text = JSON.stringify(list);
    return fc.nat(text.length).map((n) => text.slice(0, n));
  }),
);

function hasNoOuterBacktick(t: string): boolean {
  const trimmed = t.trim();
  return !trimmed.startsWith("`") && !trimmed.endsWith("`");
}

const wrapParts = fc.record({
  bom: fc.boolean(),
  before: whiteSpace,
  openFence: fc.integer({ min: 3, max: 6 }).map((n) => "`".repeat(n)),
  language: fc.constantFrom("", "json", "JSON", "javascript"),
  openBreak: fc.constantFrom("\n", "\r\n"),
  closeBreak: fc.constantFrom("\n", "\r\n"),
  closeFence: fc.integer({ min: 3, max: 6 }).map((n) => "`".repeat(n)),
  after: whiteSpace,
});

type WrapParts = typeof wrapParts extends fc.Arbitrary<infer P> ? P : never;

function wrap(t: string, p: WrapParts): string {
  return (
    (p.bom ? BOM : "") + p.before + p.openFence + p.language + p.openBreak +
    t + p.closeBreak + p.closeFence + p.after
  );
}

describe("parseComments: properties", () => {
  it("1. Valid comments load unchanged", () => {
    fc.assert(
      fc.property(validComments, (list) => {
        expect(parseComments(JSON.stringify(list))).toEqual({ ok: true, value: list });
      }),
      pbtParams(),
    );
  });

  it("2. Extra fields do not matter", () => {
    const withExtras = validComments.chain((list) =>
      fc
        .array(extraEntries, { minLength: list.length, maxLength: list.length })
        .map((extras) => ({
          list,
          items: list.map((c, i) => Object.fromEntries([...(extras[i] ?? []), ...Object.entries(c)])),
        })),
    );
    fc.assert(
      fc.property(withExtras, ({ list, items }) => {
        expect(parseComments(JSON.stringify(items))).toEqual({ ok: true, value: list });
      }),
      pbtParams(),
    );
  });

  it("4. Wrapping does not matter", () => {
    fc.assert(
      fc.property(anyText.filter(hasNoOuterBacktick), wrapParts, (t, parts) => {
        expect(parseComments(wrap(t, parts))).toEqual(parseComments(t));
      }),
      pbtParams(),
    );
  });

  it("5. Capital letters do not matter", () => {
    const recased = validComments.chain((list) =>
      fc
        .tuple(...list.map((c) => fc.tuple(recase(c.severity), recase(c.category))))
        .map((cases) => ({
          list,
          items: list.map((c, i) => {
            const [severity, category] = cases[i] ?? [c.severity, c.category];
            return { ...c, severity, category };
          }),
        })),
    );
    fc.assert(
      fc.property(recased, ({ list, items }) => {
        expect(parseComments(JSON.stringify(items))).toEqual(parseComments(JSON.stringify(list)));
        expect(parseComments(JSON.stringify(items))).toEqual({ ok: true, value: list });
      }),
      pbtParams(),
    );
  });

  it("6. Unknown values are still caught", () => {
    const broken = validComments
      .filter((list) => list.length > 0)
      .chain((list) =>
        fc.record({
          list: fc.constant(list),
          index: fc.nat(list.length - 1),
          field: fc.constantFrom("severity" as const, "category" as const),
          severity: notAllowed(SEVERITIES),
          category: notAllowed(CATEGORIES),
        }),
      );
    fc.assert(
      fc.property(broken, ({ list, index, field, severity, category }) => {
        const value = field === "severity" ? severity : category;
        const items = list.map((c, i) => (i === index ? { ...c, [field]: value } : c));
        const target = list[index] as ReviewComment;
        expect(parseComments(JSON.stringify(items))).toEqual({
          ok: false,
          problems: [
            {
              kind: field === "severity" ? "severity-invalid" : "category-invalid",
              comment: { position: index + 1, id: target.id },
              value,
            },
          ],
        });
      }),
      pbtParams(),
    );
  });

  it("8. Text fields are never changed", () => {
    fc.assert(
      fc.property(validComments, (list) => {
        const comments = commentsOf(parseComments(JSON.stringify(list)));
        const pick = (c: ReviewComment) => [c.id, c.title, c.detail, c.file];
        expect(comments.map(pick)).toStrictEqual(list.map(pick));
      }),
      pbtParams(),
    );
  });

  it("9. Never crashes", () => {
    fc.assert(
      fc.property(fc.oneof(anyText, anyText.chain((t) => wrapParts.map((p) => wrap(t, p)))), (t) => {
        const result = parseComments(t);
        if (result.ok) {
          expect(Array.isArray(result.value)).toBe(true);
        } else {
          expect(result.problems.length).toBeGreaterThan(0);
        }
      }),
      pbtParams(),
    );
  });
});

// ---------------------------------------------------------------------------
// Numeric ids and lists wrapped in an object (slips AIs often make)
// ---------------------------------------------------------------------------

/** Any integer: small ones and ones up to the largest exact integer. */
const anyInteger = fc.oneof(fc.integer(), fc.maxSafeInteger());

describe("parseComments: numeric ids", () => {
  it("property: an integer id becomes its text form", () => {
    fc.assert(
      fc.property(fc.array(anyInteger, { minLength: 1, maxLength: 6 }), (ids) => {
        const items = ids.map((id, i) => raw(i + 1, { id }));
        expect(parseComments(JSON.stringify(items))).toEqual({
          ok: true,
          value: ids.map((id, i) => ({ ...sample(i + 1), id: String(id) })),
        });
      }),
      pbtParams(),
    );
  });

  it("property: a numeric id and the same id as text are the same id", () => {
    fc.assert(
      fc.property(anyInteger, fc.boolean(), (n, numberFirst) => {
        const asNumber = raw(1, { id: n });
        const asText = raw(2, { id: String(n) });
        const items = numberFirst ? [asNumber, asText] : [asText, asNumber];
        const ids = commentsOf(parseComments(JSON.stringify(items))).map((c) => c.id);
        expect(ids).toEqual([String(n), String(n)]);
        expect(new Set(ids).size).toBe(1);
      }),
      pbtParams(),
    );
  });

  it("property: a numeric id is used in problem messages", () => {
    fc.assert(
      fc.property(anyInteger, (n) => {
        const text = JSON.stringify([raw(1, { id: n, severity: "none" })]);
        expect(problemsOf(parseComments(text))).toEqual([
          { kind: "severity-invalid", comment: { position: 1, id: String(n) }, value: "none" },
        ]);
      }),
      pbtParams(),
    );
  });

  it.each([
    ["1.5", "1.5"],
    ["-3", "-3"],
    ["0", "0"],
    ["-0", "0"],
    ["1e3", "1000"],
  ])("accepts the numeric id %s as %j", (written, expected) => {
    const text = JSON.stringify([raw(1)]).replace('"R-001"', written);
    expect(commentsOf(parseComments(text))).toEqual([{ ...sample(1), id: expected }]);
  });

  it.each([
    ["Infinity (1e999)", "1e999"],
    ["-Infinity (-1e999)", "-1e999"],
    ["true", "true"],
  ])("still reports field-not-text for the id %s written in the file", (_name, written) => {
    const text = JSON.stringify([raw(1)]).replace('"R-001"', written);
    expect(problemsOf(parseComments(text))).toEqual([
      { kind: "field-not-text", comment: { position: 1 }, field: "id" },
    ]);
  });

  it.each([
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["-Infinity", Number.NEGATIVE_INFINITY],
    ["true", true],
    ["an object", { value: 1 }],
    ["a list", [1]],
  ])("still reports field-not-text for the id %s", (_name, id) => {
    expect(checkParsedComments([raw(1, { id })])).toEqual({
      ok: false,
      problems: [{ kind: "field-not-text", comment: { position: 1 }, field: "id" }],
    });
  });

  it("does not turn other numeric fields into text", () => {
    const text = JSON.stringify([raw(1, { id: 1, title: 2 })]);
    expect(problemsOf(parseComments(text))).toEqual([
      { kind: "field-not-text", comment: { position: 1, id: "1" }, field: "title" },
    ]);
  });
});

describe("parseComments: list wrapped in an object", () => {
  const list = [sample(1), sample(2)];

  it.each(["comments", "issues", "Problems", ""])("accepts the list inside { %j: [...] }", (key) => {
    expect(parseComments(JSON.stringify({ [key]: list }))).toEqual({ ok: true, value: list });
  });

  it("accepts an empty wrapped list", () => {
    expect(parseComments('{ "comments": [] }')).toEqual({ ok: true, value: [] });
  });

  it("accepts a wrapped list inside a ```json fence", () => {
    const text = `\`\`\`json\n${JSON.stringify({ comments: list }, null, 2)}\n\`\`\``;
    expect(parseComments(text)).toEqual({ ok: true, value: list });
  });

  it("checks the comments of a wrapped list like any other list", () => {
    const text = JSON.stringify({ comments: [raw(1), raw(2, { severity: "none" })] });
    expect(problemsOf(parseComments(text))).toEqual([
      { kind: "severity-invalid", comment: { position: 2, id: "R-002" }, value: "none" },
    ]);
  });

  it.each([
    ["no property", {}],
    ["two properties", { summary: "Two problems", comments: [sample(1)] }],
    ["one property that is not a list", { comments: sample(1) }],
    ["a list two levels deep", { review: { comments: [sample(1)] } }],
    ["one comment with a list field", { ...sample(1), tags: ["a"] }],
  ])("still reports comments-not-list for an object with %s", (_name, value) => {
    expect(parseComments(JSON.stringify(value))).toEqual({
      ok: false,
      problems: [{ kind: "comments-not-list" }],
    });
  });

  it("property: wrapping valid comments in one property does not matter", () => {
    fc.assert(
      fc.property(validComments, fc.string(), (comments, key) => {
        expect(parseComments(JSON.stringify({ [key]: comments }))).toEqual(
          parseComments(JSON.stringify(comments)),
        );
      }),
      pbtParams(),
    );
  });
});
