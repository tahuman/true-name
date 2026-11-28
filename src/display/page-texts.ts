import type { Answer, QuestionId } from "../engine/types.js";

// From docs/en/texts.md, section "Tagline".
export const TAGLINE: string =
  "Name the yokai hiding in your AI-built app, and banish only the ones that matter.";

// From docs/en/texts.md, section "Hook".
export const HOOK: string =
  "127 review comments are a night parade of yokai. Only 8 of them need to be banished.";

// From docs/en/texts.md, section "Questions".
export const QUESTION_TEXTS: Readonly<Record<QuestionId, string>> = {
  Q1: "Will anyone other than you use this app?",
  Q2: "Does it ask people to enter their name, email address, home address or phone number?",
  Q3: "Does it receive or send money?",
  Q4: "Does it connect to other services? (e.g. sign in with Google, pay with Stripe, call ChatGPT or Claude)",
  Q5: "Does it automatically collect information from other websites? (e.g. fetching news or prices every day)",
  Q6: "Do you expect hundreds of people or more to use it?",
};

// From docs/en/texts.md, section "Questions": the answers "Yes / No / Not sure".
export const ANSWER_LABELS: Readonly<Record<Answer, string>> = {
  "Yes": "Yes",
  "No": "No",
  "Not sure": "Not sure",
};

// From docs/en/texts.md, section "Card labels".
export const CARD_LABELS = {
  whatHappens: "What happens?",
  whatToDo: "What to do",
  copyButton: "Copy request",
  copied: "Copied! Paste this to the AI that built your app.",
} as const;

// From docs/en/texts.md, section "Review request (users give this to their AI)": the code block.
export const REVIEW_REQUEST: string = [
  "Please review the code of this app. List every problem you find as a JSON array.",
  "Each item must have: id, title, detail, file, severity (high/medium/low),",
  "and category (one of: harmless, unclear-naming, outdated-code, logic-bug,",
  "vulnerability, no-timeout, secret-exposure, excessive-scraping, performance).",
  "Output only the JSON.",
].join("\n");

// From docs/en/texts.md, section "Demo page". The page heading is not here: it lives only in index.html.
export const DEMO_TEXTS = {
  sampleNote: "This page uses a sample review of an imaginary app.",
  summary: "With these answers: {count} of {total} review comments need to be banished now.",
  questionsHeading: "Answer 6 questions about your app",
  questionsNote: "\"Not sure\" counts as \"Yes\". The cards move as soon as you change an answer.",
  groupHeading: "{level} ({count})",
  copyFailed:
    "Could not copy automatically. The text is now selected, so you can copy it yourself.",
  howToHeading: "Try it with your own app",
  howToLead:
    "Give this request to your AI. It will check your app's code and list the problems it finds.",
  reviewCopyButton: "Copy review request",
  reviewCopied: "Copied! Paste this to your AI.",
  pasteLabel: "Paste your AI's answer here",
  pastePrivacy:
    "What you paste stays on this page. It is not sent anywhere and is not saved, so it is gone when you close or reload the page.",
  pasteButton: "Show my yokai",
  pasteEmpty: "Paste your AI's answer into the box first.",
  pasteProblemsHeading: "Problems in the text you pasted:",
  pasteNotJson:
    "This text could not be read as review comments. It may have extra words before or after the list, or part of the list may be missing.",
  pasteNotList:
    "This text should hold a list of review comments that starts with [ and ends with ].",
  pasteTip:
    "To fix this, give the review request to your AI again and paste only the list it returns. You can also show these messages to your AI and ask it to correct the list.",
  pastedNote: "These cards come from the review you pasted.",
  backToSample: "Back to the sample",
} as const;
