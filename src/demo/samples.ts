import answersText from "../../samples/answers.json?raw";
import reviewText from "../../samples/review.json?raw";
import type { Answers, ReviewComment } from "../engine/types.js";
import { parseAnswers } from "../input/answers.js";
import { parseComments } from "../input/comments.js";
import { describeFileProblems } from "../input/messages.js";

/**
 * Reads and checks the two sample files bundled at build time.
 * Throws an Error that lists the problems if either file is not valid.
 * This is a developer error only; the sample tests make sure it never ships.
 */
export function loadSamples(): { readonly comments: readonly ReviewComment[]; readonly answers: Answers } {
  const comments = parseComments(reviewText);
  const answers = parseAnswers(answersText);
  if (!comments.ok || !answers.ok) {
    const lines = [
      ...(comments.ok ? [] : describeFileProblems("samples/review.json", "comments", comments.problems)),
      ...(answers.ok ? [] : describeFileProblems("samples/answers.json", "answers", answers.problems)),
    ];
    throw new Error(lines.join("\n"));
  }
  return { comments: comments.value, answers: answers.value };
}
