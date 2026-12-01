# Implementation Plan: New flow for the demo page

## Overview
Texts first, then the example data, the pure awake module and the page state with their tests, then the page wiring
(index.html, render, style, motion, main), then the removal of the code and tests that served only the removed parts,
then the contrast, layout and privacy tests, the steering layout, and last the check with Playwright MCP.

Every task ends with `cmd /c "npm test"` passing (the save hook's output is not visible to agents). Tasks 2, 4, 6, 7,
8, 10 and 11 touch code the page bundles and also end with `cmd /c "npm run build"` passing. Within a task, the gate
is the end of the task: a sub-task may leave a test red until the next sub-task of the same task rewrites it.

`src/engine/`, `src/input/` and the non-test files of `src/cli/` do not change in any task. Nothing under `docs/`
changes except the one section added to `docs/en/texts.md` in task 1.1. `samples/bakery-review-1.json` and
`samples/bakery-review-2.json` are the user's files and are not changed.

## Tasks
- [x] 1. Put the new flow texts into texts.md and the display code
  - [x] 1.1 Add the section to texts.md
    - `docs/en/texts.md`: the section "Demo page: new flow" with its placeholder notes, its key table and the tables
      "Short answers" and "Short yokai lines", word for word as in design.md ("Section added to docs/en/texts.md"),
      after "Demo page: folder labels" and before "Decorations (Japanese)". Nothing else in docs/ changes.
    - _Requirements: 1.4, 14.1_
  - [x] 1.2 Add the constants to page-texts.ts
    - `src/display/page-texts.ts`: `FLOW_TEXTS` (the 21 keys), `SHORT_ANSWERS` (Q1 to Q6) and `SHORT_YOKAI_LINES`
      (the 9 categories), word for word. The old constants stay until task 7.2.
    - _Requirements: 14.2, 14.3_
  - [x] 1.3 Check the new tables against texts.md
    - `src/display/texts.test.ts`: `FLOW_KEYS` with `describeKeyTable("new flow texts", "Demo page: new flow", ...)`;
      "Short answers" (header `Question | Short answer`) against `SHORT_ANSWERS`; "Short yokai lines" (header
      `category | Short line`) against `SHORT_YOKAI_LINES`, each holding exactly its keys; the rows of "Short yokai
      lines" in the order of `YOKAI_ORDER`; the section right after "Demo page: folder labels" and right before
      "Decorations (Japanese)".
    - _Requirements: 14.1, 14.2_

- [x] 2. Example data and the loaded samples
  - [x] 2.1 Create the example folder data
    - `samples/bakery-answers.json` and `samples/bakery-evidence.json`, exactly as in design.md ("Example data files").
      No hint text in either file.
    - _Requirements: 10.2_
  - [x] 2.2 Narrow the parameter of describeHints
    - `src/display/folder.ts`: `describeHints(scan: Pick<FolderScan, "evidence">)`, same body.
      `splitAnswersFilled` and `ANSWERS_FILLED_LINK` stay.
    - _Requirements: 6.3, 10.2_
  - [x] 2.3 Rewrite samples.ts for the bakery example
    - `src/demo/samples.ts`: import the four bakery files with `?raw`; `Samples` with `comments`, `answers`,
      `afterFix` and `evidence`; `parseExampleEvidence` with the known kinds as a `Record<EvidenceKind, true>`;
      `loadSamples` checking the reviews with `parseComments` and the answers with `parseAnswers` and throwing the
      developer Error in design.md. No import of `review.json`, `answers.json` or `review-after.json`.
    - Delete `samples/review-after.json`. `samples/review.json`, `samples/answers.json` and
      `samples/answers-all-no.json` stay.
    - _Requirements: 10.2, 10.3, 10.4, 10.5_
  - [x] 2.4 Rewrite the sample tests (examples)
    - `src/demo/samples.test.ts`: every example in design.md ("Testing strategy", `samples.test.ts`) except property 8:
      15 and 20 comments; answers equal the file read as plain JSON and the example answers; `describeHints` equals
      the example hint table; no hint text in the evidence file; the `scanFolder` example with a small server.js
      written in the test; 4, 8 and 3 per level (3 vulnerability and 1 logic-bug at Banish now); the comparison with
      Nurarihyon 3 → 0 BANISHED, Amanojaku 1 → 1 STILL HERE and "3 of 4 banished. 1 still needs banishing.";
      the import and file existence checks. The old 127-comment and after-fix tests go.
    - _Requirements: 6.3, 8.5, 9.7, 10.2, 10.4, 10.5_
  - [x] 2.5 Write the property test for the example evidence reader
    - **Property 8: Example evidence round trip and rejection**
    - In `src/demo/samples.test.ts`, tagged `Feature: new-flow, Property 8`, with `pbtParams()`.
    - **Validates: Requirements 10.2, 10.5**

- [x] 3. Awake yokai in the display code
  - [x] 3.1 Write awake.ts
    - `src/display/awake.ts` (new, pure): `AwakeEntry`, `AwakeView`, `wakingQuestions`, `describeAnswersLine`,
      `describeAsleepLine`, `describeAwake`, built on `RAISED_BY_QUESTION`, `ANSWERS_THAT_RAISE`, `fill`,
      `joinReasons`, `FLOW_TEXTS`, `SHORT_ANSWERS`, `SHORT_YOKAI_LINES`, `YOKAI` and `YOKAI_ORDER`.
    - `src/display/yokai.ts`: only the doc comment of `YOKAI_ORDER` changes (nine part, awake part, asleep line and
      check again tiles). The order stays.
    - _Requirements: 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.9_
  - [x] 3.2 Write the example tests for awake.ts
    - `src/display/awake.test.ts` (new): the example answers give awake Mokumokuren, Nurarihyon, Amanojaku,
      Rokurokubi, Gaki and Nurikabe, `maybe` only for Gaki and Nurikabe, and "Still asleep: Tsukumogami, Noppera-bō
      and Zashiki-warashi."; all No gives no awake yokai and all 9 names in the asleep line; Amanojaku with the
      example answers has Q1 and Q3 and the unsure mark after the Q3 short answer only.
    - _Requirements: 5.3, 5.4, 5.9_
  - [x] 3.3 Write the property test for the split into awake and asleep
    - **Property 1: Awake and asleep split the nine yokai, in yokai order**
    - In `src/display/awake.test.ts`, tagged `Feature: new-flow, Property 1`, with `pbtParams()`.
    - **Validates: Requirements 15.1, 5.2, 5.6**
  - [x] 3.4 Write the property test for waking questions and maybe-awake
    - **Property 2: Awake exactly with a waking question; maybe-awake exactly when all are Not sure**
    - The model of the product.md table is written out in the test, not imported from `rules.ts`.
    - **Validates: Requirements 15.2, 5.3, 5.4, 5.7**
  - [x] 3.5 Write the property test for the three yokai that never wake
    - **Property 3: Three yokai never wake**
    - **Validates: Requirements 15.3**
  - [x] 3.6 Write the property test for raising an answer
    - **Property 4: Raising an answer never puts a yokai to sleep**
    - **Validates: Requirements 15.4**
  - [x] 3.7 Write the property test for Not sure and Yes
    - **Property 5: Not sure and Yes wake the same yokai**
    - **Validates: Requirements 15.5**
  - [x] 3.8 Write the property test for the lines
    - **Property 6: The lines are written exactly, with no braces left, from the answers only**
    - **Validates: Requirements 15.5, 5.3, 5.6, 5.7**

- [x] 4. Page state for two paste boxes
  - [x] 4.1 Change page-state.ts
    - `src/demo/page-state.ts`: `earlierSource` in `PageState`; `startState`, `afterPaste` (no comparison),
      `afterRecheckPaste` (new), `afterSampleRecheck` and `afterBackToSample` as in the transition table of design.md;
      `sourceNoteText` returning "" unless the shown review is a paste. `showsNextHint` stays until task 7.1 removes
      its caller's last use.
    - _Requirements: 7.3, 8.4, 9.2, 9.4, 9.8_
  - [x] 4.2 Rewrite the page state tests (examples)
    - `src/demo/page-state.test.ts`: the examples in design.md: start state; Show my yokai after a check again forgets
      the comparison; check again from the example compares with the example and shows pasted-note; check again after
      a paste shows source-note-latest; the sample re-check keeps the last paste, and a check again after it compares
      with that paste.
    - _Requirements: 7.3, 8.4, 9.2, 9.4_
  - [x] 4.3 Write the property test for the page state
    - **Property 7: Page state follows the paste, check again, sample re-check and back rules**
    - In `src/demo/page-state.test.ts`, tagged `Feature: new-flow, Property 7`, with `pbtParams()`.
    - **Validates: Requirements 7.3, 8.4, 9.2, 9.4**

- [x] 5. Checkpoint: the pure parts are done
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Wire the page in the new order
  - [x] 6.1 Rebuild index.html
    - `index.html`: the parts and ids of design.md ("Page order"): `#moods`, `#intro` (tagline and story moved out of
      the header), `#nine`, `#howto` with `#example-note`, `#folder`, `#awake` (with `details#answers` closed) and
      `#request` (no sample re-check button), `#results` (`h2#results-heading` with `tabindex="-1"`,
      `#results-guide`, `#counters` with `aria-live="polite"` and `aria-atomic="true"`, `h3` group headings),
      `#check-again` (label, `#recheck-privacy`, `#recheck-box`, both buttons, `#recheck-problems`, `#recheck`) and the
      footer with `#disclaimer` before About. Remove the counter, summary, hook, lanterns, steps, step labels,
      questions heading and note, and `#paste-next-hint`. Both textareas get `autocomplete="off"`,
      `spellcheck="false"`, `autocapitalize="off"` and `aria-describedby` on their privacy line. `<h1>`, `<title>`
      and the meta description stay.
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 2.1, 3.1, 4.1, 5.2, 6.1, 7.1, 8.1, 9.1, 11.1, 13.1, 13.2, 13.3, 13.4_
  - [x] 6.2 Add the new drawing functions to render.ts
    - `src/demo/render.ts`: `renderMoods`, `renderNine`, `AwakeElements`, `renderAwake` and `updateCounters`, with
      the markup and classes in design.md and all text set with `textContent`; the card yokai name as `h4` and its
      labels as `h5` (`createDetails` takes the label tag; rows keep `h4`); remove the "Wakes up:" line, `createChip`
      and `updateAwake` (with their calls in `renderQuestions` and `setAnswers`). The step and lantern functions stay
      until task 7.1.
    - _Requirements: 2.1, 2.2, 2.4, 3.1, 3.2, 3.4, 5.2, 5.3, 5.4, 5.5, 5.6, 5.10, 8.2, 8.3, 13.1, 13.2_
  - [x] 6.3 Add the new style rules
    - `src/demo/style.css`: the rules in design.md's table for the moods, intro, nine (3 columns, 2 at
      `max-width: 40rem`, 1 at `max-width: 21rem`), awake, answers part, results, check again (shared paste classes),
      footer and motion (`.mood-1` like card pictures, `.still` with no animation, `.awake-art` with only the wisp
      float). Existing colour properties only; the reduced-motion block stays. Old rules are removed in task 7.1.
    - _Requirements: 2.3, 3.1, 3.3, 3.4, 5.2, 5.4, 8.2, 12.1, 12.2, 12.3, 12.4, 12.5, 13.5, 13.7_
  - [x] 6.4 Add the mood drawing to the eye tracking
    - `src/demo/motion.ts`: add `.mood-1 .mood-art svg` to the selector in `drawings()`. Nothing else changes;
      the first sight still watches the Banish now card list.
    - _Requirements: 2.3, 12.1, 12.2_
  - [x] 6.5 Wire main.ts
    - `src/demo/main.ts`: start from `loadSamples()` with the example answers, the example state and
      `describeHints({ evidence })`; set the static texts once (example-note in every state); `showAwake()` at start
      and on every answer change; `redraw` without summary, hook, counter and lanterns, with `updateCounters` and the
      `.source` box hidden when it has nothing to show; the Show my yokai, recheck-button, sample re-check and back
      handlers with their focus rules and both problem areas as in design.md; the "Check or change them" link with
      `preventDefault()`, opening `details#answers` and focusing `#answers-toggle`; `showAwake()` with
      `redraw("answers")` after a folder read with code. No call to the removed parts or to `showsNextHint`.
    - _Requirements: 1.1, 1.3, 4.2, 4.3, 4.4, 4.5, 5.1, 5.8, 6.2, 6.3, 6.4, 6.5, 7.2, 7.3, 7.4, 8.2, 8.3, 8.4, 9.2, 9.3, 9.4, 9.5, 9.6, 9.8, 10.1, 11.1, 14.3_

- [x] 7. Remove what served only the removed parts
  - [x] 7.1 Remove the page code of the removed parts
    - `src/demo/render.ts`: `describeStepLabel`, `renderStepLabel`, `renderSteps`, `LanternView`, `renderLanterns`,
      `updateLanterns`. `src/demo/page-state.ts`: `showsNextHint`. `src/demo/main.ts`: any import left from them.
    - `src/demo/style.css`: the removed rules listed in design.md (`.hero .counter`, `#summary`, `#hook`, lanterns,
      steps, step labels, `#questions-note`, `.wakes`, `.chip*`, `.question.awake *`, `#paste-next-hint`,
      `@keyframes flicker`). `.counter-number` stays.
    - _Requirements: 1.3, 14.6_
  - [x] 7.2 Remove the display code of the removed parts and update its tests
    - `src/display/page-texts.ts`: remove `HOOK`, `HOOK_TEXTS`, `TOP_TEXTS`, `DECORATIONS.stepNumbers` and the
      `DEMO_TEXTS` entries `sampleNote`, `summary`, `summaryOne`, `questionsHeading`, `questionsNote`,
      `pasteNextHint`. `src/display/cards.ts`: remove `describeSummary` and `describeHook`.
    - `src/display/cards.test.ts`: remove the `describeSummary` and `describeHook` blocks.
    - `src/display/texts.test.ts`: replace the Hook and "Demo page: top of the page" key tables with one test that
      the removed texts are still in texts.md word for word (written out in the test); exclude page-heading and the
      six removed keys from the `DEMO_TEXTS` check; the decorations test no longer reads `stepNumbers` and still
      checks the four keys of the table.
    - _Requirements: 1.4, 14.6_

- [x] 8. Contrast, layout and privacy tests
  - [x] 8.1 Add the new colour pairs to the contrast test
    - `src/demo/contrast.test.ts`: the block "new flow parts" with one named row per pair in design.md's table, read
      from style.css, each at 4.5:1 at least. The colour table stays.
    - _Requirements: 11.2, 13.5, 13.6_
  - [x] 8.2 Write the layout test
    - `src/demo/layout.test.ts` (new): the id order in index.html; none of the removed ids; one `<h1>`, the `h2` and
      `h3` ids, `details#answers` without `open`; `#counters` live region attributes; `#recheck-box` with its label
      and `aria-describedby="recheck-privacy"`; `role="status"` kept on `#folder-result`, `#review-copy-status` and
      `#copy-all-status`; the `.still` and `.awake-art` motion rules and the 40rem and 21rem media queries in style.css.
    - _Requirements: 1.1, 1.3, 3.3, 6.1, 12.2, 12.3, 13.1, 13.2, 13.3, 13.4_
  - [x] 8.3 Run the privacy test on the new page files
    - `src/demo/privacy.test.ts` stays as it is. Confirm it scans `src/display/awake.ts` and both textareas and
      passes; if it fails, fix the page code, not the test.
    - _Requirements: 9.8, 14.5_

- [x] 9. Update the steering layout
  - `.kiro/steering/structure.md`: add `src/display/awake.ts`, `src/display/awake.test.ts`, `src/demo/layout.test.ts`,
    the four bakery files in `samples/`, the spec folder `new-flow`, and the new jobs of `render.ts` (moods, nine
    yokai, awake yokai, count row), `page-state.ts` (two paste boxes) and `samples.ts` (the bakery example). Remove
    `review-after.json`, the lanterns and the questions section.
  - _Requirements: 14.8_

- [x] 10. Checkpoint: tests, build and boundaries
  - Ensure all tests pass, ask the user if questions arise.
  - `cmd /c "npm test"` and `cmd /c "npm run build"` pass.
  - `git diff --stat` shows no change under `src/engine/`, `src/input/` and the non-test files of `src/cli/`, and no
    change under `docs/` except the new section in `docs/en/texts.md`.
  - A search for True Name, true-name, trueName, TrueName and true_name finds the name only in the allowed places
    (package.json, README, screen headings and descriptions, and the screen texts in `page-texts.ts`), never in a
    file, folder, function, variable or type name.
  - _Requirements: 14.4, 14.7, 15.6_

- [x] 11. Final check with Playwright MCP
  - `cmd /c "npm run build"`, then `cmd /c "npm run preview"` in the background.
  - Run the steps of design.md ("Final check"): at 1920×1080 report the order of the parts from the top by
    `offsetTop` (title → three moods → introduction → nine yokai → folder → awake yokai → review request → results →
    check again → footer) and check the example (15 comments, counts 4, 8 and 3, the awake part of 5.9, the answers
    part closed, an empty folder result); full-page screenshots of the example at 1920×1080, 1280×800 and 390×844;
    no sideways scrolling and 2 and 1 nine-part columns at 390 and 320 wide; the answer change; press "Try a re-check
    with the sample", check Nurarihyon BANISHED (3 → 0), Amanojaku STILL HERE (1 → 1), the summary and the focus, and
    save a screenshot of the check again part; the two paste boxes, a broken paste and Back to the sample;
    `C:\Users\youta\moonlight-bakery` set on `#folder-input` gives the example answers, hints and awake part, and the
    "Check or change them" link opens the answers part without changing the address; reduced motion; no network request after
    loading and an empty console.
  - Save every screenshot outside the repository (for example `C:\Users\youta\new-flow-shots\`), then stop the
    preview server.
  - _Requirements: 2.3, 3.3, 4.3, 4.4, 5.9, 8.5, 9.5, 9.7, 10.6, 12.4, 13.7, 14.5, 15.7, 15.8, 15.9, 15.10_

## Task Dependency Graph
| Task | Depends on |
|---|---|
| 1.1 | none |
| 1.2 | none |
| 1.3 | 1.1, 1.2 |
| 2.1 | none |
| 2.2 | none |
| 2.3 | 2.1 |
| 2.4 | 2.2, 2.3 |
| 2.5 | 2.4 |
| 3.1 | 1.2 |
| 3.2 | 3.1 |
| 3.3 | 3.2 |
| 3.4 | 3.3 |
| 3.5 | 3.4 |
| 3.6 | 3.5 |
| 3.7 | 3.6 |
| 3.8 | 3.7 |
| 4.1 | none |
| 4.2 | 4.1 |
| 4.3 | 4.2 |
| 5 | 1.3, 2.5, 3.8, 4.3 |
| 6.1 | 5 |
| 6.2 | 5 |
| 6.3 | 5 |
| 6.4 | 5 |
| 6.5 | 6.1, 6.2, 6.3, 6.4 |
| 7.1 | 6.5 |
| 7.2 | 7.1 |
| 8.1 | 7.2 |
| 8.2 | 7.2 |
| 8.3 | 7.2 |
| 9 | 8.1, 8.2, 8.3 |
| 10 | 9 |
| 11 | 10 |

The awake tests (3.2 to 3.8), the sample tests (2.4, 2.5) and the page state tests (4.2, 4.3) each write one file,
so they run one after another.

```json
{
  "waves": [
    { "id": 1, "tasks": ["1.1", "1.2", "2.1", "2.2", "4.1"] },
    { "id": 2, "tasks": ["1.3", "2.3", "3.1", "4.2"] },
    { "id": 3, "tasks": ["2.4", "3.2", "4.3"] },
    { "id": 4, "tasks": ["2.5", "3.3"] },
    { "id": 5, "tasks": ["3.4"] },
    { "id": 6, "tasks": ["3.5"] },
    { "id": 7, "tasks": ["3.6"] },
    { "id": 8, "tasks": ["3.7"] },
    { "id": 9, "tasks": ["3.8"] },
    { "id": 10, "tasks": ["5"] },
    { "id": 11, "tasks": ["6.1", "6.2", "6.3", "6.4"] },
    { "id": 12, "tasks": ["6.5"] },
    { "id": 13, "tasks": ["7.1"] },
    { "id": 14, "tasks": ["7.2"] },
    { "id": 15, "tasks": ["8.1", "8.2", "8.3"] },
    { "id": 16, "tasks": ["9"] },
    { "id": 17, "tasks": ["10"] },
    { "id": 18, "tasks": ["11"] }
  ]
}
```

## Notes
- No test sub-task is marked optional: Requirements 13.6, 14.5 and 15.1 to 15.6 ask for these tests, and earlier
  specs in this repository also treat their tests as required.
- Texts: only the texts in design.md ("Section added to docs/en/texts.md") are added, as the user gave them. If
  another text seems needed, stop and ask the user.
- docs/ja/design.md and everything else under docs/ are not changed by this spec, except the one new section in
  docs/en/texts.md.
- `src/engine/`, `src/input/` and the non-test files in `src/cli/` do not change. `samples/bakery-review-1.json` and
  `samples/bakery-review-2.json` are not changed.
- No storage, no network, no console in page code (the privacy test checks this). `src/display/awake.ts` must not
  contain the words on the privacy test's list, not even in comments.
- Property tests use `pbtParams()` from `src/test-support/num-runs.ts` and are tagged `Feature: new-flow, Property N`.
- Run npm through cmd on this machine. Run `preview` in the background and stop it after checking.
- Do not use the tool name in code, file, folder, function, variable or type names.
