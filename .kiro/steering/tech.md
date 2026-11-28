---
inclusion: always
---

# Tech

## Stack
- TypeScript everywhere. ES modules (`"type": "module"`), `strict` enabled.
- Processing runs as a Node.js CLI. Use `tsx` to run TypeScript directly.
- Tests: vitest, plus fast-check for property-based tests.
- Demo: a static page built with Vite + TypeScript, published on GitHub Pages.
- No UI frameworks: no React, Vue, Next.js or similar.
- No database and no server. No LLM calls inside the tool.

## Shared engine
- The CLI and the demo page use the same filtering engine code.
- Keep the engine pure so it runs in both Node.js and the browser:
  no Node.js APIs (fs, path, process), no DOM, no randomness, no current time.

## Commands
- `npm test` runs `vitest run --passWithNoTests` (passes with zero tests).
- `cmd /c "npm run dev"` starts the development server at http://localhost:5173/. It does not exit.
- `cmd /c "npm run build"` runs the type check, then builds the demo page to `dist/demo`.
- `cmd /c "npm run preview"` serves the built page at http://localhost:4173/. It does not exit.
- Run `dev` and `preview` in the background and stop them after checking.
- On this machine PowerShell blocks `npm.ps1`. Run npm through cmd, e.g. `cmd /c "npm test"`.
- Hook commands use the same cmd /c form. After creating a hook, trigger it once and check that it works.
- The save hook runs tests, but its output is not shown to agents. After changing code, always run the tests yourself and check the result.
- esbuild install scripts are approved in `allowScripts` in package.json.

## Language
- Write all specs, docs and code comments in English.
- The only Japanese file is docs/ja/design.md (the design memo).
- Talk with the user in Japanese.

## Naming
- Never use the tool name (True Name, true-name, trueName, TrueName, true_name) in code:
  function names, file names, variable names, type names or folder names.
- The name may appear only in package.json, the README, screen headings and descriptions.
  This keeps the name easy to change later.

## Security
- The repository is private during development and becomes public before submission.
- Never commit API keys, secrets or work-related information.
  Before making the repository public, check the whole commit history.
- GitHub Pages on the free plan needs a public repository. While private, check the demo locally.

## Agent workflow
- Use sub-agents only when the user explicitly tells you to, and run them in parallel only then.
- Do not edit files in docs/ unless the user asks.
