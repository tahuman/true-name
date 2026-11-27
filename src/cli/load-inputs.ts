import { readFile } from "node:fs/promises";
import type { Answers, ReviewComment } from "../engine/types.js";
import { parseAnswers } from "../input/answers.js";
import { parseComments } from "../input/comments.js";
import type { LoadProblem } from "../input/problems.js";
import type { LoadResult } from "../input/result.js";

export interface LoadedInputs {
  readonly comments: readonly ReviewComment[];
  readonly answers: Answers;
}

export interface FileReport {
  readonly path: string;
  readonly source: "comments" | "answers";
  readonly problems: readonly LoadProblem[];
}

/** True when a caught value is an error object whose `code` is "ENOENT". */
function isNotFound(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  );
}

/** Reads one file as UTF-8 and checks it, or returns a file problem. */
async function loadFile<T>(
  path: string,
  parse: (text: string) => LoadResult<T>,
): Promise<LoadResult<T>> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch (error: unknown) {
    const problem: LoadProblem = isNotFound(error)
      ? { kind: "file-not-found" }
      : { kind: "file-unreadable" };
    return { ok: false, problems: [problem] };
  }
  return parse(text);
}

/** Reads and checks both files. Both are always tried, so all problems show in one run. */
export async function loadInputs(
  commentsPath: string,
  answersPath: string,
): Promise<
  | { ok: true; value: LoadedInputs }
  | { ok: false; reports: readonly FileReport[] }
> {
  const comments = await loadFile(commentsPath, parseComments);
  const answers = await loadFile(answersPath, parseAnswers);

  if (comments.ok && answers.ok) {
    return { ok: true, value: { comments: comments.value, answers: answers.value } };
  }

  const reports: FileReport[] = [];
  if (!comments.ok) {
    reports.push({ path: commentsPath, source: "comments", problems: comments.problems });
  }
  if (!answers.ok) {
    reports.push({ path: answersPath, source: "answers", problems: answers.problems });
  }
  return { ok: false, reports };
}
