import type { Card } from "./cards.js";

/**
 * Order the Leave it be cards: cards whose comment the AI rated high come first,
 * then the rest. Both parts keep input order. Returns a new array and does not
 * change its input.
 */
export function orderLeaveItBe(cards: readonly Card[]): readonly Card[] {
  const rated = cards.filter((card) => card.comment.severity === "high");
  const others = cards.filter((card) => card.comment.severity !== "high");
  return [...rated, ...others];
}
