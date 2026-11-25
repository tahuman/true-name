---
inclusion: always
---

# Structure

## Current layout
```
docs/ja/design.md   Design decisions and rules (Japanese)
docs/en/texts.md    User-facing English texts (source of truth)
src/                TypeScript source (empty for now)
tsconfig.json       Compiles src/ to dist/ with strict mode
package.json        Scripts and dev dependencies
.kiro/steering/     These steering files
```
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
