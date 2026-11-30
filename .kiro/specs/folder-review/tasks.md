# Implementation Plan: Review help from your app's folder

## Overview
Texts first, then the pure scanner with its rule tables and tests, then the pure display texts, then the page wiring,
and last the check with the bakery app's folder. Every task ends with `cmd /c "npm test"` passing (the save hook's
output is not visible to agents). Tasks 4 and 6 also end with `cmd /c "npm run build"` passing.

## Tasks
- [x] 1. Put the new texts into texts.md and the display code
  - `docs/en/texts.md`: the section "Demo page: your app's folder" with its placeholder notes, key table, the
    request-rules sentence and the Labels table, exactly as in design.md ("Texts").
  - `src/display/page-texts.ts`: `FOLDER_TEXTS` and `EVIDENCE_LABELS`.
  - `src/display/texts.test.ts`: both tables with `describeKeyTable`.
  - _Requirements: 7.1, 7.2, 7.3_
- [x] 2. Scanner and finding rules
  - `src/input/folder-rules.ts` (new): every table in design.md ("Finding rules") as data.
  - `src/input/folder-scan.ts` (new): `splitFolderPath`, `skipsFolder`, `isSkipped`, `readsContents`, `scanFolder`.
  - `src/input/folder-scan.test.ts` (new): properties 1, 2, 3, 4, 5 and 8.
  - `src/input/folder-rules.test.ts` (new): property 9, one example per row, the "does not count" examples and the
    bakery-like example.
  - `src/input/folder-purity.test.ts` (new): the purity checks in design.md ("Testing strategy").
  - _Requirements: 2.1, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 3.1, 4.3, 4.4, 4.5, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_
- [x] 3. Display texts for the folder
  - `src/display/folder.ts` (new): `buildReviewRequest`, `describeFolderResult`, `describeLabel`, `describeHints`.
  - `src/display/folder.test.ts` (new): properties 6, 7 and 10, examples for 0 to 3 rule files.
  - _Requirements: 3.2, 3.3, 3.4, 3.5, 3.7, 4.1, 4.2, 4.3, 5.7, 6.1, 6.2, 6.3_
- [x] 4. Wire the page
  - `index.html`: `#folder` between `#howto-heading` and `#howto-lead`, as in design.md.
  - `src/demo/folder.ts` (new): `canChooseFolder`, `readPickedFolder`, `readDroppedFolder`.
  - `src/demo/folder.test.ts` (new): property 11 and the examples in design.md.
  - `src/demo/render.ts`: hint lists in `renderQuestions`, `renderHints`, `setAnswers`, `wireCopyButton` with a getter.
  - `src/demo/main.ts`: show the folder part, button, input, drop place, busy state, `useFolder` as in design.md.
  - `src/demo/style.css`: `#folder`, `.folder-drop`, `.folder-drop.dragging`, `.hints`; contrast pairs added to
    `contrast.test.ts` if a new pair is used.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2.2, 2.3, 3.6, 4.6, 4.7, 4.8, 6.4, 7.5, 8.9_
- [x] 5. Update the steering layout
  - `.kiro/steering/structure.md`: the new files in `src/input/`, `src/display/` and `src/demo/`, and the scanner in
    the description of `src/input/`.
  - _Requirements: 7.7_
- [x] 6. Check with the bakery app's folder
  - `cmd /c "npm test"` and `cmd /c "npm run build"` pass; `git diff` shows no change in `src/engine/` or the non-test
    files of `src/cli/`; no tool name in new file, function, variable or type names.
  - The final check in design.md ("Testing strategy") with Playwright MCP and `C:\Users\youta\moonlight-bakery`;
    report the answers and hints as a table; screenshot saved outside the repository; server stopped afterwards.
  - _Requirements: 7.4, 7.6, 8.7, 8.8_

## Task Dependency Graph
| Task | Depends on |
|---|---|
| 1 | none |
| 2 | none |
| 3 | 1, 2 |
| 4 | 3 |
| 5 | 4 |
| 6 | 5 |

```json
{
  "waves": [
    { "id": 1, "tasks": ["1", "2"] },
    { "id": 2, "tasks": ["3"] },
    { "id": 3, "tasks": ["4"] },
    { "id": 4, "tasks": ["5"] },
    { "id": 5, "tasks": ["6"] }
  ]
}
```

## Notes
- Texts: only the texts in design.md ("Texts") are added, as the user gave them. If another text seems needed, stop
  and ask the user.
- Chrome asks "Upload N files to this site?" when a folder is picked with the button. This is the browser's own
  wording; folder-browser-note tells the user about it. The page still sends nothing.
- Known limit: the rules read code as text, so a commented-out line can count as evidence. The user can change any answer.
- docs/ja/design.md is not changed by this spec.
- `src/engine/` and the non-test files in `src/cli/` do not change.
- No storage, no network, no console in page code (the privacy test checks this). `src/display/folder.ts` must not
  contain the words on the privacy test's list, not even in comments.
- Run npm through cmd on this machine. Run `preview` in the background and stop it after checking.
- Do not use the tool name in code, file, folder, function, variable or type names.
