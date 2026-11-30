# Design: Check again with your own reviews

## Overview
Three small changes to the demo page, with no change to the engine, the input checks or the CLI:

- A. A pure page-state module in `src/demo/` decides, for each user action, what is shown, what it is compared with,
  and which paste to remember. `main.ts` keeps one value of that state and draws from it.
  The comparison itself stays `compareBanishNow` from `src/display/recheck.ts`.
- B. `describeHook` (new) and `describeSummary` (changed) in `src/display/cards.ts` pick the right text for 0, 1 and
  more comments at Banish now. The hook is drawn on every redraw, next to the counter.
- C. The vulnerability row of `FIX_BY_CATEGORY` gets the user's new text.

### What the page does today
Spec 4 keeps one value, `earlier`, and on a paste sets it to the shown review if the shown review is a paste.
With `review-1.json` then `review-2.json` and nothing in between, the panel already shows (checked with Playwright
before this spec: "3 of 4 banished. 1 still need banishing." with the sample answers). The comparison is lost when
anything else is shown in between, for example the sample re-check, because the earlier paste is not kept anywhere
else. A reload also loses it; that stays so on purpose (paste-next-hint says "To start over, reload the page.").
This spec keeps the last paste separately, so only "Back to the sample" and a reload forget it.

## Architecture
```
src/demo/main.ts ──> src/demo/page-state.ts ──> src/display/page-texts.ts (source notes)
      │                                    └──> src/engine/types.ts (types only)
      ├──> src/display/cards.ts  (describeHook, describeSummary)
      ├──> src/display/recheck.ts (compareBanishNow, unchanged)
      └──> src/display/requests.ts via cards.ts (new vulnerability fix line)
```
- `src/demo/page-state.ts` (new) is pure: no DOM, no storage, no network, no time, no randomness.
  It keeps comment lists by identity and never copies or changes them.
- `src/engine/`, `src/input/` and the non-test files in `src/cli/` do not change. The CLI does not show request texts,
  hooks or summary lines, so its output does not change.
- The dependency directions of structure.md stay: `demo → display → engine`, `demo → engine` for types.

## Data Models

### Page state
```ts
/** Where the shown review comes from. */
export type Source = "sample" | "after-fix" | "pasted";

export interface PageState {
  readonly source: Source;
  /** The shown review. */
  readonly comments: readonly ReviewComment[];
  /** What the check again panel compares the shown review with; null hides the panel. */
  readonly earlier: readonly ReviewComment[] | null;
  /** The most recent paste; null when the page opens and after "Back to the sample". Memory only. */
  readonly lastPaste: readonly ReviewComment[] | null;
}
```

### State changes
| Action | source | comments | earlier | lastPaste |
|---|---|---|---|---|
| Page opens | sample | sample | null | null |
| Paste of `p` | pasted | `p` | lastPaste before the action | `p` |
| "Try a re-check with the sample" | after-fix | after-fix sample | sample | unchanged |
| "Back to the sample" | sample | sample | null | null |
| Paste with problems | unchanged | unchanged | unchanged | unchanged |

Spec 4's rule "a paste right after a sample is shown without a panel" still holds for a first paste (lastPaste is null).
It changes in one case on purpose: paste, then sample re-check, then paste now compares the two pastes (Requirement 1.7).

### Source note and hint
| State | Source note | Next-paste hint |
|---|---|---|
| source pasted, earlier null | pasted-note | shown |
| source pasted, earlier set | source-note-latest | shown |
| source sample or after-fix | sample-note | hidden |

### Texts
Added to or changed in docs/en/texts.md, word for word as the user gave them. No other text is added.

Section "Hook": the existing line stays (README, description and video). Below it, a note on the placeholders and a new table:

```markdown
On the demo page, the hook follows the review shown. Words in braces are filled in by the page:
- `{total}`: the number of review comments
- `{count}`: the number of review comments at Banish now

| Key | Text |
|---|---|
| hook-many | {total} review comments are a night parade of yokai. Only {count} of them need to be banished. |
| hook-one | {total} review comments are a night parade of yokai. Only 1 of them needs to be banished. |
| hook-none | {total} review comments are a night parade of yokai. None of them need to be banished now. |
```
hook-many is the existing hook with its two numbers turned into `{total}` and `{count}`; it is not new wording.
With 127 and 8 it gives the existing line exactly.

Section "Demo page", new rows (after summary, and after pasted-note):

| Key | Text |
|---|---|
| summary-one | With these answers: 1 of {total} review comments needs to be banished now. |
| source-note-latest | These cards come from your latest review. Check again compares it with the one you pasted before. |
| paste-next-hint | After your AI fixes these, ask it for a new review and paste it here. You will see which yokai are gone. To start over, reload the page. |

Section "Request templates (one per category)", the vulnerability row's `{fix}` becomes:

> Close this gap so that no stranger can misuse the app or reach data that is not theirs. If you see the same gap in other places, tell me where, but fix only this one.

Section "Demo page: check again" (added after this spec's first part, Requirement 8): a `{total}` placeholder
(the earlier total at Banish now, the same number as `{before}` in recheck-summary), two new rows after
recheck-summary, which stays, and one sentence on when they replace it:

| Key | Text |
|---|---|
| recheck-summary-one | {banished} of {total} banished. 1 still needs banishing. |
| recheck-summary-all | All {total} banished. No yokai left to banish now. |

`describeRecheckSummary` checks in this order: both totals 0 → recheck-none; shown total 0 → recheck-summary-all;
shown total 1 → recheck-summary-one; otherwise recheck-summary. When the shown total is 0, every yokai's count fell
to 0, so `banished` equals the earlier total and "All {total} banished" is exact.

Known limit, left as it is because it needs a new text: with exactly 1 review comment in total, the hook and summary
say "1 review comments". tasks.md Notes records it.

## Components and Interfaces

### `src/demo/page-state.ts` (new)
```ts
export function startState(sample: readonly ReviewComment[]): PageState;
export function afterPaste(state: PageState, pasted: readonly ReviewComment[]): PageState;
export function afterSampleRecheck(
  state: PageState, sample: readonly ReviewComment[], afterFix: readonly ReviewComment[],
): PageState;
export function afterBackToSample(state: PageState, sample: readonly ReviewComment[]): PageState;
/** pasted-note, source-note-latest or sample-note, as in the table above. */
export function sourceNoteText(state: PageState): string;
/** True exactly while the shown review is a paste. */
export function showsNextHint(state: PageState): boolean;
```
Each function returns a new frozen object and does not change its arguments.

### `src/display/cards.ts`
```ts
/** hook-none for 0, hook-one for 1, hook-many otherwise. */
export function describeHook(total: number, banishNow: number): string;
/** summary-one for 1, summary otherwise. */
export function describeSummary(total: number, banishNow: number): string;
```
Both use `fill` from `src/input/messages.ts` as today.

### `src/display/page-texts.ts`
- `HOOK` stays (the README line).
- `HOOK_TEXTS = { many, one, none }` (new), from the Hook table.
- `DEMO_TEXTS` gains `summaryOne`, `sourceNoteLatest` and `pasteNextHint`.

### `src/display/requests.ts`
- The `vulnerability` entry of `FIX_BY_CATEGORY` becomes the new text. Nothing else changes.

### `index.html`
- `<p id="paste-next-hint" hidden></p>` right after `.paste-actions` and before `#paste-problems`,
  so it sits under the paste box and its buttons ("paste it here").

### `src/demo/main.ts`
- `let state: PageState = startState(sample.comments)` replaces `shown` and `earlier`.
- `redraw` reads `state.comments`, `state.earlier` and `state.source`; it also sets `#hook` from `describeHook`,
  the source note from `sourceNoteText` and the hint's `hidden` from `showsNextHint`. The rest of `redraw` stays.
- Paste: on a good check, `state = afterPaste(state, comments)`; if `state.earlier !== null`, `redraw("comparison")`
  (focus to the panel), else `redraw("source")` and focus to the source note. A bad check changes nothing.
- Sample re-check: `state = afterSampleRecheck(...)`, `redraw("comparison")`.
- Back to the sample: `state = afterBackToSample(...)`, `redraw("source")`, focus to the source note.
- The `Source` and `Shown` types move from `main.ts` to `page-state.ts`.

### `src/demo/style.css`
- `#paste-next-hint`: muted colour and the paste-privacy spacing. `[hidden]` keeps it out of view.
  It uses only colours that already have contrast pairs on the page background.

## Error Handling
- A paste with problems: `checkPastedReview` returns problems; the page shows them and does not call `afterPaste`,
  so cards, panel, note, hint and last paste stay as they were (Requirement 1.8).
- An empty paste list (`[]`) is a good paste: the hook shows hook-none with 0, the panel compares as usual.
- `page-state.ts` has no failure cases: every action is allowed in every state.

## Correctness properties
1. **Last paste model** (1.1, 1.2, 1.3, 1.6, 1.7, 1.8): for any sequence of actions (paste of a random list,
   sample re-check, back to the sample) from `startState`, after each paste `earlier` is the list of the previous paste
   since the start or the last "back", by identity, or null if there is none; `lastPaste` is the list just pasted.
   After a re-check, `earlier` is the sample, `comments` is the after-fix sample and `lastPaste` is unchanged.
   After "back", `earlier` and `lastPaste` are null.
2. **No change to inputs** (1.10): the state functions do not change the state or lists given to them (frozen inputs),
   and every list in a result is one of the lists given, by identity.
3. **Note and hint** (2.1, 2.2, 2.3, 2.4): in every state reached in property 1, `sourceNoteText` and `showsNextHint`
   follow the table "Source note and hint".
4. **Hook cases** (3.2, 3.3, 3.4, 3.7): for all `0 ≤ count ≤ total`, `describeHook` equals the filled hook-none,
   hook-one or hook-many text by count, and contains no `{` or `}`.
5. **Hook for the sample** (3.5): `describeHook(127, 8) === HOOK`, and with the sample and its answers the page's
   numbers give that line.
6. **Summary cases** (4.1, 4.2): `describeSummary(total, 1)` is summary-one filled; for every other count it is summary filled.
7. **Vulnerability request** (5.2): for any vulnerability comment, `buildRequest` contains the new fix line and not the old one.
8. **Second paste compares** (1.1, 1.4, 7.1): for two example reviews, after two pastes `compareBanishNow(earlier, comments, answers)`
   gives the expected tiles, and after "back" there is nothing to compare.

9. **Check again summary** (8.1, 8.2, 8.3, 8.4, 8.5): for any comparison with something at Banish now in either review,
   the summary matches exactly one of recheck-summary-all, recheck-summary-one and recheck-summary, chosen by the shown total
   (0, 1, more); with both totals 0 it is recheck-none.

## Testing strategy
- `src/display/recheck.test.ts`: property 9 with real comparisons and with any counts; examples for 0, 1 and 2 left;
  the generated comparisons reach all three texts.
- `src/demo/page-state.test.ts` (new): properties 1, 2, 3 with fast-check and `pbtParams()`; property 8 as examples
  with two small reviews written in the test, and with the user's answers Q1 Yes, Q2 Yes, Q3 No, Q4 Yes, Q5 No, Q6 Not sure.
- `src/display/cards.test.ts`: properties 4 and 6; examples for 0, 1 and 2 or more; the existing summary property
  is narrowed to counts other than 1.
- `src/demo/samples.test.ts`: property 5.
- `src/display/requests.test.ts`: property 7 and one example written out in full.
- `src/display/texts.test.ts`: `HOOK_TEXTS` against the Hook table (every key has a constant), the new `DEMO_TEXTS`
  keys, and the changed vulnerability row (by the existing `FIX_BY_CATEGORY` check).
- `src/demo/privacy.test.ts`: unchanged; it lists `src/demo/` itself, so it scans `page-state.ts`.
- Final check (by hand, Playwright MCP, built page):
  1. `cmd /c "npm run build"`, then `cmd /c "npm run preview"` in the background.
  2. Read `C:\Users\youta\review-1.json` and `review-2.json` through a temporary local server outside the repository
     (127.0.0.1, only these two files), with Playwright's own request API, so the page itself makes no extra requests.
  3. Open http://localhost:4173/, set Q1 Yes, Q2 Yes, Q3 No, Q4 Yes, Q5 No, Q6 Not sure.
  4. Paste review-1, press "Show my yokai": panel hidden, pasted-note, hint shown, hook with review-1's numbers.
  5. Paste review-2, press "Show my yokai": panel shown and focused, source-note-latest, hook with review-2's numbers.
  6. Screenshot of the check again panel, saved outside the repository.
  7. Press "Back to the sample": panel hidden, hint hidden, hook back to the sample's numbers.
  8. Stop the preview server and the temporary server.
