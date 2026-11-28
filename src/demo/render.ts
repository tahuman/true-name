import type { Card } from "../display/cards.js";
import { ANSWER_LABELS, CARD_LABELS, DEMO_TEXTS, QUESTION_TEXTS } from "../display/page-texts.js";
import type { PasteCheck } from "../display/paste.js";
import { ANSWERS, QUESTION_IDS } from "../engine/types.js";
import type { Answers } from "../engine/types.js";
import { copyText } from "./copy.js";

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

/** Selects everything inside an element, so the user can copy it by hand. */
function selectContents(element: HTMLElement): void {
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
 * Makes a button copy `text`. The status line gets `copiedText` on success,
 * or the copy-failed text on failure, in which case the contents of `source` are selected.
 * A new click clears the old status first, so the same message is announced again.
 */
export function wireCopyButton(
  button: HTMLButtonElement,
  status: HTMLElement,
  source: HTMLElement,
  text: string,
  copiedText: string,
): void {
  button.addEventListener("click", () => {
    status.textContent = "";
    void copyText(text).then((copied) => {
      if (copied) {
        status.textContent = copiedText;
      } else {
        status.textContent = DEMO_TEXTS.copyFailed;
        selectContents(source);
      }
    });
  });
}

/** Draws the six questions into `container`, with the given answers chosen. */
export function renderQuestions(container: HTMLElement, answers: Answers): void {
  const fieldsets = QUESTION_IDS.map((question) => {
    const fieldset = document.createElement("fieldset");
    fieldset.append(createText("legend", QUESTION_TEXTS[question]));
    for (const answer of ANSWERS) {
      const input = document.createElement("input");
      input.type = "radio";
      input.name = question;
      input.value = answer;
      input.checked = answers[question] === answer;
      const label = document.createElement("label");
      label.append(input, createText("span", ANSWER_LABELS[answer]));
      fieldset.append(label);
    }
    return fieldset;
  });
  container.replaceChildren(...fieldsets);
}

/** Builds one yokai card. */
export function createCard(card: Card): HTMLElement {
  const article = document.createElement("article");
  article.className = `card level-${card.urgency}`;

  const request = createText("pre", card.request, "request");
  const button = createText("button", CARD_LABELS.copyButton);
  button.type = "button";
  const status = createText("p", "", "copy-status");
  status.setAttribute("role", "status");
  wireCopyButton(button, status, request, card.request, CARD_LABELS.copied);

  article.append(
    createText("h3", card.yokaiName),
    createText("p", card.urgencyLabel, "card-urgency"),
    createText("p", card.comment.title, "card-title"),
    createText("h4", CARD_LABELS.whatHappens),
    createText("p", card.whatHappens),
    createText("h4", CARD_LABELS.whatToDo),
    request,
    button,
    status,
  );
  return article;
}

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
