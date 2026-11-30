import type { Answer, QuestionId } from "../engine/types.js";

// From docs/en/texts.md, section "Tagline".
export const TAGLINE: string =
  "Name the yokai hiding in your AI-built app, and banish only the ones that matter.";

// From docs/en/texts.md, section "Story (opening line for README, description and video)".
export const STORY: string =
  "In both Grimm's fairy tales and Japanese folklore, a demon loses its power the moment you speak its true name.";

// From docs/en/texts.md, section "Hook": the line for the README, the description and the video.
export const HOOK: string =
  "127 review comments are a night parade of yokai. Only 8 of them need to be banished.";

// From docs/en/texts.md, section "Hook": the table for the demo page, where the numbers follow the shown review.
export const HOOK_TEXTS = {
  many: "{total} review comments are a night parade of yokai. Only {count} of them need to be banished.",
  one: "{total} review comments are a night parade of yokai. Only 1 of them needs to be banished.",
  none: "{total} review comments are a night parade of yokai. None of them need to be banished now.",
} as const;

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
  summaryOne: "With these answers: 1 of {total} review comments needs to be banished now.",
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
  sourceNoteLatest:
    "These cards come from your latest review. Check again compares it with the one you pasted before.",
  pasteNextHint:
    "After your AI fixes these, ask it for a new review and paste it here. You will see which yokai are gone. To start over, reload the page.",
  backToSample: "Back to the sample",
  group1Empty: "Nothing to banish now. When you have time, look at the yokai below.",
} as const;

// From docs/en/texts.md, section "Demo page: top of the page".
export const TOP_TEXTS = {
  counterTotalCaption: "review comments",
  counterNowCaption: "to banish now",
  lanternsCaption: "A lantern lights up for each yokai you need to banish now.",
  step1Title: "Ask your AI",
  step1Line: "for a review of your app",
  step2Title: "Answer 6 questions",
  step2Line: "about how your app is used",
  step3Title: "Banish the urgent ones",
  step3Line: "by handing the requests to your AI",
  step4Title: "Check again",
  step4Line: "to see which yokai are gone",
  stepLabel: "Step {n}",
  stepLabelTwo: "Steps {a} and {b}",
  wakesUp: "Wakes up:",
} as const;

// From docs/en/texts.md, section "Demo page: handing over".
export const HANDOVER_TEXTS = {
  showFullRequest: "Show the full request",
  showLess: "Show less",
  copyAllButton: "Copy all {count} requests",
  copyAllCopied: "Copied all {count}! Paste them to the AI that built your app.",
  copyAllIntro:
    "Please fix these {count} problems in my app, one at a time, in this order. After each one, explain what you changed in simple words, then go on to the next.",
  copyAllSeparator: "--- {n} of {count} ---",
} as const;

// From docs/en/texts.md, section "Demo page: check again".
export const RECHECK_TEXTS = {
  sampleButton: "Try a re-check with the sample",
  heading: "Check again",
  count: "At Banish now: {before} → {after}",
  summary: "{banished} of {before} banished. {left} still need banishing.",
  summaryOne: "{banished} of {total} banished. 1 still needs banishing.",
  summaryAll: "All {total} banished. No yokai left to banish now.",
  none: "Nothing needs banishing now in either review.",
  note: "Compared by yokai, not line by line, because your AI words each review differently.",
  stampBanished: "BANISHED",
  stampWeaker: "WEAKER",
  stampStronger: "STRONGER",
  stampStillHere: "STILL HERE",
  stampNew: "NEW",
} as const;

// From docs/en/texts.md, section "Demo page: your app's folder".
export const FOLDER_TEXTS = {
  lead: "Choose your app's folder. True Name looks at it inside this page to fill in the questions and to point your AI to your project's rules.",
  needsAi: "Your AI needs to be able to open the folder too, for example Kiro, Cursor or Claude Code.",
  button: "Choose your app's folder",
  drop: "or drop the folder here",
  privacy: "Your files are read only inside this page. Nothing is sent anywhere or saved.",
  browserNote: "Your browser may ask to \"upload\" the files. They stay on this page and are not sent anywhere.",
  reading: "Reading your folder…",
  notFolder: "Please drop a folder, not a single file.",
  done: "Looked at {count} files in {name}.",
  doneOne: "Looked at 1 file in {name}.",
  answersFilled: "Answers were filled in from your code. Check them in step 2.",
  empty: "No code files were found in this folder.",
  unreadable: "{count} files could not be read and were left out.",
  unreadableOne: "1 file could not be read and was left out.",
  rulesFound: "Your AI will follow these rules: {files}",
  rulesNone: "No project rules found. Your AI will review the whole app.",
  requestRules: "Follow this project's rules in {files}. They decide how far this review goes.",
  hintFound: "Found {label} in {file}.",
  hintNone: "Nothing found in the code. Answer No only if you are sure.",
  hintQ6: "True Name cannot tell this from the code. Please answer it yourself.",
} as const;

// From docs/en/texts.md, section "Demo page: folder labels".
export const EVIDENCE_LABELS = {
  emailField: "an email field",
  phoneField: "a phone number field",
  addressField: "an address field",
  password: "a password check",
  deploy: "a setting for putting the app online",
  externalCall: "a call to {host}",
} as const;

// From docs/en/texts.md, section "Decorations (Japanese)". Hidden from screen readers.
// stepNumbers is the step-numbers row split at its spaces.
export const DECORATIONS = {
  titleKanji: "真名",
  titleKanjiGloss: "shinmei · true name",
  seal: "祓",
  talisman: "急急如律令",
  stepNumbers: ["壱", "弐", "参", "肆"],
} as const;

// From docs/en/texts.md, section "Decorations (Japanese)", table "English meanings": the about- rows.
// Not decoration: screen readers read these.
export const ABOUT_TEXTS = {
  heading: "About the Japanese on this page",
  shinmei: "真名 (shinmei): \"true name\", the name that gives you power over a demon.",
  harai: "祓 (harai): purification. It means to banish evil.",
  talisman:
    "急急如律令 (kyū kyū nyo ritsuryō): the closing words of an exorcist's charm, \"Begone, as the law commands.\"",
  numbers: "壱 弐 参 肆 (ichi, ni, san, shi): the numbers 1 to 4, written the old way.",
  names: "Each yokai's name is also written in Japanese next to its English name.",
} as const;
