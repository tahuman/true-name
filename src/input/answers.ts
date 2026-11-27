import {
  ANSWERS,
  QUESTION_IDS,
  type Answer,
  type Answers,
  type QuestionId,
} from "../engine/types.js";
import { cleanText } from "./clean-text.js";
import { matchIgnoringCase } from "./match.js";
import type { AnswersProblem } from "./problems.js";
import type { LoadResult } from "./result.js";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Turns the text of an answers file into typed answers, or a list of problems.
 * Pure: never throws and never touches files.
 */
export function parseAnswers(text: string): LoadResult<Answers> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanText(text));
  } catch {
    return { ok: false, problems: [{ kind: "answers-not-json" }] };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, problems: [{ kind: "answers-not-object" }] };
  }

  // Group values by canonical question. A Map avoids special keys such as `__proto__`.
  const unknownKeys: AnswersProblem[] = [];
  const grouped = new Map<QuestionId, unknown[]>();
  for (const key of Object.keys(parsed)) {
    const question = matchIgnoringCase(key, QUESTION_IDS);
    if (question === undefined) {
      unknownKeys.push({ kind: "question-unknown", key });
      continue;
    }
    const values = grouped.get(question) ?? [];
    values.push(parsed[key]);
    grouped.set(question, values);
  }

  const questionProblems: AnswersProblem[] = [];
  const answers = new Map<QuestionId, Answer>();
  for (const question of QUESTION_IDS) {
    const values = grouped.get(question);
    if (values === undefined) {
      questionProblems.push({ kind: "answer-missing", question });
      continue;
    }
    if (values.length > 1) {
      questionProblems.push({ kind: "answer-twice", question });
      continue;
    }
    const value = values[0];
    const answer = typeof value === "string" ? matchIgnoringCase(value, ANSWERS) : undefined;
    if (answer === undefined) {
      questionProblems.push({
        kind: "answer-invalid",
        question,
        value: typeof value === "string" ? value : JSON.stringify(value),
      });
      continue;
    }
    answers.set(question, answer);
  }

  const problems = [...unknownKeys, ...questionProblems];
  if (problems.length > 0) {
    return { ok: false, problems };
  }

  const q1 = answers.get("Q1");
  const q2 = answers.get("Q2");
  const q3 = answers.get("Q3");
  const q4 = answers.get("Q4");
  const q5 = answers.get("Q5");
  const q6 = answers.get("Q6");
  if (
    q1 === undefined ||
    q2 === undefined ||
    q3 === undefined ||
    q4 === undefined ||
    q5 === undefined ||
    q6 === undefined
  ) {
    // Unreachable: every question has a valid answer when there are no problems.
    return { ok: false, problems: [{ kind: "answers-not-object" }] };
  }
  return { ok: true, value: { Q1: q1, Q2: q2, Q3: q3, Q4: q4, Q5: q5, Q6: q6 } };
}
