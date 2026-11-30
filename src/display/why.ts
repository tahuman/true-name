import type { ExplainedComment } from "../engine/assess.js";
import type { Answers, QuestionId } from "../engine/types.js";
import { fill } from "../input/messages.js";

// From docs/en/texts.md, section "Demo page: why texts".
export const WHY_TEXTS = {
  heading: "Why now?",
  raised: "You said {reasons}. That makes this urgent.",
  raisedUnsure: "You were not sure whether {clauses}. That makes this urgent.",
  raisedBoth:
    "You said {yes-clauses}. You were not sure whether {unsure-clauses}. That makes this urgent.",
  high: "The AI rated it high, and it can hurt your users, your money or your app.",
  capped: "The AI rated this high, but it cannot hurt your users or your money, so it can wait.",
  harmlessHigh:
    "The AI rated this high, but it is only about how the code looks. It cannot hurt anyone.",
  harmless: "Only about how the code looks. It cannot hurt anyone.",
  movedUp: "Moved up: you said {reasons}.",
  movedUpUnsure: "Moved up: you were not sure whether {clauses}.",
  movedUpBoth:
    "Moved up: you said {yes-clauses}, and you were not sure whether {unsure-clauses}.",
  asRated: "The AI rated it {severity}. None of your answers make it more urgent.",
  aiHighMark: "AI: HIGH",
} as const;

// From docs/en/texts.md, section "Demo page: why texts", table "Reasons".
export const SHORT_REASONS: Readonly<Record<QuestionId, string>> = {
  Q1: "other people use it",
  Q2: "it takes personal details",
  Q3: "it handles money",
  Q4: "it connects to other services",
  Q5: "it collects from other websites",
  Q6: "many people may use it",
};

/** Which case of the why-text table a comment falls into. */
export type WhyCase =
  | "harmless-high"
  | "harmless"
  | "capped"
  | "raised"
  | "high"
  | "moved-up"
  | "as-rated";

/** The one why text of a comment, with the case that picked it. */
export interface Why {
  readonly case: WhyCase;
  readonly text: string;
}

/**
 * Join short reasons for the {reasons} placeholder: one item as is, otherwise
 * all but the last joined with ", " and the last added after " and ".
 */
export function joinReasons(reasons: readonly string[]): string {
  return joinWith(reasons, "and");
}

/**
 * Join the reasons the user was not sure about: one item as is, otherwise
 * all but the last joined with ", " and the last added after " or ".
 */
export function joinUnsureReasons(reasons: readonly string[]): string {
  return joinWith(reasons, "or");
}

function joinWith(items: readonly string[], word: string): string {
  if (items.length <= 1) {
    return items.join("");
  }
  return `${items.slice(0, -1).join(", ")} ${word} ${items[items.length - 1]}`;
}

/**
 * The raising questions split by answer: `unsure` holds those answered "Not sure",
 * `said` holds the rest (answered "Yes"). Both keep the Q1 to Q6 order of `raisedBy`.
 * The engine does not say which answer raised, so this reads the answers.
 */
export function splitRaisedBy(
  raisedBy: readonly QuestionId[],
  answers: Answers,
): { readonly said: readonly QuestionId[]; readonly unsure: readonly QuestionId[] } {
  return {
    said: raisedBy.filter((question) => answers[question] !== "Not sure"),
    unsure: raisedBy.filter((question) => answers[question] === "Not sure"),
  };
}

/**
 * Pick the one why text for a comment. The first matching case wins.
 * `answers` are the answers the comment was explained with; they decide
 * whether a reason is written as "you said" (Yes) or "you were not sure whether" (Not sure).
 */
export function describeWhy(explained: ExplainedComment, answers: Answers): Why {
  const { comment, urgency, raisedBy, capped } = explained;
  const { said, unsure } = splitRaisedBy(raisedBy, answers);
  const saidText = joinReasons(said.map((question) => SHORT_REASONS[question]));
  const unsureText = joinUnsureReasons(unsure.map((question) => SHORT_REASONS[question]));
  const values = {
    reasons: saidText,
    clauses: unsureText,
    "yes-clauses": saidText,
    "unsure-clauses": unsureText,
    severity: comment.severity,
  };
  const hasReasons = raisedBy.length > 0;
  const make = (whyCase: WhyCase, template: string): Why => ({
    case: whyCase,
    text: fill(template, values),
  });
  /** The Yes-only, Not-sure-only or both template, by which answers raised the comment. */
  const byAnswers = (yesOnly: string, unsureOnly: string, both: string): string => {
    if (unsure.length === 0) {
      return yesOnly;
    }
    return said.length === 0 ? unsureOnly : both;
  };

  if (comment.category === "harmless" && comment.severity === "high") {
    return make("harmless-high", WHY_TEXTS.harmlessHigh);
  }
  if (comment.category === "harmless") {
    return make("harmless", WHY_TEXTS.harmless);
  }
  if (capped) {
    return make("capped", WHY_TEXTS.capped);
  }
  if (urgency === 1 && hasReasons) {
    return make("raised", byAnswers(WHY_TEXTS.raised, WHY_TEXTS.raisedUnsure, WHY_TEXTS.raisedBoth));
  }
  if (urgency === 1) {
    return make("high", WHY_TEXTS.high);
  }
  if (hasReasons) {
    return make(
      "moved-up",
      byAnswers(WHY_TEXTS.movedUp, WHY_TEXTS.movedUpUnsure, WHY_TEXTS.movedUpBoth),
    );
  }
  return make("as-rated", WHY_TEXTS.asRated);
}
