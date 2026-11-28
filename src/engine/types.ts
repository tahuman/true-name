export const SEVERITIES = ["high", "medium", "low"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const CATEGORIES = [
  "harmless", "unclear-naming", "outdated-code", "logic-bug", "vulnerability",
  "no-timeout", "secret-exposure", "excessive-scraping", "performance",
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface ReviewComment {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly file: string;
  readonly severity: Severity;
  readonly category: Category;
}

export const QUESTION_IDS = ["Q1", "Q2", "Q3", "Q4", "Q5", "Q6"] as const;
export type QuestionId = (typeof QUESTION_IDS)[number];

export const ANSWERS = ["Yes", "No", "Not sure"] as const;
export type Answer = (typeof ANSWERS)[number];

export type Answers = Readonly<Record<QuestionId, Answer>>;

// Urgency levels. A smaller number is more urgent: 1 is the most urgent, 3 the least.
export const URGENCIES = [1, 2, 3] as const;
export type Urgency = (typeof URGENCIES)[number];
