# Design: Yokai demo page

## Overview
A single static page, built with Vite and plain TypeScript. When the page is built, Vite bundles the two
sample files as text. In the browser, the page checks them with spec 1's checkers, runs spec 2's engine,
and draws the cards. Every change of an answer runs the engine again and redraws the three card lists.

The user can also paste their AI's review into a text box. The page checks it with the same `parseComments`
as the CLI, shows spec 1's messages if something is wrong, and otherwise shows cards for the pasted review
instead of the sample. A button goes back to the sample. The pasted text stays in the page's memory only.

The code is split in two new folders:

- `src/display/` (display code): pure, no DOM. Holds every user-facing text from texts.md, the
  category-to-yokai table, the request builder, the card builder and the check of pasted text.
  Tested with vitest and fast-check. The CLI also takes its urgency labels from here.
- `src/demo/` (page code): browser only. Loads the samples, builds the DOM, handles answer changes,
  folding, copying and pasting. Checked by hand, plus small tests for the samples, the colours and privacy.

All page texts, including those for pasting, were approved and are in the "Demo page" section of texts.md.

## Architecture

### File layout
```
index.html                         (new) page skeleton, Vite entry; page title and heading
vite.config.ts                     (new) base "./", build.outDir "dist/demo"
.github/workflows/deploy-demo.yml  (new) manual workflow: test, build, publish to GitHub Pages
package.json                       (changed) vite dev dependency; dev, build, preview scripts
src/display/urgency.ts             (new) URGENCY_LABELS, URGENCY_MEANINGS (moved from src/cli/results.ts)
src/display/yokai.ts               (new) YOKAI: category → yokai name and "What happens?" text
src/display/requests.ts            (new) REQUEST_FRAME, FIX_BY_CATEGORY, buildRequest
src/display/page-texts.ts          (new) tagline, hook, questions, answer labels, card labels,
                                         review request, demo page texts
src/display/cards.ts               (new) buildCardGroups, describeSummary, describeGroupHeading
src/display/paste.ts               (new) checkPastedReview
src/display/texts.test.ts          (new) every text constant matches docs/en/texts.md word for word
src/display/requests.test.ts       (new) tests for buildRequest
src/display/cards.test.ts          (new) tests for the card builder
src/display/paste.test.ts          (new) tests for checkPastedReview
src/demo/vite-env.d.ts             (new) Vite client types (for the ?raw imports)
src/demo/samples.ts                (new) bundles and checks the sample files
src/demo/samples.test.ts           (new) the samples load and match the hook
src/demo/copy.ts                   (new) copyText: clipboard with a failure result
src/demo/render.ts                 (new) DOM builders for questions, groups, cards, problem messages
src/demo/main.ts                   (new) entry: state, events, redraw
src/demo/style.css                 (new) night theme
src/demo/contrast.test.ts          (new) colour pairs in style.css meet the contrast minimums
src/demo/privacy.test.ts           (new) no storage, network or console use; paste box settings
src/cli/results.ts                 (changed) imports and re-exports the urgency texts from src/display/
```
Nothing in `src/engine/` or `src/input/` changes.

### Dependency direction
```
demo ──► display ──► engine
  │         │
  │         └──► input (parseComments, describeProblem, fill)
  └──► input (parseComments, parseAnswers, describeFileProblems)
cli ──► display, input, engine
```
`display` and `demo` never import from `cli`. `engine` imports nothing outside `src/engine/`.
`display` uses `fill` from `src/input/messages.ts`, which spec 2 exported for this kind of use;
it fills all placeholders in one pass, so comment text is never treated as a placeholder.

Alternative considered: one folder `src/demo/` for everything. Rejected because the CLI needs the urgency
labels too (spec 2 planned to move them to a shared display module), and keeping the pure part apart lets it be
tested in Node without a DOM.

### Reading the sample files
`src/demo/samples.ts` imports both files with Vite's `?raw` suffix, so they are bundled as text at build time:
```ts
import reviewText from "../../samples/review.json?raw";
import answersText from "../../samples/answers.json?raw";
```
Then it runs `parseComments` and `parseAnswers` from `src/input/`. Checked beforehand: `tsc --noEmit`
with `module: NodeNext` accepts these imports as `string` once `vite/client` types are referenced.

Alternatives considered:
- *Fetch the files at run time*: needs copying `samples/` into the build and a message for a failed download.
- *Import them as JSON objects*: skips spec 1's checks, or needs `JSON.stringify` just to check them again.

Bundling as text keeps the page to its own files, uses the same checks as the CLI and has no failure at run time.

### Pasted text stays in the page
- The paste box is a `<textarea>` that is not inside a `<form>`, and the show button is `type="button"`.
  Nothing is submitted, so the text never goes into an address or a request.
- The text is read from the box only when the show button is pressed, checked in memory, and kept only as the
  checked comments in a variable in `main.ts`. Reloading or closing the page drops it.
- The box has `autocomplete="off"` (browsers then do not restore its contents after a reload),
  `spellcheck="false"` (some browsers can send text to an online spelling service), and `autocapitalize="off"`.
- The page code uses no cookies, `localStorage`, `sessionStorage`, IndexedDB, `history.pushState` or
  `history.replaceState`, no `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` or `EventSource`, and no `console`.
  `privacy.test.ts` checks this with a text scan.
- What the page cannot control: browser extensions the user installed can read any page. The privacy note does
  not promise more than the page does.

### Vite and GitHub Pages
`vite.config.ts`:
```ts
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: { outDir: "dist/demo", emptyOutDir: true },
});
```
- `base: "./"` makes every asset path relative, so the page works at `/true-name/`, at `/` on a local preview,
  or under any other repository name. Alternative considered: `base: "/true-name/"`. That ties the code to
  the tool name (tech.md "Naming") and breaks if the repository is renamed.
- `index.html` stays at the repository root (Vite's default root), so vitest keeps reading `vite.config.ts`
  with the same root and finds the same tests as before. A config with `root: "src/demo"` was rejected
  because vitest would then look for tests only under `src/demo/`.
- `dist/demo/` is inside the git-ignored `dist/`.
- The built page uses `<script type="module">`. Browsers block that for pages opened straight from disk
  (`file://`), so the page is checked with `npm run preview`.

Scripts added to package.json:
```json
"dev": "vite",
"build": "tsc --noEmit && vite build",
"preview": "vite preview"
```
Dev dependency: `vite@^5` (vitest 2 already installs Vite 5.4, so no second copy is added).
Run on this machine through cmd, for example `cmd /c "npm run dev"`.

`.github/workflows/deploy-demo.yml`:
```yaml
name: Publish demo page
on:
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: false
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist/demo
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```
- Started by hand only (`workflow_dispatch`). While the repository is private, GitHub Pages is not available on
  the free plan, so a run on every push would fail every time. After the repository is public, set
  Settings → Pages → Source to "GitHub Actions", run the workflow once, and add `push: branches: [main]` if wanted.
- Permissions are the minimum the Pages actions need.
- The action versions above are the ones known when this design was written. Task 12 checks the current
  major versions in the official GitHub documentation before writing the file.

## Data Models

### Texts (`src/display/`)
All texts are plain `string` constants, word for word from texts.md. Tables use `Record` over the engine's
key types, so a missing category, question or level fails type checking.

```ts
// urgency.ts (moved from src/cli/results.ts, unchanged)
export const URGENCY_LABELS: Readonly<Record<Urgency, string>>;
export const URGENCY_MEANINGS: Readonly<Record<Urgency, string>>;

// yokai.ts
export interface YokaiRow { readonly name: string; readonly whatHappens: string }
export const YOKAI: Readonly<Record<Category, YokaiRow>>;

// requests.ts
export const REQUEST_FRAME: string;                      // the frame, lines joined with "\n"
export const FIX_BY_CATEGORY: Readonly<Record<Category, string>>;

// page-texts.ts
export const TAGLINE: string;
export const HOOK: string;
export const QUESTION_TEXTS: Readonly<Record<QuestionId, string>>;
export const ANSWER_LABELS: Readonly<Record<Answer, string>>;   // "Yes", "No", "Not sure"
export const CARD_LABELS: {
  readonly whatHappens: string;   // "What happens?"
  readonly whatToDo: string;      // "What to do"
  readonly copyButton: string;    // "Copy request"
  readonly copied: string;        // "Copied! Paste this to the AI that built your app."
};
export const REVIEW_REQUEST: string;                     // the code block, lines joined with "\n"
export const DEMO_TEXTS: {                               // "Demo page" section of texts.md
  readonly sampleNote: string;
  readonly summary: string;          // has {count} and {total}
  readonly questionsHeading: string;
  readonly questionsNote: string;
  readonly groupHeading: string;     // has {level} and {count}
  readonly copyFailed: string;
  readonly howToHeading: string;
  readonly howToLead: string;
  readonly reviewCopyButton: string;
  readonly reviewCopied: string;
  // pasting (see "Paste texts")
  readonly pasteLabel: string;
  readonly pastePrivacy: string;
  readonly pasteButton: string;
  readonly pasteEmpty: string;
  readonly pasteProblemsHeading: string;
  readonly pasteNotJson: string;
  readonly pasteNotList: string;
  readonly pasteTip: string;
  readonly pastedNote: string;
  readonly backToSample: string;
};
```
`ANSWER_LABELS` keeps the shown words on the display side, even though they equal the engine's values today.
The page heading and title (`page-heading`, "True Name") are written only in `index.html`, so the tool name stays
out of the code.

### Cards (`src/display/cards.ts`)
```ts
export interface Card {
  readonly comment: ReviewComment;   // the same object the engine returned
  readonly urgency: Urgency;
  readonly urgencyLabel: string;
  readonly yokaiName: string;
  readonly whatHappens: string;
  readonly request: string;
}

export interface CardGroup {
  readonly urgency: Urgency;
  readonly label: string;
  readonly meaning: string;
  readonly cards: readonly Card[];
}
```

### Result of checking pasted text (`src/display/paste.ts`)
```ts
export type PasteCheck =
  | { readonly ok: true; readonly comments: readonly ReviewComment[] }
  | { readonly ok: false; readonly kind: "empty"; readonly message: string }
  | {
      readonly ok: false;
      readonly kind: "problems";
      readonly heading: string;
      readonly messages: readonly string[];   // one per problem, in parseComments' order
      readonly tip: string;
    };
```

### Page state (`src/demo/main.ts`)
- `sample`: the checked sample comments. Never changes.
- `shown`: `{ source: "sample" | "pasted"; comments: readonly ReviewComment[] }`. Starts as the sample.
  Replaced as a whole when the user shows pasted cards or goes back.
- `answers`: the current `Answers`. Replaced by a new object on each change (`{ ...answers, [question]: answer }`).
  Kept when `shown` changes.
- Open or closed state of the two folded groups lives in the `<details>` elements themselves.
  The redraw never replaces those elements, only the card lists inside them.
- The paste box keeps whatever the user typed; the page reads it only when the show button is pressed.

## Components and Interfaces

### `buildRequest(comment: ReviewComment): string` (`requests.ts`)
```ts
return fill(REQUEST_FRAME, {
  file: comment.file,
  title: comment.title,
  detail: comment.detail,
  fix: FIX_BY_CATEGORY[comment.category],
});
```
One pass of `fill`, so a `{fix}` or `$&` inside the title, file or detail is kept as written, and the
`{fix}` line is never scanned again. `id` and `severity` are not used.

For the example comment in product.md the result is:
```
A code review found this problem in src/api.ts:
"API key is written directly in the code"
The key for the payment service is in src/api.ts line 12.

Move the secret key out of the code into a safe setting that is not shared publicly, and tell me how to set it. Tell me if I should replace the key with a new one.

Do not change anything else. When you are done, explain what you changed in simple words.
```

### `buildCardGroups(comments, answers): readonly CardGroup[]` (`cards.ts`)
1. `groups = groupByUrgency(assessComments(comments, answers))`.
2. For each `urgency` in `URGENCIES` (1, 2, 3), return a `CardGroup` with `URGENCY_LABELS[urgency]`,
   `URGENCY_MEANINGS[urgency]` and one `Card` per comment in `groups[urgency]`, in that order:
   `yokaiName` and `whatHappens` from `YOKAI[comment.category]`, `request` from `buildRequest(comment)`,
   `urgencyLabel` from `URGENCY_LABELS[urgency]`.

Always three groups, in the order 1, 2, 3. Pure: no DOM, does not change its inputs.

### `describeSummary(total: number, banishNow: number): string` and `describeGroupHeading(group: CardGroup): string` (`cards.ts`)
`fill(DEMO_TEXTS.summary, { total, count: banishNow })` and
`fill(DEMO_TEXTS.groupHeading, { level: group.label, count: group.cards.length })`, numbers as decimal text.

### `checkPastedReview(text: string): PasteCheck` (`paste.ts`)
1. If `text.trim() === ""`: `{ ok: false, kind: "empty", message: DEMO_TEXTS.pasteEmpty }`.
2. `result = parseComments(text)`. This is spec 1's function unchanged, so it removes a BOM, outer spaces and code
   fences, and accepts capital letters in `severity` and `category`, exactly as the CLI does.
3. If `result.ok`: `{ ok: true, comments: result.value }`.
4. Otherwise: `{ ok: false, kind: "problems", heading: DEMO_TEXTS.pasteProblemsHeading,
   messages: result.problems.map(describePastedProblem), tip: DEMO_TEXTS.pasteTip }`.

`describePastedProblem(problem)`:
- `comments-not-json` → `DEMO_TEXTS.pasteNotJson`, `comments-not-list` → `DEMO_TEXTS.pasteNotList`.
- Every other kind → `describeProblem(problem, "")` from `src/input/messages.ts`, word for word as in the CLI.
  The path argument is only used by `file-not-found` and `file-unreadable`, which `parseComments` never returns.

Not used for pasted text: `file-heading` (its quote marks around a file name do not fit), and `comments-tip`
(it says "put only the list it returns into this file"). They are replaced by `paste-problems-heading` and `paste-tip`.

Pure: never throws, does not touch the DOM, keeps nothing between calls.

### `loadSamples()` (`src/demo/samples.ts`)
```ts
export function loadSamples(): { readonly comments: readonly ReviewComment[]; readonly answers: Answers };
```
Runs `parseComments(reviewText)` and `parseAnswers(answersText)`. If either is not ok, throws an `Error` whose
message lists the problems with `describeFileProblems` (for developers; the tests make sure this never ships).

### `copyText(text: string): Promise<boolean>` (`src/demo/copy.ts`)
Returns `true` after `navigator.clipboard.writeText(text)` succeeds. Returns `false` when `navigator.clipboard`
is missing (pages not served over HTTPS or localhost) or the promise rejects. Never throws.

### Page structure (`index.html` + `src/demo/render.ts`)
```
<html lang="en">
<head>  <title>True Name</title>, <meta name="description"> with the tagline, style.css, main.ts
<body>
  <header>
    <h1>True Name</h1>
    <p> tagline
    <p> hook
    <p id="summary" aria-live="polite"> summary line
  </header>
  <main>
    <section aria-labelledby="questions-heading">
      <h2> questions heading     <p> questions note
      6 × <fieldset><legend>Q text</legend> 3 × <label><input type="radio" name="Q1" value="Yes"> Yes</label></fieldset>
    </section>
    <div class="source">
      <p id="source-note" tabindex="-1"> sample note | pasted note
      <button id="back-to-sample" type="button" hidden> back-to-sample
    </div>
    <section aria-labelledby="group-1-heading">        Banish now, always open
      <h2 id="group-1-heading"> group heading    <p> meaning    <div class="cards"> cards
    </section>
    <details>                                          Banish soon, closed at first
      <summary><h2> group heading</h2></summary>   <p> meaning   <div class="cards"> cards
    </details>
    <details>                                          Leave it be, closed at first (same shape)
    <section aria-labelledby="howto-heading">
      <h2> how-to heading   <p> how-to lead   <pre> review request
      <button type="button"> review copy button   <p role="status">
      <label for="paste-box"> paste label
      <p id="paste-privacy"> privacy note
      <textarea id="paste-box" rows="8" aria-describedby="paste-privacy"
                autocomplete="off" spellcheck="false" autocapitalize="off"></textarea>
      <button id="paste-button" type="button"> paste button
      <div id="paste-problems"> (empty until the button is pressed with bad or no text)
    </section>
  </main>
```
`index.html` holds only the empty skeleton, the heading, the title and the paste box with its attributes.
Every other text is set from TypeScript with `textContent`, so all texts come from `src/display/` and nothing is
parsed as HTML. The sample note moved from the header to the source note, so the line that says where the cards
come from sits right above them.

One card (`createCard(card: Card): HTMLElement`):
```
<article class="card level-1">
  <h3> yokai name
  <p class="card-urgency"> urgency label
  <p class="card-title"> comment title
  <h4> What happens?        <p> what-happens text
  <h4> What to do           <pre class="request"> request text
  <button type="button"> Copy request
  <p class="copy-status" role="status">
</article>
```
- The comment title is shown so that cards with the same yokai can be told apart. It is review data, not a new text.
- No element ids are made from comment ids (they may repeat or contain spaces). `<article>` has no label;
  its first heading names it.
- Copy button: on click, `copyText(card.request)`. Success → status text `CARD_LABELS.copied`.
  Failure → status text `DEMO_TEXTS.copyFailed`, and the `<pre>` contents are selected with a `Range`.
  A new click clears the old status first, so the same message is announced again.

Problem messages (`renderPasteCheck(check)` into `#paste-problems`):
- `empty`: `<p tabindex="-1">` with the message.
- `problems`: `<h3 tabindex="-1">` heading, `<ul>` with one `<li>` per message, `<p>` tip.
- After drawing, focus moves to the first element, which brings it into view.

### Answer changes and redraw (`main.ts`)
1. At start: `loadSamples()`, draw the questions with the sample answers checked, draw the empty group
   containers, the review request section and the paste texts, then `redraw()`.
2. One `change` listener on the questions section. It reads the question from the input's `name` and the answer
   from its `value`, and narrows both with `QUESTION_IDS.find(...)` and `ANSWERS.find(...)` (no type assertions).
   Then it replaces `answers` and calls `redraw()`.
3. `redraw()`: `groups = buildCardGroups(shown.comments, answers)`; for each group, set the heading text with
   `describeGroupHeading`, and `replaceChildren` the card list with new cards; set the summary line with
   `describeSummary(shown.comments.length, groups[0].cards.length)`; set the source note to the sample note or the
   pasted note; show the back-to-sample button only when `shown.source` is `"pasted"`.

Focus stays on the radio button the user changed, because the questions are never redrawn. The `<details>`
elements are never redrawn either, so their open or closed state stays as the user left it.
Redrawing all cards on each change is fast enough for a few hundred comments; no diffing is needed.

### Pasting and going back (`main.ts`)
- Show button: `check = checkPastedReview(pasteBox.value)`.
  - `ok`: `shown = { source: "pasted", comments: check.comments }`, clear `#paste-problems`, `redraw()`,
    focus the source note.
  - otherwise: `renderPasteCheck(check)`; cards, answers and `shown` stay as they are.
- Back-to-sample button: `shown = { source: "sample", comments: sample }`, clear `#paste-problems`, `redraw()`,
  focus the source note (the button itself is hidden by the redraw, so focus must move).
- The paste box is not cleared in either case, so the user can fix the text and press the button again.
- Focus moves use the browser's default (instant) scrolling; the page never sets `scroll-behavior: smooth`.

### Keyboard use
- Radio buttons: Tab moves to the checked choice of each question, arrow keys change the choice (native behaviour).
  Each change triggers the redraw at once.
- `<summary>`: Tab reaches it, Enter or Space opens or closes the group (native behaviour).
- Copy, show and back-to-sample buttons are native `<button type="button">`. The paste box is a native `<textarea>`;
  Tab leaves it as usual.
- Focus indicator on every control: `:focus-visible { outline: 3px solid var(--color-focus); outline-offset: 3px }`.
  The radio inputs stay real inputs; they are drawn as pill-shaped choices, and the focus outline is drawn on the
  label with `:has(:focus-visible)`. Elements focused by the page (`tabindex="-1"`) get the same outline.

### Look (`style.css`)
Night sky with a moon and paper lanterns, made with CSS only (gradients, borders, shadows). No images, no web fonts:
headings use the system serif stack, body text the system sans-serif stack, 1.0625rem, line height 1.6,
content at most 60rem wide. Cards sit in a grid (`repeat(auto-fill, minmax(min(100%, 18rem), 1fr))`), so one
column at 320px. `<pre>` uses `white-space: pre-wrap` and `overflow-wrap: anywhere`, so long lines wrap.
The paste box is full width, monospace, and can be made taller. Each level gets an accent colour on the card's
left border and urgency label: lantern orange for Banish now, moon yellow for Banish soon, mist green for Leave it be.
Hover effects are small; under `prefers-reduced-motion: reduce` all transitions are off.

Colours are CSS custom properties in `:root`. Contrast ratios (WCAG formula, checked when writing this design):

| Property | Value | Used on | Ratio |
|---|---|---|---|
| `--color-bg` | `#0e1024` | page | |
| `--color-surface` | `#1a1d3a` | cards, fieldsets, paste box | |
| `--color-text` | `#eeeaf6` | main text | 15.86 on bg, 13.85 on surface |
| `--color-muted` | `#bdb8d6` | meanings, notes | 9.83 on bg, 8.58 on surface |
| `--color-lantern` | `#f2a65a` | Banish now accent, buttons | 8.10 on surface |
| `--color-moon` | `#e8d48b` | Banish soon accent | 11.10 on surface |
| `--color-mist` | `#9cc5b8` | Leave it be accent | 8.66 on surface |
| `--color-button-text` | `#1a1022` | text on lantern buttons | 9.09 on lantern |
| `--color-focus` | `#ffd166` | focus outline | 13.02 on bg, 11.37 on surface |
| `--color-border` | `#6c6a9c` | control and card borders | 3.74 on bg, 3.26 on surface |

Problem messages use `--color-text` on `--color-surface` with a lantern-coloured left border, not red text,
so they stay readable. The implementer may adjust the colours, but `contrast.test.ts` keeps the minimums.

### Demo page texts
**Approved and added to docs/en/texts.md** as the `## Demo page` section after "Results (CLI)".
texts.md is now the source of truth; wording changes go there, not into this design.

### Paste texts
**Approved, including `paste-not-json` and `paste-not-list`, and added to docs/en/texts.md** as rows of the
`## Demo page` table after `review-copied`. texts.md is now the source of truth. The draft is kept below for its reasons.

> | Key | Text |
> |---|---|
> | paste-label | Paste your AI's answer here |
> | paste-privacy | What you paste stays on this page. It is not sent anywhere and is not saved, so it is gone when you close or reload the page. |
> | paste-button | Show my yokai |
> | paste-empty | Paste your AI's answer into the box first. |
> | paste-problems-heading | Problems in the text you pasted: |
> | paste-not-json | This text could not be read as review comments. It may have extra words before or after the list, or part of the list may be missing. |
> | paste-not-list | This text should hold a list of review comments that starts with [ and ends with ]. |
> | paste-tip | To fix this, give the review request to your AI again and paste only the list it returns. You can also show these messages to your AI and ask it to correct the list. |
> | pasted-note | These cards come from the review you pasted. |
> | back-to-sample | Back to the sample |

Choices behind the draft:
- **What replaces the file name.** Only `file-heading` uses `{path}` among the messages pasted text can get.
  Filling it with a word gives `Problems in "the text you pasted":`, with odd quote marks. A separate heading,
  `paste-problems-heading`, reads better. All other messages (`comment-not-object`, `field-missing`, `field-not-text`,
  `field-empty`, `severity-invalid`, `category-invalid`) have no file name and are used exactly as in the CLI.
- **`paste-not-json` and `paste-not-list`.** The CLI texts `comments-not-json` and `comments-not-list`
  begin with "This file", which is wrong for pasted text. These change only "This file" to "This text".
- **`paste-tip`** follows `comments-tip`, with "put only the list it returns into this file" changed to
  "paste only the list it returns".
- **`paste-empty`** is needed because spec 1 gives `comments-not-json` for empty text, which talks about extra words
  and missing parts and would confuse someone who pasted nothing.
- **`paste-privacy`** says only what the page really does (see "Pasted text stays in the page"). Reloading clears
  the box because of `autocomplete="off"`.
- **`pasted-note`** replaces `sample-note` in the source note, so the page never says "sample" about the user's own review.
- No success message: the source note changes to `pasted-note` and gets the focus, and the summary line updates,
  which together say that the cards are ready.

## Error Handling
- **Broken sample files.** `loadSamples` throws with spec 1's messages, so the page shows nothing and the browser
  console shows the reason. This is a developer error only: `samples.test.ts` fails first, and the workflow runs
  `npm test` before building, so a broken sample is never published.
- **Nothing pasted.** The show button with an empty or blank box shows `paste-empty` and changes nothing else.
- **Pasted text with problems.** All problems are listed, in `parseComments` order, under `paste-problems-heading`,
  followed by `paste-tip`. The cards, the answers and the source stay as they were, so a mistake never wipes
  the cards the user was looking at. The messages stay until the button is pressed again or the user goes back.
- **An empty list (`[]`).** Not a problem, as in spec 1: the page shows the pasted note and three groups with 0.
- **Copying fails.** `copyText` returns `false` instead of throwing. The page shows the copy-failed text and selects
  the text so the user can copy it by hand (Requirement 7.3).
- **Unknown values from the page.** The change handler ignores any input whose `name` or `value` is not a known
  question or answer. This cannot happen with the page's own markup; it keeps the code free of type assertions.
- **No other errors.** The engine and the display code have no other error cases, and the page makes no network
  requests after loading.

## Correctness properties
Checked with fast-check in `src/display/cards.test.ts`, `src/display/requests.test.ts` and `src/display/paste.test.ts`,
using generators from the real constants (`SEVERITIES`, `CATEGORIES`, `ANSWERS`, `QUESTION_IDS`) as in spec 2.

1. **Every comment is on exactly one card.** For any comments and answers, `buildCardGroups` returns three groups
   with urgencies 1, 2, 3 in that order, and the cards' `comment` objects, taken group by group, hold each input
   object exactly as many times as it appears in the input. _(1.3, 4.1, 10.6)_
2. **Cards follow the engine.** For any comments and answers, for each level, the group's `comment` objects are
   identical (`===`), in order, to `groupByUrgency(assessComments(comments, answers))[level]`, and every card's
   `urgency` and `urgencyLabel` match its group. _(3.4, 4.3, 4.5, 5.2)_
3. **"Not sure" and "Yes" give the same cards.** Swapping `Yes` and `Not sure` on any set of questions gives
   deep-equal groups. _(3.4)_
4. **Each card shows its category's yokai.** For any comment, the card's `yokaiName` and `whatHappens` equal
   `YOKAI[comment.category]`. _(5.1, 5.4, 5.7)_
5. **The request is the frame filled in, exactly.** For any comment, `buildRequest(comment)` equals a template
   literal written in the test from the texts.md frame, with `comment.file`, `comment.title`, `comment.detail`
   and `FIX_BY_CATEGORY[comment.category]` in place. The generator often puts `{fix}`, `{title}`, `{file}`,
   `{detail}`, `$&`, `$1` and line breaks into the text fields. _(6.1, 6.2, 6.3)_
6. **Same input, same output.** For any comments and answers (deeply frozen), calling `buildCardGroups` twice,
   or on a `structuredClone` of the inputs, gives deep-equal groups, and the inputs are not changed. _(6.4)_
7. **Pasted text is read exactly like the CLI's review file.** For any string that is not blank,
   `checkPastedReview(text).ok` equals `parseComments(text).ok`; when ok, the comments deep-equal
   `parseComments(text).value`; when not, there is one message per problem, in the same order, and each message
   equals `describeProblem(problem, "")`, except `comments-not-json` and `comments-not-list`, which give
   `paste-not-json` and `paste-not-list`. Inputs include valid comment lists wrapped in code fences with random capital letters in
   `severity` and `category`. _(10.2, 10.4, 10.5, 10.6)_
8. **Blank text is "empty".** For any string made only of spaces, tabs and line breaks (including the empty string),
   `checkPastedReview` gives `kind: "empty"` with `paste-empty`. _(10.3)_
9. **Checking never fails.** For any string, `checkPastedReview` returns a `PasteCheck` and never throws;
   no message contains a placeholder (`{label}`, `{position}`, `{field}`, `{value}`, `{path}`) that the tool should
   have filled. _(10.4)_

## Testing strategy
- **Text check** (`src/display/texts.test.ts`): reads docs/en/texts.md with `fs` and checks every constant word for word:
  - each `YOKAI` row appears as the line `| category | name | whatHappens |`;
  - each `FIX_BY_CATEGORY` row as `| category | fix |`; `REQUEST_FRAME` and `REVIEW_REQUEST` as the exact
    content of their code blocks;
  - each `QUESTION_TEXTS` entry as `| Q1 | text |`; each card label, urgency label and meaning as its table row;
  - `TAGLINE` and `HOOK` as whole lines; each `DEMO_TEXTS` entry as `| key | text |` in the "Demo page" section;
  - the `<title>`, `<h1>` and meta description in `index.html` equal `page-heading` and the tagline;
  - all 9 yokai names are different. _(2.1, 3.1, 4.2, 5.7, 6.2, 9.1, 10.1, 13.4)_
- **Request tests** (`src/display/requests.test.ts`): the product.md example as the literal text shown above;
  property 5; a title holding `{fix}` and `$&` as an example. _(6.1, 6.2, 6.3, 6.4)_
- **Card tests** (`src/display/cards.test.ts`): properties 1, 2, 3, 4 and 6; an empty list gives three empty groups;
  `describeSummary` and `describeGroupHeading` leave no `{total}`, `{count}` or `{level}`. _(1.3, 4.1, 4.3, 4.4, 5.1, 5.2)_
- **Paste tests** (`src/display/paste.test.ts`): properties 7, 8 and 9, and examples: the product.md example comment
  wrapped in `` ```json `` with `\r\n` line breaks and `"severity": "High"` loads; `[]` loads as no comments;
  words before the list give the not-json message; `{}` gives the not-list message; a comment without `title` gives
  the CLI's `field-missing` text; an unknown category gives the CLI's `category-invalid` text with the value as written;
  the heading and tip are `paste-problems-heading` and `paste-tip`. _(10.2, 10.3, 10.4, 10.5, 10.6)_
- **Sample tests** (`src/demo/samples.test.ts`, run by vitest, which supports `?raw`): `loadSamples()` does not throw;
  127 comments; the answers equal `samples/answers.json`; with those answers, Banish now has 8 cards; the numbers in
  `HOOK` (127 and 8) equal those counts. _(1.1, 1.2, 1.4, 2.4, 3.3)_
- **Privacy check** (`src/demo/privacy.test.ts`): a text scan, like spec 2's purity check.
  - Every non-test `.ts` file in `src/demo/` and `src/display/` contains none of the whole words `localStorage`,
    `sessionStorage`, `indexedDB`, `cookie`, `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource`,
    `console`, `pushState`, `replaceState`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`. Code comments avoid these words.
  - `index.html` has no `<form`, and its `<textarea>` has `autocomplete="off"` and `spellcheck="false"`.
  - `index.html` and `style.css` contain no `http:`, `https:`, `@import` or `url(`, so nothing is loaded from other sites.
  _(10.10, 10.11, 11.1, 11.8, 12.7)_
- **Contrast test** (`src/demo/contrast.test.ts`): reads the `:root` custom properties from `style.css` and checks
  each pair in the table above with the WCAG formula: text pairs at least 4.5, focus and border pairs at least 3. _(11.2)_
- **CLI tests**: the existing `src/cli/results.test.ts` keeps passing without changes after the urgency texts move. _(13.3)_
- **By hand** (final task), with `cmd /c "npm run build"` and `cmd /c "npm run preview"` in Chrome or Edge:
  - with only the keyboard: reach every question, change answers with arrow keys, open and close both folded groups,
    copy a request and the review request, paste a review and show it, go back to the sample;
    the focus outline is always visible;
  - changing Q1 to `No` moves cards between groups and updates the summary and the headings at once;
    an opened group stays open;
  - pasting a copied request into a text editor gives the same text as the card;
  - pasting the content of `samples/review.json` wrapped in `` ```json `` shows 127 cards and the pasted note;
    pasting broken text shows the messages and keeps the cards; the back button brings the sample back;
  - after showing pasted cards, reloading the page gives an empty paste box and the sample;
  - the network panel shows no requests after the page has loaded, also while pasting;
  - at 320px wide nothing scrolls sideways; with "reduce motion" on, nothing moves;
  - `dist/demo/index.html` refers to its files with `./` paths.
- Test files sit next to the source under `src/` so the save hook runs them.
