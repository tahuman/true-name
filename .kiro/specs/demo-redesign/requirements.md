# Requirements Document

Spec: Demo page redesign

## Introduction
This is the fourth spec. It rebuilds the demo page of spec 3 (Yokai demo page) so that it answers the
questions the current page leaves open: why a card is urgent, what to do next, and whether the fix worked.
It also gives the page a yokai and Halloween look.

The tool's role stays the same: check, translate and hand over. Fixing is the AI's job. The new features are
about explaining, handing over and checking again. There is no "mark as done" button: a yokai counts as
banished only when a new review no longer shows it at Banish now.

The look and the flow come from `docs/mock/true-name-mock.html`, `docs/mock/redesign-brief.md` and
`docs/mock/yokai-art.js`. The mock is plain HTML and JavaScript and shows only the look and the flow.
The real page is built on the existing code (`src/engine/`, `src/input/`, `src/display/`, `src/demo/`)
and follows the steering rules. Where the mock and the rules differ, the rules win; design.md lists each case.

The texts marked ✱ in the mock, and every other text the page needs, were listed as drafts in design.md,
approved by the user, and added to docs/en/texts.md (new columns in the Yokai table and the sections
"Demo page: top of the page", "Demo page: why texts", "Demo page: handing over", "Demo page: check again"
and "Decorations (Japanese)", which also holds the English meanings of the Japanese). texts.md is now the source
of truth for them. The user also changed the meaning of Banish now in "Urgency levels" to
"Fix before you publish. Left alone, it can hurt your users, your money or your app.", because Banish now
also holds yokai such as Nurikabe and Gaki, which are not about personal data or money. The CLI shows this new text too.

Out of scope: a "mark as done" button, saving reviews or comparisons, history, login, LLM-generated texts,
any server or database, uploading files, pasting answers, and everything else under "Out of scope" in product.md.
The CLI keeps its current behaviour and output, apart from the new meaning of Banish now.

## Glossary
- **Review comment**, **Answers**, **Answer**, **Urgency level**, **Engine**, **Group**: as in specs 1 and 2.
  Level 1 = Banish now, 2 = Banish soon, 3 = Leave it be.
- **Raising answer**: `Yes` or `Not sure` (the engine's `ANSWERS_THAT_RAISE`).
- **Raising questions of a comment**: the questions with a raising answer whose categories in the
  question-to-category table (product.md) include the comment's category, in the order Q1 to Q6.
- **Capped comment**: a comment whose level after rules 1 and 2 would be more urgent than its category allows
  (rules 3 and 4), so the category's limit decided its level.
- **Explanation**: for one comment, its urgency level, its raising questions and whether it is capped.
- **Why text**: the plain sentence that tells the user why a comment has its level ("Why now?" texts in design.md).
- **Short reason**: the few words for one question used inside a why text, for example "it handles money".
- **Banish now card**: the full card shown for each comment at Banish now.
- **Row**: the compact entry shown for each comment at Banish soon and Leave it be. It opens to show the same
  explanation, request text and copy button as a card.
- **Request text**, **Review request**, **Paste box**, **Pasted review**, **Source note**, **Summary line**,
  **Display code**, **Page code**: as in spec 3.
- **Copy-all text**: one text that holds every Banish now request, in card order, for the AI that built the app.
- **Shown review**: the review comments the page currently sorts: the sample, the after-fix sample or a pasted review.
- **Sample**: `samples/review.json` (127 comments). **After-fix sample**: `samples/review-after.json`,
  the sample with R-009, R-021, R-034, R-047, R-062 and R-093 removed (121 comments).
- **Earlier review**: the shown review just before the current one, kept in memory to compare against.
- **Check again panel**: the part of the page that compares the earlier review with the shown review,
  yokai by yokai, at Banish now.
- **Tile**: one entry of the check again panel, for one yokai.
- **Stamp**: the mark on a tile: BANISHED, WEAKER, STILL HERE or NEW.
- **Yokai colour**: the colour of a category's yokai (one per category). **Urgency colour**: the colour of an urgency level.
- **Lantern row**: the row of 9 paper lanterns under the counter at the top, one per yokai, lit when that yokai is at Banish now.
- **Wakes-up chips**: the yokai names shown under a question, for the categories a raising answer to it raises.
- **Yokai drawing**: an original SVG picture of a yokai at an urgency level, made by display code.
- **Decoration**: an element that only adds to the look (`aria-hidden="true"`), whose information, if any,
  is also given as text elsewhere.
- **Reduced motion**: the browser setting `prefers-reduced-motion: reduce`.

## Requirements

### Requirement 1: Explanation from the engine
**User Story:** As a non-engineer, I want the tool to know which of my answers made a comment more urgent,
so that the page can tell me why instead of only showing a level.

#### Acceptance Criteria
1. THE engine SHALL offer a pure function that returns, for each review comment in input order, the same comment object, its urgency level, its raising questions and whether it is capped.
2. THE urgency level in the explanation SHALL equal the level that `assessComments` gives for the same comment and answers.
3. THE raising questions SHALL be exactly the questions with a raising answer whose categories include the comment's category, each once, in the order Q1 to Q6.
4. WHEN every answer is `No`, THE raising questions of every comment SHALL be empty.
5. THE explanation SHALL mark a comment as capped exactly when its level after rules 1 and 2 is more urgent than the most urgent level its category allows.
6. THE engine SHALL keep `assessComments` and `groupByUrgency` with the same inputs, outputs and behaviour as in spec 2, and SHALL keep importing nothing from outside `src/engine/`.
7. THE explanation SHALL give the same result for `Not sure` as for `Yes`, and the same output for the same input every time, without changing its inputs.

### Requirement 2: Why texts
**User Story:** As a non-engineer, I want each comment to say in plain words why it is urgent or why it can wait,
so that I trust the sorting and know what matters for my app.

#### Acceptance Criteria
1. THE display code SHALL pick exactly one why text for each comment from its explanation, its category and its severity, using the cases and order in design.md ("Why text cases").
2. WHERE a why text names reasons, THE display code SHALL use the short reason of each raising question, in the order Q1 to Q6, joined with ", " and with " and " before the last one.
3. THE Banish now card SHALL show its why text in a "Why now?" box between the comment title and "What happens?".
4. THE row SHALL show its why text under the comment title, without opening the row.
5. WHEN the user changes an answer, THE demo page SHALL update every why text at once, together with the levels.
6. THE display code SHALL fill every placeholder in a why text, so no `{reasons}` or `{severity}` is ever shown.

### Requirement 3: Copy all Banish now requests
**User Story:** As a non-engineer, I want to copy every urgent request at once,
so that I can hand them all to my AI in one message.

#### Acceptance Criteria
1. WHILE Banish now has 2 or more comments, THE demo page SHALL show a copy-all button next to the Banish now heading, whose label gives the number of Banish now comments.
2. WHILE Banish now has fewer than 2 comments, THE demo page SHALL hide the copy-all button, because a single card has its own copy button.
3. THE display code SHALL build the copy-all text from the intro text, then for each Banish now comment in card order a separator line "--- {n} of {count} ---" followed by its request text, exactly as laid out in design.md.
4. WHEN the user presses the copy-all button, THE demo page SHALL copy exactly the copy-all text for the current answers and shown review, and SHALL show the copy-all success text next to the button, in a way that screen readers announce.
5. IF copying fails, THEN THE demo page SHALL show the copy-failed text, show the copy-all text in a box below the button and select it, so the user can copy it by hand.

### Requirement 4: Shorter request view
**User Story:** As a non-engineer, I want the cards to stay short,
so that I can see several of them at once and still open the full request when I want to read it.

#### Acceptance Criteria
1. THE card SHALL show the first lines of the request text with a fade at the bottom, and a toggle button "Show the full request".
2. WHEN the user presses the toggle, THE card SHALL show the whole request text and the toggle SHALL change to "Show less"; pressing it again SHALL return to the short view.
3. THE toggle SHALL tell screen readers whether the request is open (`aria-expanded`).
4. THE copy button SHALL copy the whole request text in both views.
5. IF copying a request fails, THEN THE card SHALL open the full request before selecting it.

### Requirement 5: Rows for Banish soon and Leave it be
**User Story:** As a non-engineer, I want the less urgent comments in a short list,
so that I can skim them, while each one still gives me a request I can copy.

#### Acceptance Criteria
1. THE Banish soon and Leave it be groups SHALL stay folded when the page opens and SHALL keep their open or closed state when answers or the shown review change, as in spec 3.
2. THE group SHALL show one row per comment, with a small yokai drawing at the comment's level, the yokai name, the comment title and the why text.
3. WHEN the user opens a row, with the mouse, Enter or Space, THE row SHALL show "What happens?", "What to do" with the request text, the copy button and its status line, as on a Banish now card.
4. THE Leave it be group SHALL list the comments the AI rated high first, each with an "AI: HIGH" mark, then the other comments, each part in input order.
5. THE Banish soon group SHALL list its rows in input order.

### Requirement 6: Wakes-up chips under the questions
**User Story:** As a non-engineer, I want to see which yokai each question can wake up,
so that I understand what my answer changes before I choose it.

#### Acceptance Criteria
1. THE demo page SHALL show, under each question, the label "Wakes up:" and one chip per category that the question raises in the question-to-category table, in the table's order, with the yokai name.
2. WHILE the question has a raising answer, THE chips of that question SHALL be lit in their yokai colours; WHILE it is `No`, they SHALL be unlit.
3. WHEN the user changes an answer, THE chips SHALL change at once.
4. THE answer choices SHALL be one segmented control per question with three parts of equal width and the same height on every question; the chosen part SHALL have white text and an underline.

### Requirement 7: Top of the page
**User Story:** As a first-time visitor, I want the top of the page to show what the tool does and how few comments matter,
so that I get the idea before I scroll.

#### Acceptance Criteria
1. THE top of the page SHALL show, in this order: the title row (decoration 真名 written vertically with the gloss "shinmei · true name" in small letters just below it, the page heading, a decoration seal with 祓), the tagline, the story, a counter "{total} → {now}" with its two captions, the hook, the lantern row with its caption, and 4 steps.
2. THE counter SHALL give the number of comments in the shown review and the number at Banish now for the current answers, and SHALL update at once when either changes.
3. THE demo page SHALL keep the summary line from spec 3 as the text that screen readers announce when the numbers change.
4. THE lantern row SHALL have one lantern per yokai in the order given in design.md, each with its Japanese name written vertically; a lantern SHALL be lit in its yokai colour, with a badge giving the count, exactly when that yokai has at least one comment at Banish now.
5. THE lantern row SHALL be a decoration, and SHALL update at once when answers or the shown review change.
6. THE steps SHALL be numbered 壱 弐 参 肆 (decoration) and SHALL be titled Ask your AI, Answer 6 questions, Banish the urgent ones and Check again, each with its short line.
7. THE demo page SHALL show three counters, for Banish now, Banish soon and Leave it be, each with the level's label and number in the level's urgency colour.
8. WHEN the page opens with the sample answers, THE counter SHALL show 127 → 8.

### Requirement 8: Check again
**User Story:** As a non-engineer who has handed the requests to my AI, I want to see which yokai are gone after a new review,
so that I know whether the fixes worked.

#### Acceptance Criteria
1. WHEN a new pasted review loads without problems while the earlier review is also a pasted review, THE demo page SHALL show the check again panel comparing the earlier review with the new one.
2. WHEN a pasted review loads while the earlier review is the sample or the after-fix sample, THE demo page SHALL show the new cards and SHALL hide the check again panel, because a review of the user's app cannot be compared with the imaginary app.
3. THE display code SHALL count, for each category, the comments at Banish now in the earlier review and in the shown review, both with the current answers, and SHALL make one tile for each category with at least one comment at Banish now in either review, in lantern row order.
4. THE tile SHALL show the yokai name, the text "At Banish now: {before} → {after}", a yokai drawing and a stamp: BANISHED when after is 0, NEW when before is 0, WEAKER when after is less than before, STRONGER when after is more than before, and STILL HERE when they are equal.
5. THE panel SHALL show the summary "{banished} of {before} banished. {left} still need banishing.", where before is the earlier total at Banish now, left is the shown total at Banish now, and banished is the sum over categories of how many fewer there are (never below 0 for a category); WHEN both totals are 0, THE panel SHALL show "Nothing needs banishing now in either review." instead.
6. THE panel SHALL show the note "Compared by yokai, not line by line, because your AI words each review differently."
7. WHILE the panel is shown, WHEN the user changes an answer, THE demo page SHALL recount the panel with the new answers at once.
8. WHEN the user goes back to the sample, THE demo page SHALL hide the panel and forget the earlier review.
9. WHEN the panel is shown, THE demo page SHALL move the keyboard focus to it.
10. THE page code SHALL keep the earlier review in memory only, and SHALL NOT store it or send it anywhere.

### Requirement 9: Re-check with the sample
**User Story:** As a judge or first-time visitor, I want to try the check again step without my own app,
so that I can see how it works in a few seconds.

#### Acceptance Criteria
1. THE repository SHALL include `samples/review-after.json`: the sample with R-009, R-021, R-034, R-047, R-062 and R-093 removed and every other comment unchanged, 121 comments.
2. THE demo page SHALL bundle the after-fix sample at build time and check it with `parseComments`, as it does the sample.
3. THE demo page SHALL show a button "Try a re-check with the sample" next to the show button of the paste box.
4. WHEN the user presses that button, THE demo page SHALL show the cards of the after-fix sample and the check again panel comparing the sample with the after-fix sample, whatever review was shown before.
5. WHEN the comparison uses the sample answers, THE panel SHALL show 6 of 8 banished with 2 still needing banishing, Nurarihyon WEAKER (2 → 1), Nurikabe STILL HERE (1 → 1) and the other yokai of the sample's Banish now BANISHED.
6. WHILE the after-fix sample is shown, THE demo page SHALL show the sample note and the back-to-sample button.
7. IF the after-fix sample does not pass spec 1's checks or does not give the numbers in criterion 5, THEN THE tests SHALL fail.

### Requirement 10: Yokai drawings
**User Story:** As a visitor, I want to see each yokai and how angry it is,
so that the levels are felt, not only read.

#### Acceptance Criteria
1. THE display code SHALL draw each yokai with a pure typed function that takes a category, a level and an id prefix and returns an SVG text, without DOM or network use.
2. THE function SHALL return a drawing for every category at every level it can reach (harmless 3; unclear-naming and outdated-code 2 and 3; others 1, 2 and 3), taking the reachable levels from the engine's rules table; asked for a level more urgent than the category can reach, it SHALL draw the most urgent reachable level.
3. THE same category, level and id prefix SHALL always give the same SVG text, and every id inside it SHALL start with the id prefix.
4. THE page code SHALL give each drawing on the page a different id prefix, so no two elements on the page share an id.
5. THE page code SHALL turn the SVG text into elements with `DOMParser` as SVG in one module only, SHALL check that the result is a single `svg` element, and SHALL never put review text into a drawing.
6. THE Banish now card SHALL show a picture band at the top with the drawing at level 1; the row SHALL show a small drawing at the comment's level; the tile SHALL show level 3 for a BANISHED yokai and level 1 for the others.
7. THE drawings SHALL be decorations.
8. THE Nurikabe drawing SHALL stay a plain stone wall with no face or limbs.

### Requirement 11: Look
**User Story:** As a visitor, I want the page to feel like a night parade of yokai,
so that the theme is memorable while the page stays easy to read.

#### Acceptance Criteria
1. THE page SHALL have a near-black background, neutral text and muted borders, with no moon and no floating ghosts; colour SHALL appear only where it carries meaning.
2. THE yokai colours SHALL be used for the yokai's Japanese name, the card's top border, the kanji watermark, the wakes-up chips, the lanterns and the tiles, with the values in design.md.
3. THE urgency colours SHALL be used for the counters, the "Why now?" box, the talisman text and the stamps, with the values in design.md.
4. THE page SHALL use the font Shojumaru for the page heading, section headings, yokai names and big numbers, the font Yuji Boku for every kanji and kana, and the system sans-serif for body text.
5. THE page SHALL show the Japanese name of the yokai next to its English name on cards, rows, chips, lanterns and tiles, as a decoration.
6. THE Banish now card SHALL show the urgency label as a badge next to the yokai name, a tilted paper talisman with 急急如律令 in the top right corner, and a kanji watermark (decorations except the badge).
7. THE page SHALL show a thin cobweb in the top right corner, a few small bat shapes near the title and a faint paper grain on the page and cards, as decorations.
8. THE buttons SHALL be outlined and filled only on hover.
9. THE page SHALL be readable at 390 and at 320 CSS pixels wide without scrolling sideways.

### Requirement 12: Motion
**User Story:** As a visitor, I want the urgent yokai to feel alive and a little scary,
so that the urgent ones stand out, without the page hurting anyone sensitive to motion or flashing.

#### Acceptance Criteria
1. THE Banish now drawings SHALL move with the animations listed in design.md (sway, blink, twitch, chatter, wag, flail, scratch, flicker of a bolt, pulse of a crack, trembling, an occasional lunge, faster floating wisps), and lit lanterns SHALL flicker slightly.
2. WHEN the pointer moves, THE pupils of the drawings in view SHALL move up to 3 CSS pixels toward it, updated at most once per animation frame.
3. WHEN the Banish now cards first come into view after the page loads, THE page SHALL darken once with a red vignette and then show the cards one after another; this SHALL happen only once per page load.
4. WHEN a comment reaches Banish now because the user changed an answer, THE card SHALL arrive with one red glow and a short shake.
5. WHEN a check again panel is shown, THE BANISHED stamps SHALL land with a short "slam".
6. THE page SHALL NOT flash more than once in any second in any area, and the darkening SHALL be one dark pulse.
7. WHILE reduced motion is on, THE page SHALL show everything in its final state, with no animation, transition, darkening, card burst, arrival effect, eye tracking or smooth scrolling.

### Requirement 13: Everything stays in the browser
**User Story:** As a non-engineer pasting my AI's review, I want nothing to leave my browser,
so that my app's details stay private.

#### Acceptance Criteria
1. THE page SHALL bundle the font files with its own files through the npm packages `@fontsource/shojumaru` and `@fontsource/yuji-boku` (OFL-1.1), added as dev dependencies, and SHALL NOT load fonts or any other file from other sites.
2. THE privacy test SHALL check that `src/demo/style.css` contains no `http:`, `https:`, `//` or `@import`, and SHALL keep its other checks.
3. THE privacy test SHALL check that `DOMParser` appears only in the one page module that turns drawings into elements.
4. THE page code SHALL keep spec 3's rules: no storage, no network requests after loading, no console output, no address changes, and all review text inserted as plain text.
5. WHEN the built page runs, THE browser SHALL make requests only to the page's own address.
6. THE spec SHALL NOT create a README; tasks.md Notes SHALL record that the README, when it is written, names Shojumaru and Yuji Boku and their licence, OFL-1.1.

### Requirement 14: Reading and keyboard use
**User Story:** As a visitor who uses a keyboard or a screen reader, I want the new page to work as well as the old one,
so that the theme does not shut me out.

#### Acceptance Criteria
1. THE page SHALL keep spec 3's rules for keyboard use, native controls, heading order, focus outlines and the English language setting.
2. THE text in every colour used for text SHALL have a contrast of at least 4.5:1 with each background it sits on, including every yokai colour and urgency colour, and focus outlines and control borders SHALL have at least 3:1.
3. THE contrast test SHALL check every pair in the table in design.md, reading the colours from `style.css`.
4. Decorations SHALL be hidden from screen readers; text in decorations that is not information (unlit lanterns, watermark) is not held to criterion 2.

### Requirement 15: Texts and boundaries
**User Story:** As the developer, I want every new text approved and kept in one place, and the existing code to keep working,
so that the page stays consistent with the CLI and the texts are easy to check.

#### Acceptance Criteria
1. THE display code and the page code SHALL take every user-facing text, including the decorations' Japanese texts, word for word from docs/en/texts.md.
2. WHEN a text needs to change, THE change SHALL be made in docs/en/texts.md first, with the user's approval, and the code SHALL follow it.
3. THE Yokai table in docs/en/texts.md SHALL gain columns for the Japanese name and the yokai colour, and the text test SHALL check them against the display code and `style.css`.
4. THE engine SHALL work only with `category`; the yokai names, Japanese names, colours and drawings SHALL stay on the display side.
5. THE files in `src/input/` and the non-test files in `src/cli/` SHALL NOT change. The CLI output SHALL stay exactly as in spec 2, except that the meaning of Banish now is the new text from "Urgency levels" ("Fix before you publish. Left alone, it can hurt your users, your money or your app."); `src/cli/results.test.ts` SHALL expect that text.
6. THE existing tests SHALL keep passing; where a test checks something this spec changes on purpose (the privacy rule for `style.css`, the contrast pairs, the Yokai table columns), the test SHALL be updated as described in design.md.
7. THE code SHALL NOT use the tool name in any file, folder, function, variable or type name.

### Requirement 16: Checks by user scenario
**User Story:** As the developer, I want to check the finished page the way users will use it,
so that the redesign is known to work before it is published.

#### Acceptance Criteria
1. THE final check SHALL run the built page with `npm run preview` and Playwright MCP, saving screenshots outside the repository, for these scenarios: first visit; Q5 changed to `No`; copying one request and then all 8; re-check with the sample; pasting a review, then a broken paste; a 390 px wide screen.
2. WHEN Q5 is changed to `No` with the other sample answers kept, THE page SHALL move Gaki out of Banish now, show 7 at Banish now and update the why texts.
3. WHEN a broken review is pasted after a good one, THE page SHALL show the problems and keep the cards and the check again panel as they were.

### Requirement 17: About the Japanese on the page
**User Story:** As a visitor who does not read Japanese, I want to know what the Japanese on the page means,
so that the decorations add to the story instead of puzzling me.

#### Acceptance Criteria
1. THE page SHALL end with a section headed "About the Japanese on this page", after the main content, that lists the texts about-shinmei, about-harai, about-talisman, about-numbers and about-names from "Decorations (Japanese)" in docs/en/texts.md, in that order.
2. THE section SHALL NOT be a decoration: screen readers SHALL read its heading and every text in it.
3. THE page SHALL mark each run of Japanese characters in these texts with `lang="ja"`, so screen readers pronounce it as Japanese, and SHALL show those runs in Yuji Boku.
4. THE section heading SHALL keep the heading order of the page, and its text SHALL meet the contrast minimum of Requirement 14.2.
