import "@fontsource/shojumaru/400.css";
import "@fontsource/yuji-boku/400.css";
import { describeAwake } from "../display/awake.js";
import { buildCardGroups, describeGroupHeading } from "../display/cards.js";
import type { Card } from "../display/cards.js";
import { describeCopyAllButton } from "../display/copy-all.js";
import {
  DECORATIONS,
  DEMO_TEXTS,
  FLOW_TEXTS,
  FOLDER_TEXTS,
  RECHECK_TEXTS,
  REVIEW_REQUEST,
  STORY,
  TAGLINE,
} from "../display/page-texts.js";
import {
  buildReviewRequest,
  describeFolderResult,
  describeHints,
  splitAnswersFilled,
} from "../display/folder.js";
import { checkPastedReview } from "../display/paste.js";
import type { PasteCheck } from "../display/paste.js";
import { compareBanishNow } from "../display/recheck.js";
import { orderLeaveItBe } from "../display/rows.js";
import { URGENCY_MEANINGS } from "../display/urgency.js";
import { ANSWERS, QUESTION_IDS, URGENCIES } from "../engine/types.js";
import type { Answers, ReviewComment, Urgency } from "../engine/types.js";
import { scanFolder } from "../input/folder-scan.js";
import { canChooseFolder, readDroppedFolder, readPickedFolder } from "./folder.js";
import type { ChosenFolder } from "./folder.js";
import {
  createCard,
  createRow,
  renderAbout,
  renderAwake,
  renderCounters,
  renderHints,
  renderMoods,
  renderNine,
  renderPasteCheck,
  renderQuestions,
  renderRecheck,
  setAnswers,
  updateCounters,
  wireCopyAll,
  wireCopyButton,
} from "./render.js";
import type { AwakeElements, RecheckView } from "./render.js";
import { reducedMotion, startEyeTracking, startFirstSight } from "./motion.js";
import {
  afterBackToSample,
  afterPaste,
  afterRecheckPaste,
  afterSampleRecheck,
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

function start(): void {
  const sample = loadSamples();
  let answers: Answers = sample.answers;
  // The shown review, what the check again panel compares it with, and the last paste. Kept in memory only.
  let state: PageState = startState(sample.comments);
  // The comments that were at Banish now at the last redraw, by object identity (for the arrival effect).
  let lastBanishNow: ReadonlySet<ReviewComment> = new Set();
  // The requests of the Banish now cards as shown now. The copy-all button reads this at each click.
  let banishNowRequests: readonly string[] = [];

  const answersDetails = need("#answers", HTMLDetailsElement);
  const answersToggle = need("#answers-toggle", HTMLElement);
  const questionList = need("#question-list", HTMLElement);
  const awakeElements: AwakeElements = {
    list: need("#awake-list", HTMLElement),
    asleep: need("#asleep-line", HTMLElement),
  };
  const resultsHeading = need("#results-heading", HTMLElement);
  const sourceBox = need("#results .source", HTMLElement);
  const sourceNote = need("#source-note", HTMLElement);
  const backButton = need("#back-to-sample", HTMLButtonElement);
  const pasteBox = need("#paste-box", HTMLTextAreaElement);
  const pasteButton = need("#paste-button", HTMLButtonElement);
  const pasteProblems = need("#paste-problems", HTMLElement);
  const recheckBox = need("#recheck-box", HTMLTextAreaElement);
  const recheckButton = need("#recheck-button", HTMLButtonElement);
  const recheckSampleButton = need("#recheck-sample-button", HTMLButtonElement);
  const recheckProblems = need("#recheck-problems", HTMLElement);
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

  /** Empties the problem areas of both paste boxes. */
  const clearProblems = (): void => {
    pasteProblems.replaceChildren();
    recheckProblems.replaceChildren();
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
  // and building many of them at every answer change made the redraw slow.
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

  // Static texts and parts that are drawn once. They stay the same in every state of the page.
  need("#title-kanji", HTMLElement).textContent = DECORATIONS.titleKanji;
  need("#title-kanji-gloss", HTMLElement).textContent = DECORATIONS.titleKanjiGloss;
  need("#seal", HTMLElement).textContent = DECORATIONS.seal;

  need("#moods-heading", HTMLElement).textContent = FLOW_TEXTS.moodsHeading;
  need("#moods-lead", HTMLElement).textContent = FLOW_TEXTS.moodsLead;
  renderMoods(need("#mood-list", HTMLElement));

  need("#tagline", HTMLElement).textContent = TAGLINE;
  need("#story", HTMLElement).textContent = STORY;

  need("#nine-heading", HTMLElement).textContent = FLOW_TEXTS.nineHeading;
  renderNine(need("#nine-list", HTMLElement));

  need("#howto-heading", HTMLElement).textContent = DEMO_TEXTS.howToHeading;
  // The example note describes the example folder, so it is shown in every state.
  need("#example-note", HTMLElement).textContent = FLOW_TEXTS.exampleNote;

  need("#woke-heading", HTMLElement).textContent = FLOW_TEXTS.wokeHeading;
  need("#woke-lead", HTMLElement).textContent = FLOW_TEXTS.wokeLead;
  answersToggle.textContent = FLOW_TEXTS.answersToggle;
  need("#answers-note", HTMLElement).textContent = FLOW_TEXTS.answersNote;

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

  resultsHeading.textContent = FLOW_TEXTS.resultsHeading;
  need("#results-guide", HTMLElement).textContent = FLOW_TEXTS.resultsGuide;
  const counterNumbers = renderCounters(need("#counters", HTMLElement));
  backButton.textContent = DEMO_TEXTS.backToSample;

  need("#recheck-heading", HTMLElement).textContent = RECHECK_TEXTS.heading;
  need("#recheck-paste-label", HTMLElement).textContent = FLOW_TEXTS.recheckPasteLabel;
  need("#recheck-privacy", HTMLElement).textContent = DEMO_TEXTS.pastePrivacy;
  recheckButton.textContent = FLOW_TEXTS.recheckButton;
  recheckSampleButton.textContent = RECHECK_TEXTS.sampleButton;
  const recheckPanel = need("#recheck", HTMLElement);
  const recheckView: RecheckView = {
    summary: need("#recheck-summary", HTMLElement),
    tiles: need("#recheck-tiles", HTMLElement),
  };
  need("#recheck-note", HTMLElement).textContent = RECHECK_TEXTS.note;

  need("#disclaimer", HTMLElement).textContent = FLOW_TEXTS.disclaimer;
  renderAbout(need("#about-heading", HTMLElement), need("#about-list", HTMLElement));

  // The questions with the example answers, and the example hints, until a folder with code is read.
  renderQuestions(questionList, answers);
  renderHints(questionList, describeHints({ evidence: sample.evidence }));
  wireCopyAll(copyAllButton, copyAllStatus, copyAllFallback, () => banishNowRequests);

  /** Redraws the awake entries and the asleep line for the current answers. */
  const showAwake = (): void => {
    renderAwake(awakeElements, describeAwake(answers));
  };

  /** Runs the engine on what is shown and redraws the results. The group elements and the questions stay. */
  function redraw(cause: RedrawCause): void {
    // 1. The groups.
    const groups = buildCardGroups(state.comments, answers);
    const banishNow = groups.find((group) => group.urgency === 1)?.cards ?? [];

    // 2. Level count row (a live region: only changed numbers are written) and group headings.
    updateCounters(counterNumbers, groups);
    for (const group of groups) {
      const view = groupViews.get(group.urgency);
      if (view !== undefined) {
        view.heading.textContent = describeGroupHeading(group);
      }
    }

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

    // 6. Check again panel: hidden without an earlier review; otherwise recounted with the current answers.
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

    // 7. Source note and back button; their box is hidden when neither has anything to show.
    const note = sourceNoteText(state);
    sourceNote.textContent = note;
    sourceNote.hidden = note === "";
    backButton.hidden = state.source === "sample";
    sourceBox.hidden = sourceNote.hidden && backButton.hidden;
  }

  // One listener for all questions: the questions are never redrawn, so the focus stays put,
  // and the answers part keeps its open or closed state.
  answersDetails.addEventListener("change", (event) => {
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
    showAwake();
    redraw("answers");
  });

  /**
   * Reads one paste box. On failure the problems go into that box's own area and nothing else changes;
   * on success the pasted comments are returned.
   */
  const readPaste = (box: HTMLTextAreaElement, problems: HTMLElement): readonly ReviewComment[] | null => {
    const check: PasteCheck = checkPastedReview(box.value);
    if (!check.ok) {
      renderPasteCheck(problems, check);
      return null;
    }
    return check.comments;
  };

  pasteButton.addEventListener("click", () => {
    clearCopyStatuses();
    const comments = readPaste(pasteBox, pasteProblems);
    if (comments === null) {
      return;
    }
    // Show my yokai starts over: the paste is shown with no comparison and becomes the last paste.
    state = afterPaste(state, comments);
    clearProblems();
    redraw("source");
    resultsHeading.focus();
  });

  recheckButton.addEventListener("click", () => {
    clearCopyStatuses();
    const comments = readPaste(recheckBox, recheckProblems);
    if (comments === null) {
      return;
    }
    // Compared with the last paste, or with the shown review when nothing was pasted. The panel takes the focus.
    state = afterRecheckPaste(state, comments);
    clearProblems();
    redraw("comparison");
  });

  recheckSampleButton.addEventListener("click", () => {
    // The example compared with the after-fix example, whatever was shown before. The last paste is kept.
    state = afterSampleRecheck(state, sample.comments, sample.afterFix);
    clearCopyStatuses();
    clearProblems();
    redraw("comparison");
  });

  backButton.addEventListener("click", () => {
    // Forgets the comparison and the last paste, and empties both paste boxes.
    state = afterBackToSample(state, sample.comments);
    pasteBox.value = "";
    recheckBox.value = "";
    clearCopyStatuses();
    clearProblems();
    redraw("source");
    resultsHeading.focus();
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
    // folder-answers-filled gets its "Check or change them" as a link to the answers part; every other line is plain text.
    // The link opens the answers part and focuses its summary without changing the address.
    const createResultLine = (line: string): HTMLParagraphElement => {
      const paragraph = document.createElement("p");
      if (line !== FOLDER_TEXTS.answersFilled) {
        paragraph.textContent = line;
        return paragraph;
      }
      const { before, link, after } = splitAnswersFilled();
      const anchor = document.createElement("a");
      anchor.href = "#answers";
      anchor.textContent = link;
      anchor.addEventListener("click", (event) => {
        event.preventDefault();
        answersDetails.open = true;
        answersToggle.focus();
      });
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
      showAwake();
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

  showAwake();
  redraw("source");

  // Motion starts after the first drawing, so the first cards are in the list that waits for its first sight.
  const nowCards = groupViews.get(1)?.list;
  if (nowCards !== undefined) {
    startFirstSight(nowCards);
  }
  startEyeTracking();
}

start();
