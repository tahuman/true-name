# Design: Filtering engine

## Overview
The engine takes the checked review comments and answers from spec 1 and gives each comment an
urgency level (1, 2 or 3). It is a small set of pure functions over the types in `src/engine/types.ts`,
driven by three rule tables:

- severity → starting level
- question → categories it raises
- category → most urgent level allowed

The CLI calls the engine after loading and prints the counts and lists per level.
Level labels and all other texts stay on the display side (`src/cli/`), so the engine holds no wording.

The CLI result uses four texts from the "Results (CLI)" section in texts.md. They were drafted in
"CLI result texts (draft)" below, approved by the user, and added to texts.md (task 1).

## Architecture

### File layout
```
src/engine/types.ts          (changed) adds URGENCIES and Urgency
src/engine/rules.ts          (new) the three rule tables
src/engine/assess.ts         (new) assessComments, groupByUrgency
src/engine/assess.test.ts    (new) property tests for the 6 engine properties, and example tests
src/engine/purity.test.ts    (new) checks that engine files import only from src/engine/ and use no impure globals
src/input/messages.ts        (changed) exports the existing `fill` helper, no behaviour change
src/cli/results.ts           (new) describeResults: groups → lines of text
src/cli/results.test.ts      (new) tests for describeResults
src/cli/main.ts              (changed) runs the engine after loading and prints the result
```
Dependency direction stays `cli → input → engine`. `cli` may also import `engine` directly.
Nothing in `engine/` imports from `input/` or `cli/`.

### Flow in the CLI
```
loadInputs (spec 1) ──ok──► assessComments(comments, answers)
                                   │
                                   ▼
                            groupByUrgency(assessed)
                                   │
                                   ▼
                            describeResults(groups) ──► stdout, exit 0
```
On any load problem the CLI stops as in spec 1, before the engine runs.

## Data Models

### Urgency (`src/engine/types.ts`, added)
```ts
export const URGENCIES = [1, 2, 3] as const;
export type Urgency = (typeof URGENCIES)[number];
```
A smaller number is more urgent. "Moving up" a level means a smaller number.
The labels (Banish now / Banish soon / Leave it be) are not here; they belong to the display side.

### Assessed comments and groups (`src/engine/assess.ts`)
```ts
export interface AssessedComment {
  readonly comment: ReviewComment;   // the same object that was passed in, not a copy
  readonly urgency: Urgency;
}

export type UrgencyGroups = Readonly<Record<Urgency, readonly ReviewComment[]>>;
```
Keeping the same object (not a copy) lets the tests check "nothing added or dropped" by identity,
and avoids any chance of a field being changed on the way.

### Rule tables (`src/engine/rules.ts`)
```ts
/** Urgency rule 1: starting level from severity. */
export const STARTING_URGENCY: Readonly<Record<Severity, Urgency>> = {
  high: 1,
  medium: 2,
  low: 3,
};

/** Question-to-category table from product.md. */
export const RAISED_BY_QUESTION: Readonly<Record<QuestionId, readonly Category[]>> = {
  Q1: ["vulnerability", "logic-bug"],
  Q2: ["vulnerability", "secret-exposure"],
  Q3: ["vulnerability", "secret-exposure", "logic-bug"],
  Q4: ["secret-exposure", "no-timeout"],
  Q5: ["excessive-scraping", "no-timeout"],
  Q6: ["performance"],
};

/** Answers that count as Yes. "Not sure" is treated exactly like "Yes". */
export const ANSWERS_THAT_RAISE: readonly Answer[] = ["Yes", "Not sure"];

/** Urgency rules 3 and 4: the most urgent level each category may reach. */
export const MOST_URGENT_ALLOWED: Readonly<Record<Category, Urgency>> = {
  "harmless": 3,
  "unclear-naming": 2,
  "outdated-code": 2,
  "logic-bug": 1,
  "vulnerability": 1,
  "no-timeout": 1,
  "secret-exposure": 1,
  "excessive-scraping": 1,
  "performance": 1,
};
```
`Record<Severity, …>`, `Record<QuestionId, …>` and `Record<Category, …>` make the type checker reject
a table that misses a key, so a new severity, question or category cannot be forgotten.

One table (`MOST_URGENT_ALLOWED`) covers both rule 3 and rule 4: `harmless` may reach only level 3,
so it is always level 3; `unclear-naming` and `outdated-code` may reach only level 2.
Alternative considered: two separate checks (`if harmless → 3`, `if naming/old code → at least 2`).
That reads closer to product.md, but leaves the other six categories implicit. The single table names
all 9 categories and is checked for completeness by the type checker.

Note: no question raises `harmless`, `unclear-naming` or `outdated-code`, so for these categories
only rule 1 and the limit apply. The limit still matters: `unclear-naming` with `severity: high`
starts at level 1 and is limited to level 2.

## Components and Interfaces

### `assessComments(comments, answers)` (`src/engine/assess.ts`)
```ts
export function assessComments(
  comments: readonly ReviewComment[],
  answers: Answers,
): readonly AssessedComment[];
```
1. Work out the raised categories once: for each question in `QUESTION_IDS` order, if
   `ANSWERS_THAT_RAISE` includes its answer, add every category in `RAISED_BY_QUESTION[question]`
   to a new `Set<Category>`.
2. For each comment, in input order:
   1. `start = STARTING_URGENCY[comment.severity]`
   2. `raised = raisedSet.has(comment.category) ? moveUp(start) : start`
      (`moveUp`: 3 → 2, 2 → 1, 1 → 1)
   3. `urgency = lessUrgent(raised, MOST_URGENT_ALLOWED[comment.category])`
      (`lessUrgent`: the larger of the two numbers)
   4. Return `{ comment, urgency }` with `comment` being the input object.

`moveUp` and `lessUrgent` are small private helpers written with conditionals, so they return
`Urgency` without type assertions (`Math.max` would return `number`).
The set is local to one call, so nothing is shared between calls.

### `groupByUrgency(assessed)` (`src/engine/assess.ts`)
```ts
export function groupByUrgency(assessed: readonly AssessedComment[]): UrgencyGroups;
```
Creates three new empty arrays for levels 1, 2, 3, then pushes each `assessed[i].comment` into the
array of its level, in input order. Always returns all three keys, even when empty.

Both functions read only `severity` and `category`, never `id`, `title`, `detail` or `file`.
They do not change their inputs and use no Node.js APIs, DOM, randomness or current time.

### Expected levels
These tables follow directly from the rules and are used as literal expectations in the example tests.

All answers `No`, and all answers `Yes` (every raisable category is raised):

| category | high, all No | high, all Yes | medium, all No | medium, all Yes | low, all No | low, all Yes |
|---|---|---|---|---|---|---|
| harmless | 3 | 3 | 3 | 3 | 3 | 3 |
| unclear-naming | 2 | 2 | 2 | 2 | 3 | 3 |
| outdated-code | 2 | 2 | 2 | 2 | 3 | 3 |
| logic-bug | 1 | 1 | 2 | 1 | 3 | 2 |
| vulnerability | 1 | 1 | 2 | 1 | 3 | 2 |
| no-timeout | 1 | 1 | 2 | 1 | 3 | 2 |
| secret-exposure | 1 | 1 | 2 | 1 | 3 | 2 |
| excessive-scraping | 1 | 1 | 2 | 1 | 3 | 2 |
| performance | 1 | 1 | 2 | 1 | 3 | 2 |

One question at a time (that question `Yes`, the other five `No`), for a `medium` comment.
Level 1 means the question raises that category:

| category | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 |
|---|---|---|---|---|---|---|
| harmless | 3 | 3 | 3 | 3 | 3 | 3 |
| unclear-naming | 2 | 2 | 2 | 2 | 2 | 2 |
| outdated-code | 2 | 2 | 2 | 2 | 2 | 2 |
| logic-bug | 1 | 2 | 1 | 2 | 2 | 2 |
| vulnerability | 1 | 1 | 1 | 2 | 2 | 2 |
| no-timeout | 2 | 2 | 2 | 1 | 1 | 2 |
| secret-exposure | 2 | 1 | 1 | 1 | 2 | 2 |
| excessive-scraping | 2 | 2 | 2 | 2 | 1 | 2 |
| performance | 2 | 2 | 2 | 2 | 2 | 1 |

### `describeResults(groups)` (`src/cli/results.ts`)
```ts
export function describeResults(groups: UrgencyGroups): string[];
```
Pure: returns lines, does not print. Lines, in order:
1. `results-heading`
2. One `level-count` line for each of levels 1, 2, 3, including levels with 0 comments.
3. For each level 1, 2, 3 with at least one comment: an empty line, the `level-heading` line,
   then one `comment-line` per comment in group order.

- `{level}` and `{meaning}` come from "Urgency levels" in texts.md, word for word, held in two
  `Record<Urgency, string>` constants in `results.ts` (`URGENCY_LABELS`, `URGENCY_MEANINGS`).
- `{id}`, `{title}` and `{file}` are inserted exactly as written, using `fill` from `src/input/messages.ts`.
  `fill` fills all placeholders in one pass, so a title that contains text like `{file}` or `$&`
  is shown as written and never treated as a placeholder.
- When there are no comments at all, the output is the heading and three `level-count` lines with 0.

Spec 3 also needs the level labels. It may move `URGENCY_LABELS` to a shared display module then;
this spec keeps them in `src/cli/` because the CLI is the only display so far.

### `main.ts` (changed)
After a successful load:
```ts
console.log(describeLoaded(result.value.comments.length));
console.log("");
const groups = groupByUrgency(assessComments(result.value.comments, result.value.answers));
for (const line of describeResults(groups)) {
  console.log(line);
}
process.exitCode = 0;
```
The usage message and the load-problem path stay exactly as in spec 1.

### CLI result texts (draft)
**Approved and added to docs/en/texts.md** as the `## Results (CLI)` section after
"Messages when reading files (CLI)". texts.md is now the source of truth; wording changes go there, not into this design.

> ## Results (CLI)
> Shown after both files are read. Words in braces are filled in by the tool:
> - `{level}`: the label from "Urgency levels", for example `Banish now`
> - `{meaning}`: the meaning of that level from "Urgency levels"
> - `{count}`: the number of review comments at that level
> - `{id}`, `{title}`, `{file}`: from the review comment, exactly as written
>
> | Key | Text |
> |---|---|
> | results-heading | Your review comments, sorted by how soon they need fixing: |
> | level-count | {level}: {count} |
> | level-heading | {level} ({count}): {meaning} |
> | comment-line | - {id}: {title} ({file}) |

Example of the whole output (12 comments; ids and titles are made up):
```
Your files are ready. Review comments: 12. Questions answered: 6 of 6.

Your review comments, sorted by how soon they need fixing:
Banish now: 3
Banish soon: 5
Leave it be: 4

Banish now (3): Fix before you publish. It involves personal data or money.
- R-001: API key is written directly in the code (src/api.ts)
- R-004: Anyone can open other users' orders (src/orders.ts)
- R-009: Payment total ignores the discount (src/cart.ts)

Banish soon (5): Fix before more people start using it.
- ...

Leave it be (4): Safe to leave as it is.
- ...
```

Choices behind the draft:
- Empty levels show only their count (`Banish now: 0`), with no heading and no list, so no
  "nothing here" text is needed.
- Comments are listed in the order of the review file within each level. Sorting by severity
  inside a level was not chosen: the level already reflects severity, and input order is easy to match
  with the review file.
- The id comes first so the user can find the comment in the review file and in spec 3's cards.

## Error Handling
- **The engine has no error cases.** Its inputs are the typed, checked data from spec 1, and every
  severity, question and category has an entry in the rule tables (enforced by the `Record` types).
  The engine never throws and returns no problems.
- **No new CLI errors.** Wrong arguments and load problems are handled exactly as in spec 1
  (messages to stderr, exit code 1), and the engine does not run in those cases.
- **Exhaustive tables.** Adding a severity, question or category to `types.ts` without updating
  `rules.ts` fails type checking, instead of silently giving a wrong level.

## Correctness properties
Checked with fast-check, one property test each, named with the wording from "Engine properties" in product.md.
"Level" means the number; "never lowers the urgency" means the number never gets larger.

1. **Every output comment comes from the input. Nothing is added or dropped.**
   For any list of comments and any answers: `assessComments` returns as many items as the input and
   `result[i].comment === comments[i]` for every `i`. `groupByUrgency` of that result has keys 1, 2, 3;
   the three groups together hold exactly the input objects, each as many times as it appears in the input,
   each in the group of its level, in input order. _(4.1, 4.2, 4.3, 4.4)_
2. **Changing any answer from No to Yes never lowers the urgency of any comment.**
   For any comments, any answers and any question `q`: with `q` set to `No`, then `q` set to `Yes`,
   every comment's level after is less than or equal to its level before. _(2.3, 2.6)_
3. **"Not sure" and "Yes" give exactly the same result.**
   For any comments and any answers, swapping `Yes` and `Not sure` on any set of questions
   gives a result deep-equal to the original. _(2.1)_
4. **`harmless` always ends up as "Leave it be".**
   For any comments and any answers, every comment with category `harmless` gets level 3. _(3.1)_
5. **`unclear-naming` and `outdated-code` never end up as "Banish now".**
   For any comments and any answers, no comment with category `unclear-naming` or `outdated-code`
   gets level 1. _(3.2)_
6. **The same input always gives the same output.**
   For any comments and any answers: calling `assessComments` twice, and calling it on a deep copy
   of the inputs (`structuredClone`), gives deep-equal results; the same holds for `groupByUrgency`. _(4.6)_

## Testing strategy
- **Property tests** (`src/engine/assess.test.ts`, written by the test-writer agent): the 6 properties above.
  - Generators from the real constants: `severity` from `SEVERITIES`, `category` from `CATEGORIES`,
    answers from `ANSWERS` for each of `QUESTION_IDS`. Arbitrary text for `id`, `title`, `detail`, `file`.
  - Comment lists include the empty list, comments with the same `id`, and the same object appearing
    more than once.
  - All inputs are deeply frozen (`Object.freeze`) before the engine runs, so any change to an input
    throws (ES modules run in strict mode). This checks 4.5 in every property run.
  - Number of runs from the shared helper `src/test-support/num-runs.ts` (`pbtParams()`).
- **Example tests** (`src/engine/assess.test.ts`), one test per case, with the expectations written
  as literal tables:
  - "Expected levels", first table: all 27 severity and category pairs, with all answers `No` and all `Yes`. _(1.1, 1.2, 1.3, 2.3, 2.5, 3.1, 3.2, 3.3, 3.4)_
  - "Expected levels", second table: each question alone answered `Yes`, for every category. _(2.2, 2.6)_
  - Several questions raising the same category still move it up only one level
    (for example `vulnerability` with Q1, Q2 and Q3 all `Yes`, `severity: low` → level 2). _(2.4)_
  - `high` and raised stays level 1. _(2.5)_
  - Changing `id`, `title`, `detail` or `file`, or moving a comment to another place in the list,
    does not change its level. _(1.4)_
  - Empty list: no assessed comments and three empty groups. _(4.3)_
- **Purity check** (`src/engine/purity.test.ts`): reads every non-test `.ts` file in `src/engine/` and checks
  that every import starts with `./`, and that the code does not contain the whole words `process`, `require`,
  `Date`, `Math.random`, `document` or `window`. A simple text scan; the test itself may use `fs`.
  Because it scans comments too, engine code comments avoid these words. _(6.1, 6.2)_
- **CLI result tests** (`src/cli/results.test.ts`): `describeResults` on hand-made groups checks the line order,
  the counts for all three levels including 0, that empty levels have no heading, that labels and meanings
  match texts.md, and that a title containing `{file}` or `$&` is shown as written. No placeholder
  (`{level}`, `{meaning}`, `{count}`, `{id}`, `{title}`, `{file}`) is left in any line unless it came from the comment. _(5.2, 5.3, 5.4, 5.5, 5.6)_
- `main.ts` stays thin and is checked by hand in the final task, with temporary files in %TEMP%.
- Test files sit next to the source under `src/` so the save hook runs them.
