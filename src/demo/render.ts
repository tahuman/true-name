import type { Card } from "../display/cards.js";
import { buildCopyAllText, describeCopyAllCopied } from "../display/copy-all.js";
import { markJapanese } from "../display/japanese.js";
import {
  ABOUT_TEXTS,
  ANSWER_LABELS,
  CARD_LABELS,
  DECORATIONS,
  DEMO_TEXTS,
  HANDOVER_TEXTS,
  QUESTION_TEXTS,
  TOP_TEXTS,
} from "../display/page-texts.js";
import type { PasteCheck } from "../display/paste.js";
import { describeRecheckSummary, describeStamp, describeTileCount } from "../display/recheck.js";
import type { Comparison, Tile } from "../display/recheck.js";
import { URGENCY_LABELS } from "../display/urgency.js";
import { WHY_TEXTS } from "../display/why.js";
import { YOKAI, YOKAI_ORDER } from "../display/yokai.js";
import { ANSWERS_THAT_RAISE, RAISED_BY_QUESTION } from "../engine/rules.js";
import { ANSWERS, QUESTION_IDS, URGENCIES } from "../engine/types.js";
import type { Answers, Category, QuestionId, Urgency } from "../engine/types.js";
import { fill } from "../input/messages.js";
import { copyText } from "./copy.js";
import { createDrawing } from "./drawing.js";

/** Creates an element and sets its text as plain text. */
function createText<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text: string,
  className?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className !== undefined) {
    element.className = className;
  }
  return element;
}

/** Creates an empty element with a class name. */
function createBox<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  return element;
}

/** A Japanese decoration: hidden from screen readers and set in the Japanese font by the style sheet. */
function createDecoration(text: string, className: string): HTMLElement {
  const element = createText("span", text, `jp ${className}`);
  element.setAttribute("aria-hidden", "true");
  return element;
}

/** Puts a drawing into `container`. The place stays empty when the drawing cannot be read. */
function appendDrawing(container: HTMLElement, category: Category, level: Urgency): void {
  const drawing = createDrawing(category, level);
  if (drawing !== null) {
    container.append(drawing);
  }
}

/** Appends nodes with a plain space between them, so screen readers do not run the words together. */
function appendSpaced(parent: HTMLElement, nodes: readonly Node[]): void {
  nodes.forEach((node, index) => {
    if (index > 0) {
      parent.append(document.createTextNode(" "));
    }
    parent.append(node);
  });
}

/** Selects everything inside an element, so the user can copy it by hand. */
export function selectContents(element: HTMLElement): void {
  const selection = window.getSelection();
  if (selection === null) {
    return;
  }
  const range = document.createRange();
  range.selectNodeContents(element);
  selection.removeAllRanges();
  selection.addRange(range);
}

/**
 * Makes a button copy the text that `getText` returns at the moment of the click.
 * The status line gets `copiedText` on success,
 * or the copy-failed text on failure, in which case `onFailure` runs (if given)
 * and the contents of `source` are selected.
 * A new click clears the old status first, so the same message is announced again.
 */
export function wireCopyButton(
  button: HTMLButtonElement,
  status: HTMLElement,
  source: HTMLElement,
  getText: () => string,
  copiedText: string,
  onFailure?: () => void,
): void {
  button.addEventListener("click", () => {
    status.textContent = "";
    void copyText(getText()).then((copied) => {
      if (copied) {
        status.textContent = copiedText;
        return;
      }
      status.textContent = DEMO_TEXTS.copyFailed;
      onFailure?.();
      selectContents(source);
    });
  });
}

/**
 * Makes the copy-all button copy the requests that `getRequests` returns at the moment of the click.
 * On failure the text is shown in `fallback` and selected.
 */
export function wireCopyAll(
  button: HTMLButtonElement,
  status: HTMLElement,
  fallback: HTMLElement,
  getRequests: () => readonly string[],
): void {
  button.addEventListener("click", () => {
    const requests = getRequests();
    const text = buildCopyAllText(requests);
    status.textContent = "";
    fallback.hidden = true;
    void copyText(text).then((copied) => {
      if (copied) {
        status.textContent = describeCopyAllCopied(requests.length);
        return;
      }
      status.textContent = DEMO_TEXTS.copyFailed;
      fallback.textContent = text;
      fallback.hidden = false;
      selectContents(fallback);
    });
  });
}

// ---------- Top of the page ----------

/** The step label text for one step number or two ("Step 2", "Steps 1 and 4"). */
function describeStepLabel(steps: readonly number[]): string {
  const [first, second] = steps;
  if (second === undefined) {
    return fill(TOP_TEXTS.stepLabel, { n: String(first) });
  }
  return fill(TOP_TEXTS.stepLabelTwo, { a: String(first), b: String(second) });
}

/** Fills a step label (a decoration): the old-style numerals and the small "Step n" text. */
export function renderStepLabel(container: HTMLElement, steps: readonly number[]): void {
  container.replaceChildren(
    ...steps.map((step) => createText("span", DECORATIONS.stepNumbers[step - 1] ?? "", "jp step-numeral")),
    createText("small", describeStepLabel(steps)),
  );
}

/** Draws the 4 steps: numeral (decoration), title and line. */
export function renderSteps(container: HTMLElement): void {
  const steps: readonly (readonly [string, string])[] = [
    [TOP_TEXTS.step1Title, TOP_TEXTS.step1Line],
    [TOP_TEXTS.step2Title, TOP_TEXTS.step2Line],
    [TOP_TEXTS.step3Title, TOP_TEXTS.step3Line],
    [TOP_TEXTS.step4Title, TOP_TEXTS.step4Line],
  ];
  container.replaceChildren(
    ...steps.map(([title, line], index) => {
      const item = document.createElement("li");
      const numeral = createDecoration(DECORATIONS.stepNumbers[index] ?? "", "num");
      appendSpaced(item, [numeral, createText("b", title, "step-title"), createText("span", line, "step-line")]);
      return item;
    }),
  );
}

/** One lantern of the lantern row. */
export interface LanternView {
  readonly element: HTMLElement;
  readonly badge: HTMLElement;
}

/** Draws the 9 lanterns, in lantern order, unlit. The row itself is hidden from screen readers by the page. */
export function renderLanterns(container: HTMLElement): ReadonlyMap<Category, LanternView> {
  const views = new Map<Category, LanternView>();
  for (const category of YOKAI_ORDER) {
    const yokai = YOKAI[category];
    const element = createBox("div", `lantern yokai-${category}`);
    const badge = createBox("span", "lantern-count");
    const body = createBox("div", "lantern-body");
    body.append(createText("span", yokai.japaneseName, "jp lantern-kanji"));
    element.append(badge, body, createText("span", yokai.name, "lantern-name"));
    container.append(element);
    views.set(category, { element, badge });
  }
  return views;
}

/** Lights the lanterns of the categories that have comments at Banish now, with the count in the badge. */
export function updateLanterns(
  views: ReadonlyMap<Category, LanternView>,
  counts: ReadonlyMap<Category, number>,
): void {
  for (const [category, view] of views) {
    const count = counts.get(category) ?? 0;
    view.element.classList.toggle("lit", count > 0);
    view.badge.textContent = count > 0 ? String(count) : "";
  }
}

// ---------- Questions ----------

/** One yokai chip under a question: Japanese name (decoration) and English name. */
function createChip(category: Category): HTMLElement {
  const yokai = YOKAI[category];
  const chip = createBox("span", `chip yokai-${category}`);
  chip.append(createDecoration(yokai.japaneseName, "chip-kanji"), createText("span", yokai.name, "chip-name"));
  return chip;
}

/** Draws the six questions into `container`, with the given answers chosen. */
export function renderQuestions(container: HTMLElement, answers: Answers): void {
  const fieldsets = QUESTION_IDS.map((question) => {
    const fieldset = createBox("fieldset", "question");
    fieldset.dataset.question = question;
    fieldset.append(createText("legend", QUESTION_TEXTS[question]));

    const segmented = createBox("div", "seg");
    for (const answer of ANSWERS) {
      const input = document.createElement("input");
      input.type = "radio";
      input.name = question;
      input.value = answer;
      input.checked = answers[question] === answer;
      const label = document.createElement("label");
      label.append(input, createText("span", ANSWER_LABELS[answer]));
      segmented.append(label);
    }

    const wakes = createBox("p", "wakes");
    appendSpaced(wakes, [
      createText("span", TOP_TEXTS.wakesUp, "wakes-label"),
      ...RAISED_BY_QUESTION[question].map(createChip),
    ]);
    // What the folder help found for this question; empty and hidden until a folder is read.
    const hints = createBox("ul", "hints");
    hints.id = `hints-${question}`;
    hints.hidden = true;
    fieldset.setAttribute("aria-describedby", hints.id);
    fieldset.append(segmented, wakes, hints);
    return fieldset;
  });
  container.replaceChildren(...fieldsets);
  updateAwake(container, answers);
}

/** Fills the hint list under each question, as plain text, or empties and hides them all when `hints` is null. */
export function renderHints(
  container: HTMLElement,
  hints: Readonly<Record<QuestionId, readonly string[]>> | null,
): void {
  for (const question of QUESTION_IDS) {
    const list = container.querySelector(`#hints-${question}`);
    if (!(list instanceof HTMLElement)) {
      continue;
    }
    const lines = hints?.[question] ?? [];
    list.replaceChildren(...lines.map((line) => createText("li", line)));
    list.hidden = lines.length === 0;
  }
}

/** Checks the answer buttons that match `answers`, without rebuilding the questions, and updates `awake`. */
export function setAnswers(container: HTMLElement, answers: Answers): void {
  for (const input of container.querySelectorAll("input[type=radio]")) {
    if (input instanceof HTMLInputElement) {
      const question = QUESTION_IDS.find((id) => id === input.name);
      input.checked = question !== undefined && answers[question] === input.value;
    }
  }
  updateAwake(container, answers);
}

/** Gives the class `awake` to each question whose answer raises (Yes or Not sure). */
export function updateAwake(container: HTMLElement, answers: Answers): void {
  for (const fieldset of container.querySelectorAll("fieldset")) {
    const question = QUESTION_IDS.find((id) => id === fieldset.dataset.question);
    fieldset.classList.toggle(
      "awake",
      question !== undefined && ANSWERS_THAT_RAISE.includes(answers[question]),
    );
  }
}

// ---------- Counters ----------

/** Draws the three counters (label and number, one per level). Returns the number elements. */
export function renderCounters(container: HTMLElement): ReadonlyMap<Urgency, HTMLElement> {
  const numbers = new Map<Urgency, HTMLElement>();
  for (const urgency of URGENCIES) {
    const item = createBox("li", `counter level-${urgency}`);
    const number = createText("span", "0", "counter-number");
    appendSpaced(item, [createText("span", URGENCY_LABELS[urgency], "counter-label"), number]);
    container.append(item);
    numbers.set(urgency, number);
  }
  return numbers;
}

// ---------- Cards and rows ----------

// Counts the request boxes made on this page, for the ids that `aria-controls` points at.
// Comment ids are never used for this: they come from the pasted text.
let requestCount = 0;

/** Builds the "What happens?" and "What to do" parts shared by cards and rows (the request box is returned). */
function createDetails(card: Card, requestClass: string): { readonly parts: readonly HTMLElement[]; readonly request: HTMLElement } {
  const request = createText("pre", card.request, requestClass);
  return {
    parts: [
      createText("h4", CARD_LABELS.whatHappens),
      createText("p", card.whatHappens),
      createText("h4", CARD_LABELS.whatToDo),
      request,
    ],
    request,
  };
}

/** Builds one Banish now card. `arriving` marks a card that just reached Banish now after an answer changed. */
export function createCard(card: Card, arriving: boolean): HTMLElement {
  const article = createBox("article", `card level-${card.urgency} yokai-${card.comment.category}`);
  if (arriving) {
    article.classList.add("arrive");
  }
  // The yokai's name, huge and faint, behind the card. A real element, hidden from screen readers:
  // text from CSS `content` would be read out.
  const watermark = createDecoration(card.japaneseName, "watermark");

  const art = createBox("div", "art");
  art.setAttribute("aria-hidden", "true");
  appendDrawing(art, card.comment.category, 1);

  const top = createBox("div", "card-top");
  top.append(
    createDecoration(card.japaneseName, "kanji"),
    createText("h3", card.yokaiName, "name"),
    createText("span", card.urgencyLabel, "badge"),
    createDecoration(DECORATIONS.talisman, "talisman"),
  );

  const why = createBox("div", "why");
  why.append(
    createText("strong", WHY_TEXTS.heading, "why-heading"),
    document.createTextNode(" "),
    createText("span", card.why.text, "why-text"),
  );

  const { parts, request } = createDetails(card, "request short");
  requestCount += 1;
  request.id = `request-${requestCount}`;

  const toggle = createText("button", HANDOVER_TEXTS.showFullRequest, "toggle");
  toggle.type = "button";
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", request.id);
  const setOpen = (open: boolean): void => {
    request.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? HANDOVER_TEXTS.showLess : HANDOVER_TEXTS.showFullRequest;
  };
  toggle.addEventListener("click", () => {
    setOpen(toggle.getAttribute("aria-expanded") !== "true");
  });

  const copy = createText("button", CARD_LABELS.copyButton, "copy");
  copy.type = "button";
  const status = createText("p", "", "copy-status");
  status.setAttribute("role", "status");
  // The whole request is copied in both views; on failure the full request is opened before it is selected.
  wireCopyButton(copy, status, request, () => card.request, CARD_LABELS.copied, () => {
    setOpen(true);
  });

  const actions = createBox("div", "card-actions");
  actions.append(toggle, copy);

  article.append(
    watermark,
    art,
    top,
    createText("p", card.comment.title, "card-title"),
    why,
    ...parts,
    actions,
    status,
  );
  return article;
}

/** Builds one row of Banish soon or Leave it be: a `<details>` that opens to the request. */
export function createRow(card: Card): HTMLElement {
  const item = createBox("li", `row level-${card.urgency} yokai-${card.comment.category}`);
  const details = document.createElement("details");
  const summary = document.createElement("summary");

  const thumb = createBox("span", "thumb");
  thumb.setAttribute("aria-hidden", "true");
  appendDrawing(thumb, card.comment.category, card.urgency);

  const why = createBox("span", "row-why");
  const whyParts: Node[] = [];
  // Leave it be rows the AI rated high carry the "AI: HIGH" mark (requirement 5.4).
  if (card.urgency === 3 && card.comment.severity === "high") {
    whyParts.push(createText("span", WHY_TEXTS.aiHighMark, "ai-high"));
  }
  whyParts.push(createText("span", card.why.text, "why-text"));
  appendSpaced(why, whyParts);

  appendSpaced(summary, [
    thumb,
    createDecoration(card.japaneseName, "kanji"),
    createText("span", card.yokaiName, "row-name"),
    createText("span", card.comment.title, "row-title"),
    why,
  ]);

  const { parts, request } = createDetails(card, "request");
  const copy = createText("button", CARD_LABELS.copyButton, "copy");
  copy.type = "button";
  const status = createText("p", "", "copy-status");
  status.setAttribute("role", "status");
  wireCopyButton(copy, status, request, () => card.request, CARD_LABELS.copied);

  const body = createBox("div", "row-body");
  body.append(...parts, copy, status);
  details.append(summary, body);
  item.append(details);
  return item;
}

// ---------- Check again ----------

/** The parts of the check again panel that change. The heading, step label and note are fixed in the page. */
export interface RecheckView {
  readonly summary: HTMLElement;
  readonly tiles: HTMLElement;
}

/** Builds the stamp of a tile. BANISHED is written with the seal before it; the seal is a decoration. */
function createStamp(tile: Tile, slam: boolean): HTMLElement {
  const stamp = createBox("span", `stamp stamp-${tile.stamp}`);
  if (slam) {
    stamp.classList.add("slam");
  }
  const text = document.createTextNode(describeStamp(tile.stamp));
  if (tile.stamp === "banished") {
    appendSpaced(stamp, [createDecoration(DECORATIONS.seal, "stamp-seal"), text]);
  } else {
    stamp.append(text);
  }
  return stamp;
}

/** Builds one tile: drawing, Japanese name (decoration), yokai name, count text and stamp. */
function createTile(tile: Tile, slam: boolean): HTMLElement {
  const yokai = YOKAI[tile.category];
  const item = createBox("li", `tile yokai-${tile.category}`);
  const art = createBox("span", "tile-art");
  art.setAttribute("aria-hidden", "true");
  appendDrawing(art, tile.category, tile.stamp === "banished" ? 3 : 1);
  appendSpaced(item, [
    art,
    createDecoration(yokai.japaneseName, "kanji"),
    createText("span", yokai.name, "tile-name"),
    createText("span", describeTileCount(tile), "tile-count"),
    createStamp(tile, slam),
  ]);
  return item;
}

/**
 * Fills the summary and the tiles of the check again panel from a comparison.
 * `slam` gives the stamps the class `slam`, for the moment the panel is newly shown.
 */
export function renderRecheck(view: RecheckView, comparison: Comparison, slam: boolean): void {
  view.summary.textContent = describeRecheckSummary(comparison);
  view.tiles.replaceChildren(...comparison.tiles.map((tile) => createTile(tile, slam)));
}

// ---------- Footer ----------

/** Writes a text with its Japanese runs in `<span lang="ja">`, so screen readers pronounce them as Japanese. */
function renderJapaneseText(target: HTMLElement, text: string): void {
  target.replaceChildren(
    ...markJapanese(text).map((part) => {
      if (!part.japanese) {
        return document.createTextNode(part.text);
      }
      const run = createText("span", part.text, "jp");
      run.lang = "ja";
      return run;
    }),
  );
}

/** Fills the "About the Japanese on this page" section. Screen readers read all of it. */
export function renderAbout(heading: HTMLElement, list: HTMLElement): void {
  heading.textContent = ABOUT_TEXTS.heading;
  const texts = [
    ABOUT_TEXTS.shinmei,
    ABOUT_TEXTS.harai,
    ABOUT_TEXTS.talisman,
    ABOUT_TEXTS.numbers,
    ABOUT_TEXTS.names,
  ];
  list.replaceChildren(
    ...texts.map((text) => {
      const item = document.createElement("li");
      renderJapaneseText(item, text);
      return item;
    }),
  );
}

// ---------- Paste problems ----------

/** Draws the problem messages of a failed paste into `container` and moves the focus to them. */
export function renderPasteCheck(
  container: HTMLElement,
  check: Extract<PasteCheck, { readonly ok: false }>,
): void {
  let first: HTMLElement;
  if (check.kind === "empty") {
    first = createText("p", check.message);
    container.replaceChildren(first);
  } else {
    first = createText("h3", check.heading);
    const list = document.createElement("ul");
    list.append(...check.messages.map((message) => createText("li", message)));
    container.replaceChildren(first, list, createText("p", check.tip));
  }
  first.tabIndex = -1;
  first.focus();
}
