# Implementation Plan: Filtering engine

## Overview
Give every loaded review comment an urgency level (1 = Banish now, 2 = Banish soon, 3 = Leave it be)
with a pure engine in `src/engine/`, then show the counts and the lists per level in the CLI.
Types and rule tables first, then the engine and its property tests, then the CLI output.
Yokai, plain explanations, request texts and the demo page are not part of this plan.

## Tasks

- [x] 1. Add the "Results (CLI)" section to docs/en/texts.md
  - Done after the user approved the draft in design.md.
  - Copy the approved texts as a new `## Results (CLI)` section after "Messages when reading files (CLI)".
  - _Requirements: 5.6_

- [x] 2. Add the urgency type
  - Add `URGENCIES` and `Urgency` to `src/engine/types.ts`, as in design.md.
  - _Requirements: 6.3_

- [x] 3. Add the rule tables
  - Create `src/engine/rules.ts` with `STARTING_URGENCY`, `RAISED_BY_QUESTION`, `ANSWERS_THAT_RAISE`
    and `MOST_URGENT_ALLOWED`, exactly as in design.md.
  - Import only from `./types.js`.
  - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 3.1, 3.2, 3.3, 3.4, 6.2_

- [x] 4. Implement the engine
  - Create `src/engine/assess.ts` with `AssessedComment`, `UrgencyGroups`, `assessComments` and `groupByUrgency`,
    following the steps in design.md. Private helpers `moveUp` and `lessUrgent` without type assertions.
  - Read only `severity` and `category`. Do not change the inputs. No Node.js APIs, DOM, randomness or current time.
  - Avoid the words checked by the purity test (`process`, `require`, `Date`, `Math.random`, `document`, `window`),
    also in comments.
  - _Requirements: 1.4, 2.3, 2.4, 2.5, 2.6, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 6.1, 6.2, 6.3_

- [ ] 5. Test the engine (test-writer agent)
  - [x] 5.1 Property tests in `src/engine/assess.test.ts` for the 6 correctness properties in design.md,
    named with the wording from "Engine properties" in product.md. Deeply frozen inputs, `pbtParams()` from
    `src/test-support/num-runs.ts`.
    - _Requirements: 2.1, 2.3, 2.6, 3.1, 3.2, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_
  - [x] 5.2 Example tests in `src/engine/assess.test.ts`: both "Expected levels" tables in design.md as literal
    expectations, several questions raising one category, `high` and raised stays 1, text fields and position
    do not change the level, empty list.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.4, 4.3_
  - [x] 5.3 Purity check in `src/engine/purity.test.ts`, as described in design.md.
    - _Requirements: 6.1, 6.2_

- [x] 6. Implement the CLI result text
  - Export the existing `fill` helper from `src/input/messages.ts`. Do not change its behaviour.
  - Create `src/cli/results.ts` with `describeResults`, `URGENCY_LABELS` and `URGENCY_MEANINGS`, as in design.md.
  - Texts word for word from "Urgency levels" and "Results (CLI)" in docs/en/texts.md.
  - _Requirements: 5.2, 5.3, 5.4, 5.5, 5.6, 6.3, 6.4_
  - [x] 6.1 Tests in `src/cli/results.test.ts` as described in design.md (test-writer agent).
    - _Requirements: 5.2, 5.3, 5.4, 5.5, 5.6_

- [x] 7. Connect the engine to the CLI
  - In `src/cli/main.ts`, after a successful load: confirmation, empty line, then the lines from
    `describeResults(groupByUrgency(assessComments(comments, answers)))` to standard output, exit code 0.
  - Leave the usage and load-problem paths unchanged.
  - _Requirements: 5.1, 5.7, 5.8_

- [x] 8. Update the layout in `.kiro/steering/structure.md` with the new files
  (`src/engine/rules.ts`, `src/engine/assess.ts`, `src/cli/results.ts`) and the engine description.
  - _Requirements: 6.1_

- [x] 9. Final check
  - `cmd /c "npx tsc --noEmit"` passes.
  - `cmd /c "npm test"` passes.
  - Search the new code for the tool name (True Name, true-name, trueName, TrueName, true_name); none found.
  - Run the CLI by hand with temporary files in %TEMP% (not in the repository): one run with comments at
    all three levels, one with an empty list, and one with a broken answers file (spec 1 messages only,
    no result, exit code 1). Delete the temporary files afterwards.
  - _Requirements: 5.1, 5.7, 5.8, 6.5_

## Task Dependency Graph
Each task can start when the tasks it depends on are done.

| Task | Depends on |
|---|---|
| 1 | none |
| 2 | none |
| 3 | 2 |
| 4 | 3 |
| 5.1 | 4 |
| 5.2 | 4 |
| 5.3 | 4 |
| 6 | 1, 4 |
| 6.1 | 6 |
| 7 | 4, 6 |
| 8 | 7 |
| 9 | 5.1, 5.2, 5.3, 6.1, 8 |

The same graph as waves. Tasks in one wave depend only on tasks in earlier waves.

```json
{
  "waves": [
    { "id": 1, "tasks": ["1", "2"] },
    { "id": 2, "tasks": ["3"] },
    { "id": 3, "tasks": ["4"] },
    { "id": 4, "tasks": ["5.1", "5.2", "5.3", "6"] },
    { "id": 5, "tasks": ["6.1", "7"] },
    { "id": 6, "tasks": ["8"] },
    { "id": 7, "tasks": ["9"] }
  ]
}
```

## Notes
- Implementation tasks go to the implementer agent; test tasks (5.1, 5.2, 5.3, 6.1) go to the test-writer agent.
  Run agents one at a time unless the user says otherwise.
- If a test fails because the engine looks wrong, the test-writer keeps the test and reports the smallest
  failing input. Fix the engine, not the test.
- After every task, run `cmd /c "npx tsc --noEmit"` and `cmd /c "npm test"` yourself.
  The save hook runs the tests, but its output is not shown to agents.
- The terminal in this environment sometimes returns only the echoed command. Redirect output to a file
  in %TEMP% and read it back. Never leave such files inside the repository.
- Tasks 1 and 8 change documentation, not code. Task 1 edits docs/, so it needs the user's explicit go-ahead.
