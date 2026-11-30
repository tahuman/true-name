import { explainComments } from "../engine/assess.js";
import { URGENCIES } from "../engine/types.js";
import type { Answers, ReviewComment, Urgency } from "../engine/types.js";
import { fill } from "../input/messages.js";
import { DEMO_TEXTS, HOOK_TEXTS } from "./page-texts.js";
import { buildRequest } from "./requests.js";
import { URGENCY_LABELS, URGENCY_MEANINGS } from "./urgency.js";
import { describeWhy } from "./why.js";
import type { Why } from "./why.js";
import { YOKAI } from "./yokai.js";

/** One yokai card. `comment` is the same object the engine returned. */
export interface Card {
  readonly comment: ReviewComment;
  readonly urgency: Urgency;
  readonly urgencyLabel: string;
  readonly yokaiName: string;
  /** Shown next to the English name as decoration, hidden from screen readers. */
  readonly japaneseName: string;
  readonly whatHappens: string;
  readonly request: string;
  /** The one text that says why the comment has its level. */
  readonly why: Why;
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
  const explained = explainComments(comments, answers);
  return URGENCIES.map((urgency): CardGroup => {
    const label = URGENCY_LABELS[urgency];
    return {
      urgency,
      label,
      meaning: URGENCY_MEANINGS[urgency],
      cards: explained
        .filter((item) => item.urgency === urgency)
        .map((item): Card => {
          const { comment } = item;
          const yokai = YOKAI[comment.category];
          return {
            comment,
            urgency,
            urgencyLabel: label,
            yokaiName: yokai.name,
            japaneseName: yokai.japaneseName,
            whatHappens: yokai.whatHappens,
            request: buildRequest(comment),
            why: describeWhy(item, answers),
          };
        }),
    };
  });
}

/** The summary line: how many of the comments need to be banished now. Uses "needs" for exactly 1. */
export function describeSummary(total: number, banishNow: number): string {
  if (banishNow === 1) {
    return fill(DEMO_TEXTS.summaryOne, { total: String(total) });
  }
  return fill(DEMO_TEXTS.summary, { total: String(total), count: String(banishNow) });
}

/**
 * The hook under the summary line, with the numbers of the shown review:
 * its own text for 0 and for 1 at Banish now, the general text otherwise.
 * With 127 and 8 it equals HOOK, the line for the README.
 */
export function describeHook(total: number, banishNow: number): string {
  if (banishNow === 0) {
    return fill(HOOK_TEXTS.none, { total: String(total) });
  }
  if (banishNow === 1) {
    return fill(HOOK_TEXTS.one, { total: String(total) });
  }
  return fill(HOOK_TEXTS.many, { total: String(total), count: String(banishNow) });
}

/** The heading of one group: its label and how many cards it holds. */
export function describeGroupHeading(group: CardGroup): string {
  return fill(DEMO_TEXTS.groupHeading, {
    level: group.label,
    count: String(group.cards.length),
  });
}
