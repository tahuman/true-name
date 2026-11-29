import type { QuestionId } from "../engine/types.js";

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
