import type { ReviewComment } from "../engine/types.js";
import { parseComments } from "../input/comments.js";
import { describeProblem } from "../input/messages.js";
import type { LoadProblem } from "../input/problems.js";
import { DEMO_TEXTS } from "./page-texts.js";

/** Result of checking text the user pasted into the page. */
export type PasteCheck =
  | { readonly ok: true; readonly comments: readonly ReviewComment[] }
  | { readonly ok: false; readonly kind: "empty"; readonly message: string }
  | {
      readonly ok: false;
      readonly kind: "problems";
      readonly heading: string;
      readonly messages: readonly string[]; // one per problem, in parseComments' order
      readonly tip: string;
    };

/**
 * Words one problem for pasted text. The two "this file" messages get their
 * "this text" versions; every other message is the same as in the CLI.
 * The path is only used by file problems, which parseComments never returns.
 */
function describePastedProblem(problem: LoadProblem): string {
  switch (problem.kind) {
    case "comments-not-json":
      return DEMO_TEXTS.pasteNotJson;
    case "comments-not-list":
      return DEMO_TEXTS.pasteNotList;
    default:
      return describeProblem(problem, "");
  }
}

/**
 * Checks pasted review text with the same parser as the CLI.
 * Pure: never throws, touches no DOM and keeps nothing between calls.
 */
export function checkPastedReview(text: string): PasteCheck {
  if (text.trim() === "") {
    return { ok: false, kind: "empty", message: DEMO_TEXTS.pasteEmpty };
  }
  const result = parseComments(text);
  if (result.ok) {
    return { ok: true, comments: result.value };
  }
  return {
    ok: false,
    kind: "problems",
    heading: DEMO_TEXTS.pasteProblemsHeading,
    messages: result.problems.map(describePastedProblem),
    tip: DEMO_TEXTS.pasteTip,
  };
}
