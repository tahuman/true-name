# Design: Input loading and questions

## Overview
The CLI reads two files, checks them, and either returns typed data or a list of problems.
Checking is split from file reading:

- `src/input/` turns file **text** into typed data or problems. Pure, so it is easy to test
  and safe to reuse in the browser later.
- `src/cli/` reads files from disk, calls the checkers, turns problems into plain-language
  messages and prints them.

Before checking, the loader quietly fixes a few common slips: code fences and spaces around
the whole text, capital letters in `severity`, `category`, answer values and answer keys,
an `id` written as a finite number (`1` becomes `"1"`), and a review list wrapped in an object
with one key (`{ "comments": [...] }`). Everything else must match exactly.

Problems are structured data (a `kind` plus details). The wording lives in one place
(`src/input/messages.ts`), so tests check the kind of problem, not the exact sentence,
and the wording follows texts.md without touching the checkers.

## Architecture

### File layout
```
src/engine/types.ts          Shared data types and allowed values (used by spec 2's engine too)
src/input/result.ts          LoadResult type
src/input/problems.ts        Problem types
src/input/clean-text.ts      cleanText(text): removes BOM, outer spaces and code fences
src/input/match.ts           matchIgnoringCase(value, allowed)
src/input/comments.ts        parseComments(text), checkParsedComments(value)
src/input/answers.ts         parseAnswers(text)
src/input/messages.ts        Problem → plain-language message (texts from texts.md)
src/input/clean-text.test.ts Tests for cleanText
src/input/match.test.ts      Tests for matchIgnoringCase
src/test-support/num-runs.ts Shared PBT_NUM_RUNS helper for property tests
src/input/comments.test.ts   Tests for parseComments
src/input/answers.test.ts    Tests for parseAnswers
src/input/messages.test.ts   Tests that every problem kind has a message
src/cli/load-inputs.ts       Reads both files and runs both checkers
src/cli/load-inputs.test.ts  Test for a missing file
src/cli/main.ts              CLI entry: arguments, output, exit code
```
Dependency direction: `cli → input → engine/types`. Nothing in `engine/` imports from `input/` or `cli/`.
The shared `PBT_NUM_RUNS` test helper goes where the test-writer puts it for the engine tests;
if it does not exist yet, create it at `src/test-support/num-runs.ts`.

## Data Models

### Answers file format
A JSON object with the keys `Q1` to `Q6`. Each value is `Yes`, `No` or `Not sure`.

```json
{
  "Q1": "Yes",
  "Q2": "No",
  "Q3": "Not sure",
  "Q4": "Yes",
  "Q5": "No",
  "Q6": "No"
}
```

Rules:
- All 6 questions need an answer.
- Capital letters do not matter, in keys or values: `"q3": "not sure"` is the same as `"Q3": "Not sure"`.
- Any other key is a problem (for example `Q7` or `Q 1`).
- Two keys for the same question (for example `Q1` and `q1`) are a problem, even if the values agree.
  JSON itself already keeps only the last of two identical keys, so `"Q1"` twice cannot be detected and is not reported.
- Values must otherwise match exactly, including the single space in `Not sure`.
- Key order does not matter.
- The file may be wrapped in code fences, like the review file.

Alternatives considered:
- *Plain text lines (`Q1: Yes`)*: a little friendlier to type, but needs a custom parser
  with its own edge cases (spaces, blank lines, comments).
- *An array with the question text (`[{ "id": "Q1", "question": "...", "answer": "Yes" }]`)*:
  shows the question next to the answer, but is longer and raises the question of what to do
  when the copied question text differs from texts.md.

The JSON object was chosen because it uses the same format as the review file,
needs no custom parser, and is short enough to copy from an example.

### Data types (`src/engine/types.ts`)
```ts
export const SEVERITIES = ["high", "medium", "low"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const CATEGORIES = [
  "harmless", "unclear-naming", "outdated-code", "logic-bug", "vulnerability",
  "no-timeout", "secret-exposure", "excessive-scraping", "performance",
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface ReviewComment {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly file: string;
  readonly severity: Severity;
  readonly category: Category;
}

export const QUESTION_IDS = ["Q1", "Q2", "Q3", "Q4", "Q5", "Q6"] as const;
export type QuestionId = (typeof QUESTION_IDS)[number];

export const ANSWERS = ["Yes", "No", "Not sure"] as const;
export type Answer = (typeof ANSWERS)[number];

export type Answers = Readonly<Record<QuestionId, Answer>>;
```
These hold canonical forms only. The engine never sees `High` or `q1`: the loader converts them.
The question texts and the question-to-category table are not here. The table belongs to
the engine (spec 2); the question texts belong to the display side.

### Result and problem types
`src/input/result.ts`:
```ts
export type LoadResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly problems: readonly LoadProblem[] };
```

`src/input/problems.ts`:
```ts
export type CommentField = "id" | "title" | "detail" | "file" | "severity" | "category";

/** Identifies a comment in messages. position counts from 1. */
export interface CommentRef { readonly position: number; readonly id?: string }

export type CommentsProblem =
  | { kind: "comments-not-json" }
  | { kind: "comments-not-list" }
  | { kind: "comment-not-object"; comment: CommentRef }
  | { kind: "field-missing"; comment: CommentRef; field: CommentField }
  | { kind: "field-not-text"; comment: CommentRef; field: CommentField }
  | { kind: "field-empty"; comment: CommentRef; field: CommentField }
  | { kind: "severity-invalid"; comment: CommentRef; value: string }
  | { kind: "category-invalid"; comment: CommentRef; value: string };

export type AnswersProblem =
  | { kind: "answers-not-json" }
  | { kind: "answers-not-object" }
  | { kind: "answer-missing"; question: QuestionId }
  | { kind: "answer-invalid"; question: QuestionId; value: string }
  | { kind: "answer-twice"; question: QuestionId }
  | { kind: "question-unknown"; key: string };

export type FileProblem =
  | { kind: "file-not-found" }
  | { kind: "file-unreadable" };

export type LoadProblem = CommentsProblem | AnswersProblem | FileProblem;
```
All properties are `readonly` in the real code (omitted above for space).
`value` and `key` hold what the file says, as written (original capital letters).
For `answer-invalid`, a non-text value such as `true` or `1` is stored with `JSON.stringify`.

## Components and Interfaces

### `cleanText(text: string): string` (`clean-text.ts`)
Applied first by both parsers. Steps, in order (Requirement 4.1 to 4.6):
1. Remove one leading U+FEFF.
2. `trim()`.
3. Remove a match of `/^`{3,}[A-Za-z0-9_-]*/` at the start.
4. Remove a match of `/`{3,}$/` at the end.
5. `trim()`.

Notes:
- `trim()` removes spaces, tabs, line breaks (`\r\n` and `\n`) and other Unicode white space.
- The language word in step 3 is taken only directly after the backticks, so
  `` ```json\n[...] `` and `` ```json[...] `` both work. Valid JSON for this tool starts with `[` or `{`,
  so step 3 cannot eat part of the data in a valid file.
- Words before or after the list (`Here are the problems:`) are not removed. They give `comments-not-json`.

### `matchIgnoringCase<T extends string>(value: string, allowed: readonly T[]): T | undefined` (`match.ts`)
Returns the allowed entry whose `toLowerCase()` equals `value.toLowerCase()`, or `undefined`.
`toLowerCase()` (not `toLocaleLowerCase()`) keeps the result the same on every machine.
No trimming. Used for severity, category, answer values and answer keys.

### `parseComments(text: string): LoadResult<ReviewComment[]>`
1. `cleanText(text)`.
2. `JSON.parse` inside `try`. On failure → `[comments-not-json]`.
3. Pass the parsed value to `checkParsedComments`.

### `checkParsedComments(value: unknown): LoadResult<ReviewComment[]>`
Exported so that tests can also give values that JSON text cannot hold, such as `NaN`.
1. Unwrap: if the value is a plain object with exactly one own key (`Object.values` has length 1)
   and that key's value is an array, use that array. Otherwise keep the value as it is.
2. Not an array → `[comments-not-list]`.
3. For each item, at position `i + 1`:
   - Not a plain object (null, array, number, text…) → `comment-not-object`, go to next item.
   - Read `id` as text: a string stays as written; a number for which `Number.isFinite` is true becomes
     `String(value)`; anything else stays as it is and is checked as below.
   - Build the `CommentRef`: include `id` only if `id`, read as text, is not blank.
   - For each field in the order `id, title, detail, file, severity, category`, report at most one problem:
     - key absent → `field-missing`
     - value not a string (for `id`: after reading it as text) → `field-not-text`
     - `value.trim() === ""` → `field-empty`
     - `severity`: `matchIgnoringCase(value, SEVERITIES)` is `undefined` → `severity-invalid`
     - `category`: `matchIgnoringCase(value, CATEGORIES)` is `undefined` → `category-invalid`
4. Any problems → `{ ok: false, problems }` in item order. Otherwise return new objects with only
   the six fields, in input order. `severity` and `category` are the canonical values from step 3;
   `id` is the text from step 3; `title`, `detail`, `file` are unchanged (not trimmed).

Notes:
- Extra fields are dropped from the output and never reported.
- Duplicate `id`s are accepted. product.md does not ask for unique ids, and the engine does not need them.
  Ids are compared after reading them as text, so `1` and `"1"` are the same id; both comments are accepted.
- Why numeric ids are accepted: a real AI review returned the ids as numbers (`"id": 1`).
- Numeric ids: `String(value)` gives JavaScript's standard form: `1.0` → `"1"`, `1e3` → `"1000"`, `-0` → `"0"`.
  `NaN`, `Infinity` (`1e999` in JSON), `true`, `false`, `null`, objects and lists stay `field-not-text`.
  Only `id` is read this way; a number in `title`, `detail` or `file` is still `field-not-text`.
- Wrapped list: only an object with exactly one key is unwrapped, whatever the key is
  (`comments`, `issues`, …), and only one level deep. These stay `comments-not-list`:
  an object with two or more keys (even when one holds an array), an object whose one key does not hold an array,
  and a list wrapped two levels deep. Requiring exactly one key means a single comment pasted on its own,
  which can have a list field such as `tags`, is never mistaken for the list.
  The `comments-not-list` text in texts.md still fits every case that is reported.
- A field whose value is `undefined` cannot come from JSON, so "absent" means "key not present".

### `parseAnswers(text: string): LoadResult<Answers>`
1. `cleanText(text)`.
2. `JSON.parse` inside `try`. On failure → `[answers-not-json]`.
3. Not a plain object → `[answers-not-object]`.
4. For each own key, in the file's order: `matchIgnoringCase(key, QUESTION_IDS)`.
   - `undefined` → `question-unknown` with the key as written.
   - Otherwise group the value under the canonical question.
5. For each of Q1 to Q6, in order, report at most one problem:
   - more than one key → `answer-twice`
   - no key → `answer-missing`
   - value not a string, or `matchIgnoringCase(value, ANSWERS)` is `undefined` → `answer-invalid`
6. Any problems → `{ ok: false, problems }`: unknown keys first, then Q1 to Q6. Otherwise return a
   new object with exactly the 6 canonical keys and canonical values. `Not sure` stays `Not sure`.

"Plain object" check, shared by both parsers:
`typeof v === "object" && v !== null && !Array.isArray(v)`.
Keys are listed with `Object.keys` and comment fields are checked with `Object.hasOwn`, so inherited names
like `toString` are never mistaken for data. Answers are grouped in a `Map`, not a plain object.
`JSON.parse` creates `__proto__` as an ordinary own key, so in the answers file it is reported as `question-unknown`.

### `messages.ts`
```ts
export function describeProblem(problem: LoadProblem, path: string): string;
export function describeFileProblems(path: string, source: "comments" | "answers",
                                     problems: readonly LoadProblem[]): string[];
export function describeUsage(): string[];
export function describeLoaded(count: number): string;
```
- All texts come from "Messages when reading files (CLI)" in docs/en/texts.md, word for word.
  Each text is one constant in `messages.ts`, named after its key in texts.md.
- `describeProblem` uses a `switch` on `kind` with an exhaustive check (`const unhandled: never = problem`),
  so adding a new kind without a message fails type checking.
- Both `answers-not-json` and `answers-not-object` use the `answers-not-readable` text.
- `describeFileProblems`:
  - For `file-not-found` and `file-unreadable`: only that one message (it already names the file).
  - Otherwise: the `file-heading` line, one line per problem, and, for the review file only,
    the `comments-tip` line at the end.
- `{label}` is `{position}`, or `{position} ({id})` when the id is known.
- Placeholders are filled with `replaceAll`, not a template engine.

### `load-inputs.ts`
```ts
export interface LoadedInputs { readonly comments: readonly ReviewComment[]; readonly answers: Answers }
export interface FileReport { readonly path: string; readonly source: "comments" | "answers";
                              readonly problems: readonly LoadProblem[] }
export function loadInputs(commentsPath: string, answersPath: string):
  Promise<{ ok: true; value: LoadedInputs } | { ok: false; reports: readonly FileReport[] }>;
```
- Reads each file with `fs/promises.readFile(path, "utf8")`.
- Error code `ENOENT` → `file-not-found`. Any other read error (`EISDIR`, `EACCES`, `EBUSY`, …) → `file-unreadable`.
- Always tries both files, so the user sees the problems of both in one run.
- `reports` holds only the files that have problems, review file first.

### `main.ts`
- Arguments: `process.argv.slice(2)`. Not exactly 2 → `describeUsage()` lines to stderr, exit 1.
- Calls `loadInputs`. On failure: prints each report's lines to stderr, a blank line between files, exit 1.
- On success: prints `describeLoaded(count)` to stdout, exit 0.
- Sets `process.exitCode` instead of calling `process.exit`, so output is flushed.
- Spec 2 and 3 will continue from the loaded data here; this spec stops after loading.

npm script added to package.json: `"cli": "tsx src/cli/main.ts"`.
Run on this machine: `cmd /c "npm run cli -- review.json answers.json"`.

## Error Handling
This section gathers the error decisions that are described in the sections above.

- **Problems are data, not exceptions.** `parseComments` and `parseAnswers` never throw. Every reason a file
  cannot be loaded is a `LoadProblem` (see "Result and problem types").
- **Every problem is reported.** The checkers collect all problems in a file, and `loadInputs` always tries both
  files, so the user sees everything in one run (see "parseComments", "parseAnswers" and "load-inputs.ts").
- **File read errors.** `ENOENT` becomes `file-not-found`; any other read error becomes `file-unreadable`
  (see "load-inputs.ts").
- **Small slips are not errors.** Code fences, outer spaces, capital letters, an `id` written as a finite number
  and a list wrapped in an object with one key are fixed quietly and produce no message
  (see "cleanText", "matchIgnoringCase" and "checkParsedComments").
- **Plain-language messages.** Every problem is turned into a sentence from texts.md by `messages.ts`,
  grouped under a heading per file, with the tip at the end for the review file (see "messages.ts").
- **Exit codes.** Wrong number of arguments or any problem: messages to stderr, exit code 1.
  Both files loaded: confirmation to stdout, exit code 0 (see "main.ts").

## Correctness properties
Checked with fast-check, in addition to example tests. Each maps to acceptance criteria.

1. **Valid comments load unchanged.** For any array of valid review comments in canonical form,
   `parseComments(JSON.stringify(arr))` is ok and deep-equals `arr` (same order and length). _(1.1, 1.2)_
2. **Extra fields do not matter.** Adding any extra keys to valid comments gives the same result as property 1. _(1.3)_
3. **Valid answers load unchanged.** For any assignment of `Yes / No / Not sure` to Q1 to Q6,
   `parseAnswers(JSON.stringify(a))` is ok and deep-equals `a`. `Not sure` stays `Not sure`. _(3.1, 3.2)_
4. **Wrapping does not matter.** For any JSON text `t` (valid or not, not starting or ending with a backtick)
   and any wrap built from: outer white space, 3 to 6 backticks, an optional language word
   (`json`, `JSON`, `javascript`), a line break, `t`, a line break, 3 to 6 backticks, outer white space,
   and an optional leading BOM, both parsers give a result deep-equal to the result for `t`. _(4.1 to 4.7)_
5. **Capital letters do not matter.** For any valid input, randomly changing the capital letters of
   `severity`, `category`, answer values and answer keys gives a result deep-equal to the canonical input. _(4.8 to 4.11)_
6. **Unknown values are still caught.** Replacing the `severity` or `category` of one comment, or one answer,
   with any text whose lower-case form is not an allowed value gives `ok: false` with a problem
   for that comment or question, holding the value as written. _(2.5, 2.6, 3.4, 4.12)_
7. **Unknown questions are still caught.** Adding any key whose lower-case form is not `q1` to `q6`
   gives `ok: false` with a `question-unknown` problem holding the key as written. _(3.5)_
8. **Text fields are never changed.** For any valid comments, `id`, `title`, `detail` and `file` in the output
   are identical to the input, including spaces and capital letters. _(4.13)_
9. **Never crashes.** For any string, both parsers return a `LoadResult` and never throw.
10. **Numeric ids become text.** For any integers used as ids of otherwise valid comments, `parseComments`
    is ok and each `id` is `String(n)`. An integer id and the same id as text give the same id.
    A comment with an integer id that has a problem is identified by `String(n)`. _(2.8, 2.9, 2.11)_
11. **Wrapping in one key does not matter.** For any valid comments and any key,
    `parseComments(JSON.stringify({ [key]: arr }))` deep-equals `parseComments(JSON.stringify(arr))`. _(1.7)_

## Testing strategy
- Example tests (vitest) for every acceptance criterion in Requirements 1 to 4, one problem kind per test, plus:
  several bad comments reported together; a comment with several bad fields; empty array;
  `__proto__` as an answers key; `Q1` and `q1` in the same file; `` ```json `` with `\r\n` line breaks;
  a fence on one side only; ` high` (leading space) still a problem; `logic_bug` and `Q7` still problems;
  words before the list still `comments-not-json`;
  ids `1.5`, `-0` and `1e3`; ids `NaN`, `Infinity`, `-Infinity`, `true`, an object and a list still `field-not-text`
  (NaN given to `checkParsedComments` directly); a number in `title` still `field-not-text`;
  wrapped lists with different keys, empty, and inside a code fence; the objects that stay `comments-not-list`.
- `clean-text.test.ts`: each step of `cleanText` on its own, and that text between the fences is untouched.
- Property tests for the properties above, using the shared `PBT_NUM_RUNS` helper (see test-writer agent).
- `messages.test.ts`: every problem kind produces a non-empty message, and every placeholder is filled
  (no `{path}`, `{label}`, `{position}`, `{field}`, `{value}`, `{question}`, `{key}` or `{count}` left).
  Plain `{` cannot be the check, because some texts contain literal braces. The review file's messages
  end with the tip; the answers file's do not. It does not repeat the full texts.
- `load-inputs.ts` and `main.ts` are thin; `load-inputs.test.ts` checks a missing file path only.
- Test files sit next to the source under `src/` so the save hook runs them.
