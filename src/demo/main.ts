import "@fontsource/shojumaru/400.css";
import "@fontsource/yuji-boku/400.css";
import { buildCardGroups, describeGroupHeading, describeSummary } from "../display/cards.js";
import type { Card } from "../display/cards.js";
import { describeCopyAllButton } from "../display/copy-all.js";
import {
  DECORATIONS,
  DEMO_TEXTS,
  HOOK,
  RECHECK_TEXTS,
  REVIEW_REQUEST,
  STORY,
  TAGLINE,
  TOP_TEXTS,
} from "../display/page-texts.js";
import { checkPastedReview } from "../display/paste.js";
import { compareBanishNow } from "../display/recheck.js";
import { orderLeaveItBe } from "../display/rows.js";
import { URGENCY_MEANINGS } from "../display/urgency.js";
import { ANSWERS, QUESTION_IDS, URGENCIES } from "../engine/types.js";
import type { Answers, Category, ReviewComment, Urgency } from "../engine/types.js";
import {
  createCard,
  createRow,
  renderAbout,
  renderCounters,
  renderLanterns,
  renderPasteCheck,
  renderQuestions,
  renderRecheck,
  renderStepLabel,
  renderSteps,
  updateAwake,
  updateLanterns,
  wireCopyAll,
  wireCopyButton,
} from "./render.js";
import type { RecheckView } from "./render.js";
import { reducedMotion, startEyeTracking, startFirstSight } from "./motion.js";
import { loadSamples } from "./samples.js";

/** Finds an element the page needs. Throws a short developer message if it is missing. */
function need<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (element instanceof type) {
    return element;
  }
  throw new Error(`Page element not found: ${selector}`);
}

/** Where the shown review comes from: the sample, the after-fix sample or the user's pasted review. */
type Source = "sample" | "after-fix" | "pasted";

/** What is shown. */
interface Shown {
  readonly source: Source;
  readonly comments: readonly ReviewComment[];
}

/**
 * Why the page is drawn again: an answer changed, a different review is shown,
 * or a different review is shown together with a new comparison (the check again panel is newly shown).
 */
type RedrawCause = "answers" | "source" | "comparison";

/** The parts of one group that the redraw changes. The group elements themselves stay. */
interface GroupView {
  readonly heading: HTMLElement;
  /** The card list of Banish now, or the row list of the other groups. */
  readonly list: HTMLElement;
  /** The `<details>` of Banish soon and Leave it be; null for Banish now, which is always open. */
  readonly details: HTMLDetailsElement | null;
}

/** The number of cards per category. */
function countByCategory(cards: readonly Card[]): ReadonlyMap<Category, number> {
  const counts = new Map<Category, number>();
  for (const card of cards) {
    counts.set(card.comment.category, (counts.get(card.comment.category) ?? 0) + 1);
  }
  return counts;
}

function start(): void {
  const sample = loadSamples();
  let answers: Answers = sample.answers;
  let shown: Shown = { source: "sample", comments: sample.comments };
  // The review to compare the shown review with, or null while the check again panel is hidden.
  // Kept in memory only.
  let earlier: readonly ReviewComment[] | null = null;
  // The comments that were at Banish now at the last redraw, by object identity (for the arrival effect).
  let lastBanishNow: ReadonlySet<ReviewComment> = new Set();
  // The requests of the Banish now cards as shown now. The copy-all button reads this at each click.
  let banishNowRequests: readonly string[] = [];

  const summary = need("#summary", HTMLElement);
  const questionsSection = need("#questions", HTMLElement);
  const questionList = need("#question-list", HTMLElement);
  const sourceNote = need("#source-note", HTMLElement);
  const backButton = need("#back-to-sample", HTMLButtonElement);
  const pasteBox = need("#paste-box", HTMLTextAreaElement);
  const pasteButton = need("#paste-button", HTMLButtonElement);
  const pasteProblems = need("#paste-problems", HTMLElement);
  const totalNumber = need("#count-total", HTMLElement);
  const nowNumber = need("#count-now", HTMLElement);
  const copyAllButton = need("#copy-all-button", HTMLButtonElement);
  const copyAllStatus = need("#copy-all-status", HTMLElement);
  const copyAllFallback = need("#copy-all-fallback", HTMLElement);

  const groupViews = new Map<Urgency, GroupView>();
  for (const urgency of URGENCIES) {
    const heading = need(`#group-${urgency}-heading`, HTMLElement);
    const meaning = need(`#group-${urgency} .group-meaning`, HTMLElement);
    const list = need(urgency === 1 ? "#group-1 .cards" : `#group-${urgency} .rows`, HTMLElement);
    meaning.textContent = URGENCY_MEANINGS[urgency];
    const details = urgency === 1 ? null : need(`#group-${urgency}`, HTMLDetailsElement);
    groupViews.set(urgency, { heading, list, details });
  }

  // Rows of a closed group are built only when the group is opened: each row has a drawing,
  // and building about 120 of them at every answer change made the redraw slow.
  // The cards waiting to become rows, per closed group. Empty when the rows on the page are up to date.
  const pendingRows = new Map<Urgency, readonly Card[]>();
  const buildRows = (view: GroupView, cards: readonly Card[]): void => {
    view.list.replaceChildren(...cards.map(createRow));
  };
  for (const [urgency, view] of groupViews) {
    view.details?.addEventListener("toggle", () => {
      const cards = pendingRows.get(urgency);
      if (view.details?.open === true && cards !== undefined) {
        pendingRows.delete(urgency);
        buildRows(view, cards);
      }
    });
  }

  // Static texts and parts that are drawn once.
  need("#title-kanji", HTMLElement).textContent = DECORATIONS.titleKanji;
  need("#title-kanji-gloss", HTMLElement).textContent = DECORATIONS.titleKanjiGloss;
  need("#seal", HTMLElement).textContent = DECORATIONS.seal;
  need("#tagline", HTMLElement).textContent = TAGLINE;
  need("#story", HTMLElement).textContent = STORY;
  need("#count-total-caption", HTMLElement).textContent = TOP_TEXTS.counterTotalCaption;
  need("#count-now-caption", HTMLElement).textContent = TOP_TEXTS.counterNowCaption;
  need("#hook", HTMLElement).textContent = HOOK;
  need("#lanterns-caption", HTMLElement).textContent = TOP_TEXTS.lanternsCaption;
  renderSteps(need("#steps", HTMLElement));
  const lanterns = renderLanterns(need("#lantern-row", HTMLElement));

  renderStepLabel(need("#step-label-questions", HTMLElement), [2]);
  renderStepLabel(need("#step-label-results", HTMLElement), [3]);
  renderStepLabel(need("#step-label-howto", HTMLElement), [1, 4]);
  need("#questions-heading", HTMLElement).textContent = DEMO_TEXTS.questionsHeading;
  need("#questions-note", HTMLElement).textContent = DEMO_TEXTS.questionsNote;
  const counterNumbers = renderCounters(need("#counters", HTMLElement));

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

  const recheckButton = need("#recheck-sample-button", HTMLButtonElement);
  recheckButton.textContent = RECHECK_TEXTS.sampleButton;
  const recheckPanel = need("#recheck", HTMLElement);
  const recheckView: RecheckView = {
    summary: need("#recheck-summary", HTMLElement),
    tiles: need("#recheck-tiles", HTMLElement),
  };
  renderStepLabel(need("#step-label-recheck", HTMLElement), [4]);
  need("#recheck-heading", HTMLElement).textContent = RECHECK_TEXTS.heading;
  need("#recheck-note", HTMLElement).textContent = RECHECK_TEXTS.note;

  renderAbout(need("#about-heading", HTMLElement), need("#about-list", HTMLElement));

  renderQuestions(questionList, answers);
  wireCopyAll(copyAllButton, copyAllStatus, copyAllFallback, () => banishNowRequests);

  /** Runs the engine on what is shown and redraws the page. The group elements and the questions stay. */
  function redraw(cause: RedrawCause): void {
    // 1. The groups.
    const groups = buildCardGroups(shown.comments, answers);
    const banishNow = groups.find((group) => group.urgency === 1)?.cards ?? [];

    // 2. Counter, summary line, level counters, group headings and lanterns.
    totalNumber.textContent = String(shown.comments.length);
    nowNumber.textContent = String(banishNow.length);
    summary.textContent = describeSummary(shown.comments.length, banishNow.length);
    for (const group of groups) {
      const view = groupViews.get(group.urgency);
      const number = counterNumbers.get(group.urgency);
      if (view !== undefined) {
        view.heading.textContent = describeGroupHeading(group);
      }
      if (number !== undefined) {
        number.textContent = String(group.cards.length);
      }
    }
    updateLanterns(lanterns, countByCategory(banishNow));

    // 3. Banish now cards. Cards that reach Banish now because an answer changed arrive with an effect.
    const marksArrivals = cause === "answers" && !reducedMotion();
    const nowView = groupViews.get(1);
    if (nowView !== undefined) {
      nowView.list.replaceChildren(
        ...banishNow.map((card) => createCard(card, marksArrivals && !lastBanishNow.has(card.comment))),
      );
    }
    lastBanishNow = new Set(banishNow.map((card) => card.comment));

    // 4. Copy-all: only with 2 or more cards; the old status and fallback text are cleared.
    banishNowRequests = banishNow.map((card) => card.request);
    copyAllButton.hidden = banishNow.length < 2;
    copyAllButton.textContent = describeCopyAllButton(banishNow.length);
    copyAllStatus.textContent = "";
    copyAllFallback.hidden = true;
    copyAllFallback.textContent = "";

    // 5. Rows of Banish soon and Leave it be. The <details> of the groups are not replaced, so they keep their state.
    // An open group gets its rows now; a closed group gets them when it is opened.
    for (const group of groups) {
      const view = groupViews.get(group.urgency);
      if (view === undefined || view.details === null) {
        continue;
      }
      const cards = group.urgency === 3 ? orderLeaveItBe(group.cards) : group.cards;
      if (view.details.open) {
        pendingRows.delete(group.urgency);
        buildRows(view, cards);
      } else {
        pendingRows.set(group.urgency, cards);
        view.list.replaceChildren();
      }
    }

    // 6. Questions that raise get the class `awake` (their chips light up).
    updateAwake(questionList, answers);

    // 7. Check again panel: hidden without an earlier review; otherwise recounted with the current answers.
    // Only a new comparison moves the focus to the panel and slams the stamps; an answer change just recounts.
    if (earlier === null) {
      recheckPanel.hidden = true;
      recheckView.summary.textContent = "";
      recheckView.tiles.replaceChildren();
    } else {
      const newlyShown = cause === "comparison";
      renderRecheck(recheckView, compareBanishNow(earlier, shown.comments, answers), newlyShown);
      recheckPanel.hidden = false;
      if (newlyShown) {
        recheckPanel.focus();
      }
    }

    // Both samples show the sample note: the after-fix sample is a sample too.
    sourceNote.textContent =
      shown.source === "pasted" ? DEMO_TEXTS.pastedNote : DEMO_TEXTS.sampleNote;
    backButton.hidden = shown.source === "sample";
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
    redraw("answers");
  });

  pasteButton.addEventListener("click", () => {
    const check = checkPastedReview(pasteBox.value);
    if (!check.ok) {
      // A bad or empty paste changes nothing: not `shown`, not `earlier`, not the panel.
      renderPasteCheck(pasteProblems, check);
      return;
    }
    // A paste is compared only with an earlier paste.
    const compareWith = shown.source === "pasted" ? shown.comments : null;
    shown = { source: "pasted", comments: check.comments };
    earlier = compareWith;
    pasteProblems.replaceChildren();
    if (compareWith === null) {
      redraw("source");
      sourceNote.focus();
    } else {
      // The panel takes the focus.
      redraw("comparison");
    }
  });

  recheckButton.addEventListener("click", () => {
    // The sample compared with the after-fix sample, whatever was shown before.
    shown = { source: "after-fix", comments: sample.afterFix };
    earlier = sample.comments;
    pasteProblems.replaceChildren();
    redraw("comparison");
  });

  backButton.addEventListener("click", () => {
    shown = { source: "sample", comments: sample.comments };
    earlier = null;
    pasteProblems.replaceChildren();
    redraw("source");
    sourceNote.focus();
  });

  redraw("source");

  // Motion starts after the first drawing, so the first cards are in the list that waits for its first sight.
  const nowCards = groupViews.get(1)?.list;
  if (nowCards !== undefined) {
    startFirstSight(nowCards);
  }
  startEyeTracking();
}

start();
