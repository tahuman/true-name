# Implementation Plan: Yokai demo page

## Overview
Build a static demo page with Vite and plain TypeScript that shows review comments as yokai cards, re-sorted in
the browser by spec 2's engine whenever an answer changes. The page starts with the sample files and also accepts
the user's own pasted review, checked with spec 1's `parseComments`, kept only in the page.
Pure display code (texts, yokai table, request builder, card builder, paste check) goes to `src/display/` with tests;
browser code goes to `src/demo/`. All texts are approved and in docs/en/texts.md (tasks 1 and 2).

## Tasks

- [x] 1. Add the "Demo page" section to docs/en/texts.md
  - Done after the user approved the first draft. The 11 texts are in a new `## Demo page` section after "Results (CLI)".
  - _Requirements: 2.1, 2.2, 2.3, 3.5, 4.2, 7.3, 9.1, 9.2, 13.4_

- [x] 2. Add the paste texts to docs/en/texts.md
  - Done after the user approved all 10 paste texts, including `paste-not-json` and `paste-not-list`.
    They are rows of the `## Demo page` table after `review-copied`.
  - _Requirements: 2.2, 10.1, 10.3, 10.4, 10.5, 10.7, 13.4_

- [x] 3. Add Vite
  - Add `vite@^5` as a dev dependency (the major version vitest 2 already uses) and the `dev`, `build`
    (`tsc --noEmit && vite build`) and `preview` scripts, as in design.md.
  - Create `vite.config.ts` (`base: "./"`, `build.outDir: "dist/demo"`), `src/demo/vite-env.d.ts`
    (`/// <reference types="vite/client" />`) and the empty `index.html` skeleton with `lang="en"`.
  - Check that `cmd /c "npm test"` still finds and runs the same tests as before.
  - _Requirements: 11.7, 12.1, 12.2, 12.3, 12.4, 12.5_

- [x] 4. Move the urgency texts to the display code
  - Create `src/display/urgency.ts` with `URGENCY_LABELS` and `URGENCY_MEANINGS`, unchanged.
  - In `src/cli/results.ts`, import them from there and re-export them, so `results.test.ts` keeps working unchanged.
  - _Requirements: 13.1, 13.3_

- [x] 5. Add the display texts
  - Create `src/display/yokai.ts`, `src/display/requests.ts` (texts only: `REQUEST_FRAME`, `FIX_BY_CATEGORY`)
    and `src/display/page-texts.ts`, with the types in design.md.
  - Every text word for word from docs/en/texts.md, including the whole "Demo page" section.
  - _Requirements: 2.1, 3.1, 5.6, 5.7, 6.2, 9.1, 10.1, 13.1, 13.4_
  - [x] 5.1 Text check in `src/display/texts.test.ts`, as described in design.md (test-writer agent).
    - _Requirements: 2.1, 3.1, 4.2, 5.7, 6.2, 9.1, 10.1, 13.4_

- [x] 6. Implement the request builder
  - Add `buildRequest` to `src/display/requests.ts`, using `fill` from `src/input/messages.ts` in one pass.
  - _Requirements: 6.1, 6.2, 6.3, 6.4_
  - [x] 6.1 Tests in `src/display/requests.test.ts`: the product.md example as literal text, property 5,
    a title with `{fix}` and `$&` (test-writer agent).
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [x] 7. Implement the card builder
  - Create `src/display/cards.ts` with `Card`, `CardGroup`, `buildCardGroups`, `describeSummary` and
    `describeGroupHeading`, as in design.md. Pure, no DOM.
  - _Requirements: 1.3, 4.1, 4.3, 4.5, 5.1, 5.2, 5.4, 5.5_
  - [x] 7.1 Tests in `src/display/cards.test.ts`: properties 1, 2, 3, 4 and 6, the empty list, and no placeholder
    left in the summary and group heading (test-writer agent).
    - _Requirements: 1.3, 3.4, 4.1, 4.3, 4.4, 4.5, 5.1, 5.2, 5.4, 5.7, 6.4_

- [x] 8. Implement the paste check
  - Create `src/display/paste.ts` with `PasteCheck` and `checkPastedReview`, as in design.md:
    blank text → `empty`; otherwise spec 1's `parseComments` unchanged; problems worded with `describeProblem`,
    except the approved paste versions; `paste-problems-heading` and `paste-tip` around them. Pure, never throws.
  - _Requirements: 10.2, 10.3, 10.4, 10.5, 10.6_
  - [x] 8.1 Tests in `src/display/paste.test.ts`: properties 7, 8 and 9 and the examples in design.md (test-writer agent).
    - _Requirements: 10.2, 10.3, 10.4, 10.5, 10.6_

- [x] 9. Load the sample files
  - Create `src/demo/samples.ts` with `loadSamples()`: `?raw` imports of both sample files, `parseComments`
    and `parseAnswers`, and an `Error` listing the problems if either fails.
  - _Requirements: 1.1, 1.2, 1.4_
  - [x] 9.1 Tests in `src/demo/samples.test.ts`: loads without error, 127 comments, the sample answers,
    8 at Banish now, and the numbers in `HOOK` equal those counts (test-writer agent).
    - _Requirements: 1.1, 1.2, 1.4, 2.4, 3.3_

- [x] 10. Build the page
  - `src/demo/copy.ts` (`copyText`), `src/demo/render.ts` (questions, groups, cards, problem messages)
    and `src/demo/main.ts` (start, change listener, `redraw`, show and back-to-sample buttons), following
    "Page structure", "Answer changes and redraw" and "Pasting and going back" in design.md.
  - Fill `index.html` with the title, heading, meta description, the empty containers and the paste box
    (`autocomplete="off"`, `spellcheck="false"`, `autocapitalize="off"`, no `<form>`).
  - Set every text with `textContent`, never as HTML. No element ids from comment ids. No type assertions.
  - No storage, no network requests, no `console`, no address changes.
  - Banish now always open; Banish soon and Leave it be as `<details>`, closed at first, never redrawn.
  - _Requirements: 1.3, 1.5, 2.1, 2.2, 2.3, 2.5, 3.1, 3.2, 3.3, 3.4, 3.5, 4.1, 4.2, 4.4, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 6.5, 7.1, 7.2, 7.3, 7.4, 8.1, 8.2, 8.3, 9.1, 9.2, 9.3, 10.1, 10.2, 10.3, 10.4, 10.6, 10.7, 10.8, 10.9, 10.10, 10.11, 10.12, 11.3, 11.4, 11.7, 11.8, 12.7_
  - [x] 10.1 Privacy check in `src/demo/privacy.test.ts`, as described in design.md (test-writer agent).
    - _Requirements: 10.10, 10.11, 11.1, 11.8, 12.7_

- [x] 11. Style the page
  - Create `src/demo/style.css`: night theme with CSS only, the colour properties from design.md, visible focus
    outlines (also on elements the page focuses), one column at 320px, wrapping `<pre>`, a full-width paste box,
    no transitions and no smooth scrolling under `prefers-reduced-motion: reduce`.
  - No web fonts, no images, nothing loaded from other sites.
  - _Requirements: 11.1, 11.2, 11.3, 11.5, 11.6_
  - [x] 11.1 Contrast test in `src/demo/contrast.test.ts`, as described in design.md (test-writer agent).
    - _Requirements: 11.2_

- [x] 12. Add the GitHub Pages workflow
  - Check the current major versions of `actions/checkout`, `actions/setup-node`, `actions/upload-pages-artifact`
    and `actions/deploy-pages` in the official GitHub documentation, then create `.github/workflows/deploy-demo.yml`
    as in design.md: manual start only, minimum permissions, `npm ci`, `npm test`, `npm run build`, publish `dist/demo`.
  - _Requirements: 12.6_

- [x] 13. Update the steering files
  - `.kiro/steering/structure.md`: add `src/display/`, `src/demo/`, `index.html`, `vite.config.ts`,
    `.github/workflows/`, the new dependency direction, and that the urgency labels now live in `src/display/urgency.ts`.
  - `.kiro/steering/tech.md`: replace "Vite is not installed yet" with the `dev`, `build` and `preview` commands.
  - _Requirements: 13.1, 13.2_

- [ ] 14. Final check
  - `cmd /c "npx tsc --noEmit"`, `cmd /c "npm test"` and `cmd /c "npm run build"` pass.
  - `git diff --stat` shows no change in `src/engine/` or `src/input/`.
  - Search the new code for the tool name (True Name, true-name, trueName, TrueName, true_name); found only in
    package.json, the title and the heading in `index.html`.
  - Run the CLI with `samples/review.json` and `samples/answers.json`; the output is the same as before this spec.
  - Do the checks "By hand" in design.md with `cmd /c "npm run preview"`.
  - _Requirements: 1.5, 4.5, 7.1, 7.4, 8.2, 8.3, 10.8, 10.9, 10.12, 11.3, 11.5, 11.6, 12.4, 12.5, 12.7, 13.3, 13.5, 13.6_

## Task Dependency Graph
Each task can start when the tasks it depends on are done.

| Task | Depends on |
|---|---|
| 1 | none |
| 2 | none |
| 3 | none |
| 4 | none |
| 5 | 1, 2 |
| 5.1 | 5 |
| 6 | 5 |
| 6.1 | 6 |
| 7 | 4, 6 |
| 7.1 | 7 |
| 8 | 5 |
| 8.1 | 8 |
| 9 | 3 |
| 9.1 | 5, 9 |
| 10 | 3, 7, 8, 9 |
| 10.1 | 10 |
| 11 | 10 |
| 11.1 | 11 |
| 12 | 3 |
| 13 | 10, 12 |
| 14 | 5.1, 6.1, 7.1, 8.1, 9.1, 10.1, 11.1, 13 |

The same graph as waves. Tasks in one wave depend only on tasks in earlier waves.

```json
{
  "waves": [
    { "id": 1, "tasks": ["1", "2", "3", "4"] },
    { "id": 2, "tasks": ["5", "9", "12"] },
    { "id": 3, "tasks": ["5.1", "6", "8", "9.1"] },
    { "id": 4, "tasks": ["6.1", "7", "8.1"] },
    { "id": 5, "tasks": ["7.1", "10"] },
    { "id": 6, "tasks": ["10.1", "11", "13"] },
    { "id": 7, "tasks": ["11.1"] },
    { "id": 8, "tasks": ["14"] }
  ]
}
```

## Notes
- Tasks 1 and 2 edited docs/ with the user's go-ahead. No other task edits docs/.
- When the user asks for agents: implementation tasks go to the implementer agent, test tasks
  (5.1, 6.1, 7.1, 8.1, 9.1, 10.1, 11.1) to the test-writer agent, one at a time unless the user says otherwise.
- If a test fails because the code looks wrong, keep the test and fix the code.
- After every task, run `cmd /c "npx tsc --noEmit"` and `cmd /c "npm test"` yourself. The save hook runs the tests,
  but its output is not shown to agents.
- The terminal in this environment sometimes returns only the echoed command. Redirect output to a file in %TEMP%
  and read it back. Never leave such files inside the repository.
- `npm run dev` and `npm run preview` do not exit; start them in the background and stop them after checking.
- When checking pasting by hand, use the sample files or made-up text only, never a real app's review.
