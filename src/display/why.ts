import type { ExplainedComment } from "../engine/assess.js";
import type { QuestionId } from "../engine/types.js";
import { fill } from "../input/messages.js";

// From docs/en/texts.md, section "Demo page: why texts".
export const WHY_TEXTS = {
  heading: "Why now?",
  raised: "You said {reasons}. That makes this urgent.",
  high: "The AI rated it high, and it can hurt your users, your money or your app.",
  capped: "The AI rated this high, but it cannot hurt your users or your money, so it can wait.",
  harmlessHigh:
    "The AI rated this high, but it is only about how the code looks. It cannot hurt anyone.",
  harmless: "Only about how the code looks. It cannot hurt anyone.",
  movedUp: "Moved up: you said {reasons}.",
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
  if (reasons.length <= 1) {
    return reasons.join("");
  }
  return `${reasons.slice(0, -1).join(", ")} and ${reasons[reasons.length - 1]}`;
}

/** Pick the one why text for a comment. The first matching case wins. */
export function describeWhy(explained: ExplainedComment): Why {
  const { comment, urgency, raisedBy, capped } = explained;
  const values = {
    reasons: joinReasons(raisedBy.map((question) => SHORT_REASONS[question])),
    severity: comment.severity,
  };
  const hasReasons = raisedBy.length > 0;
  const make = (whyCase: WhyCase, template: string): Why => ({
    case: whyCase,
    text: fill(template, values),
  });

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
    return make("raised", WHY_TEXTS.raised);
  }
  if (urgency === 1) {
    return make("high", WHY_TEXTS.high);
  }
  if (hasReasons) {
    return make("moved-up", WHY_TEXTS.movedUp);
  }
  return make("as-rated", WHY_TEXTS.asRated);
}
