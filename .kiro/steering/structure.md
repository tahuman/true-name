---
inclusion: always
---

# Structure

## Current layout
```
docs/ja/design.md   Design decisions and rules (Japanese)
docs/en/texts.md    User-facing English texts (source of truth)
src/engine/         Filtering engine (spec 2), pure, imports only from src/engine/:
                      types.ts  shared data types and allowed values, including urgency levels 1 to 3
                      rules.ts  rule tables (severity → starting level, question → categories, category limits)
                      assess.ts assessComments (level per comment), explainComments (level plus reasons)
                                and groupByUrgency (groups per level)
                      explain.test.ts property tests for explainComments
                      purity.test.ts checks engine files for outside imports and impure globals
src/input/          Pure checkers for the review file and the answers file, problem types, plain-language messages,
                    and the folder scanner (spec 6):
                      folder-rules.ts  finding rules as data (skipped names, extensions, rule files, evidence rows)
                      folder-scan.ts   which folder files are read, rule files, evidence and answers per question
                      folder-*.test.ts property tests, rule examples and purity checks
src/cli/            CLI: reads files from disk (load-inputs.ts), result text per level (results.ts)
                    and the entry point (main.ts, run with `npm run cli`)
src/display/        Pure display code, no DOM, shared by the CLI and the demo page, with tests:
                      urgency.ts     urgency labels and meanings
                      yokai.ts       category → yokai name, Japanese name and description; yokai order
                      requests.ts    request frame, fix lines and the request builder
                      page-texts.ts  texts of the demo page
                      cards.ts       card groups, summary, hook and group headings
                      paste.ts       check of a pasted review
                      why.ts         why texts and short reasons (why a comment has its level)
                      rows.ts        order of the Leave it be rows
                      copy-all.ts    text for copying all Banish now requests
                      recheck.ts     comparison for check again
                      yokai-art.ts   yokai drawings as SVG text
                      japanese.ts    marks Japanese runs in a text
                      folder.ts      review request with project rules, folder result and hints
                      awake.ts       awake and asleep yokai from the answers, with their answer and asleep lines,
                                     and the split for display (Yes yokai as entries, Not sure yokai in one line)
                      awake.test.ts  examples and property tests for awake.ts
src/demo/           Browser page code (spec 3):
                      samples.ts     loads the bakery example in samples/ (review, after-fix review, answers
                                     and folder evidence)
                      page-state.ts  pure page state: the empty state at load, the example button, the two paste
                                     boxes (Show my yokai and check again) and folder reads; shown review, what check
                                     again compares it with, the last paste (memory only), which parts are shown,
                                     and the chosen answers (unanswered counts as Not sure)
                      copy.ts        copy to clipboard
                      render.ts      draws the three moods, the nine yokai, the awake yokai, the answers part,
                                     the count row, cards, rows, check again and problem messages
                      drawing.ts     turns yokai drawings into elements (the only DOMParser use)
                      folder.ts      lists a chosen or dropped folder and reads only the files the scanner may read
                      how.ts         wires the How it works dialog (open, close, click outside, focus back)
                      how.test.ts    open, close and focus checks for how.ts with fake elements
                      motion.ts      motion effects and the reduced motion check
                      main.ts        page entry point
                      style.css      page style
                      washi.svg      paper grain, used by style.css
                      vite-env.d.ts  Vite client types
                      layout.test.ts order of the page parts, headings and live regions in index.html
                      head.test.ts   icon and og tags in index.html, and no outside loads in public/favicon.svg
                      tests: samples, page state, folder reading, privacy, contrast, layout and motion (*.test.ts)
src/test-support/   Shared test helpers (num-runs.ts reads PBT_NUM_RUNS)
samples/            Sample review and answer files:
                      bakery-review-1.json  example review (Moonlight Bakery), shown by the demo page
                      bakery-review-2.json  after-fix example review, used by the re-check
                      bakery-answers.json   example answers
                      bakery-evidence.json  example folder evidence per question (no hint text)
                      review.json (127 comments), answers.json and answers-all-no.json stay for the CLI and tests
public/             favicon.svg and og-image.png, copied as they are into dist/demo by the build
index.html          Demo page (Vite entry)
vite.config.ts      Vite settings (build output in dist/demo)
.github/workflows/  deploy-demo.yml publishes the demo page to GitHub Pages (manual start)
tsconfig.json       Compiles src/ to dist/ with strict mode
package.json        Scripts and dev dependencies; the font packages @fontsource/shojumaru and
                    @fontsource/yuji-boku are bundled with the page (no fonts from other sites)
.kiro/steering/     These steering files
.kiro/specs/        Specs (input-and-questions, filtering-engine, demo-page, demo-redesign, own-recheck, folder-review,
                    new-flow)
```
- Tests sit next to the code they test, as `*.test.ts` under `src/`.
- Dependency direction: `demo → display → engine`, `display → input`, `demo → input`,
  `cli → display`, `cli → input`, `cli → engine`,
  `input → engine` (types only).
  `display/` and `demo/` never import from `cli/`. `engine/` imports nothing outside `src/engine/`.
- Urgency level labels (Banish now / Banish soon / Leave it be) live on the display side in `src/display/urgency.ts`, not in the engine. `src/cli/results.ts` re-exports them.
- `node_modules/` and `dist/` are generated and git-ignored.
- Update this layout whenever a spec adds folders or files.

## Specs
Three specs, built in this order:
1. Input loading and questions
2. Filtering engine (with property-based tests; build this one most carefully)
3. Yokai demo page

Spec folder names follow the naming rule in tech.md (no tool name).

## Boundaries
- The filtering engine lives in its own folder under `src/` so both the CLI and the demo page can import it.
- The engine never imports from CLI or demo page code.
- The category-to-yokai mapping and the text templates belong to the display side, not the engine.
- Decide exact file and folder names in each spec's design, keeping these boundaries.
- Do not add sample code or sample tests.
