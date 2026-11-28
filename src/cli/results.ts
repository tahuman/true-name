import { URGENCIES } from "../engine/types.js";
import type { Urgency } from "../engine/types.js";
import type { UrgencyGroups } from "../engine/assess.js";
import { fill } from "../input/messages.js";

// Texts from "Urgency levels" in docs/en/texts.md, word for word.
export const URGENCY_LABELS: Readonly<Record<Urgency, string>> = {
  1: "Banish now",
  2: "Banish soon",
  3: "Leave it be",
};

export const URGENCY_MEANINGS: Readonly<Record<Urgency, string>> = {
  1: "Fix before you publish. It involves personal data or money.",
  2: "Fix before more people start using it.",
  3: "Safe to leave as it is.",
};

// Texts from "Results (CLI)" in docs/en/texts.md, word for word.
// One constant per key. Words in braces are filled in by `fill`.
const RESULTS_HEADING = "Your review comments, sorted by how soon they need fixing:";
const LEVEL_COUNT = "{level}: {count}";
const LEVEL_HEADING = "{level} ({count}): {meaning}";
const COMMENT_LINE = "- {id}: {title} ({file})";

/**
 * Lines to show for the grouped comments: the heading, one count line per level
 * (including levels with 0), then a block for each level that has comments.
 */
export function describeResults(groups: UrgencyGroups): string[] {
  const lines: string[] = [RESULTS_HEADING];

  for (const urgency of URGENCIES) {
    lines.push(
      fill(LEVEL_COUNT, { level: URGENCY_LABELS[urgency], count: `${groups[urgency].length}` }),
    );
  }

  for (const urgency of URGENCIES) {
    const comments = groups[urgency];
    if (comments.length === 0) {
      continue;
    }
    lines.push("");
    lines.push(
      fill(LEVEL_HEADING, {
        level: URGENCY_LABELS[urgency],
        count: `${comments.length}`,
        meaning: URGENCY_MEANINGS[urgency],
      }),
    );
    for (const comment of comments) {
      lines.push(fill(COMMENT_LINE, { id: comment.id, title: comment.title, file: comment.file }));
    }
  }

  return lines;
}
