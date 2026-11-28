# True Name — User-facing texts

These are the exact English texts shown to users and judges.
Use them as written. Rules and design decisions are in docs/ja/design.md.

## Tagline
Name the yokai hiding in your AI-built app, and banish only the ones that matter.

## Story (opening line for README, description and video)
In both Grimm's fairy tales and Japanese folklore, a demon loses its power the moment you speak its true name.

## Hook
127 review comments are a night parade of yokai. Only 8 of them need to be banished.

## Yokai (one per category)
| category | Yokai | What happens? |
|---|---|---|
| harmless | Zashiki-warashi | A harmless house spirit. Safe to ignore. |
| unclear-naming | Noppera-bō | A faceless ghost. Names that tell you nothing. |
| outdated-code | Tsukumogami | Old things that came alive. Outdated or forgotten code. |
| logic-bug | Amanojaku | A contrary imp. The app does something other than what you meant. |
| vulnerability | Nurarihyon | Slips into your house uninvited. Strangers can see your data. |
| no-timeout | Rokurokubi | Its neck stretches forever. The app waits forever for a reply and freezes. |
| secret-exposure | Mokumokuren | Eyes in the paper screen. Someone can see your keys. |
| excessive-scraping | Gaki | A hungry ghost. Grabs too much and gets you banned from the site. |
| performance | Nurikabe | An invisible wall. The road gets blocked when more people come. |

## Card labels
| Part | Label |
|---|---|
| Plain explanation | What happens? |
| Request to the AI | What to do |
| Copy button | Copy request |
| After copying | Copied! Paste this to the AI that built your app. |

## Request templates (one per category)
Every request uses this frame. `{title}`, `{file}` and `{detail}` come from the review comment.
The category line goes where it says `{fix}`.

```
A code review found this problem in {file}:
"{title}"
{detail}

{fix}

Do not change anything else. When you are done, explain what you changed in simple words.
```

| category | {fix} |
|---|---|
| harmless | No fix is needed. If you want, make a small clean-up, but do not change how the app works. |
| unclear-naming | Rename the unclear names so that anyone can tell what they are for. Update every place that uses them. |
| outdated-code | Replace the old or unused parts with current, maintained ones, or remove them if nothing uses them. Make sure the app still works the same way. |
| logic-bug | Make the app do what it is supposed to do here. Tell me what it did before and what it does now. |
| vulnerability | Make sure people cannot see or change data that is not theirs. Check every place where this can happen, not only this one. |
| no-timeout | Make every request to another service or website give up after a reasonable time (for example, 10 seconds) and show a friendly message instead of freezing. |
| secret-exposure | Move the secret key out of the code into a safe setting that is not shared publicly, and tell me how to set it. Tell me if I should replace the key with a new one. |
| excessive-scraping | Slow down how often the app collects information from other websites, follow each site's rules, and stop when a site asks it to. |
| performance | Make this part fast enough even when hundreds of people use the app at the same time. Tell me what you changed and why it helps. |

## Urgency levels
| Level | Label | Meaning |
|---|---|---|
| 1 | Banish now | Fix before you publish. It involves personal data or money. |
| 2 | Banish soon | Fix before more people start using it. |
| 3 | Leave it be | Safe to leave as it is. |

## Questions
Answers: Yes / No / Not sure ("Not sure" counts as "Yes").

| No | Question |
|---|---|
| Q1 | Will anyone other than you use this app? |
| Q2 | Does it ask people to enter their name, email address, home address or phone number? |
| Q3 | Does it receive or send money? |
| Q4 | Does it connect to other services? (e.g. sign in with Google, pay with Stripe, call ChatGPT or Claude) |
| Q5 | Does it automatically collect information from other websites? (e.g. fetching news or prices every day) |
| Q6 | Do you expect hundreds of people or more to use it? |

## Review request (users give this to their AI)
```
Please review the code of this app. List every problem you find as a JSON array.
Each item must have: id, title, detail, file, severity (high/medium/low),
and category (one of: harmless, unclear-naming, outdated-code, logic-bug,
vulnerability, no-timeout, secret-exposure, excessive-scraping, performance).
Output only the JSON.
```

## Messages when reading files (CLI)
Shown when the review file or the answers file cannot be read.
Words in braces are filled in by the tool:
- `{path}`: the file name as the user typed it
- `{label}`: the comment's place in the list, for example `3`, followed by its id when it has one, for example `3 (R-003)`
- `{position}`: the comment's place in the list, counting from 1
- `{field}`: the name of the item, for example `severity`
- `{value}`: what the file says, exactly as written
- `{question}`: Q1 to Q6
- `{key}`: the name the file uses where a question was expected
- `{count}`: the number of review comments

### How to run
| Key | Text |
|---|---|
| usage | Please give two files: first the review comments from your AI, then your answers to the 6 questions. |
| usage-example | Example: npm run cli -- review.json answers.json |

### Files
| Key | Text |
|---|---|
| file-heading | Problems in "{path}": |
| file-not-found | Could not find "{path}". Check the file name and the folder it is saved in. |
| file-unreadable | Could not open "{path}". Make sure it is a file, not a folder, and that no other program is using it. |

### Review comments
| Key | Text |
|---|---|
| comments-not-json | This file could not be read as review comments. It may have extra words before or after the list, or part of the list may be missing. |
| comments-not-list | This file should hold a list of review comments that starts with [ and ends with ]. |
| comment-not-object | Comment {position} is not written as a review comment. Each comment should start with { and end with }. |
| field-missing | Comment {label} has no "{field}". Every comment needs id, title, detail, file, severity and category. |
| field-not-text | Comment {label}: "{field}" should be text inside quote marks. |
| field-empty | Comment {label}: "{field}" is empty. It needs some text. |
| severity-invalid | Comment {label}: "severity" is "{value}". It must be high, medium or low. |
| category-invalid | Comment {label}: "category" is "{value}", which is not a known kind of problem. It must be one of: harmless, unclear-naming, outdated-code, logic-bug, vulnerability, no-timeout, secret-exposure, excessive-scraping, performance. |
| comments-tip | To fix this, give the review request to your AI again and put only the list it returns into this file. You can also show these messages to your AI and ask it to correct the list. |

### Answers
| Key | Text |
|---|---|
| answers-not-readable | This file could not be read as your answers. Write them like this, with the quote marks and commas as shown: { "Q1": "Yes", "Q2": "No", "Q3": "Not sure", "Q4": "No", "Q5": "No", "Q6": "Yes" } |
| answer-missing | There is no answer for {question}. Add "{question}": "Yes", "No" or "Not sure". |
| answer-invalid | The answer for {question} is "{value}". It must be Yes, No or Not sure. |
| answer-twice | {question} is answered more than once. Keep only one answer for it. |
| question-unknown | "{key}" is not one of the questions. Use only Q1 to Q6. |

### Done
| Key | Text |
|---|---|
| loaded | Your files are ready. Review comments: {count}. Questions answered: 6 of 6. |

## Results (CLI)
Shown after both files are read. Words in braces are filled in by the tool:
- `{level}`: the label from "Urgency levels", for example `Banish now`
- `{meaning}`: the meaning of that level from "Urgency levels"
- `{count}`: the number of review comments at that level
- `{id}`, `{title}`, `{file}`: from the review comment, exactly as written

| Key | Text |
|---|---|
| results-heading | Your review comments, sorted by how soon they need fixing: |
| level-count | {level}: {count} |
| level-heading | {level} ({count}): {meaning} |
| comment-line | - {id}: {title} ({file}) |

## Demo page
Shown on the demo page. Words in braces are filled in by the page:
- `{total}`: the number of review comments
- `{count}`: the number of review comments at that level (in `summary`, at Banish now)
- `{level}`: the label from "Urgency levels"

| Key | Text |
|---|---|
| page-heading | True Name |
| sample-note | This page uses a sample review of an imaginary app. |
| summary | With these answers: {count} of {total} review comments need to be banished now. |
| questions-heading | Answer 6 questions about your app |
| questions-note | "Not sure" counts as "Yes". The cards move as soon as you change an answer. |
| group-heading | {level} ({count}) |
| copy-failed | Could not copy automatically. The text is now selected, so you can copy it yourself. |
| howto-heading | Try it with your own app |
| howto-lead | Give this request to your AI. It will check your app's code and list the problems it finds. |
| review-copy-button | Copy review request |
| review-copied | Copied! Paste this to your AI. |
| paste-label | Paste your AI's answer here |
| paste-privacy | What you paste stays on this page. It is not sent anywhere and is not saved, so it is gone when you close or reload the page. |
| paste-button | Show my yokai |
| paste-empty | Paste your AI's answer into the box first. |
| paste-problems-heading | Problems in the text you pasted: |
| paste-not-json | This text could not be read as review comments. It may have extra words before or after the list, or part of the list may be missing. |
| paste-not-list | This text should hold a list of review comments that starts with [ and ends with ]. |
| paste-tip | To fix this, give the review request to your AI again and paste only the list it returns. You can also show these messages to your AI and ask it to correct the list. |
| pasted-note | These cards come from the review you pasted. |
| back-to-sample | Back to the sample |
