# Requirements Document

Spec: Yokai demo page

## Introduction
This is the third of three specs (see structure.md). It builds a static demo page that shows review comments
as yokai cards, sorted by urgency.

1. The page starts with `samples/review.json` and `samples/answers.json`, checked with spec 1's checkers.
2. The page shows the 6 questions. Changing an answer runs the filtering engine (spec 2) in the browser
   and re-sorts the cards immediately.
3. Each card shows the yokai, the urgency, a plain explanation and a request text that the user can copy
   and give to the AI that built the app.
4. The page offers the review request, so the user can ask their own AI for a review.
5. The user can paste their AI's review into the page and see their own yokai cards. The pasted text is checked
   like the CLI's review file, never leaves the browser and is not saved.

The page is built with Vite and TypeScript, without a UI framework, and can be published on GitHub Pages
under the repository name `true-name`.

Out of scope for this spec: uploading files, pasting answers (answers are chosen on the page), saving results
or history, login, generating texts with an LLM, any server or database, and everything else under
"Out of scope" in product.md. The CLI keeps working as in specs 1 and 2.

## Glossary
- **Review comment**, **Answers**, **Answer**: as defined in spec 1 and `src/engine/types.ts`.
- **Urgency level**, **Engine**, **Group**: as defined in spec 2. Level 1 = Banish now, 2 = Banish soon, 3 = Leave it be.
- **Sample files**: `samples/review.json` (127 review comments) and `samples/answers.json` (the starting answers).
- **Demo page**: the static web page built by this spec.
- **Card**: the part of the demo page that shows one review comment.
- **Yokai row**: the row for a category in the "Yokai" table in docs/en/texts.md (yokai name and "What happens?" text).
- **Request text**: the text under "What to do" on a card, built from "Request templates" in docs/en/texts.md.
- **Review request**: the text in "Review request (users give this to their AI)" in docs/en/texts.md.
- **Summary line**: the line near the top of the page that gives the number of review comments and the number at Banish now.
- **Paste box**: the text box on the page where the user pastes their AI's review.
- **Pasted review**: the review comments read from the paste box.
- **Source note**: the line just above the groups that says whether the cards come from the sample or from the pasted review.
- **Display code**: the code in `src/display/` that turns engine results and pasted text into texts. Pure, shared by the page and the CLI.
- **Page code**: the code in `src/demo/` that builds the page in the browser.
- **Demo page texts**: the "Demo page" section of docs/en/texts.md. The texts for pasting are not there yet;
  their draft is in design.md.

## Requirements

### Requirement 1: Start with the sample files
**User Story:** As a judge or a first-time visitor, I want the page to show a real-looking review straight away,
so that I can see what the tool does without preparing anything.

#### Acceptance Criteria
1. THE demo page SHALL use the review comments in `samples/review.json` and the starting answers in `samples/answers.json`, read when the page is built.
2. THE demo page SHALL check both sample files with spec 1's checkers (`parseComments`, `parseAnswers`), so the same small slips are fixed as in the CLI.
3. WHILE the sample is shown, THE demo page SHALL show one card for every review comment in `samples/review.json`, with nothing added or dropped.
4. IF either sample file does not pass spec 1's checks, THEN THE tests SHALL fail, so a broken sample never reaches the published page.
5. WHEN the page opens, THE demo page SHALL show the cards for the sample files.

### Requirement 2: Top of the page
**User Story:** As a visitor, I want to see at a glance what the tool is for and how few comments really matter,
so that I understand the idea within a few seconds.

#### Acceptance Criteria
1. THE demo page SHALL show the page heading, the tagline and the hook, word for word.
2. THE demo page SHALL show the source note just above the groups: the sample note while the sample is shown, and the pasted note while the pasted review is shown.
3. THE demo page SHALL show the summary line with the number of review comments shown and the number of them at Banish now, for the answers currently chosen.
4. WHEN the page opens with the answers from `samples/answers.json`, THE summary line SHALL give 127 review comments and 8 at Banish now, the same numbers as the hook.
5. WHEN the user changes an answer, or the cards switch between the sample and the pasted review, THE demo page SHALL update the summary line immediately.

### Requirement 3: The 6 questions
**User Story:** As a non-engineer, I want to answer the questions about my app on the page,
so that I can see how my answers change what needs fixing.

#### Acceptance Criteria
1. THE demo page SHALL show the questions Q1 to Q6 in that order, word for word from "Questions" in docs/en/texts.md.
2. THE demo page SHALL offer exactly three choices for each question, `Yes`, `No` and `Not sure`, with exactly one chosen at a time.
3. WHEN the page opens, THE demo page SHALL have the answers from `samples/answers.json` chosen.
4. WHEN the user changes an answer, THE demo page SHALL run the engine with all current answers on the review comments currently shown, and show the cards, groups and counts for the new result immediately, without reloading the page and without a separate button.
5. THE demo page SHALL show a short note that `Not sure` counts as `Yes`.

### Requirement 4: Cards grouped by urgency
**User Story:** As a non-engineer, I want the cards sorted into the three urgency levels,
so that I know which problems to fix first.

#### Acceptance Criteria
1. THE demo page SHALL show three groups in the order Banish now, Banish soon, Leave it be.
2. THE demo page SHALL show, for each group, the level's label, the number of cards in it and the level's meaning from "Urgency levels" in docs/en/texts.md.
3. THE demo page SHALL put each card in the group of the level the engine gives its review comment, in the order of the review comments.
4. WHEN a group has no cards, THE demo page SHALL still show its heading with the number 0, and no cards.
5. THE demo page SHALL use the engine in `src/engine/` without changes, so the same review comments and answers give the same levels in the CLI and on the page.

### Requirement 5: What each card shows
**User Story:** As a non-engineer, I want each card to tell me in plain words what the problem does and what to ask my AI,
so that I can get it fixed without understanding the code.

#### Acceptance Criteria
1. THE card SHALL show the yokai name from the yokai row of the comment's category.
2. THE card SHALL show the label of the comment's urgency level.
3. THE card SHALL show the comment's `title`, exactly as written in the review comments.
4. THE card SHALL show the label "What happens?" and the "What happens?" text from the yokai row of the comment's category.
5. THE card SHALL show the label "What to do" and the request text for the comment (Requirement 6).
6. THE card SHALL show a copy button labelled with the "Copy button" text from "Card labels" in docs/en/texts.md.
7. THE display code SHALL map each of the 9 categories to exactly one yokai row, and no two categories to the same yokai.

### Requirement 6: Request text
**User Story:** As a non-engineer, I want the request to be complete and exact,
so that I can paste it to my AI as is.

#### Acceptance Criteria
1. THE display code SHALL build the request text from the frame in "Request templates" in docs/en/texts.md, putting the comment's `file`, `title` and `detail` in place of `{file}`, `{title}` and `{detail}`, and the `{fix}` line of the comment's category in place of `{fix}`.
2. THE display code SHALL keep the frame and every `{fix}` line word for word, including line breaks, and SHALL NOT add or remove any other text.
3. THE display code SHALL insert `file`, `title` and `detail` exactly as written, even when they contain text that looks like a placeholder (such as `{fix}`) or a replacement pattern (such as `$&`).
4. THE display code SHALL build the request text with a pure function, without an LLM and without any network request, so the same comment always gives the same request text.
5. THE card SHALL show the request text exactly as it will be copied, keeping its line breaks.

### Requirement 7: Copy the request
**User Story:** As a non-engineer, I want to copy the request with one click or key press,
so that I do not have to select long text by hand.

#### Acceptance Criteria
1. WHEN the user presses a card's copy button, with the mouse or the keyboard, THE demo page SHALL copy exactly that card's request text.
2. WHEN copying succeeds, THE demo page SHALL show the "After copying" text from "Card labels" in docs/en/texts.md next to that button, in a way that screen readers announce.
3. IF copying fails, THEN THE demo page SHALL show the copy-failed text from the demo page texts next to that button, in a way that screen readers announce, and SHALL select the request text so the user can copy it themselves.
4. THE demo page SHALL NOT change the answers, the groups or the order of the cards when the user copies a request.

### Requirement 8: Folded groups
**User Story:** As a non-engineer, I want the less urgent groups out of the way at first,
so that I see only what needs fixing now, while still being able to look at the rest.

#### Acceptance Criteria
1. WHEN the page opens, THE demo page SHALL show the cards of Banish now, and SHALL show only the headings of Banish soon and Leave it be, with their cards hidden.
2. WHEN the user activates the heading of Banish soon or Leave it be, with the mouse, Enter or Space, THE demo page SHALL show or hide that group's cards.
3. WHEN the user changes an answer, or the cards switch between the sample and the pasted review, THE demo page SHALL keep each group open or closed as the user left it, and SHALL update the numbers in the headings.

### Requirement 9: Review request
**User Story:** As a non-engineer, I want to copy the review request from the page,
so that I can ask my own AI to review my app in the format this tool reads.

#### Acceptance Criteria
1. THE demo page SHALL show a section with the how-to heading and lead text from the demo page texts, the review request word for word, and a copy button labelled with the review-copy text from the demo page texts.
2. WHEN the user presses that copy button, THE demo page SHALL copy exactly the review request, and SHALL show the review-copied text from the demo page texts next to the button, in a way that screen readers announce.
3. IF copying the review request fails, THEN THE demo page SHALL behave as in Requirement 7.3.

### Requirement 10: Paste your own review
**User Story:** As a non-engineer, I want to paste what my AI returned and see my own yokai cards,
so that I can find what to fix in my app without installing anything.

#### Acceptance Criteria
1. THE demo page SHALL show, in the how-to section below the review request's copy button, the paste box with its label, the privacy note and a show button, with texts from the demo page texts.
2. WHEN the user presses the show button, THE demo page SHALL check the text in the paste box with spec 1's `parseComments`, so code fences, spaces around the whole text and capital letters in `severity` and `category` are fixed exactly as in the CLI.
3. WHEN the user presses the show button while the paste box is empty or holds only spaces and line breaks, THE demo page SHALL show the paste-empty text and keep the cards as they are.
4. IF the pasted text has problems, THEN THE demo page SHALL show, below the show button, the paste problems heading, one message per problem, and the paste tip, and SHALL keep the cards and answers as they are.
5. THE demo page SHALL word each problem message with the review comment texts from "Messages when reading files (CLI)" in docs/en/texts.md, except where the demo page texts give a version for pasted text.
6. WHEN the pasted text loads without problems, THE demo page SHALL show cards for the pasted review instead of the current cards, using the answers currently chosen, and SHALL remove any earlier problem messages.
7. WHILE the pasted review is shown, THE demo page SHALL show the back-to-sample button next to the source note.
8. WHEN the user presses the back-to-sample button, THE demo page SHALL show the cards for the sample again, using the answers currently chosen, hide the back-to-sample button and remove any problem messages.
9. WHEN the cards switch to the pasted review or back to the sample, THE demo page SHALL move the keyboard focus to the source note; WHEN problems or the paste-empty text are shown, THE demo page SHALL move the focus to them.
10. THE page code SHALL NOT send the pasted text anywhere, SHALL NOT store it (no cookies, local storage, session storage, IndexedDB, or address bar), and SHALL NOT write it to the browser console.
11. THE paste box SHALL turn off the browser's form restore and spelling check, so the browser does not keep the text or pass it to a spelling service.
12. WHEN the page is reloaded or opened again, THE demo page SHALL start with an empty paste box and the sample cards.

### Requirement 11: Look, reading and keyboard use
**User Story:** As a visitor, I want a page that feels like a night of yokai but is easy to read and use with a keyboard,
so that the theme helps instead of getting in the way.

#### Acceptance Criteria
1. THE demo page SHALL have a dark night look made with CSS only, without loading fonts, images or other files from other sites.
2. THE demo page SHALL give all text a contrast of at least 4.5:1 against its background, and focus indicators and control borders at least 3:1 (WCAG 2.2 level AA).
3. THE demo page SHALL let the user reach and use every question, group heading, copy button, the paste box and the paste buttons with the keyboard alone, in reading order, with a visible focus indicator.
4. THE demo page SHALL use native HTML controls (radio buttons in a fieldset with a legend, buttons, a labelled text box, details and summary) and headings in order.
5. THE demo page SHALL be readable on a screen 320 CSS pixels wide without scrolling sideways.
6. WHILE the browser asks for reduced motion, THE demo page SHALL NOT animate anything, including scrolling.
7. THE demo page SHALL declare its language as English.
8. THE page code SHALL insert all texts, including pasted review comments, as plain text, never as HTML.

### Requirement 12: Build and publish
**User Story:** As the developer, I want to build the page as plain static files,
so that I can check it locally now and publish it on GitHub Pages once the repository is public.

#### Acceptance Criteria
1. THE demo page SHALL be built with Vite and TypeScript, without React, Vue, Next.js or any other UI framework.
2. THE build SHALL add `vite` as the only new dependency, as a dev dependency on the same major version that vitest already uses.
3. WHEN the developer runs `npm run dev`, THE demo page SHALL open on a local address.
4. WHEN the developer runs `npm run build`, THE build SHALL type check the code and write static files to `dist/demo/`.
5. THE built page SHALL work from any folder path, including `https://<user>.github.io/true-name/`, by using relative paths for its own files.
6. THE repository SHALL include a GitHub Actions workflow, started by hand, that runs the tests, builds the page and publishes `dist/demo/` to GitHub Pages.
7. THE demo page SHALL NOT use a server or a database, and SHALL NOT make network requests after its own files have loaded.

### Requirement 13: Boundaries and texts
**User Story:** As the developer, I want the display texts in one shared place and the engine untouched,
so that the CLI and the page stay consistent and the texts are easy to check.

#### Acceptance Criteria
1. THE display code SHALL hold the category-to-yokai table, the request templates, the urgency labels and meanings, the card labels, the questions, the tagline, the hook, the review request, the demo page texts and the check of pasted text.
2. THE engine SHALL NOT import from the display code or the page code.
3. THE CLI SHALL take the urgency labels and meanings from the display code, and its output SHALL stay exactly as in spec 2.
4. THE display code and the page code SHALL take every user-facing text word for word from docs/en/texts.md.
5. THE code SHALL NOT use the tool name in any file, folder, function, variable or type name. The name may appear only in package.json, the page heading and the page title.
6. THE files in `src/engine/` and `src/input/` SHALL NOT change.
