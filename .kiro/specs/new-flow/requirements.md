# Requirements Document

Spec: New flow for the demo page

## Introduction
This is the seventh spec. It rebuilds the order of the demo page so that a user can use it by reading from top to bottom,
without a counter, a lantern row or a frame of 4 steps to decode first.

The way the page works stays as it is: the engine (`src/engine/`), reading reviews and answers (`src/input/`),
reading the app's folder, the cards and rows, copying, and comparing two reviews. This spec changes what the page shows,
in which order, and what it shows when it opens.

The new order, from the top:
1. Title: 真名, True Name and the 祓 seal, as today.
2. Three moods: the same yokai (Nurarihyon, `vulnerability`) drawn at urgency levels 1, 2 and 3.
3. Introduction: the tagline and the story.
4. The nine yokai.
5. Step 1, your app: howto-heading, example-note and the folder part.
6. Awake yokai, with the 6 answers folded below them.
7. The review request and the paste box.
8. Results: your yokai.
9. Check again, with its own paste box.
10. Footer: the disclaimer, then "About the Japanese on this page".

The page no longer shows the counter (127 → 8), the summary line, the hook, the lantern row and its caption, the frame of
4 steps and the large questions section. Their texts stay in docs/en/texts.md, because the README and the video use them.

The page has an example: Moonlight Bakery, an imaginary pre-order site. It is shown only when the user presses the
example button (Requirement 18); when the page opens, nothing from the example is shown. Its answers and hints are fixed
data in `samples/`, made from what the folder reading finds in `~\moonlight-bakery`. Its review is
`samples/bakery-review-1.json`, and the sample re-check compares it with `samples/bakery-review-2.json`, the review after
the fixes. Both review files are prepared by the user; this spec does not create or change them.
`samples/review.json` (127 comments) stays for the CLI and the tests.

All new texts were given by the user. They go into docs/en/texts.md as the section "Demo page: new flow", word for word.
No other new text is written; a missing text is asked of the user.

Out of scope: any change to `src/engine/` or `src/input/`, any change to the CLI's behaviour or output, the README,
changes to the two bakery review files, and everything under "Out of scope" in product.md.

Addition (Requirements 16 and 17): a "How it works" button in the title row opens a short explanation of how to use the
page in a modal dialog. The dialog opens only when the button is pressed, never by itself, and its open or closed state
is not saved. Its texts were given by the user and go into docs/en/texts.md as the section "Demo page: how it works".

Change (Requirements 18 and 19): the page showed the example in the awake part and the results part as soon as it opened,
and after a folder was read, before the user had pasted anything, so users took the example for their own app.
Now the page opens empty, the example appears only when the example button is pressed, and reading a folder brings the
results part back to empty unless the user's own review is shown. The back-to-sample button is removed; the example
button does its job. Where an earlier criterion says otherwise, Requirement 18 applies; those criteria say so.

Screen fixes (Requirements 20 and 21): the empty results part left a large gap above the disclaimer, the focus outline
of headings the page focuses itself also showed after a mouse click, the count numbers in the display font looked like
symbols, a small app looked crowded with yokai woken only by "Not sure", and the example's cards did not say where they
came from. A coverage test of the folder scanner also failed now and then. Requirement 20 changes criteria 5.2, 5.4,
5.5, 5.6, 5.10 and 13.5; they say so.

## Glossary
- **Review comment**, **Answers**, **Answer**, **Urgency level**, **Engine**, **Banish now**, **Banish soon**, **Leave it be**: as in specs 1 and 2.
- **Raising answer**: `Yes` or `Not sure`.
- **Demo page**, **Display code**, **Page code**, **Card**, **Row**, **Request text**, **Review request**, **Yokai drawing**, **Decoration**, **Reduced motion**, **Yokai colour**, **Urgency colour**: as in specs 3 and 4.
- **Check again panel**, **Tile**, **Stamp**, **Last paste**, **Earlier review**, **Shown review**: as in specs 4 and 5.
- **Folder part**, **Chosen folder**, **Scanner**, **Evidence**, **Hint**, **Folder result**: as in spec 6 (folder-review).
- **Yokai order**: the order of `YOKAI_ORDER` in `src/display/yokai.ts`: secret-exposure, vulnerability, logic-bug, no-timeout, excessive-scraping, performance, outdated-code, unclear-naming, harmless. It is also the order of the "Short yokai lines" table.
- **New flow texts**: the section "Demo page: new flow" of docs/en/texts.md, with its tables "Short answers" and "Short yokai lines".
- **Short line**: the text of a category in the table "Short yokai lines" (the user's `short-<category>`).
- **Short answer**: the text of a question in the table "Short answers".
- **Moods part**: the section with moods-heading, moods-lead and the three drawings of Nurarihyon.
- **Introduction**: the tagline and the story under the moods part.
- **Nine part**: the section with nine-heading and one entry for each of the 9 yokai.
- **Step 1 part**: the section headed howto-heading, holding example-note, the folder part, the awake part and the request part.
- **Waking questions of a category**: the questions with a raising answer whose categories in the question-to-category table (product.md) include that category, in the order Q1 to Q6.
- **Awake yokai**: a yokai whose category has at least one waking question.
- **Maybe-awake yokai**: an awake yokai whose waking questions are all answered `Not sure`.
- **Asleep yokai**: a yokai that is not awake.
- **Awake part**: the part with woke-heading, woke-lead, one entry per awake yokai, the asleep line and the answers part.
- **Awake entry**: the entry of one awake yokai in the awake part: its drawing, name, tag, short line and answers line.
- **Tag**: the label woke-tag on an awake entry. It is red on an awake yokai that is not maybe-awake, and yellow on a maybe-awake yokai.
- **Answers line**: woke-your-answers with `{answers}` filled in: the short answer of each waking question in the order Q1 to Q6, joined with " · ", each `Not sure` answer followed by a space and answer-unsure-mark.
- **Asleep line**: asleep-line with `{names}` filled in: the English names of the asleep yokai in yokai order, joined with ", " and with " and " before the last one.
- **Answers part**: the folded `details` element headed by answers-toggle, holding answers-note and the 6 questions with their answer choices and hints.
- **Request part**: howto-lead, the review request, its copy button, the paste box and the show button (paste-button).
- **Results part**: the section with results-heading, results-guide, the level count row, the Banish now cards and the Banish soon and Leave it be groups.
- **Level count row**: the three counts for Banish now, Banish soon and Leave it be (today's `#counters`).
- **Check again part**: the section with recheck-heading, its own paste box (recheck-paste-label), recheck-button, the sample re-check button and the check again panel.
- **Footer**: the disclaimer, then the section "About the Japanese on this page".
- **Example**: what the page shows after the example button is pressed: the example review, the example answers and the example hints.
- **Example button**: the button example-button in the folder part.
- **Empty state**: what the results part, the awake part and the check again part show when no review is shown (Requirement 18.1).
- **Example shown**: the shown review is the example review or the example after-fix review.
- **Chosen answers**: the answers the user, a folder or the example button has chosen; a question can be unanswered.
- **Unanswered question**: a question with no chosen answer. For the cards, the why texts and the awake part it counts as `Not sure`.
- **Example review**: `samples/bakery-review-1.json`. **Example after-fix review**: `samples/bakery-review-2.json`.
- **Example folder data**: the new fixed data in `samples/` that holds the answers and the evidence that the scanner gives for `~\moonlight-bakery`.
- **Example answers**: Q1 Yes, Q2 Yes, Q3 Not sure, Q4 Yes, Q5 Not sure, Q6 Not sure.
- **Example hints**: the hints that `describeHints` gives for the example folder data:

  | Q | Hint |
  |---|---|
  | Q1 | Found a password check in server.js. |
  | Q2 | Found a phone number field in server.js. |
  | Q3 | Nothing found in the code. Answer No only if you are sure. |
  | Q4 | Found a call to api.sendgrid.com in server.js. |
  | Q5 | Nothing found in the code. Answer No only if you are sure. |
  | Q6 | True Name cannot tell this from the code. Please answer it yourself. |
- **How texts**: the section "Demo page: how it works" of docs/en/texts.md (how-button, how-heading, how-step-1 to how-step-4, how-example, how-close).
- **How button**: the button how-button in the title row.
- **How dialog**: the native `dialog` element that holds the how texts and is opened with `showModal`.
- **Outside the dialog**: the backdrop around the box of the how dialog, where a pointer press and release both land outside the box.

## Requirements

### Requirement 1: Order of the page
**User Story:** As a non-engineer who built an app with AI, I want the page to explain itself from top to bottom,
so that I can use it by reading and scrolling, without working out a counter or a frame of steps first.

#### Acceptance Criteria
1. THE demo page SHALL show its parts in this order from the top: the title row, the moods part, the introduction, the nine part, the Step 1 part (howto-heading, the folder part with example-note and the example button, the awake part, the request part), the results part, the check again part and the footer.
2. THE title row SHALL stay as it is today: 真名 written vertically with its gloss, the page heading and the 祓 seal, with the how button (Requirement 16) added between the page heading and the seal.
3. THE demo page SHALL no longer show the counter (`{total} → {now}` with its captions), the summary line, the hook, the lantern row, lanterns-caption, the frame of 4 steps, the step labels and the questions section with questions-heading and questions-note.
4. THE texts of the removed parts SHALL stay in docs/en/texts.md unchanged.
5. THE introduction SHALL show the tagline, then the story, both centred.

### Requirement 2: Three moods
**User Story:** As a first-time visitor, I want to see one yokai at its three levels of danger,
so that I understand that my answers decide how urgent a problem is for my app.

#### Acceptance Criteria
1. THE moods part SHALL show moods-heading, then moods-lead, then three drawings of the `vulnerability` yokai side by side, at urgency level 1, 2 and 3 from left to right.
2. THE moods part SHALL show under each drawing the urgency label of its level from "Urgency levels" (Banish now, Banish soon, Leave it be), and under the label mood-1-line, mood-2-line or mood-3-line for level 1, 2 or 3.
3. WHILE reduced motion is off, THE drawing at level 1 SHALL move with the animations of a level 1 drawing, and THE drawings at level 2 and level 3 SHALL stay still.
4. THE three drawings SHALL be decorations; the urgency labels and the mood lines SHALL be text that screen readers read.

### Requirement 3: The nine yokai
**User Story:** As a first-time visitor, I want to see all nine yokai and what each one means,
so that I can recognise them later on my own cards.

#### Acceptance Criteria
1. THE nine part SHALL show nine-heading, then one entry per category in yokai order, laid out as a grid of 3 columns and 3 rows.
2. THE nine part SHALL show in each entry the category's yokai drawing at urgency level 3, about 72 CSS pixels wide, then the yokai's English name, then its short line.
3. WHILE the viewport is 390 CSS pixels wide, THE nine part SHALL show 2 columns; WHILE the viewport is narrower than the width set in design.md, THE nine part SHALL show 1 column.
4. THE drawings of the nine part SHALL be decorations and SHALL stay still.

### Requirement 4: Step 1, your app
**User Story:** As a non-engineer, I want the page to tell me that what I see is an example and how to see my own app,
so that I do not mistake the example for my app.

#### Acceptance Criteria
1. THE Step 1 part SHALL show howto-heading, then the folder part, in which example-note and the example button come right after the folder chooser (Requirement 18.2).
2. THE folder part SHALL keep the texts, controls, rules and behaviour of spec 6 (folder-review), including hiding the folder chooser and its notes where a folder cannot be chosen; example-note and the example button SHALL stay shown there.
3. WHEN a chosen folder with at least one code file has been read, THE demo page SHALL replace the answers and hints with the folder's answers and hints, SHALL update the awake part and the results part at once (the results part as in 18.4), and SHALL show the folder result as in spec 6.
4. THE words "Check or change them" of folder-answers-filled SHALL link to the answers part, and WHEN the user follows the link, THE answers part SHALL open.
5. WHILE no folder has been read, THE folder result SHALL be empty; WHEN the example button is pressed, THE folder result SHALL be emptied (18.3).

### Requirement 5: Awake yokai
**User Story:** As a non-engineer, I want to see which yokai my answers wake up in my app,
so that I know which kinds of problems will be urgent if my AI's review finds them.

#### Acceptance Criteria
1. THE awake part SHALL be shown at all times, after the folder part: with only awake-empty and the answers part while no answer is chosen (18.1), and with the chosen answers after the example button is pressed, a folder is read or an answer is chosen (18.7).
2. THE awake part SHALL show woke-heading, then woke-lead, then one awake entry per awake yokai that is not maybe-awake, side by side in yokai order, wrapping to more lines when the row does not fit; the maybe-awake yokai SHALL be named in the maybe line instead (Requirement 20.4).
3. THE awake part SHALL show in each awake entry the yokai drawing at urgency level 2, about 120 CSS pixels wide, then the yokai's English name, then the tag woke-tag, then the short line, then the answers line in smaller text.
4. THE tag of an awake entry SHALL be red. (Changed by 20.4: maybe-awake yokai get no awake entry, so the yellow tag, woke-maybe and the faded drawing are no longer shown; woke-maybe stays in docs/en/texts.md.)
5. THE tag text SHALL be woke-tag for every awake entry.
6. THE awake part SHALL show the asleep line after the awake entries and the maybe line.
7. THE display code SHALL decide the awake yokai, the maybe-awake yokai, the answers lines and the asleep line with a pure function of the answers only.
8. WHEN an answer changes, THE awake part SHALL change at once, together with the results part.
9. WHILE the answers are the example answers, THE awake part SHALL show Mokumokuren, Nurarihyon, Amanojaku and Rokurokubi as awake, Gaki and Nurikabe as maybe-awake, and the asleep line "Still asleep: Tsukumogami, Noppera-bō and Zashiki-warashi."
10. THE drawings SHALL be decorations; the names, tags, short lines, answers lines, the maybe line and the asleep line SHALL be text that screen readers read.

### Requirement 6: Check or change the answers
**User Story:** As a non-engineer, I want the 6 answers folded under the awake yokai,
so that the page stays short and I can still check or change an answer when my project calls for it.

#### Acceptance Criteria
1. THE answers part SHALL be a native `details` element after the asleep line, closed when the page opens, with answers-toggle as its summary.
2. WHEN the user opens the answers part, THE answers part SHALL show answers-note, then the 6 questions in the order Q1 to Q6, each with its question text, its answer choices as today (Yes, No, Not sure) and its hints.
3. WHEN the page opens, no answer SHALL be checked and no hint SHALL be shown; WHEN the example button is pressed, THE hints SHALL be the example hints and THE checked answers SHALL be the example answers (18.1, 18.3).
4. WHEN the user changes an answer, THE demo page SHALL re-sort the cards, update the awake part and keep the hints, as answer changes do today.
5. THE answers part SHALL keep its open or closed state when the answers, the shown review or the awake part change.

### Requirement 7: Review request and paste
**User Story:** As a non-engineer, I want to get the review request and paste my AI's answer right after I see my awake yokai,
so that I go from my app to my own cards in one pass down the page.

#### Acceptance Criteria
1. THE request part SHALL show, after the awake part, howto-lead, the review request, the review copy button and its status line, the paste label, paste-privacy, the paste box, paste-button and the place for paste problems.
2. THE review request, its copy button and the paste checks SHALL work as today, including the line request-rules added after a folder with rule files.
3. WHEN the user presses paste-button and the paste loads without problems, THE demo page SHALL show the pasted review in the results part, SHALL make it the last paste, SHALL hide the check again panel, and SHALL move the keyboard focus to results-heading.
4. IF the paste is empty or has problems, THEN THE demo page SHALL show paste-empty or the problems under the paste box as today, and SHALL keep the shown review, the last paste and the check again panel as they were.

### Requirement 8: Results
**User Story:** As a non-engineer, I want my sorted yokai under one heading,
so that I see at a glance how many need fixing and can hand each request to my AI.

#### Acceptance Criteria
1. WHILE a review is shown, THE results part SHALL show its heading (18.8), then results-guide, then the level count row, then the source note, then the Banish now group with its cards, then the Banish soon and Leave it be groups with their rows; in the empty state it SHALL show only results-heading and results-empty (18.1).
2. THE level count row SHALL show, for Banish now, Banish soon and Leave it be in that order, the urgency label and the number of comments at that level, in the level's urgency colour, and SHALL update at once when the answers or the shown review change.
3. THE cards, rows, why texts, copy buttons, copy-all button, show-full-request toggle, group-1-empty and the folding of Banish soon and Leave it be SHALL work as today.
4. THE demo page SHALL NOT have the back-to-sample button; the example button does what it did (18.3, 18.6).
5. WHILE the example review is shown with the example answers, THE results part SHALL show 15 comments: 4 at Banish now (3 Nurarihyon, 1 Amanojaku), 8 at Banish soon and 3 at Leave it be.

### Requirement 9: Check again
**User Story:** As a non-engineer who has handed the requests to my AI, I want a separate place to paste the new review,
so that it is clear where the review after the fixes goes and I see the comparison right there.

#### Acceptance Criteria
1. THE check again part SHALL be hidden in the empty state and otherwise shown after the results part (18.1, 18.3), and SHALL show recheck-heading, then the label recheck-paste-label with its own paste box, then recheck-button and the sample re-check button (recheck-sample-button), then the place for its paste problems, then the check again panel.
2. WHEN the user presses recheck-button and the paste loads without problems, THE demo page SHALL compare the earlier review with the new review, where the earlier review is the last paste, or the shown review when there is no last paste; SHALL show the new review in the results part; SHALL make the new review the last paste; and SHALL show the check again panel inside the check again part.
3. IF the paste in the check again part is empty or has problems, THEN THE demo page SHALL show paste-empty or the problems inside the check again part, and SHALL keep the shown review, the last paste and the check again panel as they were.
4. THE sample re-check button SHALL be shown only while the example is shown (18.3). WHEN the user presses it, THE demo page SHALL show the example after-fix review in the results part and the check again panel comparing the example review with the example after-fix review, and SHALL keep the last paste.
5. WHEN the check again panel is shown after recheck-button or the sample re-check button, THE demo page SHALL move the keyboard focus to the check again panel.
6. THE check again panel SHALL keep the counting, tiles, stamps, summaries and recheck-note of specs 4 and 5, and SHALL be recounted at once when an answer changes.
7. WHILE the answers are the example answers, THE sample re-check SHALL show Nurarihyon BANISHED (3 → 0), Amanojaku STILL HERE (1 → 1) and the summary "3 of 4 banished. 1 still needs banishing."
8. THE page code SHALL keep both paste boxes' contents, the last paste and the earlier review in memory only.

### Requirement 10: The example
**User Story:** As a first-time visitor or judge, I want the page to open on a small, believable app,
so that I can see the whole flow on a realistic case before I try my own app.

#### Acceptance Criteria
1. WHEN the user presses the example button, THE demo page SHALL show the example review in the results part, the example answers in the answers part, the example hints under the questions and the awake part for the example answers; WHEN the page opens, it SHALL show none of them (18.1).
2. THE repository SHALL hold the example folder data in `samples/`, with the example answers in the answers file format that `parseAnswers` reads, and with the evidence of Q1 to Q5 as data that `describeHints` turns into the example hints; it SHALL hold no hint text.
3. THE demo page SHALL bundle the example review, the example after-fix review and the example folder data at build time and check the reviews with `parseComments` and the answers with `parseAnswers`.
4. THE demo page SHALL no longer bundle `samples/review.json` and `samples/answers.json`; these files SHALL stay in the repository for the CLI and the tests.
5. IF the example review, the example after-fix review or the example folder data does not pass these checks or does not give the numbers in 5.9, 8.5 and 9.7, THEN THE tests SHALL fail.
6. WHEN `~\moonlight-bakery` is chosen as the folder in the final check, THE answers and hints SHALL equal the example answers and the example hints.

### Requirement 11: Footer
**User Story:** As a non-engineer, I want the page to say clearly what it can and cannot promise,
so that I know the decisions and fixes stay mine.

#### Acceptance Criteria
1. THE footer SHALL show the disclaimer, then the section "About the Japanese on this page" as it is today.
2. THE disclaimer SHALL be text that screen readers read and SHALL meet the contrast minimum of Requirement 13.

### Requirement 12: Motion
**User Story:** As a visitor, I want only the urgent yokai to move strongly,
so that motion carries meaning, without hurting anyone sensitive to motion.

#### Acceptance Criteria
1. THE drawings at urgency level 1 (the moods part and the Banish now cards) SHALL keep the animations of spec 4.
2. WHERE design.md gives the awake entries a slow movement, THE awake drawings SHALL move only with that slow movement.
3. THE drawings in the nine part and the drawings at level 2 and 3 in the moods part SHALL stay still.
4. WHILE reduced motion is on, THE demo page SHALL show every part in its final state, with no animation, transition, darkening, card arrival effect, stamp slam, eye tracking or smooth scrolling.
5. THE demo page SHALL NOT flash more than once in any second in any area.

### Requirement 13: Reading and keyboard use
**User Story:** As a visitor who uses a keyboard or a screen reader, I want the new order to work as well as the old page,
so that the new flow does not shut me out.

#### Acceptance Criteria
1. THE demo page SHALL have one `h1` (the page heading); moods-heading, nine-heading, howto-heading, results-heading, recheck-heading, the about heading and how-heading SHALL be `h2`; woke-heading and the group headings of the results part SHALL be `h3`; no heading level SHALL be skipped.
2. THE level count row SHALL be announced to screen readers when its numbers change, in place of the removed summary line.
3. THE folder result, the copy status lines and the paste problems SHALL be announced to screen readers as today.
4. THE paste box of the check again part SHALL be linked to its label and to paste-privacy.
5. THE text in every colour used for text in the new parts, including the red tag, the maybe line, results-empty, example-source-note, the count numbers, the mood lines, the short lines, the answers lines, results-guide and the disclaimer, SHALL have a contrast of at least 4.5:1 with each background it sits on.
6. THE contrast test SHALL check every new colour pair listed in design.md, reading the colours from `style.css`.
7. THE page SHALL be readable at 390 and at 320 CSS pixels wide without scrolling sideways.

### Requirement 14: Texts and boundaries
**User Story:** As the developer, I want the new texts in one place and the rest of the code untouched,
so that the page stays consistent with the CLI and the change stays small.

#### Acceptance Criteria
1. THE section "Demo page: new flow", with its tables "Short answers" and "Short yokai lines", SHALL be added to docs/en/texts.md word for word as given by the user, after the section "Demo page: folder labels" and before "Decorations (Japanese)".
2. THE display code and the page code SHALL take every new text word for word from the new flow texts, and THE text test SHALL check every key of the new tables against docs/en/texts.md.
3. THE page SHALL NOT show any other new text than the new flow texts (with the rows added by Requirement 18) and the how texts.
4. THE files in `src/engine/` and `src/input/` and the non-test files in `src/cli/` SHALL NOT change.
5. THE page code SHALL keep the privacy rules of specs 4 to 6 (no storage, no network requests after loading, no console output, no address changes, all review and file text inserted as plain text), and THE privacy test SHALL pass and scan the new page files.
6. THE code and the tests that only serve the removed parts SHALL be deleted, and THE remaining tests SHALL follow the new order.
7. THE code SHALL NOT use the tool name in any file, folder, function, variable or type name.
8. `.kiro/steering/structure.md` SHALL list every new file and SHALL no longer list removed files.

### Requirement 15: Checks
**User Story:** As the developer, I want property tests for the awake yokai and screenshots of the new page,
so that the new flow is known to work before it is published.

#### Acceptance Criteria
1. THE tests SHALL check with fast-check that, for any answers, every category is either awake or asleep and never both, and that the awake entries and the asleep line follow yokai order.
2. THE tests SHALL check with fast-check that a category is awake exactly when it has a waking question, and maybe-awake exactly when it is awake and all its waking questions are answered `Not sure`.
3. THE tests SHALL check with fast-check that `harmless`, `unclear-naming` and `outdated-code` are always asleep.
4. THE tests SHALL check with fast-check that changing any answer from `No` to `Yes` or `Not sure` never makes an awake yokai asleep.
5. THE tests SHALL check with fast-check that `Not sure` and `Yes` give the same awake yokai, and that no answers line or asleep line contains `{` or `}`.
6. `cmd /c "npm test"` and `cmd /c "npm run build"` SHALL pass.
7. THE final check SHALL run the built page with Playwright MCP and save full-page screenshots at 1920×1080, 1280×800 and 390×844, outside the repository.
8. THE final check SHALL report that, in the example, the parts appear from the top in this order: title, three moods, introduction, nine yokai, folder, awake yokai, review request, results, check again, footer.
9. THE final check SHALL press the sample re-check button and save a screenshot of the check again part, outside the repository.
10. THE final check SHALL choose `~\moonlight-bakery` as the folder and report that the answers, hints and awake part equal the example.

### Requirement 16: How it works
**User Story:** As a first-time visitor, I want a short explanation of how to use the page that I can open when I need it,
so that I know the steps without the page pushing a window at me when it opens.

#### Acceptance Criteria
1. THE title row SHALL show the how button with the text how-button, after the page heading and before the 祓 seal.
2. WHEN the user presses the how button, THE demo page SHALL open the how dialog as a modal dialog with `showModal`.
3. THE how dialog SHALL be closed when the page opens, and THE demo page SHALL NOT open it by itself.
4. THE demo page SHALL NOT save whether the how dialog was opened or closed, in storage or anywhere else.
5. THE how dialog SHALL show how-heading as an `h2`, then how-step-1 to how-step-4 as a numbered list in that order, then how-example, then a button with the text how-close.
6. THE how dialog SHALL be named by how-heading for screen readers.
7. THE how texts SHALL name the page's controls and parts with the page's own texts word for word: "Show my yokai" (paste-button), Banish now (the level 1 urgency label) and "Check again" (recheck-heading and recheck-button).
8. WHEN the how dialog opens, THE demo page SHALL move the keyboard focus to how-heading inside the dialog.
9. WHEN the user presses Esc, presses the how-close button, or clicks outside the dialog, THE how dialog SHALL close.
10. WHEN the how dialog closes, THE demo page SHALL move the keyboard focus back to the how button.
11. THE text in the how dialog and on the how button SHALL have a contrast of at least 4.5:1 with each background it sits on.
12. WHILE reduced motion is on, THE how dialog SHALL open and close with no animation.
13. THE how dialog SHALL look like the cards of the page (dark surface, thin border, rounded corners) and SHALL use the body font for all its text, not Yuji Boku.
14. WHILE the viewport is 390 or 320 CSS pixels wide, THE how dialog and the title row SHALL fit the width without scrolling sideways.

### Requirement 17: Checks for How it works
**User Story:** As the developer, I want tests and screenshots of the how dialog,
so that the explanation is known to open, close and read correctly before it is published.

#### Acceptance Criteria
1. THE section "Demo page: how it works" SHALL be added to docs/en/texts.md word for word as given by the user, after "Demo page: new flow" and before "Decorations (Japanese)", and THE text test SHALL check every key against the page's constants.
2. THE tests SHALL check that index.html has the how button in the title row before the seal, and the how dialog without the `open` attribute.
3. THE tests SHALL check that pressing the how button opens the dialog and focuses how-heading, that how-close and a click outside close it, that a press inside the box that ends outside does not close it, and that closing moves the focus back to the how button.
4. THE tests SHALL check that how-step-3 and how-step-4 hold the page's texts named in 16.7.
5. `cmd /c "npm test"` and `cmd /c "npm run build"` SHALL pass.
6. THE final check SHALL run the built page with Playwright MCP and save screenshots with the how dialog open at 1920×1200, 1280×800 and 390×844, outside the repository.
7. THE final check SHALL open and close the how dialog with the keyboard only (Tab, Enter, Esc) and report where the focus is after opening and after closing.

### Requirement 18: The example only when asked
**User Story:** As a non-engineer who built an app with AI, I want the page to show the example only when I ask for it,
so that I never take the example's yokai for my own app's.

#### Acceptance Criteria
1. WHEN the page opens, THE demo page SHALL show no chosen answer, no hint, only awake-empty and the closed answers part in the awake part, only results-heading ("Your yokai") and results-empty in the results part (no results-guide, level count row, source note or cards), and SHALL hide the whole check again part; THE request part SHALL be shown as before.
2. THE folder part SHALL show example-note and then the example button with the text example-button right after the folder chooser (the folder button and its drop area).
3. WHEN the user presses the example button, THE demo page SHALL choose the example answers, show the example hints and the awake part for them, show the example review in the results part with the heading results-heading-example, show the check again part with the sample re-check button, forget the last paste and the earlier review, empty both paste boxes and both problem areas, empty the folder result, and move the keyboard focus to the results heading.
4. WHEN a folder has been read, THE demo page SHALL use the folder's answers and hints (when it has code, as in 4.3); WHILE the user's own review is not shown, THE results part and the check again part SHALL go to the empty state of 18.1, also when the example was shown, unless a paste is remembered, in which case that paste SHALL be shown with no comparison; WHILE the user's own review is shown, it SHALL stay as it is.
5. WHEN the user pastes a review with Show my yokai or Check again, THE results part (heading results-heading) and the check again part SHALL behave as in Requirements 7 and 9.
6. THE back-to-sample button SHALL be removed; its text stays in docs/en/texts.md.
7. WHILE at least one answer is chosen, THE awake part SHALL show the awake yokai for the chosen answers, each unanswered question counting as `Not sure`; WHILE no answer is chosen, it SHALL show only awake-empty and the answers part.
8. THE results heading SHALL be results-heading-example while the example is shown, and results-heading otherwise.
9. WHEN a review is shown while some questions are unanswered, THE engine SHALL get `Not sure` for them, so the cards are never less urgent than the answers could make them.
10. THE sample re-check SHALL give the numbers of 8.5 and 9.7: after the example button, 15 comments (4, 8 and 3).
11. THE new texts SHALL be added to the table of "Demo page: new flow" in docs/en/texts.md word for word: example-button, awake-empty, results-empty, results-heading-example; example-note SHALL be replaced by the new text, and how-example in "Demo page: how it works" SHALL be replaced by the new text.
12. THE page SHALL still save nothing and make no network request after loading (14.5).

### Requirement 19: Checks for the example only when asked
**User Story:** As the developer, I want each state of the page checked,
so that the example never shows up as the user's app again.

#### Acceptance Criteria
1. THE tests SHALL check, for the states after opening, after the example button, after a folder read without a paste, after a paste and after Check again, which parts are shown and hidden and which results heading is used.
2. THE tests SHALL check with fast-check that the page state follows the rules of 18.3, 18.4 and 18.5 for any sequence of actions, and that the empty state is reached exactly when no review of the user is remembered after the page opens or a folder is read.
3. THE tests SHALL check that the example button gives 15 comments, 4 at Banish now, 8 at Banish soon and 3 at Leave it be.
4. THE tests SHALL check the new and changed texts against docs/en/texts.md, that index.html has no back-to-sample button, and that the privacy test still passes over every page file.
5. `cmd /c "npm test"` and `cmd /c "npm run build"` SHALL pass.
6. THE final check SHALL run the built page with Playwright MCP through: page opened, example button, a small folder of the user's own (not moonlight-bakery), a pasted review, Check again, example button; and SHALL save a screenshot of each step outside the repository and report what each step shows.

### Requirement 20: Screen fixes
**User Story:** As a non-engineer, I want the page to look settled and say only what is true for my app,
so that an empty area, a stray outline, an odd number or a crowd of maybe-yokai does not confuse me.

#### Acceptance Criteria
1. WHILE the results part is in the empty state, THE space between the results part and the disclaimer SHALL be no larger than the space between other parts of the page; no rule SHALL add space for the hidden results view or the hidden check again part.
2. WHILE the results part is in the empty state, THE demo page SHALL show results-empty inside a box with the same dashed border, corners and background as the folder drop area, with a small still drawing of Nurarihyon at urgency level 3 (the sleeping drawing of the moods part) next to it; the drawing SHALL be a decoration and SHALL NOT move.
3. THE focus outline of elements that the page focuses itself (`tabindex="-1"`: the results heading, the check again panel, the how heading and the others) SHALL be drawn only when the focus is visible (`:focus-visible`), so that it shows after keyboard use and not after a pointer click; THE page SHALL still move the focus as before.
4. THE awake part SHALL show an awake entry only for an awake yokai with at least one waking question answered `Yes`; the yokai whose waking questions are all `Not sure` SHALL be named in one line after the entries, awake-maybe-line with `{names}` filled in like the asleep line (English names in yokai order, joined with ", " and " and "); WHEN no yokai is awake by `Yes`, THE awake part SHALL show no entries and only that line before the asleep line; WHEN no yokai is awake at all, THE awake part SHALL show awake-empty as in 18.1.
5. THE split of 20.4 SHALL change only what the awake part shows; THE engine, the cards and the why texts SHALL stay as they are.
6. THE numbers of the level count row SHALL use the body font, bold, with tabular figures, in the same colour and size as before.
7. WHILE the example or the after-fix example is shown, THE results part SHALL show example-source-note right after results-guide; otherwise it SHALL NOT show it.
8. THE new texts awake-maybe-line and example-source-note SHALL be added to the table of "Demo page: new flow" in docs/en/texts.md word for word as given by the user, and THE page SHALL take them from the display code checked against texts.md.

### Requirement 21: Checks for the screen fixes
**User Story:** As the developer, I want the screen fixes and the flaky folder test settled,
so that the page and the test suite can be trusted before publishing.

#### Acceptance Criteria
1. THE tests SHALL check the split of 20.4 with fast-check (entries exactly for the yokai awake by Yes, the maybe line exactly for the others that are awake, both in yokai order, no braces left) and with examples (the example answers; only Not sure; no awake yokai).
2. THE tests SHALL check the markup and style of 20.1, 20.2, 20.3, 20.6 and 20.7, and the contrast of results-empty, the maybe line, example-source-note and the count numbers.
3. THE coverage test in `src/input/folder-scan.test.ts` that sometimes failed SHALL be investigated: the failing seeds and the smallest failing input SHALL be found, the cause SHALL be judged as a problem of the test or a bug in the code, and it SHALL be fixed so that it cannot fail by chance.
4. `cmd /c "npm test"` SHALL pass three times in a row, and `cmd /c "npm run build"` SHALL pass.
5. THE final check SHALL take the screenshots flow-1 to flow-6 at 1280×800 as in 19.6, and SHALL report that the focus outline of the results heading is not drawn after a pointer click and is drawn after keyboard use.
