import "@fontsource/shojumaru/400.css";
import "@fontsource/yuji-boku/400.css";
import { buildCardGroups, describeGroupHeading, describeHook, describeSummary } from "../display/cards.js";
import type { Card } from "../display/cards.js";
import { describeCopyAllButton } from "../display/copy-all.js";
import {
  DECORATIONS,
  DEMO_TEXTS,
  FOLDER_TEXTS,
  RECHECK_TEXTS,
  REVIEW_REQUEST,
  STORY,
  TAGLINE,
  TOP_TEXTS,
} from "../display/page-texts.js";
import {
  buildReviewRequest,
  describeFolderResult,
  describeHints,
  splitAnswersFilled,
} from "../display/folder.js";
import { checkPastedReview } from "../display/paste.js";
import { compareBanishNow } from "../display/recheck.js";
import { orderLeaveItBe } from "../display/rows.js";
import { URGENCY_MEANINGS } from "../display/urgency.js";
import { ANSWERS, QUESTION_IDS, URGENCIES } from "../engine/types.js";
import type { Answers, Category, ReviewComment, Urgency } from "../engine/types.js";
import { scanFolder } from "../input/folder-scan.js";
import { canChooseFolder, readDroppedFolder, readPickedFolder } from "./folder.js";
import type { ChosenFolder } from "./folder.js";
import {
  createCard,
  createRow,
  renderAbout,
  renderCounters,
  renderLanterns,
  renderPasteCheck,
  renderQuestions,
  renderHints,
  renderRecheck,
  renderStepLabel,
  renderSteps,
  setAnswers,
  updateAwake,
  updateLanterns,
  wireCopyAll,
  wireCopyButton,
} from "./render.js";
import type { RecheckView } from "./render.js";
import { reducedMotion, startEyeTracking, startFirstSight } from "./motion.js";
import {
  afterBackToSample,
  afterPaste,
  afterSampleRecheck,
  showsNextHint,
  sourceNoteText,
  startState,
} from "./page-state.js";
import type { PageState } from "./page-state.js";
import { loadSamples } from "./samples.js";

/** Finds an element the page needs. Throws a short developer message if it is missing. */
function need<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (element instanceof type) {
    return element;
  }
  throw new Error(`Page element not found: ${selector}`);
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
  // The shown review, what the check again panel compares it with, and the last paste. Kept in memory only.
  let state: PageState = startState(sample.comments);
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
  const pasteNextHint = need("#paste-next-hint", HTMLElement);
  const hook = need("#hook", HTMLElement);
  const totalNumber = need("#count-total", HTMLElement);
  const nowNumber = need("#count-now", HTMLElement);
  const copyAllButton = need("#copy-all-button", HTMLButtonElement);
  const copyAllStatus = need("#copy-all-status", HTMLElement);
  const copyAllFallback = need("#copy-all-fallback", HTMLElement);
  const reviewCopyStatus = need("#review-copy-status", HTMLElement);
  const groupOneEmpty = need("#group-1-empty", HTMLElement);
  groupOneEmpty.textContent = DEMO_TEXTS.group1Empty;

  /**
   * Clears every copy message ("Copied!…" and copy-failed) and hides the copy-all fallback text.
   * Runs when the user does something else: pastes, goes back to the sample, checks again or reads a folder.
   */
  const clearCopyStatuses = (): void => {
    reviewCopyStatus.textContent = "";
    copyAllStatus.textContent = "";
    copyAllFallback.hidden = true;
    copyAllFallback.textContent = "";
    for (const status of document.querySelectorAll(".copy-status")) {
      status.textContent = "";
    }
  };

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
  pasteNextHint.textContent = DEMO_TEXTS.pasteNextHint;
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
  // The review request as shown; a folder with rule files adds a line to it.
  let reviewRequestText = REVIEW_REQUEST;
  reviewRequest.textContent = reviewRequestText;
  const reviewCopyButton = need("#review-copy-button", HTMLButtonElement);
  reviewCopyButton.textContent = DEMO_TEXTS.reviewCopyButton;
  wireCopyButton(
    reviewCopyButton,
    reviewCopyStatus,
    reviewRequest,
    () => reviewRequestText,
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
    const groups = buildCardGroups(state.comments, answers);
    const banishNow = groups.find((group) => group.urgency === 1)?.cards ?? [];

    // 2. Counter, summary line, hook, level counters, group headings and lanterns.
    totalNumber.textContent = String(state.comments.length);
    nowNumber.textContent = String(banishNow.length);
    summary.textContent = describeSummary(state.comments.length, banishNow.length);
    hook.textContent = describeHook(state.comments.length, banishNow.length);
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
    // With nothing at Banish now, a line under the heading and its meaning says so.
    groupOneEmpty.hidden = banishNow.length > 0;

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
    if (state.earlier === null) {
      recheckPanel.hidden = true;
      recheckView.summary.textContent = "";
      recheckView.tiles.replaceChildren();
    } else {
      const newlyShown = cause === "comparison";
      renderRecheck(recheckView, compareBanishNow(state.earlier, state.comments, answers), newlyShown);
      recheckPanel.hidden = false;
      if (newlyShown) {
        recheckPanel.focus();
      }
    }

    // 8. Source note, next-paste hint and back button.
    sourceNote.textContent = sourceNoteText(state);
    pasteNextHint.hidden = !showsNextHint(state);
    backButton.hidden = state.source === "sample";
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
    clearCopyStatuses();
    const check = checkPastedReview(pasteBox.value);
    if (!check.ok) {
      // A bad or empty paste changes nothing: not the page state, not the panel.
      renderPasteCheck(pasteProblems, check);
      return;
    }
    // A paste is compared with the last paste, if there is one, and becomes the last paste.
    state = afterPaste(state, check.comments);
    pasteProblems.replaceChildren();
    if (state.earlier === null) {
      redraw("source");
      sourceNote.focus();
    } else {
      // The panel takes the focus.
      redraw("comparison");
    }
  });

  recheckButton.addEventListener("click", () => {
    // The sample compared with the after-fix sample, whatever was shown before. The last paste is kept.
    state = afterSampleRecheck(state, sample.comments, sample.afterFix);
    clearCopyStatuses();
    pasteProblems.replaceChildren();
    redraw("comparison");
  });

  backButton.addEventListener("click", () => {
    // Forgets the comparison and the last paste, and empties the paste box.
    state = afterBackToSample(state, sample.comments);
    pasteBox.value = "";
    clearCopyStatuses();
    pasteProblems.replaceChildren();
    redraw("source");
    sourceNote.focus();
  });

  // Your app's folder: shown only where a folder can be chosen (not on phones and tablets).
  if (canChooseFolder()) {
    const folderPart = need("#folder", HTMLElement);
    const folderButton = need("#folder-button", HTMLButtonElement);
    const folderInput = need("#folder-input", HTMLInputElement);
    const folderDrop = need("#folder-drop", HTMLElement);
    const folderResult = need("#folder-result", HTMLElement);
    need("#folder-lead", HTMLElement).textContent = FOLDER_TEXTS.lead;
    need("#folder-needs-ai", HTMLElement).textContent = FOLDER_TEXTS.needsAi;
    folderButton.textContent = FOLDER_TEXTS.button;
    need("#folder-drop-text", HTMLElement).textContent = FOLDER_TEXTS.drop;
    need("#folder-privacy", HTMLElement).textContent = FOLDER_TEXTS.privacy;
    need("#folder-browser-note", HTMLElement).textContent = FOLDER_TEXTS.browserNote;
    folderPart.hidden = false;

    // True while a folder is being read: the button is disabled and drops are ignored.
    let busy = false;
    let resultLines: readonly string[] = [];
    // folder-answers-filled gets its "step 2" as a link to the questions; every other line is plain text.
    const createResultLine = (line: string): HTMLParagraphElement => {
      const paragraph = document.createElement("p");
      if (line !== FOLDER_TEXTS.answersFilled) {
        paragraph.textContent = line;
        return paragraph;
      }
      const { before, link, after } = splitAnswersFilled();
      const anchor = document.createElement("a");
      anchor.href = "#questions";
      anchor.textContent = link;
      paragraph.append(before, anchor, after);
      return paragraph;
    };
    const showResult = (lines: readonly string[]): void => {
      folderResult.replaceChildren(...lines.map(createResultLine));
    };
    // After a read the button was disabled, so the focus would be lost: it goes to the first result line
    // (folder-done when code was found), or back to the button when there is no line.
    const focusResult = (): void => {
      const first = folderResult.querySelector("p");
      if (first instanceof HTMLElement) {
        first.tabIndex = -1;
        first.focus();
      } else {
        folderButton.focus();
      }
    };
    const setRequest = (text: string): void => {
      reviewRequestText = text;
      reviewRequest.textContent = text;
    };

    // The scan result replaces the earlier one. Only the answers, hints and request are kept, in memory.
    const useFolder = (chosen: ChosenFolder): void => {
      const scan = scanFolder(chosen.name, chosen.files);
      resultLines = describeFolderResult(scan);
      showResult(resultLines);
      if (!scan.hasCode) {
        renderHints(questionList, null);
        setRequest(buildReviewRequest([]));
        return;
      }
      setRequest(buildReviewRequest(scan.ruleFiles));
      answers = scan.answers;
      setAnswers(questionList, answers);
      renderHints(questionList, describeHints(scan));
      redraw("answers");
    };

    const readFolder = async (load: () => Promise<ChosenFolder | null>): Promise<void> => {
      busy = true;
      folderButton.disabled = true;
      clearCopyStatuses();
      showResult([FOLDER_TEXTS.reading]);
      try {
        const chosen = await load();
        if (chosen === null) {
          resultLines = [FOLDER_TEXTS.notFolder];
          showResult(resultLines);
        } else {
          useFolder(chosen);
        }
      } catch {
        // Nothing changed: show the earlier result again.
        showResult(resultLines);
      } finally {
        busy = false;
        folderButton.disabled = false;
        focusResult();
      }
    };

    folderButton.addEventListener("click", () => {
      folderInput.click();
    });
    folderInput.addEventListener("change", () => {
      const files = Array.from(folderInput.files ?? []);
      // Cleared so that choosing the same folder again starts a new read.
      folderInput.value = "";
      if (files.length > 0 && !busy) {
        void readFolder(() => readPickedFolder(files));
      }
    });
    folderDrop.addEventListener("dragover", (event) => {
      event.preventDefault();
      folderDrop.classList.add("dragging");
    });
    folderDrop.addEventListener("dragleave", () => {
      folderDrop.classList.remove("dragging");
    });
    folderDrop.addEventListener("drop", (event) => {
      event.preventDefault();
      folderDrop.classList.remove("dragging");
      if (busy) {
        return;
      }
      // The entries must be taken now: the drop's items are gone after the event.
      const entries = Array.from(event.dataTransfer?.items ?? []).flatMap((item) => {
        const entry = item.kind === "file" ? item.webkitGetAsEntry() : null;
        return entry === null ? [] : [entry];
      });
      void readFolder(() => readDroppedFolder(entries));
    });
  }

  redraw("source");

  // Motion starts after the first drawing, so the first cards are in the list that waits for its first sight.
  const nowCards = groupViews.get(1)?.list;
  if (nowCards !== undefined) {
    startFirstSight(nowCards);
  }
  startEyeTracking();
}

start();
