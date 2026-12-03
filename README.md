<p align="center"><img src="docs/images/banner.png" alt="True Name: name the yokai hiding in your AI-built app, and banish only the ones that matter. The same yokai shown calm, scheming and furious." width="100%"></p>


<p align="center">
  <a href="https://tahuman.github.io/true-name/"><img src="https://img.shields.io/badge/%E2%96%B6%20Live%20demo-tahuman.github.io%2Ftrue--name-ffd166?style=for-the-badge" alt="Live demo"></a>
  <a href="https://www.youtube.com/watch?v=sYUeC2910L8"><img src="https://img.shields.io/badge/%E2%96%B6%20Video-3%20min-ff5d4d?style=for-the-badge" alt="Video, 3 minutes"></a>
  <br>
  <img src="https://img.shields.io/badge/Kiroween%202026-Frankenstein-7c3aed?style=flat-square" alt="Kiroween 2026, Frankenstein category">
  <img src="https://img.shields.io/badge/built%20with-Kiro-7c3aed?style=flat-square" alt="Built with Kiro">
  <img src="https://img.shields.io/badge/tests-1%2C558%20passing-3fb950?style=flat-square" alt="1,558 tests passing">
  <img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="MIT license">
</p>

> In both Grimm's fairy tales and Japanese folklore, a demon loses its power the moment you speak its true name.

Built for **Kiroween 2026**, category **Frankenstein**. Built with Kiro: see [`.kiro/`](.kiro/) for the specs, steering, agents and hook that drove the build.

People who build apps with AI often ask the same AI for a code review, and get back a wall of comments.
For someone who is not a programmer, 127 review comments are a night parade of yokai.
Which ones are dangerous? Which ones can wait?

True Name answers that. It looks at your app's folder to see which yokai may be awake, gives you a review request
for your AI, and sorts the AI's answer so that only the few comments that really need fixing now stand out.
Each one becomes a yokai card with:

- **What happens?** — the problem in plain words, with no technical terms
- **What to do** — a ready-to-copy request for the AI that built your app
- **Why now?** — which of your answers made it urgent

After your AI fixes them, paste a new review and **Check again** shows which yokai are gone,
which are still here, and which new ones appeared.

**Live demo:** https://tahuman.github.io/true-name/
**Video (under 3 minutes):** https://www.youtube.com/watch?v=sYUeC2910L8

<p align="center"><img src="docs/images/flow.gif" alt="Try the example, see the awake yokai, 4 to banish now, the cards, and Check again: Nurarihyon banished, Amanojaku still here" width="640"></p>

---

## How it works

The page starts empty: nothing appears under *Your yokai* until you paste a review.
No app at hand? Press **Try the example: Moonlight Bakery**, a pre-order site an AI built from a non-programmer's request.
**How it works** at the top of the page explains the four steps.

1. **Choose your app's folder.** True Name reads it inside the browser and shows the **yokai awake in your app**,
   with the reason for each (for example "Found a call to api.sendgrid.com in server.js").
   Yokai woken by what was found get a card; yokai woken only by a "Not sure" answer are listed in one line.
   You can check or change the 6 answers behind them. "Not sure" counts as "Yes".

   ![Yokai awake in the example app, with the answers behind each one](docs/images/awake.png)

2. **Ask your AI.** Copy the review request, give it to your AI, and paste back its answer.
   If your project has rules (`.kiro/steering/`, `CLAUDE.md`, `AGENTS.md` and so on), the request tells your AI to follow them.
3. **Banish the urgent ones.** *Your yokai* shows every comment as a yokai card. Copy the requests on the *Banish now* cards
   and give them to the AI that built your app.

   ![Banish now cards with Why now? and a request to copy](docs/images/banish-now.png)

4. **Check again.** Paste the new review in the *Check again* box. True Name compares the two reviews, yokai by yokai.

   ![Check again: Nurarihyon banished, Amanojaku still here](docs/images/check-again.png)


### The 9 yokai

| | Yokai | What it means for your app |
|:-:|---|---|
| <img src="docs/images/yokai/secret-exposure.png" width="64" alt=""> | **Mokumokuren 目目連** | Eyes in the paper screen. Someone can see your keys. |
| <img src="docs/images/yokai/vulnerability.png" width="64" alt=""> | **Nurarihyon ぬらりひょん** | Slips into your house uninvited. Strangers can see your data. |
| <img src="docs/images/yokai/logic-bug.png" width="64" alt=""> | **Amanojaku 天邪鬼** | A contrary imp. The app does something other than what you meant. |
| <img src="docs/images/yokai/no-timeout.png" width="64" alt=""> | **Rokurokubi ろくろ首** | Its neck stretches forever. The app waits forever for a reply and freezes. |
| <img src="docs/images/yokai/excessive-scraping.png" width="64" alt=""> | **Gaki 餓鬼** | A hungry ghost. Grabs too much and gets you banned from the site. |
| <img src="docs/images/yokai/performance.png" width="64" alt=""> | **Nurikabe ぬりかべ** | An invisible wall. The road gets blocked when more people come. |
| <img src="docs/images/yokai/outdated-code.png" width="64" alt=""> | **Tsukumogami 付喪神** | Old things that came alive. Outdated or forgotten code. |
| <img src="docs/images/yokai/unclear-naming.png" width="64" alt=""> | **Noppera-bō のっぺらぼう** | A faceless ghost. Names that tell you nothing. |
| <img src="docs/images/yokai/harmless.png" width="64" alt=""> | **Zashiki-warashi 座敷わらし** | A harmless house spirit. Safe to ignore. |

The same yokai has three moods: calm, scheming and furious. The more urgent the comment, the scarier its yokai looks.

<details>
<summary><b>The urgency rules</b>: the sorting is deterministic. No AI decides how urgent a comment is.</summary>

1. Start from the AI's severity: high → *Banish now*, medium → *Banish soon*, low → *Leave it be*.
2. If one of your answers wakes up the comment's yokai, it moves up one level (only once).
3. Harmless comments always stay at *Leave it be*.
4. Unclear names and outdated code never reach *Banish now*.

</details>

## Privacy

- Everything runs in your browser. There is no server and no database.
- What you paste and the folder you choose are read only inside the page. Nothing is sent anywhere or saved.
  Reloading the page clears everything.
- When reading a folder, files such as `.env`, keys, `data/` and `node_modules/` are skipped by name.
  Their contents are never opened.
- True Name never calls an AI. You use the AI you already have.

## Frankenstein: what is stitched together

True Name sews together parts that do not normally fit:

- **Unpredictable AI on both ends, a strict rule engine in the middle.**
  Any AI writes the review and any AI does the fix. In between, a pure TypeScript engine sorts the comments
  with fixed rules that are checked by property-based tests. The same input always gives the same answer.
- **Japanese folklore and code review.** Nine yokai stand for nine kinds of problems,
  so a non-programmer can tell a dangerous problem from a harmless one at a glance.
- **A static web page that reads your local project folder.** It fills in the questions from your code
  (for example, "Found a call to api.sendgrid.com in server.js") without uploading anything.
- **One engine, two bodies.** The same engine runs in a Node.js CLI and in the browser.

## Built with Kiro

The whole project was built in the Kiro IDE, spec first. Every file below is in [`.kiro/`](.kiro/).

| Kiro feature | How True Name uses it |
|---|---|
| **Specs** | 7 specs, each with requirements, design and tasks (table below) |
| **Steering** | [`product.md`](https://github.com/tahuman/true-name/blob/main/.kiro/steering/product.md) · [`tech.md`](https://github.com/tahuman/true-name/blob/main/.kiro/steering/tech.md) · [`structure.md`](https://github.com/tahuman/true-name/blob/main/.kiro/steering/structure.md) · [`spec-format.md`](https://github.com/tahuman/true-name/blob/main/.kiro/steering/spec-format.md) |
| **Custom Agents** | [`implementer`](https://github.com/tahuman/true-name/blob/main/.kiro/agents/implementer.md) · [`test-writer`](https://github.com/tahuman/true-name/blob/main/.kiro/agents/test-writer.md) · [`sample-data`](https://github.com/tahuman/true-name/blob/main/.kiro/agents/sample-data.md) |
| **Agent Hooks** | [`test-on-ts-save.json`](https://github.com/tahuman/true-name/blob/main/.kiro/hooks/test-on-ts-save.json): tests run whenever the agent saves TypeScript |
| **MCP Servers** | [`mcp.json`](https://github.com/tahuman/true-name/blob/main/.kiro/settings/mcp.json): Playwright MCP for scenario tests in the browser |
| **Property-based testing** | 1,558 tests, 124 of them property-based with fast-check |

<p align="center"><img src="docs/images/kiro-spec.png" alt="The new-flow spec open in Kiro: the task list with every task completed" width="760"></p>

### Specs (`.kiro/specs/`)

| Spec | What it built |
|---|---|
| [`input-and-questions`](https://github.com/tahuman/true-name/tree/main/.kiro/specs/input-and-questions) | Loading reviews and answers, with plain-language error messages |
| [`filtering-engine`](https://github.com/tahuman/true-name/tree/main/.kiro/specs/filtering-engine) | The pure urgency engine and its property-based tests |
| [`demo-page`](https://github.com/tahuman/true-name/tree/main/.kiro/specs/demo-page) | The first browser demo |
| [`demo-redesign`](https://github.com/tahuman/true-name/tree/main/.kiro/specs/demo-redesign) | Yokai art, cards, motion and accessibility |
| [`own-recheck`](https://github.com/tahuman/true-name/tree/main/.kiro/specs/own-recheck) | Check again with your own reviews |
| [`folder-review`](https://github.com/tahuman/true-name/tree/main/.kiro/specs/folder-review) | Filling in the questions from your app's folder |
| [`new-flow`](https://github.com/tahuman/true-name/tree/main/.kiro/specs/new-flow) | The top-to-bottom page: three moods, nine yokai, awake yokai, two paste boxes, an empty start with an example button, and *How it works* |

`own-recheck`, `folder-review`, `new-flow` and a change to `input-and-questions` came from testing True Name
on a real AI-built app (a fictional bakery shop). The AI returned ids as numbers, re-checking only worked
with the sample, and answering the questions was the hardest step. Later, a rehearsal showed that example results
under *Your yokai* could be mistaken for the user's own, so the page now starts empty.
Each problem became a spec change first, then code.

### Steering (`.kiro/steering/`)
- `product.md` — the users, the input format, the urgency rules and the engine properties
- `tech.md` — the stack, the pure-engine rule, naming rules and security rules
- `structure.md` — where each kind of code lives and which way dependencies go
- `spec-format.md` — loaded only for spec files (`fileMatch`) so that every spec passes Kiro's format check
- `docs/en/texts.md` is included in steering, so every agent uses the same English texts word for word

### Custom Agents (`.kiro/agents/`)
- `implementer` writes code but never tests
- `test-writer` writes tests but never changes code, and reports the smallest failing input instead of "fixing" a test
- `sample-data` creates fictional sample reviews with obvious placeholder keys

### Agent Hooks (`.kiro/hooks/`)
Whenever Kiro's agent saves a `.ts` file under `src/`, a `PostFileSave` hook runs the test suite with fewer property-based runs,
so a mistake in the agent's own change shows up right away.

### Property-based testing
The project has 1,558 tests in 34 files, 124 of them property-based. fast-check checks the engine's promises, for example:
- every output comment comes from the input, and nothing is added or dropped
- changing an answer from No to Yes never lowers urgency
- "Not sure" and "Yes" give exactly the same result
- the folder reader never answers "No" on its own, and the contents of skipped files never affect the result

When one property test failed only now and then, Kiro ran it with 2,000 seeds, found that it failed for 3.3% of them
because a rare input sometimes never appeared, and replaced the chance-based part with fixed examples.

### MCP Servers
The Playwright MCP server (`.kiro/settings/mcp.json`, local pages only) let Kiro open the demo page,
run full scenarios, take screenshots at several screen sizes and check focus, contrast and network use.

## Disclaimer

True Name sorts your AI's review to help you decide what to fix first. It does not guarantee that your app is safe,
and it cannot show problems your AI did not find. You are responsible for the decisions and fixes you make.

<details>
<summary><b>Run it yourself</b> (Node.js 22 or later)</summary>


```bash
npm install
npm test            # unit and property-based tests
npm run dev         # demo page at http://localhost:5173/
npm run build       # builds the demo page to dist/demo
npm run cli -- samples/review.json samples/answers.json   # the CLI
```

The demo is published to GitHub Pages by the "Publish demo page" workflow (run it by hand from the Actions tab).

</details>

<details>
<summary><b>Project layout</b></summary>

```
src/engine/   the pure urgency engine (no Node.js APIs, no DOM)
src/input/    reading reviews, answers and app folders
src/display/  texts, yokai art and card content
src/demo/     the browser page
src/cli/      the command-line tool
samples/      the Moonlight Bakery example, plus a 127-comment review used by the CLI and tests
docs/en/texts.md   every English text on screen
docs/images/  the banner, screenshots, GIF and yokai pictures in this README
public/       the tab icon and the link preview image
```

</details>

## Credits

- Fonts: [Shojumaru](https://fonts.google.com/specimen/Shojumaru) and [Yuji Boku](https://fonts.google.com/specimen/Yuji+Boku),
  both under the SIL Open Font License 1.1, self-hosted through Fontsource.
- All yokai art is original, drawn in code for this project (the banner and the yokai pictures in this README come from the same code).
- The example app, Moonlight Bakery, is fictional. Its reviews were written by an AI for this project.
- The tab icon is the 祓 character from Yuji Boku, turned into a shape.
- No pre-existing code was used. The project was started from an empty folder on November 24, 2026, during Kiroween 2026,
  using only standard tools and libraries (TypeScript, Vite, Vitest, fast-check, Fontsource).

## License

MIT. See [LICENSE](LICENSE).
