# Tasks: Input loading and questions

- [x] 1. Add the message texts to docs/en/texts.md
  - Section "Messages when reading files (CLI)".
  - _Requirements: 5.1, 5.2, 5.4_

- [x] 2. Add shared data types
  - Create `src/engine/types.ts` with `SEVERITIES`, `CATEGORIES`, `QUESTION_IDS`, `ANSWERS`
    and the types `Severity`, `Category`, `ReviewComment`, `QuestionId`, `Answer`, `Answers`, as in design.md.
  - No imports from `src/input/` or `src/cli/`.
  - _Requirements: 7.2_

- [x] 3. Add result and problem types
  - Create `src/input/result.ts` (`LoadResult`) and `src/input/problems.ts` (all problem kinds), as in design.md.
  - _Requirements: 2.8, 5.1_

- [x] 4. Implement the clean-up helpers
  - [x] 4.1 `cleanText` in `src/input/clean-text.ts`, following the steps in design.md.
    - _Requirements: 4.1–4.6, 7.1_
  - [x] 4.2 `matchIgnoringCase` in `src/input/match.ts`.
    - _Requirements: 4.8–4.10, 4.12_
  - [x] 4.3 Tests in `src/input/clean-text.test.ts` and `src/input/match.test.ts`, plus the shared helper `src/test-support/num-runs.ts`.
    - _Requirements: 4.1–4.7_

- [ ] 5. Implement the checkers
  - [ ] 5.1 `parseComments` in `src/input/comments.ts`, following the steps in design.md.
    - _Requirements: 1.1–1.6, 2.1–2.8, 4.8, 4.12, 4.13, 7.1, 7.3_
  - [ ] 5.2 `parseAnswers` in `src/input/answers.ts`, following the steps in design.md.
    - _Requirements: 3.1–3.8, 4.9, 4.10, 4.12, 7.1_
  - [ ] 5.3 Tests for 5.1 and 5.2: example tests and correctness properties 1 to 9 in design.md
    (`src/input/comments.test.ts`, `src/input/answers.test.ts`, shared `PBT_NUM_RUNS` helper).
    - _Requirements: 1, 2, 3, 4_

- [ ] 6. Implement the messages
  - `describeProblem`, `describeFileProblems`, `describeUsage`, `describeLoaded` in `src/input/messages.ts`,
    with an exhaustive `switch`.
  - Texts word for word from "Messages when reading files (CLI)" in docs/en/texts.md.
  - [ ] 6.1 Tests in `src/input/messages.test.ts` as described in design.md.
  - _Requirements: 5.1–5.4_

- [ ] 7. Implement the CLI
  - [ ] 7.1 `loadInputs` in `src/cli/load-inputs.ts`: read both files as UTF-8, map read errors, always check both files.
    - _Requirements: 5.5, 6.3, 6.4, 6.7_
  - [ ] 7.2 `src/cli/main.ts`: argument check, print problems to stderr, confirmation to stdout, exit codes via `process.exitCode`.
    - _Requirements: 6.1, 6.2, 6.5, 6.6_
  - [ ] 7.3 Add `"cli": "tsx src/cli/main.ts"` to package.json scripts.
  - [ ] 7.4 Test in `src/cli/load-inputs.test.ts` for a missing file.

- [ ] 8. Update the layout in `.kiro/steering/structure.md` with the new folders and files.
  - _Requirements: 7.2_

- [ ] 9. Final check
  - `cmd /c "npx tsc --noEmit"` passes.
  - `cmd /c "npm test"` passes.
  - Search the new code for the tool name (True Name, true-name, trueName, TrueName, true_name); none found.
  - _Requirements: 7.4_
