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
