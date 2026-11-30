import type { Category, ReviewComment } from "../engine/types.js";
import { fill } from "../input/messages.js";

// From docs/en/texts.md, section "Request templates (one per category)": the frame code block.
export const REQUEST_FRAME: string = [
  "A code review found this problem in {file}:",
  "\"{title}\"",
  "{detail}",
  "",
  "{fix}",
  "",
  "Do not change anything else. When you are done, explain what you changed in simple words.",
].join("\n");

// From docs/en/texts.md, section "Request templates (one per category)": the {fix} column.
export const FIX_BY_CATEGORY: Readonly<Record<Category, string>> = {
  "harmless":
    "No fix is needed. If you want, make a small clean-up, but do not change how the app works.",
  "unclear-naming":
    "Rename the unclear names so that anyone can tell what they are for. Update every place that uses them.",
  "outdated-code":
    "Replace the old or unused parts with current, maintained ones, or remove them if nothing uses them. Make sure the app still works the same way.",
  "logic-bug":
    "Make the app do what it is supposed to do here. Tell me what it did before and what it does now.",
  "vulnerability":
    "Close this gap so that no stranger can misuse the app or reach data that is not theirs. If you see the same gap in other places, tell me where, but fix only this one.",
  "no-timeout":
    "Make every request to another service or website give up after a reasonable time (for example, 10 seconds) and show a friendly message instead of freezing.",
  "secret-exposure":
    "Move the secret key out of the code into a safe setting that is not shared publicly, and tell me how to set it. Tell me if I should replace the key with a new one.",
  "excessive-scraping":
    "Slow down how often the app collects information from other websites, follow each site's rules, and stop when a site asks it to.",
  "performance":
    "Make this part fast enough even when hundreds of people use the app at the same time. Tell me what you changed and why it helps.",
};

/**
 * The request for the AI that built the app: the frame with the comment's file, title and detail
 * and the category's fix line, filled in one pass so comment text is never read as a placeholder.
 * `id` and `severity` are not used.
 */
export function buildRequest(comment: ReviewComment): string {
  return fill(REQUEST_FRAME, {
    file: comment.file,
    title: comment.title,
    detail: comment.detail,
    fix: FIX_BY_CATEGORY[comment.category],
  });
}
