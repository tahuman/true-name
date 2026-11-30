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

/**
 * Returns an id as text. Text stays exactly as written; a finite number,
 * as AIs often write it, becomes its text form (1 → "1").
 * Anything else (NaN, Infinity, true, objects, lists, null) gives `undefined`.
 */
function idAsText(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

/** Includes `id` only when it is usable: text or a finite number, and not blank. */
function makeRef(position: number, item: Record<string, unknown>): CommentRef {
  const id = Object.hasOwn(item, "id") ? idAsText(item["id"]) : undefined;
  return id !== undefined && id.trim() !== "" ? { position, id } : { position };
}

/**
 * Takes the list out of an object with exactly one property that holds a list,
 * such as { "comments": [...] }. The property name does not matter.
 * Any other value is returned unchanged.
 */
function unwrapList(value: unknown): unknown {
  if (isPlainObject(value)) {
    const values = Object.values(value);
    if (values.length === 1 && Array.isArray(values[0])) {
      return values[0];
    }
  }
  return value;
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
    const written = item[field];
    const value = field === "id" ? (idAsText(written) ?? written) : written;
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
  return checkParsedComments(parsed);
}

/**
 * Checks a value already read from JSON: a list of comments, or an object
 * with one property that holds that list. Exported so tests can also give
 * values that JSON text cannot hold, such as NaN.
 * Pure: never throws.
 */
export function checkParsedComments(parsed: unknown): LoadResult<ReviewComment[]> {
  const list = unwrapList(parsed);
  if (!Array.isArray(list)) {
    return { ok: false, problems: [{ kind: "comments-not-list" }] };
  }

  const items: readonly unknown[] = list;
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
