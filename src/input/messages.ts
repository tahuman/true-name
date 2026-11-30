import type { CommentRef, LoadProblem } from "./problems.js";

// Texts from "Messages when reading files (CLI)" in docs/en/texts.md, word for word.
// One constant per key. Words in braces are filled in by `fill`.

// How to run
const USAGE = "Please give two files: first the review comments from your AI, then your answers to the 6 questions.";
const USAGE_EXAMPLE = "Example: npm run cli -- review.json answers.json";

// Files
const FILE_HEADING = 'Problems in "{path}":';
const FILE_NOT_FOUND = 'Could not find "{path}". Check the file name and the folder it is saved in.';
const FILE_UNREADABLE =
  'Could not open "{path}". Make sure it is a file, not a folder, and that no other program is using it.';

// Review comments
const COMMENTS_NOT_JSON =
  "This file could not be read as review comments. It may have extra words before or after the list, or part of the list may be missing.";
const COMMENTS_NOT_LIST = "This file should hold a list of review comments that starts with [ and ends with ].";
const COMMENT_NOT_OBJECT =
  "Comment {position} is not written as a review comment. Each comment should start with { and end with }.";
const FIELD_MISSING =
  'Comment {label} has no "{field}". Every comment needs id, title, detail, file, severity and category.';
const FIELD_NOT_TEXT = 'Comment {label}: "{field}" should be text inside quote marks.';
const FIELD_EMPTY = 'Comment {label}: "{field}" is empty. It needs some text.';
const SEVERITY_INVALID = 'Comment {label}: "severity" is "{value}". It must be high, medium or low.';
const CATEGORY_INVALID =
  'Comment {label}: "category" is "{value}", which is not a known kind of problem. It must be one of: harmless, unclear-naming, outdated-code, logic-bug, vulnerability, no-timeout, secret-exposure, excessive-scraping, performance.';
const COMMENTS_TIP =
  "To fix this, give the review request to your AI again and put only the list it returns into this file. You can also show these messages to your AI and ask it to correct the list.";

// Answers
const ANSWERS_NOT_READABLE =
  'This file could not be read as your answers. Write them like this, with the quote marks and commas as shown: { "Q1": "Yes", "Q2": "No", "Q3": "Not sure", "Q4": "No", "Q5": "No", "Q6": "Yes" }';
const ANSWER_MISSING = 'There is no answer for {question}. Add "{question}": "Yes", "No" or "Not sure".';
const ANSWER_INVALID = 'The answer for {question} is "{value}". It must be Yes, No or Not sure.';
const ANSWER_TWICE = "{question} is answered more than once. Keep only one answer for it.";
const QUESTION_UNKNOWN = '"{key}" is not one of the questions. Use only Q1 to Q6.';

// Done
const LOADED = "Your files are ready. Review comments: {count}. Questions answered: 6 of 6.";

/**
 * Fills {name} placeholders in one pass. A name is lowercase words joined by hyphens,
 * such as {count} or {yes-clauses}. Values are inserted as written, so text
 * inside a value (such as "{key}" or "$&") is never treated as a placeholder or
 * a replacement pattern. Braces that do not form a known placeholder stay as they are.
 */
export function fill(template: string, values: Readonly<Record<string, string>>): string {
  return template.replaceAll(/\{([a-z]+(?:-[a-z]+)*)\}/g, (match: string, name: string) =>
    Object.hasOwn(values, name) ? (values[name] as string) : match,
  );
}

/** `3`, or `3 (R-003)` when the comment has an id. */
function labelOf(comment: CommentRef): string {
  return comment.id === undefined ? `${comment.position}` : `${comment.position} (${comment.id})`;
}

/** Turns one problem into a plain-language message. `path` is the file name as the user typed it. */
export function describeProblem(problem: LoadProblem, path: string): string {
  switch (problem.kind) {
    case "file-not-found":
      return fill(FILE_NOT_FOUND, { path });
    case "file-unreadable":
      return fill(FILE_UNREADABLE, { path });
    case "comments-not-json":
      return COMMENTS_NOT_JSON;
    case "comments-not-list":
      return COMMENTS_NOT_LIST;
    case "comment-not-object":
      return fill(COMMENT_NOT_OBJECT, { position: `${problem.comment.position}` });
    case "field-missing":
      return fill(FIELD_MISSING, { label: labelOf(problem.comment), field: problem.field });
    case "field-not-text":
      return fill(FIELD_NOT_TEXT, { label: labelOf(problem.comment), field: problem.field });
    case "field-empty":
      return fill(FIELD_EMPTY, { label: labelOf(problem.comment), field: problem.field });
    case "severity-invalid":
      return fill(SEVERITY_INVALID, { label: labelOf(problem.comment), value: problem.value });
    case "category-invalid":
      return fill(CATEGORY_INVALID, { label: labelOf(problem.comment), value: problem.value });
    case "answers-not-json":
    case "answers-not-object":
      return ANSWERS_NOT_READABLE;
    case "answer-missing":
      return fill(ANSWER_MISSING, { question: problem.question });
    case "answer-invalid":
      return fill(ANSWER_INVALID, { question: problem.question, value: problem.value });
    case "answer-twice":
      return fill(ANSWER_TWICE, { question: problem.question });
    case "question-unknown":
      return fill(QUESTION_UNKNOWN, { key: problem.key });
    default: {
      const unhandled: never = problem;
      return unhandled;
    }
  }
}

/**
 * All lines to show for one file. A missing or unreadable file gives only that
 * message. Otherwise: heading, one line per problem, and for the review file the tip.
 */
export function describeFileProblems(
  path: string,
  source: "comments" | "answers",
  problems: readonly LoadProblem[],
): string[] {
  const fileProblem = problems.find((p) => p.kind === "file-not-found" || p.kind === "file-unreadable");
  if (fileProblem !== undefined) {
    return [describeProblem(fileProblem, path)];
  }
  const lines = [fill(FILE_HEADING, { path }), ...problems.map((p) => describeProblem(p, path))];
  if (source === "comments") {
    lines.push(COMMENTS_TIP);
  }
  return lines;
}

/** Lines shown when the CLI does not get exactly two file paths. */
export function describeUsage(): string[] {
  return [USAGE, USAGE_EXAMPLE];
}

/** Confirmation shown when both files load without problems. */
export function describeLoaded(count: number): string {
  return fill(LOADED, { count: `${count}` });
}
