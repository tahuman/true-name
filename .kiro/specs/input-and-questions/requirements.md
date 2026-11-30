# Requirements Document

Spec: Input loading and questions

## Introduction
This is the first of three specs (see structure.md). It covers reading two files from the CLI:

1. The review file: the JSON array of review comments that the user's AI returned.
2. The answers file: the user's answers to the 6 questions (Yes / No / Not sure).

The tool quietly fixes a few common slips (code fences around the text, capital letters,
an `id` written as a number, a list wrapped in an object with one key).
When a file still does not match its format, the tool tells the user why, in plain words.

Out of scope for this spec: sorting comments into urgency levels (spec 2), yokai cards,
request texts and the demo page (spec 3), and everything under "Out of scope" in product.md.

## Glossary
- **Review file**: a JSON file holding an array of review comments in the input format from product.md,
  or an object with exactly one key whose value is that array (Requirement 1.7).
- **Wrapped list**: an object with exactly one key whose value is an array, such as `{ "comments": [...] }`.
  The key can be any name.
- **Finite number**: a JSON number other than NaN, Infinity and -Infinity. (`1e999` in a JSON file is read as Infinity.)
- **Review comment**: one object in the review file, with `id`, `title`, `detail`, `file`, `severity`, `category`.
- **Answers file**: a JSON file holding the user's answers to Q1 to Q6. Its format is defined in design.md.
- **Answer**: one of `Yes`, `No`, `Not sure`.
- **Canonical form**: the exact spelling in product.md: `high`, `medium`, `low`; the 9 category names in lower case;
  `Yes`, `No`, `Not sure`; `Q1` to `Q6`.
- **Code fence**: a run of three or more backticks (`` ` ``), as AIs put around code, optionally followed by a
  language word such as `json`.
- **Problem**: one reason a file could not be loaded, shown to the user as one plain-language message.
- **Loader**: the code in this spec that turns file text into checked data or a list of problems.

## Requirements

### Requirement 1: Load the review file
**User Story:** As a non-engineer, I want the tool to read the comments my AI gave me,
so that I do not have to retype or reformat them.

#### Acceptance Criteria
1. WHEN the review file holds a valid array of review comments, THE loader SHALL return every comment, in the same order, with nothing added or dropped.
2. WHEN the review file holds an empty array, THE loader SHALL return an empty list without any problem.
3. WHEN a review comment has fields other than the six listed in product.md, THE loader SHALL ignore those extra fields and SHALL NOT report them as problems.
4. WHEN two review comments have the same `id`, THE loader SHALL accept both.
5. IF the review file text, after the clean-up in Requirement 4, is not valid JSON, THEN THE loader SHALL report one problem saying the file could not be read as review comments.
6. IF the review file holds valid JSON that is neither an array nor a wrapped list, THEN THE loader SHALL report one problem saying the file must be a list of review comments. This includes an object with no key, an object with two or more keys (even when one of them holds an array), an object whose one key does not hold an array, and a list wrapped two levels deep (for example `{ "review": { "comments": [...] } }`).
7. WHEN the review file holds a wrapped list, THE loader SHALL treat the array inside as the list of review comments, whatever the key is, and SHALL check it exactly as in criteria 1 to 6 and Requirement 2.

### Requirement 2: Check each review comment
**User Story:** As a non-engineer, I want to know exactly which comment is wrong and how,
so that I can ask my AI to fix it.

#### Acceptance Criteria
1. IF an array item is not an object, THEN THE loader SHALL report a problem for that item.
2. IF a review comment lacks any of `id`, `title`, `detail`, `file`, `severity`, `category`, THEN THE loader SHALL report a problem naming the missing field.
3. IF one of those fields is present but not text, THEN THE loader SHALL report a problem naming the field. The only exception is an `id` that is a finite number (criterion 9).
4. IF one of those fields is text that is empty or only spaces, THEN THE loader SHALL report a problem naming the field.
5. IF `severity` is text that is not `high`, `medium` or `low` when capital letters are ignored, THEN THE loader SHALL report a problem showing the value as written and the allowed values.
6. IF `category` is text that is not one of the 9 categories in texts.md when capital letters are ignored, THEN THE loader SHALL report a problem showing the value as written and the allowed values.
7. WHEN any review comment has a problem, THE loader SHALL return no comments, and SHALL report the problems of every comment, not only the first.
8. THE loader SHALL identify each comment in a problem by its position in the list (counting from 1) and, when the comment has a usable `id` (text that is not blank, or a finite number turned into text as in criterion 9), by that `id` too.
9. WHEN `id` is a finite number (for example `1` or `42`), THE loader SHALL accept it and return it as text in JavaScript's standard number form (`1` becomes `"1"`, `1.5` becomes `"1.5"`).
10. IF `id` is NaN, Infinity or -Infinity, `true` or `false`, `null`, an object or a list, THEN THE loader SHALL report the problem in criterion 3.
11. THE loader SHALL treat an `id` written as a number and the same `id` written as text as the same id (`1` and `"1"` both become `"1"`). As in Requirement 1.4, both comments are accepted.

### Requirement 3: Load the answers file
**User Story:** As a non-engineer, I want to write my 6 answers in a simple file,
so that the tool knows how my app is used.

#### Acceptance Criteria
1. WHEN the answers file holds an answer for each of Q1 to Q6, THE loader SHALL return all 6 answers.
2. THE loader SHALL keep `Not sure` as its own value and SHALL NOT turn it into `Yes`. (The filtering engine in spec 2 treats `Not sure` exactly like `Yes`; keeping the value lets the engine's "Not sure and Yes give the same result" property be tested.)
3. IF an answer is missing for any of Q1 to Q6, THEN THE loader SHALL report a problem for each missing question.
4. IF an answer is not `Yes`, `No` or `Not sure` when capital letters are ignored, THEN THE loader SHALL report a problem showing the question, the value as written and the allowed values.
5. IF the answers file has a key that is not Q1 to Q6 when capital letters are ignored (for example `Q7`), THEN THE loader SHALL report a problem naming that key as written.
6. IF the answers file has two keys for the same question when capital letters are ignored (for example `Q1` and `q1`), THEN THE loader SHALL report one problem for that question, whatever the values are.
7. IF the answers file text, after the clean-up in Requirement 4, is not valid JSON, or is valid JSON but not an object (for example a list, a number or text), THEN THE loader SHALL report one problem that shows the expected format.
8. WHEN the answers file has any problem, THE loader SHALL return no answers and SHALL report every problem in the file.

### Requirement 4: Fix small slips automatically
**User Story:** As a non-engineer, I want the tool to accept my files when they differ only in small ways,
so that I do not have to fix things I do not understand.

Each criterion is written so it can be tested by comparing two inputs: the slip-free text and the text with the slip.

#### Acceptance Criteria
Clean-up of the whole file text, for both files, in this order:
1. WHEN the text starts with a byte order mark (as some Windows editors save it), THE loader SHALL remove it.
2. THE loader SHALL remove spaces, tabs and line breaks at the start and end of the text.
3. WHEN the text then starts with a code fence, THE loader SHALL remove the backticks and any letters, digits, `-` or `_` directly after them (for example `` ```json ``).
4. WHEN the text then ends with a code fence, THE loader SHALL remove those backticks.
5. THE loader SHALL then remove spaces, tabs and line breaks at the start and end again.
6. THE loader SHALL remove at most one opening and one closing code fence, and SHALL NOT change anything between them.
7. FOR any text whose first and last characters (ignoring spaces and line breaks) are not backticks, wrapping it as
   spaces or line breaks, an opening code fence with or without a language word, a line break, the text, a line break,
   a closing code fence, spaces or line breaks SHALL give exactly the same result as the text alone.

Capital letters in values and keys:
8. WHEN `severity` or `category` matches an allowed value when capital letters are ignored (for example `High`, `LOGIC-BUG`), THE loader SHALL accept it and return it in canonical form.
9. WHEN an answer matches `Yes`, `No` or `Not sure` when capital letters are ignored (for example `yes`, `NOT SURE`), THE loader SHALL accept it and return it in canonical form.
10. WHEN an answers key matches Q1 to Q6 when capital letters are ignored (for example `q3`), THE loader SHALL accept it and return the answer under the canonical key.
11. FOR any input, changing the capital letters of `severity`, `category`, answer values or answer keys SHALL give exactly the same result, except that problem messages show values and keys as written.

Limits of the clean-up:
12. THE loader SHALL NOT change anything else: no removing spaces inside or around single values (` high` is a problem), no fixing other spellings (`logic_bug`, `Notsure`, `Q 1` are problems), no removing words before or after the list.
13. THE loader SHALL NOT change `id`, `title`, `detail` or `file` in any way, except that an `id` written as a finite number becomes text (Requirement 2.9).
14. THE clean-up SHALL NOT produce any message.

### Requirement 5: Explain problems in plain words
**User Story:** As a non-engineer, I want error messages I can understand without technical knowledge,
so that I know what to fix or what to ask my AI.

#### Acceptance Criteria
1. THE tool SHALL show each problem as one message in plain words, without technical terms.
2. THE tool SHALL take every message text from "Messages when reading files (CLI)" in docs/en/texts.md, word for word.
3. THE tool SHALL group messages by file and name the file as the user gave it.
4. WHEN the review file has problems in its content, THE tool SHALL end that file's messages with the tip that tells the user to give the review request to their AI again.
5. WHEN both files have problems, THE tool SHALL show the problems of both files in one run.

### Requirement 6: Run from the command line
**User Story:** As a non-engineer, I want one command that reads both files,
so that I can check them before anything else happens.

#### Acceptance Criteria
1. THE CLI SHALL take two file paths: first the review file, then the answers file.
2. IF the CLI does not get exactly two file paths, THEN THE CLI SHALL show how to run it and exit with code 1.
3. IF a file does not exist, THEN THE CLI SHALL report that it could not find the file.
4. IF a file exists but cannot be read (for example, it is a folder), THEN THE CLI SHALL report that it could not open the file.
5. WHEN any problem is found, THE CLI SHALL print the messages to standard error and exit with code 1.
6. WHEN both files load without problems, THE CLI SHALL print the confirmation with the number of review comments to standard output and exit with code 0.
7. THE CLI SHALL read files as UTF-8 text.

### Requirement 7: Boundaries
**User Story:** As a developer, I want input loading kept separate from the rest of the processing,
so that the demo page can use the same code later.

#### Acceptance Criteria
1. THE loader functions that check file text SHALL be pure: no Node.js APIs, no DOM, no randomness, no current time. Only the CLI layer reads files.
2. THE shared data types (severity, category, review comment, answer) SHALL live in the engine folder, so the engine (spec 2) and the loader use the same types, and the engine never imports from CLI code.
3. THE loader SHALL NOT sort, filter or score comments.
4. THE code SHALL NOT use the tool name in any file, folder, function, variable or type name.
