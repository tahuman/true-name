import answersText from "../../samples/answers.json?raw";
import reviewAfterText from "../../samples/review-after.json?raw";
import reviewText from "../../samples/review.json?raw";
import type { Answers, ReviewComment } from "../engine/types.js";
import { parseAnswers } from "../input/answers.js";
import { parseComments } from "../input/comments.js";
import { describeFileProblems } from "../input/messages.js";

/** The sample files after reading and checking. */
export interface Samples {
  /** The sample review. */
  readonly comments: readonly ReviewComment[];
  /** The sample answers. */
  readonly answers: Answers;
  /** The sample review after the urgent problems were fixed (for the re-check). */
  readonly afterFix: readonly ReviewComment[];
}

/**
 * Reads and checks the three sample files bundled at build time.
 * Throws an Error that lists the problems if any file is not valid.
 * This is a developer error only; the sample tests make sure it never ships.
 */
export function loadSamples(): Samples {
  const comments = parseComments(reviewText);
  const answers = parseAnswers(answersText);
  const afterFix = parseComments(reviewAfterText);
  if (!comments.ok || !answers.ok || !afterFix.ok) {
    const lines = [
      ...(comments.ok ? [] : describeFileProblems("samples/review.json", "comments", comments.problems)),
      ...(answers.ok ? [] : describeFileProblems("samples/answers.json", "answers", answers.problems)),
      ...(afterFix.ok ? [] : describeFileProblems("samples/review-after.json", "comments", afterFix.problems)),
    ];
    throw new Error(lines.join("\n"));
  }
  return { comments: comments.value, answers: answers.value, afterFix: afterFix.value };
}
