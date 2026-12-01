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
  // From the top: title row, moods, introduction, nine yokai, Step 1 (folder with the example right after the
  // folder chooser, awake yokai, request), results, check again, footer.
  const order = [
    "moods",
    "intro",
    "nine",
    "howto",
    "folder",
    "folder-drop",
    "example-note",
    "example-button",
    "folder-privacy",
    "folder-result",
    "awake",
    "request",
    "results",
    "check-again",
  ];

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

  it("keeps #folder (with #example-note), #awake and #request inside #howto, before #results", () => {
    for (const id of ["folder", "example-note", "awake", "request"]) {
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

describe("index.html: the example only when asked (18.1, 18.2, 18.6, 19.1, 19.4)", () => {
  /** The markup from the opening tag of the element with this id up to the next opening tag of `nextId`. */
  const between = (id: string, nextId: string): string => html.slice(positionOf(id), positionOf(nextId));

  it("18.2: #example holds #example-note and then #example-button, right after the folder chooser", () => {
    expect(tagName("example")).toBe("div");
    expect(tagName("example-button")).toBe("button");
    expect(openingTag("example-button")).toMatch(/\stype="button"/);
    expect(positionOf("example")).toBeGreaterThan(html.indexOf("</div>", positionOf("folder-drop")));
    expect(between("example", "folder-notes")).toContain('id="example-note"');
    expect(between("example", "folder-notes")).toContain('id="example-button"');
    expect(positionOf("example-button")).toBeGreaterThan(positionOf("example-note"));
  });

  it("4.2: the folder chooser and its notes can be hidden apart from the example, which is never hidden", () => {
    expect(openingTag("folder")).not.toMatch(/\shidden\b/);
    expect(openingTag("example")).not.toMatch(/\shidden\b/);
    expect(openingTag("folder-chooser")).toMatch(/\shidden\b/);
    expect(openingTag("folder-notes")).toMatch(/\shidden\b/);
    expect(between("folder-chooser", "example")).toContain('id="folder-drop"');
    expect(between("folder-chooser", "example")).toContain('id="folder-button"');
    expect(between("folder-notes", "folder-result")).toContain('id="folder-privacy"');
  });

  it("18.1: the awake view, the results view and the check again part start hidden, so nothing of the example shows", () => {
    for (const id of ["awake-view", "results-view", "check-again"]) {
      expect(openingTag(id), id).toMatch(/\shidden\b/);
    }
    expect(openingTag("awake-empty")).not.toMatch(/\shidden\b/);
    expect(openingTag("results-empty")).not.toMatch(/\shidden\b/);
  });

  it("18.1: the awake view holds the heading, lead, list and asleep line; awake-empty and the answers part follow it", () => {
    const inside = between("awake-view", "awake-empty");
    for (const id of ["woke-heading", "woke-lead", "awake-list", "asleep-line"]) {
      expect(inside, id).toContain(`id="${id}"`);
    }
    expect(positionOf("answers")).toBeGreaterThan(positionOf("awake-empty"));
  });

  it("18.1: results-empty comes right after the results heading, and the results view holds everything else", () => {
    expect(positionOf("results-empty")).toBeGreaterThan(positionOf("results-heading"));
    expect(positionOf("results-view")).toBeGreaterThan(positionOf("results-empty"));
    const inside = between("results-view", "check-again");
    for (const id of ["results-guide", "counters", "source-note", "group-1", "group-2", "group-3"]) {
      expect(inside, id).toContain(`id="${id}"`);
    }
  });

  it("18.6: there is no back-to-sample button", () => {
    expect(allIds).not.toContain("back-to-sample");
  });

  it("18.1: no answer is checked in the markup", () => {
    expect(html).not.toMatch(/\schecked\b/);
  });
});

describe("screen fixes (20.1, 20.2, 20.3, 20.4, 20.6, 20.7, 21.2)", () => {
  it("20.2: #results-empty is the dashed box with a still, hidden-from-readers drawing and the text", () => {
    const tag = openingTag("results-empty");
    expect(tagName("results-empty")).toBe("div");
    expect(tag).toMatch(/\sclass="empty-box"/);
    const inside = html.slice(positionOf("results-empty"), positionOf("results-view"));
    expect(inside).toMatch(/<div class="empty-art still" aria-hidden="true"><\/div>/);
    expect(inside).toContain('id="results-empty-text"');
  });

  it("20.2: the empty box shares the dashed rule of the folder drop area", () => {
    const shared = ruleBodies(css, ".folder-drop, .empty-box").join("");
    expect(shared).toMatch(/border:\s*2px dashed var\(--color-border\)/);
    expect(shared).toMatch(/background:\s*var\(--color-surface\)/);
    expect(ruleBodies(css, ".empty-box").join("")).toMatch(/margin-bottom:\s*0/);
  });

  it("20.1: main has no bottom padding and the footer no top padding, so the last part's margin alone separates them", () => {
    expect(ruleBodies(css, "main").join("")).toMatch(/padding-bottom:\s*0\s*;/);
    expect(ruleBodies(css, "footer").join("")).toMatch(/padding-top:\s*0\s*;/);
  });

  it("20.3: the outline of elements the page focuses itself is drawn only for a visible focus", () => {
    expect(ruleBodies(css, '[tabindex="-1"]:focus-visible').join("")).toMatch(/outline:\s*3px solid var\(--color-focus\)/);
    expect(ruleBodies(css, '[tabindex="-1"]:focus')).toEqual([]);
    expect(css).not.toContain("#how-heading:focus:not(:focus-visible)");
  });

  it("20.6: the count numbers use the body font, bold, with tabular figures", () => {
    const body = ruleBodies(css, ".counters .counter-number").join("");
    expect(body).toMatch(/font-family:\s*var\(--font-sans\)/);
    expect(body).toMatch(/font-weight:\s*700/);
    expect(body).toMatch(/font-variant-numeric:\s*tabular-nums/);
    expect(body).toMatch(/font-size:\s*2rem/);
  });

  it("20.4: the maybe line sits between the entries and the asleep line, hidden in the markup", () => {
    expect(tagName("awake-maybe-line")).toBe("p");
    expect(openingTag("awake-maybe-line")).toMatch(/\shidden\b/);
    expect(positionOf("awake-maybe-line")).toBeGreaterThan(positionOf("awake-list"));
    expect(positionOf("asleep-line")).toBeGreaterThan(positionOf("awake-maybe-line"));
  });

  it("20.4: no style is left for maybe-awake entries", () => {
    expect(css).not.toContain(".awake-entry.maybe");
    expect(css).not.toContain(".woke-maybe");
  });

  it("20.7: example-source-note comes right after results-guide, hidden in the markup", () => {
    expect(tagName("example-source-note")).toBe("p");
    expect(openingTag("example-source-note")).toMatch(/\shidden\b/);
    const guideEnd = html.indexOf("</p>", positionOf("results-guide")) + "</p>".length;
    expect(html.slice(guideEnd, positionOf("example-source-note")).trim()).toBe("");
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

describe("index.html: how it works (16.1, 16.3, 16.5, 16.6, 17.2)", () => {
  it("#how-button is a button in the title row, after the h1 and before the seal", () => {
    const titleRow = html.indexOf('class="title-row"');
    const rowEnd = html.indexOf("</div>", titleRow);
    expect(tagName("how-button")).toBe("button");
    expect(openingTag("how-button")).toMatch(/\stype="button"/);
    expect(positionOf("how-button")).toBeGreaterThan(html.indexOf("<h1"));
    expect(positionOf("how-button")).toBeLessThan(positionOf("seal"));
    expect(positionOf("seal")).toBeLessThan(rowEnd);
  });

  it("#how is a dialog, closed when the page opens, named by #how-heading, after the footer", () => {
    const tag = openingTag("how");
    expect(tagName("how")).toBe("dialog");
    expect(tag).not.toMatch(/\sopen\b/);
    expect(tag).toMatch(/\saria-labelledby="how-heading"/);
    expect(positionOf("how")).toBeGreaterThan(html.indexOf("</footer>"));
  });

  it("holds an h2 heading that takes the focus, a numbered list, the example line and a Close button, in that order", () => {
    const end = html.indexOf("</dialog>", positionOf("how"));
    const ids = ["how-heading", "how-steps", "how-example", "how-close"];
    for (const id of ids) {
      expect(positionOf(id), id).toBeGreaterThan(positionOf("how"));
      expect(positionOf(id), id).toBeLessThan(end);
    }
    ids.slice(1).forEach((id, index) => {
      expect(positionOf(id), id).toBeGreaterThan(positionOf(ids[index]!));
    });
    expect(tagName("how-heading")).toBe("h2");
    expect(openingTag("how-heading")).toMatch(/\stabindex="-1"/);
    expect(tagName("how-steps")).toBe("ol");
    expect(tagName("how-close")).toBe("button");
    expect(openingTag("how-close")).toMatch(/\stype="button"/);
  });

  it("is the only dialog, and nothing on the page has autofocus", () => {
    expect(html.match(/<dialog\b/g)).toHaveLength(1);
    expect(html).not.toMatch(/\sautofocus\b/);
  });
});

describe("style.css: how it works (16.12, 16.13)", () => {
  it("uses the body font in the dialog and its heading", () => {
    expect(ruleBodies(css, "#how").join("")).toMatch(/font-family:\s*var\(--font-sans\)/);
    expect(ruleBodies(css, "#how-heading").join("")).toMatch(/font-family:\s*var\(--font-sans\)/);
  });

  it("animates the open dialog, and the reduced-motion block turns every animation off", () => {
    expect(ruleBodies(css, "#how[open]").join("")).toMatch(/animation:\s*how-open\b/);
    const reduced = blocksAfter(css, "@media (prefers-reduced-motion: reduce)").join("");
    expect(reduced).toMatch(/animation:\s*none !important/);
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
