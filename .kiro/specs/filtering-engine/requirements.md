# Requirements Document

Spec: Filtering engine

## Introduction
This is the second of three specs (see structure.md). It takes the review comments and answers that
spec 1 loaded, decides how urgent each comment is, and shows the result in the CLI.

1. The filtering engine sorts every review comment into one of 3 urgency levels, following
   "Urgency rules" and the question-to-category table in product.md.
2. The CLI, continuing after spec 1's loading step, shows how many comments are at each level
   and lists the comments level by level.

The engine lives in `src/engine/` and follows "Shared engine" in tech.md, so the demo page (spec 3)
can use the same code in the browser.

Out of scope for this spec: the category-to-yokai mapping, plain explanations ("What happens?"),
request texts ("What to do"), yokai cards and the demo page (spec 3), and everything under
"Out of scope" in product.md.

## Glossary
- **Review comment**, **Answers**, **Answer**: as defined in spec 1 (input-and-questions) and `src/engine/types.ts`.
- **Urgency level**: one of 1, 2, 3. Level 1 is the most urgent. Labels and meanings are in "Urgency levels" in texts.md:
  1 = Banish now, 2 = Banish soon, 3 = Leave it be.
- **Move up one level**: go from level 3 to 2, or from 2 to 1. Level 1 stays 1.
- **Raise**: a question raises a category when the category is in that question's row of the
  question-to-category table in product.md.
- **Counts as Yes**: an answer of `Yes` or `Not sure`.
- **Raised category**: a category raised by at least one question whose answer counts as Yes.
- **Starting level**: the level given by `severity` alone (Requirement 1).
- **Assessed comment**: one review comment together with its urgency level.
- **Group**: the list of review comments at one urgency level.
- **Engine**: the code in `src/engine/` that turns review comments and answers into assessed comments and groups.

## Requirements

### Requirement 1: Start from severity
**User Story:** As a non-engineer, I want the AI's own severity to be the starting point,
so that serious problems are not missed even if my answers say little about my app.

#### Acceptance Criteria
1. WHEN a review comment's `severity` is `high`, THE engine SHALL give it starting level 1.
2. WHEN a review comment's `severity` is `medium`, THE engine SHALL give it starting level 2.
3. WHEN a review comment's `severity` is `low`, THE engine SHALL give it starting level 3.
4. THE engine SHALL decide a comment's level only from its `severity`, its `category` and the answers, and SHALL NOT use `id`, `title`, `detail`, `file` or the comment's place in the list.

### Requirement 2: Raise urgency from the answers
**User Story:** As a non-engineer, I want my answers about how the app is used to make the related problems more urgent,
so that I fix first what can hurt the people who use my app.

#### Acceptance Criteria
1. THE engine SHALL treat an answer of `Not sure` exactly like `Yes`.
2. THE engine SHALL use this question-to-category table from product.md, exactly:
   Q1 raises vulnerability and logic-bug;
   Q2 raises vulnerability and secret-exposure;
   Q3 raises vulnerability, secret-exposure and logic-bug;
   Q4 raises secret-exposure and no-timeout;
   Q5 raises excessive-scraping and no-timeout;
   Q6 raises performance.
3. WHEN a review comment's `category` is a raised category, THE engine SHALL move the comment up one level from its starting level.
4. WHEN several questions that count as Yes raise the same category, THE engine SHALL still move the comment up only one level.
5. WHEN the starting level is 1 and the category is a raised category, THE engine SHALL keep the comment at level 1.
6. WHEN a review comment's `category` is not a raised category, THE engine SHALL keep its starting level, subject to Requirement 3.

### Requirement 3: Limits for some categories
**User Story:** As a non-engineer, I want harmless notes and naming or old-code notes never to look like emergencies,
so that my attention goes to the problems that matter.

#### Acceptance Criteria
1. WHEN a review comment's `category` is `harmless`, THE engine SHALL give it level 3, whatever its severity and the answers.
2. WHEN a review comment's `category` is `unclear-naming` or `outdated-code` and Requirements 1 and 2 would give it level 1, THE engine SHALL give it level 2 instead.
3. WHEN a review comment's `category` is `unclear-naming` or `outdated-code` and Requirements 1 and 2 give it level 2 or 3, THE engine SHALL keep that level.
4. THE engine SHALL NOT limit the level of the other six categories.

### Requirement 4: What the engine returns
**User Story:** As a non-engineer, I want every comment my AI found to appear exactly once in the result,
so that I can trust that nothing was lost or made up.

#### Acceptance Criteria
1. THE engine SHALL return one assessed comment for each input review comment, in the same order, holding that same review comment and its level.
2. THE engine SHALL also be able to split assessed comments into three groups, one for each level, in which each review comment appears exactly once, in the group of its level, keeping the input order within each group.
3. WHEN there are no review comments, THE engine SHALL return no assessed comments and three empty groups.
4. WHEN two review comments look the same (the same `id`, or the same values in every field), THE engine SHALL assess and return each of them separately.
5. THE engine SHALL NOT change the review comments or the answers it receives.
6. WHEN the engine receives the same review comments and answers, THE engine SHALL return the same result every time.

### Requirement 5: Show the result in the CLI
**User Story:** As a non-engineer, I want the CLI to tell me how many comments are at each level and which ones they are,
so that I know how much work there is and where to start.

#### Acceptance Criteria
1. WHEN both files load without problems, THE CLI SHALL show spec 1's confirmation first, then the result.
2. THE CLI SHALL show, for levels 1, 2 and 3 in that order, the level's label and the number of review comments at that level, including levels with no comments.
3. THE CLI SHALL then show, for each level that has at least one review comment, in the order 1, 2, 3, a heading with the level's label, the number of comments and the level's meaning, followed by one line per comment in that level's group order.
4. WHEN a level has no review comments, THE CLI SHALL NOT show a heading or list for that level.
5. THE CLI SHALL show each comment's `id`, `title` and `file` exactly as written in the review file.
6. THE CLI SHALL take level labels and meanings from "Urgency levels" in docs/en/texts.md, and every other result text from the "Results (CLI)" section in docs/en/texts.md, word for word.
7. WHEN both files load without problems, THE CLI SHALL print the result to standard output and exit with code 0.
8. WHEN either file has a problem, or the CLI does not get exactly two file paths, THE CLI SHALL behave as in spec 1 and SHALL NOT show any result.

### Requirement 6: Boundaries
**User Story:** As a developer, I want the engine kept pure and separate,
so that the CLI and the demo page give the same result from the same code.

#### Acceptance Criteria
1. THE engine SHALL live in `src/engine/` and SHALL be pure: no Node.js APIs (fs, path, process), no DOM, no randomness, no current time.
2. THE engine SHALL import only from files inside `src/engine/`.
3. THE engine SHALL express urgency only as the level numbers 1, 2 and 3, and SHALL NOT hold level labels, yokai names, plain explanations or request texts.
4. THE CLI SHALL be the only place in this spec that turns levels into texts.
5. THE code SHALL NOT use the tool name in any file, folder, function, variable or type name.
