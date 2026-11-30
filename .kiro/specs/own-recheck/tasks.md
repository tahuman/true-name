# Implementation Plan: Check again with your own reviews

## Overview
Texts first, then the pure display and page-state functions with their tests, then the page wiring, and last the
check with the user's real reviews. Every task ends with `cmd /c "npm test"` passing (the save hook's output is not
visible to agents). Tasks 4 and 6 also end with `cmd /c "npm run build"` passing.

## Tasks
- [x] 1. Put the new texts into texts.md and the display code
  - `docs/en/texts.md`: the Hook note and table, summary-one, source-note-latest, paste-next-hint and the new
    vulnerability `{fix}`, exactly as in design.md ("Texts").
  - `src/display/page-texts.ts`: `HOOK_TEXTS`; `DEMO_TEXTS.summaryOne`, `sourceNoteLatest`, `pasteNextHint`.
  - `src/display/requests.ts`: the new vulnerability fix line.
  - `src/display/texts.test.ts`: `HOOK_KEYS` with `describeKeyTable` for the Hook table; the three new `DEMO_KEYS`.
  - `src/display/requests.test.ts`: property 7 and one full example.
  - _Requirements: 5.1, 5.2, 5.3, 6.1, 6.2, 7.3_
- [x] 2. Hook and summary line for 0, 1 and more
  - `src/display/cards.ts`: `describeHook`; `describeSummary` with the summary-one case.
  - `src/display/cards.test.ts`: properties 4 and 6, examples for 0, 1 and 2 or more.
  - `src/demo/samples.test.ts`: property 5.
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.7, 4.1, 4.2, 7.2_
- [x] 3. Page state
  - `src/demo/page-state.ts` (new): `Source`, `PageState`, `startState`, `afterPaste`, `afterSampleRecheck`,
    `afterBackToSample`, `sourceNoteText`, `showsNextHint`.
  - `src/demo/page-state.test.ts` (new): properties 1, 2, 3 and 8.
  - _Requirements: 1.1, 1.2, 1.3, 1.6, 1.7, 1.8, 1.10, 2.1, 2.2, 2.3, 2.4, 7.1_
- [x] 4. Wire the page
  - `index.html`: `#paste-next-hint` after `.paste-actions`.
  - `src/demo/main.ts`: one `PageState` value; hook, source note and hint drawn in `redraw`; the paste, re-check and
    back handlers as in design.md; focus rules kept.
  - `src/demo/style.css`: `#paste-next-hint`.
  - _Requirements: 1.4, 1.5, 1.9, 1.10, 2.4, 3.6, 6.4, 6.5_
- [x] 5. Update the steering layout
  - `.kiro/steering/structure.md`: `page-state.ts` and its test in `src/demo/`.
  - _Requirements: 6.6_
- [x] 6. Check with the user's real reviews
  - `cmd /c "npm test"` and `cmd /c "npm run build"` pass; `git diff` shows no change in `src/engine/`, `src/input/`
    or the non-test files of `src/cli/`.
  - The final check in design.md ("Testing strategy") with Playwright MCP and `C:\Users\youta\review-1.json` then
    `review-2.json`; screenshot of the check again panel saved outside the repository; servers stopped afterwards.
  - _Requirements: 6.3, 7.4, 7.5_
- [x] 7. Check again summary by what is left
  - `docs/en/texts.md`: recheck-summary-one, recheck-summary-all, the `{total}` placeholder and the rule sentence.
  - `src/display/page-texts.ts`: `RECHECK_TEXTS.summaryOne`, `summaryAll`. `src/display/recheck.ts`: `describeRecheckSummary` in the order in design.md.
  - `src/display/recheck.test.ts`: property 9 and examples; `texts.test.ts`: the two new keys.
  - `npm test` and `npm run build` pass; one screenshot of the check again panel saved outside the repository.
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

## Task Dependency Graph
| Task | Depends on |
|---|---|
| 1 | none |
| 2 | 1 |
| 3 | 1 |
| 4 | 2, 3 |
| 5 | 4 |
| 6 | 5 |
| 7 | 6 |

```json
{
  "waves": [
    { "id": 1, "tasks": ["1"] },
    { "id": 2, "tasks": ["2", "3"] },
    { "id": 3, "tasks": ["4"] },
    { "id": 4, "tasks": ["5"] },
    { "id": 5, "tasks": ["6"] },
    { "id": 6, "tasks": ["7"] }
  ]
}
```

## Notes
- Texts: only the texts in design.md ("Texts") are added or changed, as the user gave them. If another text seems
  needed, stop and ask the user.
- Known limit: with exactly 1 review comment in total, the hook and the summary line say "1 review comments".
  Fixing it needs new texts from the user.
- docs/ja/design.md is not changed by this spec.
- `src/engine/`, `src/input/` and the non-test files in `src/cli/` do not change.
- No storage, no network, no console in page code (the privacy test checks this).
- Run npm through cmd on this machine. Run `preview` in the background and stop it after checking.
- Do not use the tool name in code, file, folder, function, variable or type names.
