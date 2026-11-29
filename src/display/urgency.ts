import type { Urgency } from "../engine/types.js";

// Texts from "Urgency levels" in docs/en/texts.md, word for word.
export const URGENCY_LABELS: Readonly<Record<Urgency, string>> = {
  1: "Banish now",
  2: "Banish soon",
  3: "Leave it be",
};

export const URGENCY_MEANINGS: Readonly<Record<Urgency, string>> = {
  1: "Fix before you publish. Left alone, it can hurt your users, your money or your app.",
  2: "Fix before more people start using it.",
  3: "Safe to leave as it is.",
};
