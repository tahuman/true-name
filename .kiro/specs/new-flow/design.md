# Design: New flow for the demo page

## Overview
This spec reorders the demo page so that it reads from top to bottom: title, three moods of one yokai, introduction,
the nine yokai, Step 1 (example note, folder, awake yokai with the folded answers, review request and paste),
results, check again with its own paste box, and the footer with a disclaimer. The page opens on the Moonlight Bakery
example (15 comments) instead of the 127-comment sample.

What stays: the engine (`src/engine/`), the input checkers and the folder scanner (`src/input/`), the CLI, the card
and row builders, copying, the why texts, the check again comparison (`compareBanishNow`) and the folder reading
(`src/demo/folder.ts`).

What is new:
- one pure display module, `src/display/awake.ts`, that decides the awake, maybe-awake and asleep yokai and writes
  the answers lines and the asleep line from the answers only;
- the new texts in `src/display/page-texts.ts` (from the new section "Demo page: new flow" of docs/en/texts.md);
- two example data files, `samples/bakery-answers.json` and `samples/bakery-evidence.json`;
- new drawing functions in `src/demo/render.ts` for the moods part, the nine part and the awake part;
- a second paste box and its handler in the check again part, and a changed page state for it.

What goes: the counter, the summary line, the hook, the lantern row, the 4 steps, the step labels, the questions
section with its "Wakes up:" chips, the next-paste hint, and the code and tests that serve only those parts.
`samples/review-after.json` is deleted (see the decision below).

### Decisions
Approved by the user with the requirements:
- Check again compares with the last paste, or with the shown review when there is no last paste (9.2).
  Show my yokai starts over: no comparison, the check again panel is hidden (7.3).
- paste-next-hint and sample-note are not shown. The source note shows pasted-note or source-note-latest only for
  a pasted review; for the example and the after-fix example it is empty and hidden.
- paste-privacy is shown for both paste boxes. The sample re-check button sits next to recheck-button.
- The "Check or change them" link of folder-answers-filled opens the answers part. Step labels are removed. About is unchanged.
- Nine part and awake part show English names only (no Japanese names, no chips).
- With no awake yokai the awake part shows woke-heading, woke-lead, the asleep line (all 9 names) and the answers part.
- Yokai order is `YOKAI_ORDER` in `src/display/yokai.ts`: secret-exposure, vulnerability, logic-bug, no-timeout,
  excessive-scraping, performance, outdated-code, unclear-naming, harmless. This is the same order as the rows of the
  table "Short yokai lines" (checked: `YOKAI_ORDER` holds exactly this order today). The nine part, the awake part,
  the asleep line and the check again tiles all use it. One space goes before answer-unsure-mark.
- The example state shows no folder result line. Example answers and hints stay after a paste when no folder was read.
- The level count row is a live region (polite, atomic) and is updated only when a number changes.

Approved by the user with this design (the defaults of the design questions):
- **First sight is unchanged.** `startFirstSight` in `src/demo/motion.ts` keeps its current limit and still watches
  only the Banish now card list. The moods part does not start it.
- **example-note is always shown**, also after a paste and after the sample re-check. It sits under howto-heading,
  so it describes the example folder, not the shown review.
- **Source note after a check again paste.** source-note-latest says the comparison is with "the one you pasted
  before". When check again compares with the example because nothing was pasted before (no last paste), pasted-note
  is shown instead, so the note never claims an earlier paste that did not happen. The page state records where the
  earlier review came from.
- **No awake yokai.** The awake part still shows woke-heading, woke-lead, an empty awake list and the asleep line
  with all 9 names, followed by the answers part.
- **Headings.** Results group headings become `h3`. Inside a Banish now card the yokai name goes from `h3` to `h4` and
  the labels "What happens?" and "What to do" go from `h4` to `h5`; row labels stay `h4` (under the `h3` group
  heading). The paste problems heading stays `h3`, under howto-heading or recheck-heading.
- **`samples/review-after.json` is deleted.** After this spec nothing reads it: the demo page uses
  `samples/bakery-review-2.json` for the sample re-check, the CLI never used it, and its only tests are the
  after-fix tests in `src/demo/samples.test.ts`, which are replaced. Git history keeps it.
  `samples/review.json`, `samples/answers.json` and `samples/answers-all-no.json` stay.

Made in this design:
- **Example folder data is two files.** `samples/bakery-answers.json` is a normal answers file, so it also works with
  the CLI (`npm run cli -- samples/bakery-review-1.json samples/bakery-answers.json`). `samples/bakery-evidence.json`
  holds the evidence of Q1 to Q5 as data; `describeHints` turns it into the hint texts. No hint text is stored.
- **Motion.** The level 1 drawing in the moods part gets the same picture motion as a Banish now card picture
  (glow, tremble, lunge, fast wisps, eye tracking). The awake drawings (level 2) get only the existing slow wisp float
  (3.2 s, 7 px up and down, as on Banish soon rows); every other part of them is still, and their eyes do not follow
  the pointer. Nine part drawings and the level 2 and 3 mood drawings are fully still. `src/demo/motion.ts` only gets
  the mood drawing added to its eye-tracking selector.
- **Nine part widths.** 3 columns above 40rem (640 px), 2 columns from 21rem to 40rem (336 to 640 px, so 390 px has
  2 columns), 1 column below 21rem (so 320 px has 1 column).
- **No new colours.** woke-tag ("More urgent if found") is red (`--color-now`) on an awake yokai and yellow
  (`--color-soon`) on a maybe-awake yokai; woke-maybe ("Maybe here") is yellow. All new text uses existing
  colour properties; the contrast test gets an explicit table of the pairs the new parts use (see Testing strategy).
- **The "Check or change them" link does not change the address.** Its click handler prevents the default jump, opens the answers
  part and moves the focus to its summary, so the page never writes `#answers` into the address bar.

## Architecture
```mermaid
flowchart LR
  subgraph samples
    R1[bakery-review-1.json]
    R2[bakery-review-2.json]
    A[bakery-answers.json]
    E[bakery-evidence.json]
  end
  subgraph demo
    S[samples.ts]
    M[main.ts]
    P[page-state.ts]
    RE[render.ts]
    F[folder.ts]
    MO[motion.ts]
  end
  subgraph display
    AW[awake.ts]
    C[cards.ts]
    FD[folder.ts]
    RC[recheck.ts]
    PT[page-texts.ts]
  end
  subgraph input
    PC[parseComments / parseAnswers]
    SC[scanFolder]
  end
  subgraph engine
    EN[explainComments]
    RU[rules.ts]
  end
  R1 & R2 & A & E -->|"?raw at build time"| S
  S --> PC
  M --> S & P & RE & F & MO
  M --> AW & C & FD & RC
  M --> SC
  AW --> RU & PT
  C --> EN
  RE --> AW & PT
```
Dependency direction stays `demo → display → engine`, `display → input`, `demo → input`. `awake.ts` imports
`RAISED_BY_QUESTION` and `ANSWERS_THAT_RAISE` from `src/engine/rules.ts`, the types from `src/engine/types.ts`,
`fill` from `src/input/messages.ts`, `joinReasons` from `./why.ts`, and texts from `./page-texts.ts` and `./yokai.ts`.

### Page order (index.html)
```
header.hero        bats, web, title row (真名 + gloss, h1, 祓)                      unchanged
main
  section#moods    h2 moods-heading, p moods-lead, ul#mood-list (3 items)          new
  section#intro    p#tagline, p#story (centred)                                      moved from header
  section#nine     h2 nine-heading, ul#nine-list (9 items)                           new
  section#howto    h2 howto-heading, p#example-note, div#folder (spec 6, hidden
                   where no folder can be chosen), section#awake, div#request
    section#awake  h3 woke-heading, p#woke-lead, ul#awake-list, p#asleep-line,
                   details#answers > summary#answers-toggle, p#answers-note,
                   div#question-list                                                 new
    div#request    p#howto-lead, pre#review-request, button#review-copy-button,
                   p#review-copy-status, label#paste-label, p#paste-privacy,
                   textarea#paste-box, button#paste-button, div#paste-problems      moved, sample button removed
  section#results  h2#results-heading (tabindex -1), p#results-guide, ul#counters
                   (aria-live polite, aria-atomic true), div.source (p#source-note,
                   button#back-to-sample), section#group-1 (h3), details#group-2
                   (h3), details#group-3 (h3)                                        changed
  section#check-again  h2#recheck-heading, label#recheck-paste-label,
                   p#recheck-privacy, textarea#recheck-box, div.paste-actions
                   (button#recheck-button, button#recheck-sample-button),
                   div#recheck-problems, div#recheck (tabindex -1, hidden,
                   role group, aria-labelledby recheck-summary: p#recheck-summary,
                   ul#recheck-tiles, p#recheck-note)                                 new part, panel moved
footer             p#disclaimer, section#about (unchanged)
div.scare          unchanged
```

## Data Models

### Example data files (`samples/`)
`samples/bakery-answers.json`, in the answers file format that `parseAnswers` reads:
```json
{ "Q1": "Yes", "Q2": "Yes", "Q3": "Not sure", "Q4": "Yes", "Q5": "Not sure", "Q6": "Not sure" }
```
`samples/bakery-evidence.json`: the evidence that `scanFolder` gives for `C:\Users\youta\moonlight-bakery`, per question,
in hint order. Keys are exactly Q1 to Q5 (Q6 never has evidence). Each item has `kind` (an `EvidenceKind`),
`name` (the host for `external-call`, the library name for `library`, "" otherwise) and `file`.
```json
{
  "Q1": [{ "kind": "password", "name": "", "file": "server.js" }],
  "Q2": [{ "kind": "phone-field", "name": "", "file": "server.js" }],
  "Q3": [],
  "Q4": [{ "kind": "external-call", "name": "api.sendgrid.com", "file": "server.js" }],
  "Q5": []
}
```
`samples/bakery-review-1.json` and `samples/bakery-review-2.json` are the user's files and are not changed.
They use number ids (`"id": 1`), which `parseComments` turns into text.

### Loaded samples (`src/demo/samples.ts`)
```ts
export interface Samples {
  /** The example review (samples/bakery-review-1.json). */
  readonly comments: readonly ReviewComment[];
  /** The example answers (samples/bakery-answers.json). */
  readonly answers: Answers;
  /** The example after-fix review (samples/bakery-review-2.json). */
  readonly afterFix: readonly ReviewComment[];
  /** The example evidence (samples/bakery-evidence.json), with `question` set and Q6 empty. */
  readonly evidence: Readonly<Record<QuestionId, readonly Evidence[]>>;
}
```

### Awake yokai (`src/display/awake.ts`)
```ts
/** One awake yokai, in the order of YOKAI_ORDER. */
export interface AwakeEntry {
  readonly category: Category;
  /** The yokai's English name from YOKAI. */
  readonly name: string;
  /** The category's short line ("Short yokai lines"). */
  readonly shortLine: string;
  /** The waking questions of the category, in the order Q1 to Q6. Never empty. */
  readonly wakingQuestions: readonly QuestionId[];
  /** True when every waking question is answered Not sure. */
  readonly maybe: boolean;
  /** woke-your-answers with {answers} filled in. */
  readonly answersLine: string;
}

export interface AwakeView {
  /** Awake yokai in yokai order. */
  readonly awake: readonly AwakeEntry[];
  /** Asleep categories in yokai order. Never empty: harmless, unclear-naming and outdated-code are always here. */
  readonly asleep: readonly Category[];
  /** asleep-line with {names} filled in. */
  readonly asleepLine: string;
}
```

### Page state (`src/demo/page-state.ts`)
```ts
export type Source = "sample" | "after-fix" | "pasted";

export interface PageState {
  readonly source: Source;
  /** The shown review. */
  readonly comments: readonly ReviewComment[];
  /** What the check again panel compares the shown review with; null hides the panel. */
  readonly earlier: readonly ReviewComment[] | null;
  /** Where `earlier` came from; null exactly when `earlier` is null. */
  readonly earlierSource: Source | null;
  /** The most recent successful paste from either box; null at start and after "Back to the sample". */
  readonly lastPaste: readonly ReviewComment[] | null;
}
```
Transitions (all return a new frozen state and keep comment lists by identity):

| Action | source | comments | earlier | earlierSource | lastPaste |
|---|---|---|---|---|---|
| `startState(example)` | sample | example | null | null | null |
| `afterPaste(s, pasted)` (Show my yokai) | pasted | pasted | null | null | pasted |
| `afterRecheckPaste(s, pasted)` (recheck-button) | pasted | pasted | `s.lastPaste ?? s.comments` | `"pasted"` if `s.lastPaste` else `s.source` | pasted |
| `afterSampleRecheck(s, example, afterFix)` | after-fix | afterFix | example | sample | `s.lastPaste` |
| `afterBackToSample(s, example)` | sample | example | null | null | null |

`sourceNoteText(s)`: "" unless `source` is pasted; pasted-note when `earlierSource` is not `"pasted"`;
source-note-latest when `earlierSource` is `"pasted"`.

### New texts (`src/display/page-texts.ts`)
From the new section "Demo page: new flow" of docs/en/texts.md, word for word:
```ts
export const FLOW_TEXTS = {
  moodsHeading, moodsLead, mood1Line, mood2Line, mood3Line,
  nineHeading, exampleNote,
  wokeHeading, wokeLead, wokeTag, wokeMaybe, wokeYourAnswers, answerUnsureMark, asleepLine,
  answersToggle, answersNote,
  resultsHeading, resultsGuide,
  recheckPasteLabel, recheckButton,
  disclaimer,
} as const;
/** Table "Short answers". */
export const SHORT_ANSWERS: Readonly<Record<QuestionId, string>>;
/** Table "Short yokai lines". */
export const SHORT_YOKAI_LINES: Readonly<Record<Category, string>>;
```
The main table of the section has exactly 21 keys, and `FLOW_KEYS` in `src/display/texts.test.ts` maps each
constant to its key: moods-heading, moods-lead, mood-1-line, mood-2-line, mood-3-line, nine-heading, example-note,
woke-heading, woke-lead, woke-tag, woke-maybe, woke-your-answers, answer-unsure-mark, asleep-line, answers-toggle,
answers-note, results-heading, results-guide, recheck-paste-label, recheck-button and disclaimer.
`woke-your-answers` ("Your answers: {answers}") holds `{answers}`; `asleep-line` ("Still asleep: {names}.") holds
`{names}`. `SHORT_ANSWERS` has the keys Q1 to Q6; `SHORT_YOKAI_LINES` has the 9 categories.

### Section added to docs/en/texts.md
The user gave this section. It is added word for word after "Demo page: folder labels" and before
"Decorations (Japanese)":
````markdown
## Demo page: new flow
Shown on the redesigned demo page. Words in braces are filled in by the page:
- `{names}`: English names of the yokai that are still asleep, joined with ", " and with " and " before the last one
- `{answers}`: the short answers below for every question that wakes this yokai and was answered Yes or Not sure,
  in the order Q1 to Q6, joined with " · ". A Not sure answer is followed by `answer-unsure-mark`.

| Key | Text |
|---|---|
| moods-heading | The same yokai, three moods |
| moods-lead | Your answers decide how dangerous it is for your app. |
| mood-1-line | Fix before you publish |
| mood-2-line | Fix before more people come |
| mood-3-line | Safe to leave |
| nine-heading | Nine yokai hide in AI-built apps |
| example-note | Example: Moonlight Bakery, a pre-order site an AI built from a non-programmer's request. Choose your own folder to see your app. |
| woke-heading | Yokai awake in this app |
| woke-lead | Awake yokai become more urgent when your AI's review finds them. The review shows which ones are really there. |
| woke-tag | More urgent if found |
| woke-maybe | Maybe here |
| woke-your-answers | Your answers: {answers} |
| answer-unsure-mark | (not sure) |
| asleep-line | Still asleep: {names}. |
| answers-toggle | Check or change the answers (6) |
| answers-note | Change them if your project's rules call for it. If you change an answer, the decision is yours. |
| results-heading | Your yokai |
| results-guide | A guide, not a guarantee. |
| recheck-paste-label | Paste the new review here |
| recheck-button | Check again |
| disclaimer | True Name sorts your AI's review to help you decide what to fix first. It does not guarantee that your app is safe, and it cannot show problems your AI did not find. You are responsible for the decisions and fixes you make. |

### Short answers
| Question | Short answer |
|---|---|
| Q1 | others use it |
| Q2 | personal details |
| Q3 | money |
| Q4 | other services |
| Q5 | other websites |
| Q6 | many people |

### Short yokai lines
| category | Short line |
|---|---|
| secret-exposure | Someone can see your keys. |
| vulnerability | Strangers can see your data. |
| logic-bug | The app does something you did not mean. |
| no-timeout | The app waits forever and freezes. |
| excessive-scraping | Grabs too much and gets you banned. |
| performance | The road gets blocked when more people come. |
| outdated-code | Outdated or forgotten code. |
| unclear-naming | Names that tell you nothing. |
| harmless | Harmless. Safe to ignore. |
````
The rows of "Short yokai lines" are in `YOKAI_ORDER`. The disclaimer contains the tool name. Like folder-lead and
hint-q6 today, it is kept word for word as a screen text in `page-texts.ts`; the name is never used in an identifier,
file name or folder name (tech.md).

Removed from `page-texts.ts`: `HOOK`, `HOOK_TEXTS`, `TOP_TEXTS`, `DECORATIONS.stepNumbers`, and from `DEMO_TEXTS`
the entries `sampleNote`, `summary`, `summaryOne`, `questionsHeading`, `questionsNote` and `pasteNextHint`.
Their rows stay in docs/en/texts.md unchanged (1.4).

## Components and Interfaces

### `src/display/awake.ts` (new, pure)
```ts
/** The waking questions of a category: raising answer (Yes or Not sure) and the category raised by the question. */
export function wakingQuestions(category: Category, answers: Answers): readonly QuestionId[];

/** woke-your-answers with {answers}: the short answers of `questions` joined with " · ",
 *  each Not sure answer followed by " " and answer-unsure-mark. */
export function describeAnswersLine(questions: readonly QuestionId[], answers: Answers): string;

/** asleep-line with {names}: the English names of `categories` joined by joinReasons (", " and " and "). */
export function describeAsleepLine(categories: readonly Category[]): string;

/** The awake part for the answers: walks YOKAI_ORDER once and sorts each category into awake or asleep. */
export function describeAwake(answers: Answers): AwakeView;
```
`wakingQuestions` filters `QUESTION_IDS` by `ANSWERS_THAT_RAISE.includes(answers[q])` and
`RAISED_BY_QUESTION[q].includes(category)`. No DOM, no time, no randomness; `describeAwake` reads nothing but its
argument and the constant tables. The engine purity rule does not cover display code, but `awake.ts` follows it.

### `src/display/folder.ts` (changed)
`describeHints(scan: Pick<FolderScan, "evidence">)`: same body, a narrower parameter, so the page can pass the
example evidence without building a whole `FolderScan`. `splitAnswersFilled` and `ANSWERS_FILLED_LINK` stay.

### `src/display/yokai.ts` (comment only)
`YOKAI_ORDER` keeps its order (the order of "Short yokai lines"). Only its doc comment changes, from "Order of the
lantern row and of the check again tiles" to the order of the nine part, the awake part, the asleep line and the check
again tiles.

### `src/display/cards.ts` (changed)
`describeSummary` and `describeHook` are deleted. `buildCardGroups` and `describeGroupHeading` stay.

### `src/display/page-texts.ts` (changed)
As in Data Models.

### `src/demo/samples.ts` (rewritten)
```ts
import reviewText from "../../samples/bakery-review-1.json?raw";
import afterFixText from "../../samples/bakery-review-2.json?raw";
import answersText from "../../samples/bakery-answers.json?raw";
import evidenceText from "../../samples/bakery-evidence.json?raw";

/** Reads the example evidence: an object with exactly the keys Q1 to Q5, each a list of
 *  { kind, name, file } with a known kind and text values. Returns null for anything else. */
export function parseExampleEvidence(text: string): Readonly<Record<QuestionId, readonly Evidence[]>> | null;

/** Reads and checks the four example files. Throws a developer Error listing the problems. */
export function loadSamples(): Samples;
```
The known kinds come from a `Record<EvidenceKind, true>` constant, so the compiler fails if `EvidenceKind` gets a kind
the list lacks. Problems in the reviews and answers are listed with `describeFileProblems`, as today; a bad evidence
file adds the line `samples/bakery-evidence.json is not valid example evidence.` (developer text, never shown to users;
the sample tests make sure it never ships).

### `src/demo/page-state.ts` (changed)
As in Data Models. `showsNextHint` is deleted; `afterRecheckPaste` is new; `afterPaste` no longer compares.

### `src/demo/render.ts` (changed)
Deleted: `describeStepLabel`, `renderStepLabel`, `renderSteps`, `LanternView`, `renderLanterns`, `updateLanterns`,
`createChip`, the "Wakes up:" line in `renderQuestions`, and `updateAwake` (also its call in `renderQuestions` and
`setAnswers`). Changed: `createCard` writes the yokai name as `h4` and the two labels as `h5` (`createDetails` gets the
label tag as a parameter: `h5` for cards, `h4` for rows).

New:
```ts
/** The three moods: Nurarihyon at levels 1, 2 and 3, each with its urgency label and mood line.
 *  Level 1 gets the classes `mood mood-1`; levels 2 and 3 get `mood mood-N still`. */
export function renderMoods(list: HTMLElement): void;

/** The nine yokai in YOKAI_ORDER: level 3 drawing (class `still`), English name, short line. */
export function renderNine(list: HTMLElement): void;

/** The parts of the awake part that change with the answers. */
export interface AwakeElements {
  readonly list: HTMLElement;
  readonly asleep: HTMLElement;
}

/** Redraws the awake entries and the asleep line from a view. The heading, lead and answers part are not touched. */
export function renderAwake(elements: AwakeElements, view: AwakeView): void;

/** Writes the level numbers into the count row, changing only numbers that differ (so the live region speaks
 *  only on a change). */
export function updateCounters(numbers: ReadonlyMap<Urgency, HTMLElement>, groups: readonly CardGroup[]): void;
```
Markup made by these functions (all text set with `textContent`):
- mood item: `li.mood.mood-N[.still]` > `div.mood-art[aria-hidden=true]` (drawing), `p.mood-label.level-N` (urgency label),
  `p.mood-line` (mood-N-line);
- nine item: `li.nine-entry.yokai-<category>` > `div.nine-art.still[aria-hidden=true]`, `p.nine-name`, `p.nine-line`;
- awake entry: `li.awake-entry.yokai-<category>[.maybe]` > `div.awake-art[aria-hidden=true]` (level 2 drawing),
  `p.awake-name`, `p` > `span.woke-tag`, `p.woke-maybe` (maybe only), `p.awake-line`, `p.awake-answers`.

`renderPasteCheck(container, check)` stays and is used for both problem areas.

### `src/demo/motion.ts` (one selector added)
`drawings()` gets one more selector, `.mood-1 .mood-art svg`, so the pupils of the level 1 mood drawing follow the
pointer like those of the card pictures. The awake, nine and level 2 and 3 mood drawings are not in the selector, so
their eyes stay still. Nothing else in the file changes; the first sight still watches the Banish now card list.

### `src/demo/main.ts` (changed)
Wiring only; the logic lives in the pure modules.
- Start: `loadSamples()`; `answers = sample.answers`; `state = startState(sample.comments)`;
  `hints = describeHints({ evidence: sample.evidence })`; `renderQuestions` then `renderHints(questionList, hints)`.
- Static texts (set once and shown in every state, so example-note stays after a paste): moods, intro, nine,
  example-note, woke-heading, woke-lead, answers-toggle, answers-note,
  results-heading, results-guide, recheck texts (recheck-heading, recheck-paste-label, paste-privacy into
  `#recheck-privacy`, recheck-button, recheck-sample-button, recheck-note), disclaimer, About.
- `showAwake()`: `renderAwake(awakeElements, describeAwake(answers))`; called at start and on every answer change
  (from a radio button or from a folder).
- `redraw(cause)`: groups → `updateCounters` and group headings → Banish now cards → copy-all → rows → check again
  panel → source note and back button. The summary, hook, counter and lanterns steps are gone.
  The `.source` box is hidden when both the note and the back button are hidden.
- Show my yokai: `checkPastedReview(pasteBox.value)`; on failure `renderPasteCheck(pasteProblems, check)` and stop;
  on success `state = afterPaste(state, comments)`, clear both problem areas, `redraw("source")`, focus `#results-heading`.
- recheck-button: `checkPastedReview(recheckBox.value)`; on failure `renderPasteCheck(recheckProblems, check)` and stop;
  on success `state = afterRecheckPaste(state, comments)`, clear both problem areas, `redraw("comparison")`
  (which focuses `#recheck`).
- Sample re-check: `afterSampleRecheck(state, sample.comments, sample.afterFix)`, clear both problem areas,
  `redraw("comparison")`.
- Back to the sample: `afterBackToSample`, empty both paste boxes, clear both problem areas, `redraw("source")`,
  focus `#results-heading`.
- Folder: as in spec 6, with these changes: the folder-answers-filled link has `href="#answers"` and a click handler
  that calls `preventDefault()`, sets `answersDetails.open = true` and focuses `#answers-toggle`; after a read with code
  `showAwake()` runs together with `redraw("answers")`. A folder without code keeps the current answers and
  clears the hints, as today.
- Every copy status is cleared on these actions, as today.
- `startFirstSight(groupViews.get(1).list)` and `startEyeTracking()` after the first drawing, as today.

### `index.html` (changed)
As in "Page order". Both textareas have `autocomplete="off"`, `spellcheck="false"`, `autocapitalize="off"`, and
`aria-describedby` pointing at their privacy line (`#paste-privacy`, `#recheck-privacy`). `<h1>`, `<title>` and the
meta description stay as they are.

### `src/demo/style.css` (changed)
Removed rules: `.hero .counter` and the hero counter parts, `#summary`, `#hook`, `.lantern-row`, `.lantern*`,
`#lanterns-caption`, `.steps*`, `.step-label*`, `#questions-note`, `.wakes`, `.chip*`, `.question.awake *`,
`#paste-next-hint`, `.lantern.lit` and `@keyframes flicker`. `.counter-number` stays for the count row.

New or changed rules (existing colour properties only):

| Part | Rule |
|---|---|
| Moods | `#mood-list`: grid of 3 equal columns, gap 0.75rem; `.mood-art svg`: width 100%, max-width 10rem; `.mood-label.level-1/2/3`: `--color-now`, `--color-soon`, `--color-leave`, bold; `.mood-line`: `--color-muted`; items on `--color-surface` |
| Intro | `#intro`: text-align center; `#tagline` and `#story` keep their font rules |
| Nine | `#nine-list`: grid, 3 columns; `@media (max-width: 40rem)` 2 columns; `@media (max-width: 21rem)` 1 column; `.nine-art svg`: width 4.5rem (72 px); `.nine-name`: `var(--c)`; `.nine-line`: `--color-muted`; items on `--color-surface` |
| Awake | `#awake-list`: flex, wrap, gap 0.75rem; `.awake-entry`: width 11rem, on `--color-surface-2`, border `--color-line`; `.awake-art svg`: width 7.5rem (120 px); `.awake-name`: `var(--c)`; `.woke-tag`: `--color-now` text and border, transparent background; `.awake-entry.maybe .woke-tag`: `--color-soon`; `.woke-maybe`: `--color-soon`; `.awake-entry.maybe .awake-art`: opacity 0.55; `.awake-line`: `--color-muted`; `.awake-answers`: `--color-muted`, font-size 0.85rem; `#asleep-line`: `--color-muted` on `--color-bg` |
| Answers part | `details#answers` > `summary` styled like `details.group > summary`; `#answers-note`: `--color-muted` |
| Results | `#results-heading` focus outline as `[tabindex="-1"]:focus`; `#results-guide`: `--color-muted`; `details.group > summary h3` replaces `... h2`; `h5` gets the `h4` rule |
| Check again | `#check-again` boxes reuse the `#paste-*` rules by class (`.paste-label`, `.paste-privacy`, `.paste-box`, `.paste-problems`), so both boxes look the same; `#recheck` keeps its panel rule |
| Footer | `#disclaimer`: `--color-muted` on `--color-bg`, max-width as footer text |
| Motion | `.card .art, .mood-1 .mood-art { animation: glow ... }`; `.card .art svg, .mood-1 .mood-art svg { animation: tremble ..., lunge ... }`; `.card .wisp, .mood-1 .wisp { animation-duration: 1.4s }`; `.still svg, .still svg * { animation: none; }`; `.awake-art svg *:not(.wisp) { animation: none; }` |

The reduced-motion block stays and still turns off every animation and transition. Nothing new flashes: the only
flickering element (`.yk-bolt`, one change per 1.2 s) is unchanged.

### `src/display/texts.test.ts`, `.kiro/steering/structure.md`, `docs/en/texts.md`
See Testing strategy (texts) and the task list. docs/en/texts.md gets the section written out in
"Section added to docs/en/texts.md" (Data Models), word for word, after "Demo page: folder labels" and before
"Decorations (Japanese)"; nothing else in it changes. structure.md lists `src/display/awake.ts`, `src/display/awake.test.ts`,
`src/demo/layout.test.ts`, `samples/bakery-review-1.json`, `samples/bakery-review-2.json`,
`samples/bakery-answers.json`, `samples/bakery-evidence.json`, the spec folder `new-flow`, and the new jobs of
`render.ts` (moods, nine yokai, awake yokai, count row), `page-state.ts` (two paste boxes) and `samples.ts`
(the bakery example). It no longer mentions `review-after.json`, the lanterns or the questions section.

## Error Handling
- Example files: `loadSamples` throws a developer Error when any of the four files does not pass its check. The
  sample tests run the same function, so a broken file fails `npm test` and never reaches the page.
- Pastes: both boxes use `checkPastedReview`. Empty text gives paste-empty; text that cannot be read gives the
  problems heading, the messages and paste-tip, in the part of that box only. Failure changes nothing else: not the
  shown review, not the last paste, not the earlier review, not the check again panel, not the other box.
- The focus after a failure goes to the first problem line, as today (`renderPasteCheck`).
- Folder: unchanged from spec 6 (reading, not a folder, empty, unreadable files, failed read).
- Drawings: a drawing that cannot be parsed leaves its place empty (`createDrawing` returns null), as today; the
  names and lines are still shown.
- Copying: unchanged (copy-failed and selection).

## Correctness properties
*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially,
a formal statement about what the system should do. Properties serve as the bridge between human-readable
specifications and machine-verifiable correctness guarantees.*

Property-based tests fit the pure parts of this spec: `src/display/awake.ts`, the page state in
`src/demo/page-state.ts` and the example evidence reader in `src/demo/samples.ts`. The page layout, motion and focus
are checked with examples and the Playwright check. Redundant candidates were merged: the always-asleep categories
follow from property 2's model but are kept as their own property because 15.3 asks for it; purity (5.7) is part of
property 6.

### Property 1: Awake and asleep split the nine yokai, in yokai order
For any answers, every category is in exactly one of `describeAwake(answers).awake` (by `category`) and
`describeAwake(answers).asleep`; the two lists together hold the 9 categories; each list is in the order of
`YOKAI_ORDER`; and the asleep line names exactly the asleep yokai, in that order.

**Validates: Requirements 15.1, 5.2, 5.6**

### Property 2: Awake exactly with a waking question; maybe-awake exactly when all are Not sure
For any answers and any category, compared with a model written in the test from the product.md table (Q1:
vulnerability, logic-bug; Q2: vulnerability, secret-exposure; Q3: vulnerability, secret-exposure, logic-bug; Q4:
secret-exposure, no-timeout; Q5: excessive-scraping, no-timeout; Q6: performance; Yes and Not sure raise):
the category is awake exactly when the model gives it at least one waking question; its `wakingQuestions` equal the
model's, in the order Q1 to Q6; and `maybe` is true exactly when all of them are answered Not sure.

**Validates: Requirements 15.2, 5.3, 5.4, 5.7**

### Property 3: Three yokai never wake
For any answers, `harmless`, `unclear-naming` and `outdated-code` are in `asleep` and never in `awake`.

**Validates: Requirements 15.3**

### Property 4: Raising an answer never puts a yokai to sleep
For any answers and any question answered No, changing that answer to Yes or to Not sure gives an awake list that
holds every category that was awake before.

**Validates: Requirements 15.4**

### Property 5: Not sure and Yes wake the same yokai
For any answers, and any answers made from them by changing any number of Yes answers to Not sure or Not sure answers
to Yes, the awake categories and their `wakingQuestions` are the same.

**Validates: Requirements 15.5**

### Property 6: The lines are written exactly, with no braces left, from the answers only
For any answers: each awake entry's `answersLine` equals woke-your-answers with `{answers}` replaced by the short
answers of its waking questions joined with " · ", where each Not sure answer is followed by one space and
answer-unsure-mark; the asleep line equals asleep-line with `{names}` replaced by `joinReasons` of the asleep names;
no answers line and no asleep line contains `{` or `}`; and calling `describeAwake` twice on the same answers gives
deeply equal views and leaves the answers object unchanged.

**Validates: Requirements 15.5, 5.3, 5.6, 5.7**

### Property 7: Page state follows the paste, check again, sample re-check and back rules
For any sequence of actions (Show my yokai with a random review, check again with a random review, sample re-check,
back to the sample) from the start state, compared with a simple model that remembers the last paste and the shown
review: after Show my yokai the shown review is the paste, there is no earlier review and the last paste is the paste;
after check again the earlier review is the model's last paste, or the review shown before when there is no last
paste, and the last paste is the new paste; after the sample re-check the shown review is the after-fix example, the
earlier review is the example and the last paste is unchanged; after back the state equals the start state.
In every state, the source note is "" unless the shown review is a paste, source-note-latest when the earlier review
was a paste, and pasted-note otherwise. Every state is a new frozen object and no input list is changed.

**Validates: Requirements 7.3, 8.4, 9.2, 9.4**

### Property 8: Example evidence round trip and rejection
For any evidence record with keys Q1 to Q5 and lists of items with a known kind and text `name` and `file`,
`parseExampleEvidence(JSON.stringify(record))` gives the same items, each with its `question` set, and an empty Q6.
For any such text changed in one way that breaks the shape (a missing or extra key, Q6 present, an unknown kind,
a non-text field, a list replaced by another value, or text that is not JSON), it gives null.

**Validates: Requirements 10.2, 10.5**

## Testing strategy
Tools: vitest and fast-check, with `pbtParams()` from `src/test-support/num-runs.ts` (100 runs at least, more with
`PBT_NUM_RUNS`). Each property is one fast-check test, tagged in its name or a comment as
`Feature: new-flow, Property N: <title>`. Unit tests cover the fixed examples and the markup.

### New and changed test files
- `src/display/awake.test.ts` (new): properties 1 to 6. The answers generator picks each of Q1 to Q6 from
  Yes, No and Not sure. Examples:
  - the example answers give awake Mokumokuren, Nurarihyon, Amanojaku, Rokurokubi, Gaki and Nurikabe, with `maybe` only for
    Gaki and Nurikabe, and the asleep line "Still asleep: Tsukumogami, Noppera-bō and Zashiki-warashi." (5.9);
  - all No gives no awake yokai and an asleep line with all 9 names;
  - Amanojaku with the example answers has waking questions Q1 and Q3, and its answers line has the unsure mark after
    the Q3 short answer only.
- `src/demo/page-state.test.ts` (rewritten): property 7, plus examples: start state; Show my yokai after a
  check again forgets the comparison; check again from the example compares with the example and shows pasted-note;
  check again after a paste shows source-note-latest; the sample re-check keeps the last paste, and a check again after
  it compares with that paste.
- `src/demo/samples.test.ts` (rewritten):
  - `loadSamples()` does not throw; 15 comments and 20 after-fix comments;
  - the answers equal `samples/bakery-answers.json` read as plain JSON, and equal the example answers;
  - `describeHints({ evidence })` equals the example hint table of the requirements, line by line (6.3, 10.2);
  - `samples/bakery-evidence.json` contains no hint text (no "Found", no "Nothing found", no "cannot tell") (10.2);
  - `scanFolder("moonlight-bakery", [one server.js file])`, with a small server file written in the test with the
    same kinds of lines as the bakery app (a `WWW-Authenticate` header, an `<input type="tel" name="phone">` and
    `fetch("https://api.sendgrid.com/v3/mail/send")`), gives the same evidence for Q1 to Q5 and the same answers as
    the example data;
  - with the example answers: 4 at Banish now (3 vulnerability, 1 logic-bug), 8 at Banish soon, 3 at Leave it be (8.5);
  - `compareBanishNow(example, afterFix, answers)`: tiles Nurarihyon 3 → 0 BANISHED and Amanojaku 1 → 1 STILL HERE,
    and `describeRecheckSummary` gives "3 of 4 banished. 1 still needs banishing." (9.7);
  - property 8;
  - `src/demo/samples.ts` imports exactly the four bakery files and none of `review.json`, `answers.json`,
    `review-after.json`; `samples/review.json` and `samples/answers.json` still exist; `samples/review-after.json`
    does not (10.4).
- `src/display/cards.test.ts`: the `describeSummary` and `describeHook` blocks are deleted.
- `src/display/texts.test.ts`:
  - `describeKeyTable("new flow texts", "Demo page: new flow", FLOW_TEXTS, FLOW_KEYS)`, and the two small tables
    ("Short answers" against `SHORT_ANSWERS` for Q1 to Q6, "Short yokai lines" against `SHORT_YOKAI_LINES` for the 9
    categories, each table holding exactly those keys). `FLOW_KEYS` holds exactly the 21 keys of the main table
    (header `Key | Text`). The small tables are read under their `###` headings: "Short answers" with the header
    `Question | Short answer`, "Short yokai lines" with the header `category | Short line`;
  - the rows of "Short yokai lines" are in the order of `YOKAI_ORDER`;
  - the section "Demo page: new flow" comes right after "Demo page: folder labels" and right before
    "Decorations (Japanese)" (14.1);
  - the Hook and "Demo page: top of the page" `describeKeyTable` blocks are replaced by one test that the removed
    texts are still in texts.md word for word: the HOOK line, the hook-, counter-, lanterns-, step-, wakes-up rows,
    and the Demo page rows sample-note, summary, summary-one, questions-heading, questions-note and paste-next-hint,
    written out in the test (1.4);
  - "every key in the Demo page table has a DEMO_TEXTS entry" excludes page-heading and those six removed keys;
  - the decorations test no longer reads `DECORATIONS.stepNumbers`; it still checks that the table has its four keys.
- `src/demo/contrast.test.ts`: a new block "new flow parts" with one named row per pair, read from style.css:

  | Part | Text colour | Background |
  |---|---|---|
  | moods-lead, example-note, results-guide, disclaimer, asleep line | muted | bg |
  | mood labels | now, soon, leave | surface |
  | mood lines, nine short lines, answers-note | muted | surface |
  | nine names | each yokai colour | surface |
  | awake names | each yokai colour | surface-2 |
  | woke-tag on an awake yokai (red) | now | surface-2 |
  | woke-tag on a maybe-awake yokai (yellow), woke-maybe | soon | surface-2 |
  | short lines and answers lines in awake entries | muted | surface-2 |
  | headings and the answers toggle | text | bg, surface |

  All must reach 4.5:1. The colour table stays as it is (no new colour properties).
- `src/demo/layout.test.ts` (new, text checks on `index.html` and `style.css`):
  - the ids appear in the page order of this design (moods, intro, nine, howto, example-note, folder, awake,
    request, results, check-again, footer) (1.1);
  - none of `count-total`, `summary`, `hook`, `lantern-row`, `lanterns-caption`, `steps`, `step-label-`,
    `questions-heading`, `paste-next-hint` is in index.html (1.3);
  - one `<h1>`; the `h2` and `h3` ids of 13.1; `details#answers` without `open` (6.1);
  - `#counters` has `aria-live="polite"` and `aria-atomic="true"` (13.2); `#recheck-box` has `aria-describedby="recheck-privacy"`
    and a `<label for="recheck-box">` (13.4); `#folder-result`, `#review-copy-status` and `#copy-all-status` keep
    `role="status"` (13.3);
  - style.css has the `.still` and `.awake-art` motion rules and the nine part media queries at 40rem and 21rem (3.3, 12.2, 12.3).
- `src/demo/privacy.test.ts`: unchanged; it lists `src/demo/` and `src/display/` and so scans `awake.ts`; its textarea
  check covers both boxes (14.5).
- `src/demo/motion.test.ts`, `src/demo/folder.test.ts`, `src/display/folder.test.ts` and all engine, input and CLI
  tests: unchanged and passing.

### Commands
`cmd /c "npm test"` and `cmd /c "npm run build"` pass (15.6). `git diff --stat` shows no change under `src/engine/`,
`src/input/` and the non-test files of `src/cli/` (14.4). A search for True Name, true-name, trueName, TrueName and
true_name finds the name only in the allowed places (14.7).

### Final check (Playwright MCP, built page)
1. `cmd /c "npm run build"`, then `cmd /c "npm run preview"` in the background.
2. Open http://localhost:4173/ at 1920×1080. Report the order of the parts from the top by their `offsetTop`
   (title, moods, introduction, nine, folder, awake, request, results, check again, footer) (15.8). Check: the
   example shows 15 comments, the counts 4, 8 and 3, the awake part of 5.9, the answers part closed, an empty folder
   result. Save a full-page screenshot.
3. Resize to 1280×800 and to 390×844 and save full-page screenshots (15.7). At 390 and at 320 wide check
   `document.documentElement.scrollWidth <= window.innerWidth` and that the nine part has 2 and 1 columns (3.3, 13.7).
4. Open the answers part, change Q3 to No and back; check the awake part and the counts change at once, the hints stay
   and the answers part stays open (6.4, 6.5).
5. Press the sample re-check button; check Nurarihyon BANISHED (3 → 0), Amanojaku STILL HERE (1 → 1), the summary
   "3 of 4 banished. 1 still needs banishing." and that the focus is on the panel; save a screenshot of the check again
   part (9.5, 9.7, 15.9).
6. Paste the content of `samples/bakery-review-1.json` into the Step 1 box and press Show my yokai: the panel is hidden,
   the focus is on results-heading, pasted-note is shown. Paste `samples/bakery-review-2.json` into the check again box
   and press recheck-button: the panel shows the comparison, source-note-latest is shown. Paste broken text into the
   check again box: the problems appear in that part only and nothing else changes. Press Back to the sample: both
   boxes are empty and the example is back.
7. Reload, set `C:\Users\youta\moonlight-bakery` on `#folder-input` with Playwright's file setting, and check that the
   answers, the hints and the awake part equal the example; press the "Check or change them" link and check the answers part opens
   and the address does not change (4.3, 4.4, 10.6, 15.10).
8. With reduced motion emulated, check that no drawing moves and the Banish now cards are shown at once (12.4).
9. Check with the network list that no request was made after loading, and that the console is empty (14.5).
10. Save all screenshots outside the repository (for example `C:\Users\youta\new-flow-shots\`), then stop the
    preview server.
