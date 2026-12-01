# True Name — User-facing texts

These are the exact English texts shown to users and judges.
Use them as written. Rules and design decisions are in docs/ja/design.md.

## Tagline
Name the yokai hiding in your AI-built app, and banish only the ones that matter.

## Story (opening line for README, description and video)
In both Grimm's fairy tales and Japanese folklore, a demon loses its power the moment you speak its true name.

## Hook
127 review comments are a night parade of yokai. Only 8 of them need to be banished.

On the demo page, the hook follows the review shown. Words in braces are filled in by the page:
- `{total}`: the number of review comments
- `{count}`: the number of review comments at Banish now

| Key | Text |
|---|---|
| hook-many | {total} review comments are a night parade of yokai. Only {count} of them need to be banished. |
| hook-one | {total} review comments are a night parade of yokai. Only 1 of them needs to be banished. |
| hook-none | {total} review comments are a night parade of yokai. None of them need to be banished now. |

## Yokai (one per category)
The Japanese name is decoration: it is shown next to the English name and hidden from screen readers.
The colour is the yokai's colour on the demo page.

| category | Yokai | Japanese name | Colour | What happens? |
|---|---|---|---|---|
| harmless | Zashiki-warashi | 座敷わらし | #f9a8d4 | A harmless house spirit. Safe to ignore. |
| unclear-naming | Noppera-bō | のっぺらぼう | #e5e7eb | A faceless ghost. Names that tell you nothing. |
| outdated-code | Tsukumogami | 付喪神 | #d4a373 | Old things that came alive. Outdated or forgotten code. |
| logic-bug | Amanojaku | 天邪鬼 | #ff9f43 | A contrary imp. The app does something other than what you meant. |
| vulnerability | Nurarihyon | ぬらりひょん | #c792ea | Slips into your house uninvited. Strangers can see your data. |
| no-timeout | Rokurokubi | ろくろ首 | #4dd0e1 | Its neck stretches forever. The app waits forever for a reply and freezes. |
| secret-exposure | Mokumokuren | 目目連 | #ff6b6b | Eyes in the paper screen. Someone can see your keys. |
| excessive-scraping | Gaki | 餓鬼 | #a3e635 | A hungry ghost. Grabs too much and gets you banned from the site. |
| performance | Nurikabe | ぬりかべ | #b0a990 | An invisible wall. The road gets blocked when more people come. |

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
| vulnerability | Close this gap so that no stranger can misuse the app or reach data that is not theirs. If you see the same gap in other places, tell me where, but fix only this one. |
| no-timeout | Make every request to another service or website give up after a reasonable time (for example, 10 seconds) and show a friendly message instead of freezing. |
| secret-exposure | Move the secret key out of the code into a safe setting that is not shared publicly, and tell me how to set it. Tell me if I should replace the key with a new one. |
| excessive-scraping | Slow down how often the app collects information from other websites, follow each site's rules, and stop when a site asks it to. |
| performance | Make this part fast enough even when hundreds of people use the app at the same time. Tell me what you changed and why it helps. |

## Urgency levels
| Level | Label | Meaning |
|---|---|---|
| 1 | Banish now | Fix before you publish. Left alone, it can hurt your users, your money or your app. |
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
| summary-one | With these answers: 1 of {total} review comments needs to be banished now. |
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
| source-note-latest | These cards come from your latest review. Check again compares it with the one you pasted before. |
| paste-next-hint | After your AI fixes these, ask it for a new review and paste it here. You will see which yokai are gone. To start over, reload the page. |
| back-to-sample | Back to the sample |
| group-1-empty | Nothing to banish now. When you have time, look at the yokai below. |

`group-1-empty` is shown under the Banish now heading and its meaning when nothing is at Banish now.

## Demo page: top of the page
Shown at the top of the demo page and next to the section headings. Words in braces are filled in by the page:
- `{n}`, `{a}`, `{b}`: step numbers, for example `2`

| Key | Text |
|---|---|
| counter-total-caption | review comments |
| counter-now-caption | to banish now |
| lanterns-caption | A lantern lights up for each yokai you need to banish now. |
| step-1-title | Ask your AI |
| step-1-line | for a review of your app |
| step-2-title | Answer 6 questions |
| step-2-line | about how your app is used |
| step-3-title | Banish the urgent ones |
| step-3-line | by handing the requests to your AI |
| step-4-title | Check again |
| step-4-line | to see which yokai are gone |
| step-label | Step {n} |
| step-label-two | Steps {a} and {b} |
| wakes-up | Wakes up: |

## Demo page: why texts
Each comment gets one of these texts, to say why it has its level. Words in braces are filled in by the page:
- `{reasons}`: the reasons below for every question answered Yes or Not sure that raises the comment's category,
  in the order Q1 to Q6, joined with ", " and with " and " before the last one
- `{severity}`: the comment's severity: high, medium or low
- `{clauses}` and `{unsure-clauses}`: the reasons below for every question answered Not sure that raises the comment's category,
  in the order Q1 to Q6, joined with ", " and with " or " before the last one
- `{yes-clauses}`: the same as `{reasons}`, for the questions answered Yes only

`{reasons}` in `why-raised` and `why-moved-up` lists questions answered Yes. When some of the raising questions
were answered Not sure, `why-now-unsure` or `moved-up-unsure` (all Not sure) or `why-now-both` or `moved-up-both`
(some Yes, some Not sure) is used instead.

| Key | Text |
|---|---|
| why-heading | Why now? |
| why-raised | You said {reasons}. That makes this urgent. |
| why-now-unsure | You were not sure whether {clauses}. That makes this urgent. |
| why-now-both | You said {yes-clauses}. You were not sure whether {unsure-clauses}. That makes this urgent. |
| why-high | The AI rated it high, and it can hurt your users, your money or your app. |
| why-capped | The AI rated this high, but it cannot hurt your users or your money, so it can wait. |
| why-harmless-high | The AI rated this high, but it is only about how the code looks. It cannot hurt anyone. |
| why-harmless | Only about how the code looks. It cannot hurt anyone. |
| why-moved-up | Moved up: you said {reasons}. |
| moved-up-unsure | Moved up: you were not sure whether {clauses}. |
| moved-up-both | Moved up: you said {yes-clauses}, and you were not sure whether {unsure-clauses}. |
| why-as-rated | The AI rated it {severity}. None of your answers make it more urgent. |
| ai-high-mark | AI: HIGH |

### Reasons
| Question | Reason |
|---|---|
| Q1 | other people use it |
| Q2 | it takes personal details |
| Q3 | it handles money |
| Q4 | it connects to other services |
| Q5 | it collects from other websites |
| Q6 | many people may use it |

## Demo page: handing over
Shown on the cards and next to the Banish now heading. The copy-all button is shown only when 2 or more
review comments are at Banish now. Words in braces are filled in by the page:
- `{count}`: the number of review comments at Banish now
- `{n}`: the place of a request in the copied text, counting from 1

| Key | Text |
|---|---|
| show-full-request | Show the full request |
| show-less | Show less |
| copy-all-button | Copy all {count} requests |
| copy-all-copied | Copied all {count}! Paste them to the AI that built your app. |
| copy-all-intro | Please fix these {count} problems in my app, one at a time, in this order. After each one, explain what you changed in simple words, then go on to the next. |
| copy-all-separator | --- {n} of {count} --- |

The copied text is `copy-all-intro`, an empty line, then for each request at Banish now, in card order,
`copy-all-separator` on its own line followed by the request. An empty line separates the requests.

## Demo page: check again
Shown when a new review is compared with the one shown before, yokai by yokai, at Banish now.
Words in braces are filled in by the page:
- `{before}`: the number at Banish now in the review shown before (in `recheck-summary`, for all yokai together)
- `{after}`: the number at Banish now in the new review, for that yokai
- `{banished}`: how many fewer there are, added up yokai by yokai (a yokai with more counts as 0)
- `{left}`: the number at Banish now in the new review, for all yokai together
- `{total}`: the number at Banish now in the review shown before, for all yokai together (the same number as `{before}` in `recheck-summary`)

| Key | Text |
|---|---|
| recheck-sample-button | Try a re-check with the sample |
| recheck-heading | Check again |
| recheck-count | At Banish now: {before} → {after} |
| recheck-summary | {banished} of {before} banished. {left} still need banishing. |
| recheck-summary-one | {banished} of {total} banished. 1 still needs banishing. |
| recheck-summary-all | All {total} banished. No yokai left to banish now. |
| recheck-none | Nothing needs banishing now in either review. |
| recheck-note | Compared by yokai, not line by line, because your AI words each review differently. |
| stamp-banished | BANISHED |
| stamp-weaker | WEAKER |
| stamp-stronger | STRONGER |
| stamp-still-here | STILL HERE |
| stamp-new | NEW |

Stamps: BANISHED when the new number is 0, NEW when the number before was 0, WEAKER when it went down,
STRONGER when it went up, STILL HERE when it stayed the same. `recheck-none` replaces `recheck-summary`
when both reviews have nothing at Banish now.
Otherwise `recheck-summary-one` replaces `recheck-summary` when the new review has 1 at Banish now,
and `recheck-summary-all` replaces it when the new review has nothing at Banish now.

## Demo page: your app's folder
Shown in Step 1 when the browser can choose a folder, and under the questions after a folder is read.
Words in braces are filled in by the page:
- `{count}`: in `folder-done`, the number of files whose contents were looked at; in `folder-unreadable`, the number of files that could not be read
- `{name}`: the name of the chosen folder
- `{files}`: the paths of the rule files found, in path order, joined with ", " and with " and " before the last one
- `{label}`: what was found, from "Demo page: folder labels", or the name of a library as written in the finding rules
- `{file}`: the path of the file where it was found
- `{host}`: the address of the other site, as written in the code

| Key | Text |
|---|---|
| folder-lead | Choose your app's folder. True Name looks at it inside this page to fill in the questions and to point your AI to your project's rules. |
| folder-needs-ai | Your AI needs to be able to open the folder too, for example Kiro, Cursor or Claude Code. |
| folder-button | Choose your app's folder |
| folder-drop | or drop the folder here |
| folder-privacy | Your files are read only inside this page. Nothing is sent anywhere or saved. |
| folder-browser-note | Your browser may ask to "upload" the files. They stay on this page and are not sent anywhere. |
| folder-reading | Reading your folder… |
| folder-not-folder | Please drop a folder, not a single file. |
| folder-done | Looked at {count} files in {name}. |
| folder-done-one | Looked at 1 file in {name}. |
| folder-answers-filled | Answers were filled in from your code. Check or change them below. |
| folder-empty | No code files were found in this folder. |
| folder-unreadable | {count} files could not be read and were left out. |
| folder-unreadable-one | 1 file could not be read and was left out. |
| rules-found | Your AI will follow these rules: {files} |
| rules-none | No project rules found. Your AI will review the whole app. |
| request-rules | Follow this project's rules in {files}. They decide how far this review goes. |
| hint-found | Found {label} in {file}. |
| hint-none | Nothing found in the code. Answer No only if you are sure. |
| hint-q6 | True Name cannot tell this from the code. Please answer it yourself. |

`folder-done-one` replaces `folder-done` when 1 file was looked at, and `folder-unreadable-one` replaces
`folder-unreadable` when 1 file could not be read. `folder-browser-note` is shown right after `folder-privacy`.
`folder-answers-filled` follows `folder-done` (or `folder-done-one`); its words "Check or change them" link to the answers.
When rule files are found, `request-rules` is added on its own line just before the last line of the review request,
so "Output only the JSON." stays the last line.

## Demo page: folder labels
The `{label}` of `hint-found`. `{host}` is filled in by the page.

| Key | Text |
|---|---|
| label-email-field | an email field |
| label-phone-field | a phone number field |
| label-address-field | an address field |
| label-password | a password check |
| label-deploy | a setting for putting the app online |
| label-external-call | a call to {host} |

## Demo page: new flow
Shown on the redesigned demo page. Words in braces are filled in by the page:
- `{names}`: English names of the yokai that are still asleep, joined with ", " and with " and " before the last one
  (in awake-maybe-line: the yokai woken only by Not sure answers, written the same way)
- `{answers}`: the short answers below for every question that wakes this yokai and was answered Yes or Not sure,
  in the order Q1 to Q6, joined with " · ". A Not sure answer is followed by `answer-unsure-mark`.

| Key | Text |
|---|---|
| moods-heading | The same yokai, three moods |
| moods-lead | Your answers decide how dangerous it is for your app. |
| mood-1-line | Fix before you publish |
| mood-2-line | Fix before more people come |
| mood-3-line | Safe to leave |
| nine-heading | Nine yokai hide in AI-built apps |
| example-note | No app at hand? Try Moonlight Bakery, a pre-order site an AI built from a non-programmer's request. |
| example-button | Try the example: Moonlight Bakery |
| awake-empty | Choose your app's folder, or try the example, to wake the yokai. |
| results-empty | Your yokai appear here. Choose your folder, give the review request to your AI, and paste its answer. |
| results-heading-example | Moonlight Bakery's yokai |
| example-source-note | These cards come from a review an AI wrote for Moonlight Bakery. |
| woke-heading | Yokai awake in this app |
| woke-lead | Awake yokai become more urgent when your AI's review finds them. The review shows which ones are really there. |
| woke-tag | More urgent if found |
| woke-maybe | Maybe here |
| woke-your-answers | Your answers: {answers} |
| answer-unsure-mark | (not sure) |
| asleep-line | Still asleep: {names}. |
| awake-maybe-line | Also awake because an answer is Not sure (Not sure counts as Yes): {names}. |
| answers-toggle | Check or change the answers (6) |
| answers-note | Change them if your project's rules call for it. If you change an answer, the decision is yours. |
| results-heading | Your yokai |
| results-guide | A guide, not a guarantee. |
| recheck-paste-label | Paste the new review here |
| recheck-button | Check again |
| disclaimer | True Name sorts your AI's review to help you decide what to fix first. It does not guarantee that your app is safe, and it cannot show problems your AI did not find. You are responsible for the decisions and fixes you make. |

### Short answers
| Question | Short answer |
|---|---|
| Q1 | others use it |
| Q2 | personal details |
| Q3 | money |
| Q4 | other services |
| Q5 | other websites |
| Q6 | many people |

### Short yokai lines
| category | Short line |
|---|---|
| secret-exposure | Someone can see your keys. |
| vulnerability | Strangers can see your data. |
| logic-bug | The app does something you did not mean. |
| no-timeout | The app waits forever and freezes. |
| excessive-scraping | Grabs too much and gets you banned. |
| performance | The road gets blocked when more people come. |
| outdated-code | Outdated or forgotten code. |
| unclear-naming | Names that tell you nothing. |
| harmless | Harmless. Safe to ignore. |

## Demo page: how it works
Shown in a window that opens only when the user presses how-button, next to the page heading.
The steps are shown as a numbered list. Words in quote marks are the page's own button and heading texts.

| Key | Text |
|---|---|
| how-button | How it works |
| how-heading | How to use True Name |
| how-step-1 | Choose your app's folder. True Name reads it in your browser and wakes the yokai that may hide in your app. Nothing is uploaded. |
| how-step-2 | Copy the review request and give it to your AI, for example Kiro, Cursor or Claude Code. |
| how-step-3 | Paste your AI's answer and press "Show my yokai". Fix the Banish now yokai first: copy their requests and give them to the AI that built your app. |
| how-step-4 | After the fixes, get a new review and paste it under "Check again" to see which yokai are gone. |
| how-example | No folder at hand? Press "Try the example" to see Moonlight Bakery. |
| how-close | Close |

## Decorations (Japanese)
Shown only as decoration and hidden from screen readers.

| Key | Text | Where |
|---|---|---|
| title-kanji | 真名 | Written vertically before the page heading |
| seal | 祓 | Red seal after the page heading, and before BANISHED on the stamp |
| talisman | 急急如律令 | Paper talisman on each Banish now card |
| step-numbers | 壱 弐 参 肆 | Numbers of the 4 steps |

### English meanings
`title-kanji-gloss` is shown in small letters just below 真名 and, like 真名, is hidden from screen readers.
The `about-` texts are a section at the bottom of the page. They explain the decorations, so screen readers read them.

| Key | Text |
|---|---|
| title-kanji-gloss | shinmei · true name |
| about-japanese-heading | About the Japanese on this page |
| about-shinmei | 真名 (shinmei): "true name", the name that gives you power over a demon. |
| about-harai | 祓 (harai): purification. It means to banish evil. |
| about-talisman | 急急如律令 (kyū kyū nyo ritsuryō): the closing words of an exorcist's charm, "Begone, as the law commands." |
| about-numbers | 壱 弐 参 肆 (ichi, ni, san, shi): the numbers 1 to 4, written the old way. |
| about-names | Each yokai's name is also written in Japanese next to its English name. |
