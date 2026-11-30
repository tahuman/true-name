import { assessComments, groupByUrgency } from "../engine/assess.js";
import type { Answers, Category, ReviewComment } from "../engine/types.js";
import { fill } from "../input/messages.js";
import { RECHECK_TEXTS } from "./page-texts.js";
import { YOKAI_ORDER } from "./yokai.js";

/** How the number at Banish now changed for one yokai. */
export type Stamp = "banished" | "weaker" | "stronger" | "still-here" | "new";

export interface Tile {
  readonly category: Category;
  /** At Banish now in the earlier review. */
  readonly before: number;
  /** At Banish now in the shown review. */
  readonly after: number;
  readonly stamp: Stamp;
}

export interface Comparison {
  /** In YOKAI_ORDER, only categories with before > 0 or after > 0. */
  readonly tiles: readonly Tile[];
  readonly beforeTotal: number;
  readonly afterTotal: number;
  /** Sum of max(0, before - after) over the tiles. */
  readonly banished: number;
}

/** Number of comments at Banish now (level 1) per category, from the engine. */
function countBanishNow(
  comments: readonly ReviewComment[],
  answers: Answers,
): ReadonlyMap<Category, number> {
  const counts = new Map<Category, number>();
  for (const comment of groupByUrgency(assessComments(comments, answers))[1]) {
    counts.set(comment.category, (counts.get(comment.category) ?? 0) + 1);
  }
  return counts;
}

/** Pick the stamp. The checks are in order, so exactly one case applies to a tile with before > 0 or after > 0. */
function stampFor(before: number, after: number): Stamp {
  if (after === 0) {
    return "banished";
  }
  if (before === 0) {
    return "new";
  }
  if (after < before) {
    return "weaker";
  }
  if (after > before) {
    return "stronger";
  }
  return "still-here";
}

/**
 * Compare the earlier review with the shown review, yokai by yokai, at Banish now.
 * Both lists are judged with the same answers.
 */
export function compareBanishNow(
  earlier: readonly ReviewComment[],
  shown: readonly ReviewComment[],
  answers: Answers,
): Comparison {
  const beforeCounts = countBanishNow(earlier, answers);
  const afterCounts = countBanishNow(shown, answers);
  const tiles: Tile[] = [];
  let beforeTotal = 0;
  let afterTotal = 0;
  let banished = 0;
  for (const category of YOKAI_ORDER) {
    const before = beforeCounts.get(category) ?? 0;
    const after = afterCounts.get(category) ?? 0;
    beforeTotal += before;
    afterTotal += after;
    if (before > 0 || after > 0) {
      tiles.push({ category, before, after, stamp: stampFor(before, after) });
      banished += Math.max(0, before - after);
    }
  }
  return { tiles, beforeTotal, afterTotal, banished };
}

/** The count line of a tile: "At Banish now: {before} → {after}". */
export function describeTileCount(tile: Tile): string {
  return fill(RECHECK_TEXTS.count, {
    before: String(tile.before),
    after: String(tile.after),
  });
}

/**
 * The summary line of the panel. recheck-none when both reviews have nothing at Banish now;
 * otherwise by what is left at Banish now: recheck-summary-all for 0, recheck-summary-one for 1,
 * recheck-summary for more.
 */
export function describeRecheckSummary(comparison: Comparison): string {
  if (comparison.beforeTotal === 0 && comparison.afterTotal === 0) {
    return RECHECK_TEXTS.none;
  }
  if (comparison.afterTotal === 0) {
    return fill(RECHECK_TEXTS.summaryAll, { total: String(comparison.beforeTotal) });
  }
  if (comparison.afterTotal === 1) {
    return fill(RECHECK_TEXTS.summaryOne, {
      banished: String(comparison.banished),
      total: String(comparison.beforeTotal),
    });
  }
  return fill(RECHECK_TEXTS.summary, {
    banished: String(comparison.banished),
    before: String(comparison.beforeTotal),
    left: String(comparison.afterTotal),
  });
}

const STAMP_TEXTS: Readonly<Record<Stamp, string>> = {
  "banished": RECHECK_TEXTS.stampBanished,
  "weaker": RECHECK_TEXTS.stampWeaker,
  "stronger": RECHECK_TEXTS.stampStronger,
  "still-here": RECHECK_TEXTS.stampStillHere,
  "new": RECHECK_TEXTS.stampNew,
};

/** The stamp text, for example "BANISHED". */
export function describeStamp(stamp: Stamp): string {
  return STAMP_TEXTS[stamp];
}
