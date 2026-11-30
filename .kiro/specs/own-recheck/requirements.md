# Requirements Document

Spec: Check again with your own reviews

## Introduction
This is the fifth spec. A test with a real app (an imaginary bakery website) found three problems on the demo page:

1. Check again works reliably only with the samples. The page compares a paste only with the review shown just
   before it, so the comparison is lost as soon as anything else is shown in between (for example the sample re-check).
2. The hook under the counter always says "127 … Only 8 …", the sample's numbers, even when the user's own review is shown.
3. The vulnerability request always asks the AI to stop people seeing other people's data and to check every place.
   Vulnerability comments are also about a server that crashes, or about requests that nothing limits,
   so the AI goes off and checks parts of the app that have nothing to do with the comment.

This spec fixes the three problems:
- A. The page keeps the user's last pasted review in memory and compares each new paste with it (Check again),
  with the current answers, the same way the sample re-check compares the sample with the after-fix sample.
- B. The hook and the summary line follow the shown review and use the right wording for 0 and 1.
- C. The vulnerability request gets a new fix line, given by the user.

All new and changed texts were given by the user and go into docs/en/texts.md word for word (design.md lists them).
No other new texts are written.

Out of scope: saving reviews or comparisons, history beyond the one earlier paste, any change to `src/engine/`,
`src/input/` or the CLI, and everything under "Out of scope" in product.md.

## Glossary
- **Review comment**, **Answers**, **Urgency level**, **Engine**, **Banish now**: as in specs 1 to 4.
- **Shown review**, **Sample**, **After-fix sample**, **Check again panel**, **Tile**, **Stamp**, **Summary line**,
  **Source note**, **Paste box**, **Display code**, **Page code**: as in spec 4 (demo-redesign).
- **Paste**: pressing "Show my yokai" with text in the paste box that loads without problems.
  A paste with problems is not a paste in this spec: it changes nothing.
- **Last paste**: the review comments of the most recent paste, kept in page memory only.
  It is empty when the page opens and after "Back to the sample".
- **Earlier review**: the review the check again panel compares the shown review with, or none while the panel is hidden.
- **Hook**: the line under the summary line at the top of the page (`#hook`).
- **Next-paste hint**: the text paste-next-hint from docs/en/texts.md.
- **Page state**: the shown review, where it comes from, the earlier review and the last paste.

## Requirements

### Requirement 1: Check again with your own reviews
**User Story:** As a non-engineer who has handed the requests to my AI, I want to paste the new review and see which yokai are gone,
so that I know whether the fixes worked on my own app, not only on the sample.

#### Acceptance Criteria
1. WHEN a paste happens and there is a last paste, THE demo page SHALL show the new cards and the check again panel comparing the last paste (earlier review) with the new paste (shown review).
2. WHEN a paste happens and there is no last paste, THE demo page SHALL show the new cards and SHALL hide the check again panel.
3. WHEN a paste happens, THE page code SHALL make the new paste the last paste.
4. THE comparison SHALL be made by `compareBanishNow` from `src/display/recheck.ts`: per yokai, the number at Banish now in each review, both judged with the current answers.
5. WHILE the check again panel is shown, WHEN the user changes an answer, THE demo page SHALL judge both reviews again with the new answers and redraw the panel at once.
6. WHEN the user presses "Back to the sample", THE page code SHALL forget the last paste and the earlier review, and THE demo page SHALL hide the check again panel; the next paste SHALL count as a first paste.
7. WHEN the user presses "Try a re-check with the sample", THE demo page SHALL compare the sample with the after-fix sample as in spec 4, and THE page code SHALL keep the last paste, so the next paste is compared with it.
8. WHEN a paste has problems, THE page code SHALL keep the page state as it was, and THE demo page SHALL keep the cards and the panel as they were.
9. WHEN the check again panel is newly shown after a paste, THE demo page SHALL move the keyboard focus to it; after a first paste, THE focus SHALL move to the source note, as in spec 4.
10. THE page code SHALL keep the last paste and the earlier review in memory only, and SHALL NOT store them or send them anywhere.

### Requirement 2: Source note and next-paste hint
**User Story:** As a non-engineer, I want the page to tell me what the cards come from and what to do next,
so that I know I can paste my AI's next review to check the fixes.

#### Acceptance Criteria
1. WHILE the shown review is a paste and there is no earlier review, THE source note SHALL show pasted-note.
2. WHILE the shown review is a paste and there is an earlier review, THE source note SHALL show source-note-latest.
3. WHILE the shown review is the sample or the after-fix sample, THE source note SHALL show sample-note.
4. WHILE the shown review is a paste, THE demo page SHALL show the next-paste hint next to the paste box; otherwise it SHALL hide it.

### Requirement 3: Hook that follows the shown review
**User Story:** As a non-engineer who pasted my own review, I want the hook to give my numbers,
so that the top of the page does not talk about the imaginary app.

#### Acceptance Criteria
1. THE display code SHALL offer a pure function that takes the number of review comments and the number at Banish now and returns the hook text.
2. WHEN the number at Banish now is 0, THE hook SHALL be hook-none with `{total}` filled in.
3. WHEN the number at Banish now is 1, THE hook SHALL be hook-one with `{total}` filled in.
4. WHEN the number at Banish now is 2 or more, THE hook SHALL be hook-many with `{total}` and `{count}` filled in.
5. WHEN there are 127 comments and 8 at Banish now, THE hook SHALL equal the line in the Hook section of docs/en/texts.md that the README, the description and the video use.
6. THE demo page SHALL redraw the hook whenever it redraws the counter: when the page opens, when an answer changes and when the shown review changes.
7. THE hook text SHALL never contain a `{` or `}`.

### Requirement 4: Summary line for one comment
**User Story:** As a non-engineer, I want the summary line to read correctly when only one comment is urgent,
so that the page sounds right.

#### Acceptance Criteria
1. WHEN the number at Banish now is 1, THE summary line SHALL be summary-one with `{total}` filled in.
2. WHEN the number at Banish now is not 1, THE summary line SHALL be summary with `{count}` and `{total}` filled in, as in spec 3.

### Requirement 5: Vulnerability request
**User Story:** As a non-engineer, I want the vulnerability request to ask the AI to fix only the gap in the comment,
so that the AI does not change parts of the app that have nothing to do with it.

#### Acceptance Criteria
1. THE `{fix}` line for `vulnerability` SHALL be the new text in design.md ("Texts"), word for word, in docs/en/texts.md and in the display code.
2. THE request for a vulnerability comment SHALL contain the new fix line and SHALL NOT contain the old one.
3. THE fix lines of the other 8 categories and the request frame SHALL stay as they are.

### Requirement 6: Texts and boundaries
**User Story:** As the developer, I want the new texts in one place and the rest of the code untouched,
so that the page stays consistent and the change stays small.

#### Acceptance Criteria
1. THE texts in design.md ("Texts") SHALL be added to or changed in docs/en/texts.md exactly as listed there, and THE display code SHALL take them word for word from there.
2. THE text test SHALL check every new or changed text against docs/en/texts.md, and every key of the new Hook table and of the Demo page table SHALL have a constant.
3. THE files in `src/engine/`, `src/input/` and the non-test files in `src/cli/` SHALL NOT change.
4. THE page code SHALL keep spec 4's privacy rules: no storage, no network requests after loading, no console output, no address changes, and all review text inserted as plain text; the privacy test SHALL also scan the new page files.
5. THE code SHALL NOT use the tool name in any file, folder, function, variable or type name.
6. `.kiro/steering/structure.md` SHALL list every new file.

### Requirement 7: Checks
**User Story:** As the developer, I want tests and a real-review check,
so that the new behaviour is known to work before it is published.

#### Acceptance Criteria
1. THE tests SHALL check that a second paste gives an earlier review and a comparison, and that "Back to the sample" removes them.
2. THE tests SHALL check the hook and the summary line for 0, 1 and 2 or more comments at Banish now.
3. THE tests SHALL check the new vulnerability request.
4. `cmd /c "npm test"` and `cmd /c "npm run build"` SHALL pass.
5. THE final check SHALL run the built page with Playwright MCP, paste `C:\Users\youta\review-1.json` and then `C:\Users\youta\review-2.json` (not the samples), set the answers Q1 Yes, Q2 Yes, Q3 No, Q4 Yes, Q5 No, Q6 Not sure, and save a screenshot of the check again panel outside the repository.

### Requirement 8: Check again summary by what is left
**User Story:** As a non-engineer checking my fixes, I want the check again summary to read correctly when 1 or no yokai is left,
so that the result sounds right and clearly says when everything is banished.

#### Acceptance Criteria
1. WHEN both reviews have nothing at Banish now, THE check again summary SHALL be recheck-none, as in spec 4.
2. WHEN the earlier review has something at Banish now and the shown review has nothing, THE summary SHALL be recheck-summary-all with `{total}` filled in with the earlier total.
3. WHEN the shown review has exactly 1 at Banish now, THE summary SHALL be recheck-summary-one with `{banished}` and `{total}` filled in.
4. WHEN the shown review has 2 or more at Banish now, THE summary SHALL be recheck-summary, as in spec 4.
5. THE tests SHALL check 0, 1 and 2 or more left, and SHALL check with fast-check that for any counts exactly one of these three texts is chosen.