import {
  ANSWERS_THAT_RAISE,
  MOST_URGENT_ALLOWED,
  RAISED_BY_QUESTION,
  STARTING_URGENCY,
} from "./rules.js";
import { QUESTION_IDS } from "./types.js";
import type { Answers, Category, ReviewComment, Urgency } from "./types.js";

/** A review comment with its urgency level. `comment` is the same object that was passed in. */
export interface AssessedComment {
  readonly comment: ReviewComment;
  readonly urgency: Urgency;
}

/** Comments grouped by level. All three keys are always present. */
export type UrgencyGroups = Readonly<Record<Urgency, readonly ReviewComment[]>>;

/** Move one level up (toward 1). Level 1 stays 1. */
function moveUp(urgency: Urgency): Urgency {
  if (urgency === 3) {
    return 2;
  }
  return 1;
}

/** Return the less urgent of two levels, which is the larger number. */
function lessUrgent(a: Urgency, b: Urgency): Urgency {
  return a >= b ? a : b;
}

/**
 * Give every comment an urgency level, in input order.
 * Reads only `severity` and `category`. Does not change its inputs.
 */
export function assessComments(
  comments: readonly ReviewComment[],
  answers: Answers,
): readonly AssessedComment[] {
  const raised = new Set<Category>();
  for (const question of QUESTION_IDS) {
    if (ANSWERS_THAT_RAISE.includes(answers[question])) {
      for (const category of RAISED_BY_QUESTION[question]) {
        raised.add(category);
      }
    }
  }

  return comments.map((comment): AssessedComment => {
    const start = STARTING_URGENCY[comment.severity];
    const moved = raised.has(comment.category) ? moveUp(start) : start;
    const urgency = lessUrgent(moved, MOST_URGENT_ALLOWED[comment.category]);
    return { comment, urgency };
  });
}

/** Group assessed comments by level, keeping input order. Always returns levels 1, 2 and 3. */
export function groupByUrgency(assessed: readonly AssessedComment[]): UrgencyGroups {
  const level1: ReviewComment[] = [];
  const level2: ReviewComment[] = [];
  const level3: ReviewComment[] = [];
  for (const item of assessed) {
    if (item.urgency === 1) {
      level1.push(item.comment);
    } else if (item.urgency === 2) {
      level2.push(item.comment);
    } else {
      level3.push(item.comment);
    }
  }
  return { 1: level1, 2: level2, 3: level3 };
}
