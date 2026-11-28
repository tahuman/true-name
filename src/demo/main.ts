import { describeGroupHeading, describeSummary, buildCardGroups } from "../display/cards.js";
import { DEMO_TEXTS, HOOK, REVIEW_REQUEST, TAGLINE } from "../display/page-texts.js";
import { checkPastedReview } from "../display/paste.js";
import { URGENCY_MEANINGS } from "../display/urgency.js";
import { ANSWERS, QUESTION_IDS, URGENCIES } from "../engine/types.js";
import type { Answers, ReviewComment, Urgency } from "../engine/types.js";
import { createCard, renderPasteCheck, renderQuestions, wireCopyButton } from "./render.js";
import { loadSamples } from "./samples.js";

/** Finds an element the page needs. Throws a short developer message if it is missing. */
function need<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (element instanceof type) {
    return element;
  }
  throw new Error(`Page element not found: ${selector}`);
}

/** What is shown: the sample or the pasted review. */
interface Shown {
  readonly source: "sample" | "pasted";
  readonly comments: readonly ReviewComment[];
}

/** The parts of one group that the redraw changes. */
interface GroupView {
  readonly heading: HTMLElement;
  readonly cards: HTMLElement;
}

function start(): void {
  const sample = loadSamples();
  let answers: Answers = sample.answers;
  let shown: Shown = { source: "sample", comments: sample.comments };

  const summary = need("#summary", HTMLElement);
  const questionsSection = need("#questions", HTMLElement);
  const questionList = need("#question-list", HTMLElement);
  const sourceNote = need("#source-note", HTMLElement);
  const backButton = need("#back-to-sample", HTMLButtonElement);
  const pasteBox = need("#paste-box", HTMLTextAreaElement);
  const pasteButton = need("#paste-button", HTMLButtonElement);
  const pasteProblems = need("#paste-problems", HTMLElement);

  const groupViews = new Map<Urgency, GroupView>();
  for (const urgency of URGENCIES) {
    const heading = need(`#group-${urgency}-heading`, HTMLElement);
    const meaning = need(`#group-${urgency} .group-meaning`, HTMLElement);
    const cards = need(`#group-${urgency} .cards`, HTMLElement);
    meaning.textContent = URGENCY_MEANINGS[urgency];
    groupViews.set(urgency, { heading, cards });
  }

  // Static texts.
  need("#tagline", HTMLElement).textContent = TAGLINE;
  need("#hook", HTMLElement).textContent = HOOK;
  need("#questions-heading", HTMLElement).textContent = DEMO_TEXTS.questionsHeading;
  need("#questions-note", HTMLElement).textContent = DEMO_TEXTS.questionsNote;
  need("#howto-heading", HTMLElement).textContent = DEMO_TEXTS.howToHeading;
  need("#howto-lead", HTMLElement).textContent = DEMO_TEXTS.howToLead;
  const reviewRequest = need("#review-request", HTMLElement);
  reviewRequest.textContent = REVIEW_REQUEST;
  const reviewCopyButton = need("#review-copy-button", HTMLButtonElement);
  reviewCopyButton.textContent = DEMO_TEXTS.reviewCopyButton;
  wireCopyButton(
    reviewCopyButton,
    need("#review-copy-status", HTMLElement),
    reviewRequest,
    REVIEW_REQUEST,
    DEMO_TEXTS.reviewCopied,
  );
  need("#paste-label", HTMLElement).textContent = DEMO_TEXTS.pasteLabel;
  need("#paste-privacy", HTMLElement).textContent = DEMO_TEXTS.pastePrivacy;
  pasteButton.textContent = DEMO_TEXTS.pasteButton;
  backButton.textContent = DEMO_TEXTS.backToSample;

  renderQuestions(questionList, answers);

  /** Runs the engine on what is shown and replaces the card lists. The group elements stay. */
  function redraw(): void {
    const groups = buildCardGroups(shown.comments, answers);
    for (const group of groups) {
      const view = groupViews.get(group.urgency);
      if (view === undefined) {
        continue;
      }
      view.heading.textContent = describeGroupHeading(group);
      view.cards.replaceChildren(...group.cards.map(createCard));
    }
    const banishNow = groups.find((group) => group.urgency === 1)?.cards.length ?? 0;
    summary.textContent = describeSummary(shown.comments.length, banishNow);
    sourceNote.textContent =
      shown.source === "sample" ? DEMO_TEXTS.sampleNote : DEMO_TEXTS.pastedNote;
    backButton.hidden = shown.source !== "pasted";
  }

  // One listener for all questions: the questions are never redrawn, so the focus stays put.
  questionsSection.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !target.checked) {
      return;
    }
    const question = QUESTION_IDS.find((id) => id === target.name);
    const answer = ANSWERS.find((value) => value === target.value);
    if (question === undefined || answer === undefined) {
      return;
    }
    answers = { ...answers, [question]: answer };
    redraw();
  });

  pasteButton.addEventListener("click", () => {
    const check = checkPastedReview(pasteBox.value);
    if (check.ok) {
      shown = { source: "pasted", comments: check.comments };
      pasteProblems.replaceChildren();
      redraw();
      sourceNote.focus();
    } else {
      renderPasteCheck(pasteProblems, check);
    }
  });

  backButton.addEventListener("click", () => {
    shown = { source: "sample", comments: sample.comments };
    pasteProblems.replaceChildren();
    redraw();
    sourceNote.focus();
  });

  redraw();
}

start();
