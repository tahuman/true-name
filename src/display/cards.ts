import { assessComments, groupByUrgency } from "../engine/assess.js";
import { URGENCIES } from "../engine/types.js";
import type { Answers, ReviewComment, Urgency } from "../engine/types.js";
import { fill } from "../input/messages.js";
import { DEMO_TEXTS } from "./page-texts.js";
import { buildRequest } from "./requests.js";
import { URGENCY_LABELS, URGENCY_MEANINGS } from "./urgency.js";
import { YOKAI } from "./yokai.js";

/** One yokai card. `comment` is the same object the engine returned. */
export interface Card {
  readonly comment: ReviewComment;
  readonly urgency: Urgency;
  readonly urgencyLabel: string;
  readonly yokaiName: string;
  readonly whatHappens: string;
  readonly request: string;
}

/** The cards of one urgency level, with the level's label and meaning. */
export interface CardGroup {
  readonly urgency: Urgency;
  readonly label: string;
  readonly meaning: string;
  readonly cards: readonly Card[];
}

/**
 * Build the cards for every comment, grouped by urgency.
 * Always returns three groups, in the order 1, 2, 3. Does not change its inputs.
 */
export function buildCardGroups(
  comments: readonly ReviewComment[],
  answers: Answers,
): readonly CardGroup[] {
  const groups = groupByUrgency(assessComments(comments, answers));
  return URGENCIES.map((urgency): CardGroup => {
    const label = URGENCY_LABELS[urgency];
    return {
      urgency,
      label,
      meaning: URGENCY_MEANINGS[urgency],
      cards: groups[urgency].map((comment): Card => {
        const yokai = YOKAI[comment.category];
        return {
          comment,
          urgency,
          urgencyLabel: label,
          yokaiName: yokai.name,
          whatHappens: yokai.whatHappens,
          request: buildRequest(comment),
        };
      }),
    };
  });
}

/** The summary line: how many of the comments need to be banished now. */
export function describeSummary(total: number, banishNow: number): string {
  return fill(DEMO_TEXTS.summary, { total: String(total), count: String(banishNow) });
}

/** The heading of one group: its label and how many cards it holds. */
export function describeGroupHeading(group: CardGroup): string {
  return fill(DEMO_TEXTS.groupHeading, {
    level: group.label,
    count: String(group.cards.length),
  });
}
