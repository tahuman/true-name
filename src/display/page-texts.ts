import type { Answer, Category, QuestionId } from "../engine/types.js";

// From docs/en/texts.md, section "Tagline".
export const TAGLINE: string =
  "Name the yokai hiding in your AI-built app, and banish only the ones that matter.";

// From docs/en/texts.md, section "Story (opening line for README, description and video)".
export const STORY: string =
  "In both Grimm's fairy tales and Japanese folklore, a demon loses its power the moment you speak its true name.";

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
// sample-note, summary, summary-one, questions-heading, questions-note, paste-next-hint and back-to-sample are not
// shown on the page.
export const DEMO_TEXTS = {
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
  group1Empty: "Nothing to banish now. When you have time, look at the yokai below.",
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
  answersFilled: "Answers were filled in from your code. Check or change them below.",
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

// From docs/en/texts.md, section "Demo page: new flow": the key table.
// woke-your-answers holds {answers}; asleep-line holds {names}.
export const FLOW_TEXTS = {
  moodsHeading: "The same yokai, three moods",
  moodsLead: "Your answers decide how dangerous it is for your app.",
  mood1Line: "Fix before you publish",
  mood2Line: "Fix before more people come",
  mood3Line: "Safe to leave",
  nineHeading: "Nine yokai hide in AI-built apps",
  exampleNote:
    "No app at hand? Try Moonlight Bakery, a pre-order site an AI built from a non-programmer's request.",
  exampleButton: "Try the example: Moonlight Bakery",
  awakeEmpty: "Choose your app's folder, or try the example, to wake the yokai.",
  resultsEmpty:
    "Your yokai appear here. Choose your folder, give the review request to your AI, and paste its answer.",
  resultsHeadingExample: "Moonlight Bakery's yokai",
  exampleSourceNote: "These cards come from a review an AI wrote for Moonlight Bakery.",
  wokeHeading: "Yokai awake in this app",
  wokeLead:
    "Awake yokai become more urgent when your AI's review finds them. The review shows which ones are really there.",
  wokeTag: "More urgent if found",
  wokeMaybe: "Maybe here",
  wokeYourAnswers: "Your answers: {answers}",
  answerUnsureMark: "(not sure)",
  asleepLine: "Still asleep: {names}.",
  awakeMaybeLine: "Also awake because an answer is Not sure (Not sure counts as Yes): {names}.",
  answersToggle: "Check or change the answers (6)",
  answersNote:
    "Change them if your project's rules call for it. If you change an answer, the decision is yours.",
  resultsHeading: "Your yokai",
  resultsGuide: "A guide, not a guarantee.",
  recheckPasteLabel: "Paste the new review here",
  recheckButton: "Check again",
  disclaimer:
    "True Name sorts your AI's review to help you decide what to fix first. It does not guarantee that your app is safe, and it cannot show problems your AI did not find. You are responsible for the decisions and fixes you make.",
} as const;

// From docs/en/texts.md, section "Demo page: new flow", table "Short answers".
export const SHORT_ANSWERS: Readonly<Record<QuestionId, string>> = {
  Q1: "others use it",
  Q2: "personal details",
  Q3: "money",
  Q4: "other services",
  Q5: "other websites",
  Q6: "many people",
};

// From docs/en/texts.md, section "Demo page: new flow", table "Short yokai lines".
export const SHORT_YOKAI_LINES: Readonly<Record<Category, string>> = {
  "secret-exposure": "Someone can see your keys.",
  "vulnerability": "Strangers can see your data.",
  "logic-bug": "The app does something you did not mean.",
  "no-timeout": "The app waits forever and freezes.",
  "excessive-scraping": "Grabs too much and gets you banned.",
  "performance": "The road gets blocked when more people come.",
  "outdated-code": "Outdated or forgotten code.",
  "unclear-naming": "Names that tell you nothing.",
  "harmless": "Harmless. Safe to ignore.",
};

// From docs/en/texts.md, section "Demo page: how it works". The steps are shown as a numbered list.
export const HOW_TEXTS = {
  button: "How it works",
  heading: "How to use True Name",
  step1:
    "Choose your app's folder. True Name reads it in your browser and wakes the yokai that may hide in your app. Nothing is uploaded.",
  step2: "Copy the review request and give it to your AI, for example Kiro, Cursor or Claude Code.",
  step3:
    "Paste your AI's answer and press \"Show my yokai\". Fix the Banish now yokai first: copy their requests and give them to the AI that built your app.",
  step4: "After the fixes, get a new review and paste it under \"Check again\" to see which yokai are gone.",
  example: "No folder at hand? Press \"Try the example\" to see Moonlight Bakery.",
  close: "Close",
} as const;

// From docs/en/texts.md, section "Decorations (Japanese)". Hidden from screen readers.
// The step-numbers row is not shown on the page.
export const DECORATIONS = {
  titleKanji: "真名",
  titleKanjiGloss: "shinmei · true name",
  seal: "祓",
  talisman: "急急如律令",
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
