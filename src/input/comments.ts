import {
  CATEGORIES,
  SEVERITIES,
  type Category,
  type ReviewComment,
  type Severity,
} from "../engine/types.js";
import { cleanText } from "./clean-text.js";
import { matchIgnoringCase } from "./match.js";
import type { CommentField, CommentRef, CommentsProblem } from "./problems.js";
import type { LoadResult } from "./result.js";

const FIELDS: readonly CommentField[] = ["id", "title", "detail", "file", "severity", "category"];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Includes `id` only when it is text and not blank. */
function makeRef(position: number, item: Record<string, unknown>): CommentRef {
  const id = Object.hasOwn(item, "id") ? item["id"] : undefined;
  return typeof id === "string" && id.trim() !== "" ? { position, id } : { position };
}

/**
 * Checks one comment. Returns the comment, or the problems found
 * (at most one per field, in field order).
 */
function checkComment(
  position: number,
  item: Record<string, unknown>,
): ReviewComment | CommentsProblem[] {
  const comment = makeRef(position, item);
  const problems: CommentsProblem[] = [];
  const text = new Map<CommentField, string>();
  let severity: Severity | undefined;
  let category: Category | undefined;

  for (const field of FIELDS) {
    if (!Object.hasOwn(item, field)) {
      problems.push({ kind: "field-missing", comment, field });
      continue;
    }
    const value = item[field];
    if (typeof value !== "string") {
      problems.push({ kind: "field-not-text", comment, field });
      continue;
    }
    if (value.trim() === "") {
      problems.push({ kind: "field-empty", comment, field });
      continue;
    }
    if (field === "severity") {
      severity = matchIgnoringCase(value, SEVERITIES);
      if (severity === undefined) {
        problems.push({ kind: "severity-invalid", comment, value });
      }
    } else if (field === "category") {
      category = matchIgnoringCase(value, CATEGORIES);
      if (category === undefined) {
        problems.push({ kind: "category-invalid", comment, value });
      }
    } else {
      text.set(field, value);
    }
  }

  const id = text.get("id");
  const title = text.get("title");
  const detail = text.get("detail");
  const file = text.get("file");
  if (
    problems.length > 0 ||
    id === undefined ||
    title === undefined ||
    detail === undefined ||
    file === undefined ||
    severity === undefined ||
    category === undefined
  ) {
    return problems;
  }
  return { id, title, detail, file, severity, category };
}

/**
 * Turns the text of a review file into typed comments, or a list of problems.
 * Pure: never throws and never touches files.
 */
export function parseComments(text: string): LoadResult<ReviewComment[]> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanText(text));
  } catch {
    return { ok: false, problems: [{ kind: "comments-not-json" }] };
  }
  if (!Array.isArray(parsed)) {
    return { ok: false, problems: [{ kind: "comments-not-list" }] };
  }

  const items: readonly unknown[] = parsed;
  const problems: CommentsProblem[] = [];
  const comments: ReviewComment[] = [];
  items.forEach((item, index) => {
    const position = index + 1;
    if (!isPlainObject(item)) {
      problems.push({ kind: "comment-not-object", comment: { position } });
      return;
    }
    const checked = checkComment(position, item);
    if (Array.isArray(checked)) {
      problems.push(...checked);
    } else {
      comments.push(checked);
    }
  });

  return problems.length > 0 ? { ok: false, problems } : { ok: true, value: comments };
}
