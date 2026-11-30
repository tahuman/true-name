---
inclusion: always
---

# Product

## Purpose
A CLI and a static demo page for non-engineers who built an app with AI.
From a large pile of AI code review comments, it finds the few that really need fixing
and gives the user a ready-to-paste request so the AI that built the app can fix them.
Each comment is shown as a yokai card: name the yokai first, then banish only the ones that matter.

## Users
- Non-engineers who built an app with AI.
- User-facing text must not use technical terms. Describe what happens in plain words.
- Every comment shown to the user must include a request text for the AI, ready to copy as is.

## Flow
1. The user gives the review request (in texts.md) to an AI, which reviews the app's code.
2. The AI returns the comments as a JSON array (format below).
3. The user answers 6 questions.
4. The tool sorts the comments into 3 urgency levels and shows them as yokai cards.
5. The user copies each card's request text and gives it to the AI that built the app.

## Input format (one comment)
```json
{ "id": "R-001", "title": "API key is written directly in the code",
  "detail": "The key for the payment service is in src/api.ts line 12.",
  "file": "src/api.ts", "severity": "high", "category": "secret-exposure" }
```
- The input file is an array of these objects.
- `id`, `title`, `detail` and `file` are text.
- `severity` is one of: high, medium, low.
- `category` is one of the 9 categories listed in texts.md.
- Any other value, or a missing field, is a load error. Show the reason in plain words.
- Two comments may have the same `id`. Both are kept.
- When reading the review file and the answers file, the tool quietly fixes these small slips:
  - code fences (such as ```` ```json ````) and spaces around the whole text;
  - capital letters in `severity`, `category`, answer values and answer keys (`Q1` to `Q6`);
  - an `id` written as a number (such as `1`), which becomes text (`"1"`), so `1` and `"1"` are the same id;
  - a list wrapped in an object with exactly one key, such as `{ "comments": [...] }` (any key name).
- Unknown categories, unknown questions (such as `Q7`), ids that are not text or a finite number
  (such as `true`), and objects with no key, with two or more keys, with one key that does not hold a list,
  or with the list wrapped two levels deep are still load errors.

## Questions and the categories they raise
Answers are Yes / No / Not sure. "Not sure" is treated exactly like "Yes".

| Q | Categories raised by "Yes" |
|---|---|
| Q1 | vulnerability, logic-bug |
| Q2 | vulnerability, secret-exposure |
| Q3 | vulnerability, secret-exposure, logic-bug |
| Q4 | secret-exposure, no-timeout |
| Q5 | excessive-scraping, no-timeout |
| Q6 | performance |

## Urgency rules
Levels: 1 = Banish now, 2 = Banish soon, 3 = Leave it be.
1. Start from severity: high → 1, medium → 2, low → 3.
2. If the category is raised by any question answered Yes (or Not sure), move up one level.
   Move up only once, however many questions match. Nothing goes above level 1.
3. `harmless` is always level 3.
4. `unclear-naming` and `outdated-code` never go above level 2.

## Engine properties (verify with fast-check)
- Every output comment comes from the input. Nothing is added or dropped.
- Changing any answer from No to Yes never lowers the urgency of any comment.
- "Not sure" and "Yes" give exactly the same result.
- `harmless` always ends up as "Leave it be".
- `unclear-naming` and `outdated-code` never end up as "Banish now".
- The same input always gives the same output.

## Yokai cards
- Show the yokai name and the urgency label.
- Card labels ("What happens?", "What to do", copy button, after-copy message) come from "Card labels" in texts.md.
- "What happens?" shows the category's text from the "Yokai" table in texts.md.
- "What to do" shows the request: the frame in "Request templates", with `{file}`, `{title}` and `{detail}`
  from the comment and `{fix}` from the category's row. Keep the frame and the `{fix}` lines word for word. No LLM.
- The engine works only with `category`. Map category to yokai (one to one) only when displaying.

## Minimum scope
- Answers come from an answer file (CLI).
- The demo page runs the engine in the browser. Changing an answer re-sorts the cards immediately.
- The demo page reads the sample files in samples/.
- The demo page also lets users paste their AI's review and see their own yokai cards. Everything stays in the browser.

## Out of scope (do not build)
- No database and no server. Everything runs in the local CLI or in the browser.
- Saving review results or showing history.
- Login or per-user history.
- Generating explanations or request texts per comment with an LLM.

## User-facing texts
docs/en/texts.md is the source of truth for every English text on screens and in descriptions:
tagline, story, hook, yokai names and descriptions, card labels, request templates, urgency labels,
questions and the review request.
- Use these texts word for word. Do not rephrase, shorten or "improve" them.
- If a needed text is not in texts.md, ask the user instead of writing your own.

#[[file:docs/en/texts.md]]
