import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Text checks on the page files: what index.html and style.css say, not how the page runs.
const indexHtmlPath = fileURLToPath(new URL("../../index.html", import.meta.url));
const styleCssPath = fileURLToPath(new URL("./style.css", import.meta.url));

const html = readFileSync(indexHtmlPath, "utf8");
const css = readFileSync(styleCssPath, "utf8");

/** The opening tag of the element with this id, or undefined. */
function openingTag(id: string): string | undefined {
  return html.match(new RegExp(`<[a-z][a-z0-9-]*\\b[^>]*\\sid="${id}"[^>]*>`, "i"))?.[0];
}

/** The tag name of the element with this id, in lower case. */
function tagName(id: string): string | undefined {
  return openingTag(id)?.match(/^<([a-z][a-z0-9-]*)/i)?.[1]?.toLowerCase();
}

/** Where the element with this id starts in index.html; -1 when there is none. */
function positionOf(id: string): number {
  const tag = openingTag(id);
  return tag === undefined ? -1 : html.indexOf(tag);
}

/** Every id value in index.html, in document order. */
const allIds = [...html.matchAll(/\sid="([^"]*)"/g)].map((match) => match[1] ?? "");

/** Every heading h1 to h6 in index.html, in document order. */
const headings = [...html.matchAll(/<h([1-6])\b[^>]*>/gi)].map((match) => ({
  level: Number(match[1]),
  id: match[0].match(/\sid="([^"]*)"/)?.[1] ?? "",
}));

/** The contents of every block that starts with this text (for example "@media (max-width: 40rem)"). */
function blocksAfter(source: string, start: string): string[] {
  const blocks: string[] = [];
  let index = source.indexOf(start);
  while (index !== -1) {
    const open = source.indexOf("{", index);
    let depth = 0;
    let end = open;
    for (; end < source.length; end++) {
      if (source[end] === "{") depth++;
      if (source[end] === "}") depth--;
      if (depth === 0) break;
    }
    blocks.push(source.slice(open + 1, end));
    index = source.indexOf(start, end);
  }
  return blocks;
}

/** The declarations of every rule whose selector list is exactly `selector` (spaces and line breaks ignored). */
function ruleBodies(source: string, selector: string): string[] {
  const wanted = selector.replace(/\s+/g, " ").trim();
  return [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((match) => (match[1] ?? "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim() === wanted)
    .map((match) => match[2] ?? "");
}

describe("index.html: order of the parts (1.1)", () => {
  // From the top: title row, moods, introduction, nine yokai, Step 1 (example note, folder, awake yokai, request),
  // results, check again, footer.
  const order = ["moods", "intro", "nine", "howto", "example-note", "folder", "awake", "request", "results", "check-again"];

  it("has the title row with the page heading before every part", () => {
    const titleRow = html.indexOf('class="title-row"');
    expect(titleRow).toBeGreaterThan(-1);
    expect(html.indexOf("<h1")).toBeGreaterThan(titleRow);
    expect(html.indexOf("<h1")).toBeLessThan(positionOf("moods"));
  });

  it.each(order.slice(1).map((id, index) => [order[index]!, id] as const))("#%s comes before #%s", (first, second) => {
    expect(positionOf(first), first).toBeGreaterThan(-1);
    expect(positionOf(second), second).toBeGreaterThan(positionOf(first));
  });

  it("puts the footer after #check-again, with #disclaimer before #about", () => {
    const footer = html.indexOf("<footer");
    expect(footer).toBeGreaterThan(positionOf("check-again"));
    expect(positionOf("disclaimer")).toBeGreaterThan(footer);
    expect(positionOf("about")).toBeGreaterThan(positionOf("disclaimer"));
  });

  it("keeps #example-note, #folder, #awake and #request inside #howto, before #results", () => {
    for (const id of ["example-note", "folder", "awake", "request"]) {
      expect(positionOf(id), id).toBeGreaterThan(positionOf("howto"));
      expect(positionOf(id), id).toBeLessThan(positionOf("results"));
    }
  });

  it("puts the tagline and the story in #intro, not in the header", () => {
    const mainStart = html.indexOf("<main");
    expect(positionOf("tagline")).toBeGreaterThan(Math.max(mainStart, positionOf("intro")));
    expect(positionOf("story")).toBeGreaterThan(positionOf("tagline"));
    expect(positionOf("story")).toBeLessThan(positionOf("nine"));
  });

  it("has every id only once", () => {
    const repeated = allIds.filter((id, index) => allIds.indexOf(id) !== index);
    expect(repeated).toEqual([]);
  });
});

describe("index.html: removed parts (1.3)", () => {
  const removed = [
    "count-total",
    "summary",
    "hook",
    "lantern-row",
    "lanterns-caption",
    "steps",
    "questions-heading",
    "questions-note",
    "paste-next-hint",
  ];

  it.each(removed)("has no element with id %s", (id) => {
    expect(allIds).not.toContain(id);
  });

  it("has no step label", () => {
    expect(allIds.filter((id) => id.startsWith("step-label-"))).toEqual([]);
  });

  it("has no sample re-check button in the request part", () => {
    const request = html.slice(positionOf("request"), positionOf("results"));
    expect(request).not.toContain('id="recheck-sample-button"');
    expect(positionOf("recheck-sample-button")).toBeGreaterThan(positionOf("check-again"));
  });
});

describe("index.html: headings (13.1)", () => {
  it("has exactly one h1, the page heading", () => {
    const h1s = headings.filter((heading) => heading.level === 1);
    expect(h1s).toHaveLength(1);
    expect(html).toMatch(/<h1>True Name<\/h1>/);
  });

  it.each(["moods-heading", "nine-heading", "howto-heading", "results-heading", "recheck-heading", "about-heading"])(
    "#%s is an h2",
    (id) => {
      expect(tagName(id)).toBe("h2");
    },
  );

  it.each(["woke-heading", "group-1-heading", "group-2-heading", "group-3-heading"])("#%s is an h3", (id) => {
    expect(tagName(id)).toBe("h3");
  });

  it("skips no heading level", () => {
    let previous = 0;
    for (const heading of headings) {
      expect(heading.level, `#${heading.id} after h${previous}`).toBeLessThanOrEqual(previous + 1);
      previous = heading.level;
    }
  });

  it("lets the focus land on #results-heading", () => {
    expect(openingTag("results-heading")).toMatch(/\stabindex="-1"/);
  });
});

describe("index.html: answers part (6.1)", () => {
  it("is a details element with #answers-toggle as its summary, closed when the page opens", () => {
    const tag = openingTag("answers");
    expect(tagName("answers")).toBe("details");
    expect(tag).not.toMatch(/\sopen\b/);
    expect(tagName("answers-toggle")).toBe("summary");
    expect(positionOf("answers-toggle")).toBeGreaterThan(positionOf("answers"));
  });

  it("comes after the asleep line and holds the note and the questions", () => {
    expect(positionOf("answers")).toBeGreaterThan(positionOf("asleep-line"));
    const inside = html.slice(positionOf("answers"), html.indexOf("</details>", positionOf("answers")));
    expect(inside).toContain('id="answers-note"');
    expect(inside).toContain('id="question-list"');
  });
});

describe("index.html: screen reader announcements (13.2, 13.3, 13.4)", () => {
  it('#counters is a polite, atomic live region', () => {
    const tag = openingTag("counters");
    expect(tag).toMatch(/\saria-live="polite"/);
    expect(tag).toMatch(/\saria-atomic="true"/);
  });

  it.each(["folder-result", "review-copy-status", "copy-all-status"])('#%s keeps role="status"', (id) => {
    expect(openingTag(id)).toMatch(/\srole="status"/);
  });

  it("#recheck-box is a textarea linked to its label and to #recheck-privacy", () => {
    expect(tagName("recheck-box")).toBe("textarea");
    expect(openingTag("recheck-box")).toMatch(/\saria-describedby="recheck-privacy"/);
    expect(html).toMatch(/<label\b[^>]*\sfor="recheck-box"[^>]*>/);
    expect(openingTag("recheck-paste-label")).toMatch(/\sfor="recheck-box"/);
    expect(positionOf("recheck-privacy")).toBeGreaterThan(-1);
  });
});

describe("style.css: motion (12.2, 12.3)", () => {
  it(".still drawings have no animation", () => {
    const bodies = ruleBodies(css, ".still svg, .still svg *");
    expect(bodies.length).toBeGreaterThan(0);
    expect(bodies.join("")).toMatch(/animation:\s*none/);
  });

  it(".awake-art drawings keep only the wisp movement", () => {
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
      (match) => (match[1] ?? "").includes(".awake-art svg *:not(.wisp)") && /animation:\s*none/.test(match[2] ?? ""),
    );
    expect(rules.length).toBeGreaterThan(0);
  });
});

describe("style.css: nine part columns (3.3)", () => {
  it("has 3 columns by default", () => {
    const bodies = ruleBodies(css, "#nine-list");
    expect(bodies.join("")).toMatch(/grid-template-columns:\s*repeat\(3,/);
  });

  it("has 2 columns at max-width 40rem", () => {
    const inside = blocksAfter(css, "@media (max-width: 40rem)").flatMap((block) => ruleBodies(block, "#nine-list"));
    expect(inside.join("")).toMatch(/grid-template-columns:\s*repeat\(2,/);
  });

  it("has 1 column at max-width 21rem", () => {
    const inside = blocksAfter(css, "@media (max-width: 21rem)").flatMap((block) => ruleBodies(block, "#nine-list"));
    expect(inside.join("")).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)\s*;/);
  });
});
