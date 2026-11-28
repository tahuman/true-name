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
                      assess.ts assessComments (level per comment) and groupByUrgency (groups per level)
                      purity.test.ts checks engine files for outside imports and impure globals
src/input/          Pure checkers for the review file and the answers file, problem types, plain-language messages
src/cli/            CLI: reads files from disk (load-inputs.ts), result text per level (results.ts)
                    and the entry point (main.ts, run with `npm run cli`)
src/display/        Pure display code, no DOM, shared by the CLI and the demo page, with tests:
                      urgency.ts     urgency labels and meanings
                      yokai.ts       category → yokai name and description
                      requests.ts    request frame, fix lines and the request builder
                      page-texts.ts  texts of the demo page
                      cards.ts       card groups, summary and group headings
                      paste.ts       check of a pasted review
src/demo/           Browser page code (spec 3):
                      samples.ts     loads the files in samples/
                      copy.ts        copy to clipboard
                      render.ts      draws questions, groups, cards and problem messages
                      main.ts        page entry point
                      style.css      page style
                      vite-env.d.ts  Vite client types
                      tests: samples, privacy and contrast (*.test.ts)
src/test-support/   Shared test helpers (num-runs.ts reads PBT_NUM_RUNS)
samples/            Sample review and answer files (used by the CLI and the demo page)
index.html          Demo page (Vite entry)
vite.config.ts      Vite settings (build output in dist/demo)
.github/workflows/  deploy-demo.yml publishes the demo page to GitHub Pages (manual start)
tsconfig.json       Compiles src/ to dist/ with strict mode
package.json        Scripts and dev dependencies
.kiro/steering/     These steering files
.kiro/specs/        Specs (input-and-questions, filtering-engine, demo-page)
```
- Tests sit next to the code they test, as `*.test.ts` under `src/`.
- Dependency direction: `demo → display → engine`, `display → input`, `demo → input`,
  `cli → display`, `cli → input`, `cli → engine`.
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
