# Implementation Plan: Input loading and questions

## Overview
Read the review file and the answers file from the CLI, quietly fix small slips
(code fences, outer spaces, capital letters), and report every remaining problem in plain words.
Shared types first, then the pure checkers and their tests, then the messages, then the CLI.
Sorting comments, yokai cards and the demo page are not part of this plan.

## Tasks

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
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 7.1_
  - [x] 4.2 `matchIgnoringCase` in `src/input/match.ts`.
    - _Requirements: 4.8, 4.9, 4.10, 4.12_
  - [x] 4.3 Tests in `src/input/clean-text.test.ts` and `src/input/match.test.ts`, plus the shared helper `src/test-support/num-runs.ts`.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 4.12_

- [x] 5. Implement the checkers
  - [x] 5.1 `parseComments` in `src/input/comments.ts`, following the steps in design.md.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 4.8, 4.12, 4.13, 7.1, 7.3_
  - [x] 5.2 `parseAnswers` in `src/input/answers.ts`, following the steps in design.md.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 4.9, 4.10, 4.12, 7.1_
  - [x] 5.3 Tests for 5.1 and 5.2: example tests and correctness properties 1 to 9 in design.md
    (`src/input/comments.test.ts`, `src/input/answers.test.ts`, shared `PBT_NUM_RUNS` helper).
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 4.11, 4.12, 4.13_

- [x] 6. Implement the messages
  - `describeProblem`, `describeFileProblems`, `describeUsage`, `describeLoaded` in `src/input/messages.ts`,
    with an exhaustive `switch`.
  - Texts word for word from "Messages when reading files (CLI)" in docs/en/texts.md.
  - _Requirements: 5.1, 5.2, 5.3, 5.4_
  - [x] 6.1 Tests in `src/input/messages.test.ts` as described in design.md.
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [x] 7. Implement the CLI
  - [x] 7.1 `loadInputs` in `src/cli/load-inputs.ts`: read both files as UTF-8, map read errors, always check both files.
    - _Requirements: 5.5, 6.3, 6.4, 6.7_
  - [x] 7.2 `src/cli/main.ts`: argument check, print problems to stderr, confirmation to stdout, exit codes via `process.exitCode`.
    - _Requirements: 6.1, 6.2, 6.5, 6.6_
  - [x] 7.3 Add `"cli": "tsx src/cli/main.ts"` to package.json scripts.
    - _Requirements: 6.1_
  - [x] 7.4 Test in `src/cli/load-inputs.test.ts` for a missing file.
    - _Requirements: 5.5, 6.3, 6.4_

- [x] 8. Update the layout in `.kiro/steering/structure.md` with the new folders and files.
  - _Requirements: 7.2_

- [x] 9. Final check
  - `cmd /c "npx tsc --noEmit"` passes.
  - `cmd /c "npm test"` passes.
  - Search the new code for the tool name (True Name, true-name, trueName, TrueName, true_name); none found.
  - _Requirements: 7.4_

- [x] 10. Accept numeric ids and a list wrapped in an object with one key
  - In `src/input/comments.ts`: read a finite-number `id` as text, unwrap an object with exactly one key
    that holds a list, and export `checkParsedComments`, as in design.md.
  - Tests in `src/input/comments.test.ts`: correctness properties 10 and 11 in design.md, plus the example tests
    listed in "Testing strategy".
  - `cmd /c "npm test"` and `cmd /c "npm run build"` pass. `src/engine/` is not changed.
  - _Requirements: 1.4, 1.6, 1.7, 2.3, 2.8, 2.9, 2.10, 2.11, 4.13_

## Task Dependency Graph
Each task can start when the tasks it depends on are done.

| Task | Depends on |
|---|---|
| 1 | none |
| 2 | none |
| 3 | 2 |
| 4.1 | none |
| 4.2 | none |
| 4.3 | 2, 4.1, 4.2 |
| 5.1 | 2, 3, 4.1, 4.2 |
| 5.2 | 2, 3, 4.1, 4.2 |
| 5.3 | 4.3, 5.1, 5.2 |
| 6 | 1, 3 |
| 6.1 | 4.3, 6 |
| 7.1 | 5.1, 5.2 |
| 7.2 | 6, 7.1 |
| 7.3 | 7.2 |
| 7.4 | 7.1 |
| 8 | 7.3 |
| 9 | 5.3, 6.1, 7.4, 8 |
| 10 | 9 |

The same graph as waves. Tasks in one wave depend only on tasks in earlier waves.

```json
{
  "waves": [
    { "id": 1, "tasks": ["1", "2", "4.1", "4.2"] },
    { "id": 2, "tasks": ["3", "4.3"] },
    { "id": 3, "tasks": ["5.1", "5.2", "6"] },
    { "id": 4, "tasks": ["5.3", "6.1", "7.1"] },
    { "id": 5, "tasks": ["7.2", "7.4"] },
    { "id": 6, "tasks": ["7.3"] },
    { "id": 7, "tasks": ["8"] },
    { "id": 8, "tasks": ["9"] },
    { "id": 9, "tasks": ["10"] }
  ]
}
```

## Notes
- Implementation tasks go to the implementer agent; test tasks (4.3, 5.3, 6.1, 7.4) go to the test-writer agent.
  Run agents one at a time unless the user says otherwise.
- After every task, run `cmd /c "npx tsc --noEmit"` and `cmd /c "npm test"` yourself.
  The save hook runs the tests, but its output is not shown to agents.
- The terminal in this environment sometimes returns only the echoed command. Redirect output to a file
  in %TEMP% and read it back. Never leave such files inside the repository.
- Tasks 1 and 8 change documentation, not code.
