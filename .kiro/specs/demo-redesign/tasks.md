# Implementation Plan: Demo page redesign

## Overview
The work goes from the inside out: texts and the engine explanation first, then the pure display functions with
their tests, then the page code, the look and the motion, and last the checks by user scenario.
Every task ends with `cmd /c "npm test"` passing (the save hook's output is not visible to agents).
Tasks from task 10 on also end with `cmd /c "npm run build"` passing.

The texts are already in docs/en/texts.md (approved). Until task 1 is done, the Yokai row tests and the
Banish now meaning tests fail, because texts.md already has the new columns and the new meaning.

## Tasks
- [x] 1. Put the approved texts into the display code and update the text and CLI tests
  - `src/display/urgency.ts`: the new meaning of Banish now. `src/cli/results.test.ts`: expect it in its three places.
  - `src/display/yokai.ts`: add `japaneseName` to `YokaiRow` and every row; add `YOKAI_ORDER` (lantern order:
    secret-exposure, vulnerability, logic-bug, no-timeout, excessive-scraping, performance, outdated-code, unclear-naming, harmless).
  - `src/display/page-texts.ts`: add `STORY`, `TOP_TEXTS`, `HANDOVER_TEXTS`, `RECHECK_TEXTS`, `DECORATIONS`
    (with `titleKanjiGloss`) and `ABOUT_TEXTS`, word for word.
  - `src/display/why.ts` (new): `WHY_TEXTS` and `SHORT_REASONS` only (the functions come in task 3).
  - `src/display/japanese.ts` (new): `markJapanese`. `src/display/japanese.test.ts`: property 17.
  - `src/display/texts.test.ts`: five-column Yokai rows (without the Colour check, which task 12 adds); each new section's
    keys equal its constant's keys, including the "English meanings" table; Reasons table equals `SHORT_REASONS`;
    Story line; decorations; `YOKAI_ORDER` is a permutation of `CATEGORIES`; the 9 Japanese names are different (property 15).
  - _Requirements: 15.1, 15.3, 15.5, 11.5, 7.4, 7.6, 17.3_

- [ ] 2. Add `explainComments` to the engine
  - `src/engine/assess.ts`: `ExplainedComment`, `explainComments`; `assessComments` built on it and still returning only
    `comment` and `urgency`. No new imports from outside `src/engine/`.
  - `src/engine/explain.test.ts` (new): properties 1 to 7 with fast-check, the product.md table written out in the test.
  - `assess.test.ts` and `purity.test.ts` stay unchanged and pass.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7_

- [ ] 3. Why texts
  - `src/display/why.ts`: `joinReasons`, `describeWhy` with the 7 cases in order.
  - `src/display/why.test.ts`: properties 8, 9 and 10 (why texts); one example per case; the two Rokurokubi examples in design.md.
  - _Requirements: 2.1, 2.2, 2.6_

- [ ] 4. Cards with why texts, and the Leave it be order
  - `src/display/cards.ts`: `Card` gains `japaneseName` and `why`; `buildCardGroups` uses `explainComments`, keeps the
    groups and order of spec 3.
  - `src/display/rows.ts` (new): `orderLeaveItBe`. `src/display/rows.test.ts`: property 12.
  - `cards.test.ts`: property 16 added; all existing tests pass unchanged.
  - _Requirements: 2.1, 5.4, 5.5, 15.6_

- [ ] 5. Copy-all text
  - `src/display/copy-all.ts`: `buildCopyAllText`, `describeCopyAllButton`, `describeCopyAllCopied`.
  - `src/display/copy-all.test.ts`: property 11; property 10 for these texts; an example with 2 requests written out in full.
  - _Requirements: 3.3, 2.6_

- [ ] 6. Comparison for check again
  - `src/display/recheck.ts`: `compareBanishNow`, `describeTileCount`, `describeRecheckSummary`, `describeStamp`.
  - `src/display/recheck.test.ts`: property 13 (all five stamps, recheck-none); property 10 for these texts.
  - _Requirements: 8.3, 8.4, 8.5_

- [ ] 7. Port the yokai drawings
  - `src/display/yokai-art.ts` (new): `drawYokai(category, level, idPrefix)` typed from `docs/mock/yokai-art.js`, with the
    prefix passed in, the engine's `MOST_URGENT_ALLOWED` for the limits, `aria-hidden="true"` and `focusable="false"` on the root.
    Nurikabe stays a plain wall.
  - `src/display/yokai-art.test.ts`: property 14.
  - _Requirements: 10.1, 10.2, 10.3, 10.7, 10.8_

- [ ] 8. Bundle the after-fix sample
  - `src/demo/samples.ts`: also import `samples/review-after.json?raw` and check it with `parseComments`; return it as a new field.
  - `src/demo/samples.test.ts`: 121 comments; equals the sample without exactly R-009, R-021, R-034, R-047, R-062, R-093;
    with the sample answers the comparison gives 6 of 8 banished, 2 left, Nurarihyon weaker 2 → 1, Nurikabe still-here 1 → 1,
    the others banished; with Q5 = No, Banish now has 7 and no Gaki. Existing tests unchanged.
  - _Requirements: 9.1, 9.2, 9.5, 9.7, 16.2_

- [ ] 9. Turn drawings into elements
  - `src/demo/drawing.ts` (new): `createDrawing` with a prefix counter, `DOMParser` as `image/svg+xml`, root and
    `parsererror` checks, `document.importNode`.
  - `src/demo/privacy.test.ts`: `DOMParser` appears only in `demo/drawing.ts`.
  - _Requirements: 10.4, 10.5, 13.3, 13.4_

- [ ] 10. New page structure: top, questions, cards and rows
  - `index.html`: the skeleton in design.md ("Page structure"), with inline cobweb and bat SVGs that use no `url(`.
  - `src/demo/render.ts` and `src/demo/main.ts`: title row, counter, summary line, hook, lantern row, steps, step labels,
    segmented answers with wakes-up chips, three counters, Banish now cards (picture band, badge, talisman, why box,
    short request with toggle, copy with the new failure handling), copy-all (only with 2 or more cards, fallback box),
    rows as `<details>` for Banish soon and Leave it be (`orderLeaveItBe`), redraw steps 1 to 6 of design.md.
    Ids for `aria-controls` from a page counter.
  - The gloss under 真名 (hidden from screen readers), and the "About the Japanese on this page" section in the footer,
    read by screen readers, with `markJapanese` parts in `<span lang="ja">`.
  - Keyboard: every new control reachable and usable; focus rules of spec 3 kept.
  - _Requirements: 17.1, 17.2, 17.3, 17.4, 2.3, 2.4, 2.5, 3.1, 3.2, 3.4, 3.5, 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 5.2, 5.3, 6.1, 6.2, 6.3, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 10.6, 14.1, 14.4_

- [ ] 11. Check again and the sample re-check on the page
  - `src/demo/main.ts`: `Source` and `earlier` state exactly as the table in design.md; re-check button; the panel
    (`hidden` until used) with tiles, drawings (level 3 for banished, else 1), stamps (祓 before BANISHED as decoration),
    summary or recheck-none, note; recount on answer change; focus to the panel when it is newly shown; hidden and
    `earlier` cleared on back to sample; a bad paste changes nothing.
  - _Requirements: 8.1, 8.2, 8.6, 8.7, 8.8, 8.9, 8.10, 9.3, 9.4, 9.6, 16.3_

- [ ] 12. Look, fonts and the style tests
  - Add dev dependencies `@fontsource/shojumaru` and `@fontsource/yuji-boku`; import their `400.css` in `main.ts`.
    Check that neither package has install scripts.
  - `src/demo/style.css`: colours, card tint, fonts, segmented control, outlined buttons, lanterns, chips, cards, rows,
    tiles, stamps (STRONGER in `--color-now`), talisman, watermark, 390 px and 320 px layouts. `src/demo/washi.svg` for the paper grain.
  - `src/demo/contrast.test.ts`: the colour list and every pair in design.md ("Testing strategy"), including the 7 % card tints.
  - `src/demo/privacy.test.ts`: style.css has no `http:`, `https:`, `//` or `@import` (relative `url(` allowed).
  - `src/display/texts.test.ts`: each Colour cell equals `--color-yokai-<category>` in `style.css`.
  - _Requirements: 6.4, 11.1, 11.2, 11.3, 11.4, 11.6, 11.7, 11.8, 11.9, 13.1, 13.2, 14.2, 14.3, 15.3_

- [ ] 13. Motion
  - `src/demo/motion.ts` (new): `reducedMotion`, eye tracking (one frame per move, 3 px), first-sight darkening once per load,
    arrival class on answer change.
  - `style.css`: keyframes from the mock with the changes in design.md (one-pulse `scare`, slow glow instead of `flick`,
    1.2 s bolt), `transform-box: fill-box`, slam on newly shown stamps, the reduced-motion block.
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7_

- [ ] 14. Update the steering layout
  - `.kiro/steering/structure.md`: the new files in `src/engine/`, `src/display/`, `src/demo/` and `samples/`, and the font packages.
  - _Requirements: 15.4, 15.5, 15.7_

- [ ] 15. Check the page by user scenario
  - `cmd /c "npm test"` and `cmd /c "npm run build"` pass; `cmd /c "npm run preview"` in the background; Playwright MCP
    through the 10 checks in design.md ("Testing strategy", by hand), screenshots saved outside the repository;
    stop the preview server afterwards. Report anything that fails instead of working around it.
  - _Requirements: 16.1, 16.2, 16.3, 13.5, 12.7, 11.9, 14.1_

## Task Dependency Graph
| Task | Depends on |
|---|---|
| 1 | none |
| 2 | none |
| 3 | 1, 2 |
| 4 | 3 |
| 5 | 1 |
| 6 | 1 |
| 7 | none |
| 8 | 6 |
| 9 | 7 |
| 10 | 4, 5, 9 |
| 11 | 6, 8, 10 |
| 12 | 11 |
| 13 | 12 |
| 14 | 13 |
| 15 | 14 |

```json
{
  "waves": [
    { "id": 1, "tasks": ["1", "2", "7"] },
    { "id": 2, "tasks": ["3", "5", "6", "9"] },
    { "id": 3, "tasks": ["4", "8"] },
    { "id": 4, "tasks": ["10"] },
    { "id": 5, "tasks": ["11"] },
    { "id": 6, "tasks": ["12"] },
    { "id": 7, "tasks": ["13"] },
    { "id": 8, "tasks": ["14"] },
    { "id": 9, "tasks": ["15"] }
  ]
}
```

## Notes
- README: this spec does not create one. When the README is written, it must name the fonts Shojumaru and Yuji Boku
  and their licence, OFL-1.1 (SIL Open Font License 1.1). Check the designer names against each package's LICENSE file then.
- Texts: every shown text comes from docs/en/texts.md word for word. If a needed text is missing, stop and ask the user.
  Do not edit files in docs/ unless the user asks.
- Files in `src/input/` and the non-test files in `src/cli/` do not change. The CLI output stays as in spec 2, except the
  new meaning of Banish now, which comes from `src/display/urgency.ts`.
- Run npm through cmd on this machine, for example `cmd /c "npm test"`. Run `dev` and `preview` in the background and stop them after checking.
- Do not use the tool name in code, file, folder, function, variable or type names.
- Use sub-agents only when the user says so; the waves show what could run in parallel then.
