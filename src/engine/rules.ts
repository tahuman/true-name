import type { Answer, Category, QuestionId, Severity, Urgency } from "./types.js";

/** Urgency rule 1: starting level from severity. */
export const STARTING_URGENCY: Readonly<Record<Severity, Urgency>> = {
  high: 1,
  medium: 2,
  low: 3,
};

/** Question-to-category table from product.md. */
export const RAISED_BY_QUESTION: Readonly<Record<QuestionId, readonly Category[]>> = {
  Q1: ["vulnerability", "logic-bug"],
  Q2: ["vulnerability", "secret-exposure"],
  Q3: ["vulnerability", "secret-exposure", "logic-bug"],
  Q4: ["secret-exposure", "no-timeout"],
  Q5: ["excessive-scraping", "no-timeout"],
  Q6: ["performance"],
};

/** Answers that count as Yes. "Not sure" is treated exactly like "Yes". */
export const ANSWERS_THAT_RAISE: readonly Answer[] = ["Yes", "Not sure"];

/** Urgency rules 3 and 4: the most urgent level each category may reach. */
export const MOST_URGENT_ALLOWED: Readonly<Record<Category, Urgency>> = {
  "harmless": 3,
  "unclear-naming": 2,
  "outdated-code": 2,
  "logic-bug": 1,
  "vulnerability": 1,
  "no-timeout": 1,
  "secret-exposure": 1,
  "excessive-scraping": 1,
  "performance": 1,
};
