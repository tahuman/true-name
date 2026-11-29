# Design: Demo page redesign

## Overview
The page keeps spec 3's base: a static Vite + TypeScript page that bundles the sample files, checks them with
spec 1's checkers, runs spec 2's engine in the browser and redraws on every answer change. This spec adds:

- **An explanation from the engine** (`explainComments`): the level, the raising questions and whether the
  category's limit decided the level. The display code turns it into a why text.
- **Handing over**: a copy-all button for Banish now, shorter request views, and rows for Banish soon and
  Leave it be that still carry the request text.
- **Checking again**: a comparison by yokai at Banish now, between the earlier review and the shown review,
  plus a sample re-check with `samples/review-after.json`.
- **The look**: lantern row, yokai colours, brush fonts bundled with the page, original yokai drawings,
  decorations and motion that all stop under reduced motion.

Everything new that shows text goes through `src/display/` (pure, tested in Node). `src/demo/` only builds
elements, handles events and runs motion. Nothing in `src/input/` or `src/cli/` changes.

**All new texts are approved and in docs/en/texts.md** (see "New texts"). texts.md is the source of truth;
wording changes go there first, not into this design.

## Architecture

### File layout
```
package.json                     (changed) dev dependencies @fontsource/shojumaru, @fontsource/yuji-boku
index.html                       (changed) new page skeleton (hero, steps, sections, check again panel,
                                           inline cobweb and bat SVGs)
samples/review-after.json        (exists)  after-fix sample, 121 comments (already in the repository; checked by tests)
src/engine/assess.ts             (changed) ExplainedComment, explainComments; assessComments built on it
src/engine/explain.test.ts       (new)     property tests for explainComments
src/display/why.ts               (new)     short reasons, why texts, joinReasons, describeWhy
src/display/why.test.ts          (new)
src/display/copy-all.ts          (new)     buildCopyAllText, describeCopyAllButton, describeCopyAllCopied
src/display/copy-all.test.ts     (new)
src/display/recheck.ts           (new)     compareBanishNow, describeTileCount, describeRecheckSummary
src/display/recheck.test.ts      (new)
src/display/rows.ts              (new)     orderLeaveItBe (AI-rated-high first)
src/display/rows.test.ts         (new)
src/display/yokai-art.ts         (new)     drawYokai(category, level, idPrefix): SVG text (ported from docs/mock/yokai-art.js)
src/display/yokai-art.test.ts    (new)
src/display/yokai.ts             (changed) Japanese name per yokai; YOKAI_ORDER (lantern order)
src/display/urgency.ts           (changed) new meaning of Banish now
src/display/japanese.ts          (new)     markJapanese: splits a text into Japanese and other parts
src/display/japanese.test.ts     (new)
src/cli/results.test.ts          (changed) expects the new meaning of Banish now
src/display/page-texts.ts        (changed) STORY, new demo page texts, decoration texts, ABOUT_TEXTS
src/display/cards.ts             (changed) Card gains japaneseName and why; buildCardGroups uses explainComments
src/display/texts.test.ts        (changed) new keys, Yokai table columns, colours against style.css
src/demo/samples.ts              (changed) also bundles and checks samples/review-after.json
src/demo/samples.test.ts         (changed) after-fix sample checks and the 6-of-8 comparison
src/demo/drawing.ts              (new)     createDrawing: the only place that uses DOMParser
src/demo/motion.ts               (new)     eye tracking, first-sight darkening, arrival effect, reduced-motion check
src/demo/render.ts               (changed) hero counter, lanterns, chips, cards, rows, tiles, copy-all
src/demo/main.ts                 (changed) state for the earlier review, re-check, copy-all, font imports
src/demo/style.css               (changed) new look, colours, fonts, keyframes
src/demo/washi.svg               (new)     paper grain, referenced from style.css with a relative url()
src/demo/privacy.test.ts         (changed) style.css rule; DOMParser only in drawing.ts
src/demo/contrast.test.ts        (changed) new colour list and pairs
docs/en/texts.md                 (changed, done) new Yokai columns and sections
.kiro/steering/structure.md      (changed) new files
```

### Dependency direction
Unchanged from spec 3: `demo → display → engine`, `display → input`, `demo → input`. `engine` imports nothing
outside `src/engine/`. `yokai-art.ts` imports only engine types and `MOST_URGENT_ALLOWED` from `src/engine/rules.ts`.

### Where the real page differs from the mock, and why
| Mock | This design | Reason |
|---|---|---|
| Banish soon and Leave it be rows show only yokai, title and reason | Each row is a `<details>`; opening it shows "What happens?", the request and the copy button | product.md: every comment shown must include a request ready to copy |
| Drawing id prefix from a global counter (`uid++`) | `drawYokai` takes the prefix; the page passes a new one per drawing | The same yokai at the same level appears many times. Ids made only from category and level would repeat on the page, which is invalid HTML and breaks gradients when the first copy sits in a closed `<details>`. A caller-given prefix keeps the function deterministic |
| `innerHTML` for drawings | `DOMParser` in `src/demo/drawing.ts` only | spec 3 forbids `innerHTML`; one module is easy to check |
| Paper grain as an SVG data URL in CSS | Separate file `src/demo/washi.svg`, `url("./washi.svg")` | A data URL SVG needs `xmlns="http://www.w3.org/2000/svg"`, which the new `http:` and `//` rule for style.css would reject. Vite inlines the small file at build, so it costs no request |
| Darkening has two dark pulses; card picture background flickers (`flick`) | One dark pulse; picture background glows slowly; bolt flicker period 1.2 s | No flashing more than once a second (Requirement 12.6) |
| Comparison counted once, with the answers at that moment | Recounted with the current answers on every redraw | The panel and the cards never disagree |
| "banished" = earlier total − shown total | Sum over yokai of max(0, before − after) | A NEW yokai does not hide one that was banished |
| Any paste is compared with whatever was shown | A paste is compared only with an earlier paste; the sample re-check always compares the sample with the after-fix sample | Comparing the user's app with the imaginary app means nothing (decision 1) |
| Copy-all button whenever Banish now has cards | Only with 2 or more cards at Banish now | A single card has its own copy button; no singular texts needed (decision 2) |
| A yokai with more than before gets STILL HERE | STRONGER | decision 4 |
| Leave it be sorted inside the render code by text checks | `orderLeaveItBe` in display code; `buildCardGroups` keeps input order | spec 3's property "cards follow the engine, in order" keeps passing |
| Row text rewritten ("Safe to leave: " + text without "but ") | "AI: HIGH" mark and the why text as approved; "Safe to leave" is not used | Texts word for word (decision 3) |
| "BANISH NOW" written as a new text | The urgency label "Banish now", shown in capitals with CSS | No new text needed |
| Summary line removed; counter has `aria-live` | Counter is shown; the summary line from spec 3 stays under it as the announced text | The summary says "with these answers", which the bare numbers do not |
| Paste box placeholder `[ { "id": "R-001", ... } ]`, footer "Mock only…" | Not used | Not in texts.md and not needed |
| Name and title joined with " — " | Name and title in separate elements | No punctuation text to approve |

## Data Models

### Engine (`src/engine/assess.ts`)
```ts
/** A comment with its level and the reasons behind it. `comment` is the same object that was passed in. */
export interface ExplainedComment extends AssessedComment {
  readonly raisedBy: readonly QuestionId[];  // raising questions, Q1..Q6 order, no repeats
  readonly capped: boolean;                  // the category's limit decided the level
}
export function explainComments(
  comments: readonly ReviewComment[],
  answers: Answers,
): readonly ExplainedComment[];
```
`assessComments` becomes `explainComments(...).map(({ comment, urgency }) => ({ comment, urgency }))`, so both
share one rule path and `assessComments` still returns objects with exactly `comment` and `urgency`.

### Display
```ts
// why.ts
export const SHORT_REASONS: Readonly<Record<QuestionId, string>>;
export type WhyCase =
  | "harmless-high" | "harmless" | "capped" | "raised" | "high" | "moved-up" | "as-rated";
export interface Why { readonly case: WhyCase; readonly text: string }

// yokai.ts (YokaiRow gains a field)
export interface YokaiRow { readonly name: string; readonly japaneseName: string; readonly whatHappens: string }
export const YOKAI_ORDER: readonly Category[];   // lantern order, a permutation of CATEGORIES

// cards.ts (Card gains two fields; the others are unchanged)
export interface Card {
  /* ...spec 3 fields... */
  readonly japaneseName: string;
  readonly why: Why;
}

// japanese.ts
export interface TextPart { readonly text: string; readonly japanese: boolean }

// recheck.ts
export type Stamp = "banished" | "weaker" | "stronger" | "still-here" | "new";
export interface Tile {
  readonly category: Category;
  readonly before: number;   // at Banish now in the earlier review
  readonly after: number;    // at Banish now in the shown review
  readonly stamp: Stamp;
}
export interface Comparison {
  readonly tiles: readonly Tile[];   // YOKAI_ORDER, only categories with before > 0 or after > 0
  readonly beforeTotal: number;
  readonly afterTotal: number;
  readonly banished: number;         // sum of max(0, before - after)
}
```
Yokai colours are not in TypeScript. They live in `style.css` as `--color-yokai-<category>` and in the new
Colour column of the Yokai table in texts.md; the text test checks that both agree. The page sets the class
`yokai-<category>` (category values are a fixed list, safe as class names), and CSS maps it to `--c`.

### Page state (`src/demo/main.ts`)
```ts
type Source = "sample" | "after-fix" | "pasted";
interface Shown { readonly source: Source; readonly comments: readonly ReviewComment[] }
let shown: Shown;                                  // starts as the sample
let earlier: readonly ReviewComment[] | null;      // the review to compare against, or null (panel hidden)
let answers: Answers;
let lastBanishNow: ReadonlySet<ReviewComment>;     // for the arrival effect, by object identity
```
| Event | `shown` | `earlier` |
|---|---|---|
| Page opens | sample | null |
| Paste loads, `shown.source` is `"pasted"` | pasted | previous `shown.comments` |
| Paste loads, `shown.source` is not `"pasted"` | pasted | null |
| Paste has problems or is empty | unchanged | unchanged |
| Re-check with the sample | after-fix | the sample |
| Back to the sample | sample | null |
| Answer changes | unchanged | unchanged (panel recounted) |

Nothing here is stored; reloading drops it all.

## Components and Interfaces

### `explainComments(comments, answers)` (engine)
1. `raising = QUESTION_IDS.filter(q => ANSWERS_THAT_RAISE.includes(answers[q]))`.
2. For each comment, in order:
   - `raisedBy = raising.filter(q => RAISED_BY_QUESTION[q].includes(comment.category))`
   - `start = STARTING_URGENCY[comment.severity]`; `moved = raisedBy.length > 0 ? moveUp(start) : start`
   - `limit = MOST_URGENT_ALLOWED[comment.category]`; `capped = moved < limit`; `urgency = lessUrgent(moved, limit)`
Pure: no time, no randomness, no changes to inputs.

### Why texts (`src/display/why.ts`)
`describeWhy(explained: ExplainedComment): Why` checks these cases in order and takes the first that matches:

| # | Case | When | Text key |
|---|---|---|---|
| 1 | harmless-high | category `harmless` and severity `high` | why-harmless-high |
| 2 | harmless | category `harmless` | why-harmless |
| 3 | capped | `capped` | why-capped |
| 4 | raised | level 1 and `raisedBy` not empty | why-raised |
| 5 | high | level 1 | why-high |
| 6 | moved-up | `raisedBy` not empty | why-moved-up |
| 7 | as-rated | otherwise | why-as-rated |

- `{reasons}` = `joinReasons(raisedBy.map(q => SHORT_REASONS[q]))`: one item as is; two or more as
  the first ones joined with ", ", then " and ", then the last.
- `{severity}` = `comment.severity` (always `high`, `medium` or `low` after spec 1's checks; in practice `medium` or `low` here).
- Placeholders are filled with spec 1's `fill`, in one pass.
- Banish now cards can only get cases 4 and 5. They show the box heading "Why now?" (why-heading) and the text.
- Rows get cases 1, 2, 3, 6 and 7 and show only the text.

With the sample answers, the 8 Banish now cards get case 4; the 3 harmless comments rated high get case 1
(in Leave it be, first, with "AI: HIGH"); the 3 capped comments (2 unclear-naming, 1 outdated-code) get case 3 in Banish soon.

### Copy-all (`src/display/copy-all.ts`)
```ts
export function buildCopyAllText(requests: readonly string[]): string;
```
For `n = requests.length ≥ 1`:
```
{copy-all-intro with count = n}

--- 1 of n ---
{request 1}

--- 2 of n ---
{request 2}
```
That is `intro + "\n\n" + blocks.join("\n\n")`, with `block = separator(i) + "\n" + request`.
For an empty list it returns `""`. The page shows the button only when Banish now has 2 or more cards, but the
function itself works for any length. The requests are taken from the Banish now cards in card order, so they
equal what each card's copy button copies.

### Rows order (`src/display/rows.ts`)
`orderLeaveItBe(cards)`: the cards whose comment has severity `high` first, then the rest; both parts keep input
order. Used only for the Leave it be group. Banish soon keeps input order.

### Comparison (`src/display/recheck.ts`)
```ts
export function compareBanishNow(
  earlier: readonly ReviewComment[], shown: readonly ReviewComment[], answers: Answers,
): Comparison;
```
Counts comments at level 1 per category in each list with `assessComments`, then for each category in
`YOKAI_ORDER` with `before > 0 || after > 0` makes a tile:
`after === 0` → banished; `before === 0` → new; `after < before` → weaker; `after > before` → stronger;
otherwise (equal) → still-here.
`describeTileCount(tile)` fills recheck-count; `describeRecheckSummary(c)` returns recheck-none when
`beforeTotal === 0 && afterTotal === 0`, and otherwise fills recheck-summary with `banished`,
`before = beforeTotal`, `left = afterTotal`. `describeStamp(stamp)` returns the stamp text.

Sample check (sample answers): before {Mokumokuren 2, Nurarihyon 2, Amanojaku 1, Rokurokubi 1, Gaki 1, Nurikabe 1} = 8,
after {Nurarihyon 1, Nurikabe 1} = 2, so 6 of 8 banished and 2 left. Verified with the current engine on the files in `samples/`.

### Yokai drawings (`src/display/yokai-art.ts`)
```ts
export function drawYokai(category: Category, level: Urgency, idPrefix: string): string;
```
- Ported from `docs/mock/yokai-art.js` into typed TypeScript: same shapes, same classes (`yk-body`, `yk-eye`,
  `yk-brow`, `yk-mouth`, `yk-tongue`, `yk-arm-l`, `yk-arm-r`, `yk-claw`, `yk-bolt`, `yk-crack`, `wisp`, `pu`).
- `uid++` is removed; every id is `idPrefix + name`. `idPrefix` must match `/^[a-z][a-z0-9-]*$/`;
  anything else throws an `Error` (a developer error, covered by a test).
- `level` more urgent than `MOST_URGENT_ALLOWED[category]` is drawn at that limit. The mock's own `MOST_URGENT`
  table is dropped; the engine's table is the one source.
- The root is `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">`.
  The namespace string is an identifier, not a request.
- No review text goes in: the inputs are a category, a level and the prefix.

### Japanese runs in the about texts (`src/display/japanese.ts`)
```ts
export function markJapanese(text: string): readonly TextPart[];
```
Splits `text` into the longest runs of characters whose Script is Han, Hiragana or Katakana, or the long-vowel mark
"ー" (`[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\u30FC]`, `u` flag), and the parts between them. Script, not
Script_Extensions: the extensions also count shared marks such as the middle dot "·" in the gloss; spaces between two Japanese runs (as in "壱 弐 参 肆") belong to the Japanese part, so the
four numbers form one run. Empty parts are dropped. Pure. The page writes each part with `textContent`; Japanese parts go in
`<span lang="ja" class="jp">` (Yuji Boku), the others as text nodes. Romanised words such as "kyū" are not Japanese script
and stay English.

### Turning drawings into elements (`src/demo/drawing.ts`)
```ts
export function createDrawing(category: Category, level: Urgency): SVGSVGElement | null;
```
Keeps a counter for prefixes (`d1-`, `d2-`, ...). Parses `drawYokai(...)` with
`new DOMParser().parseFromString(markup, "image/svg+xml")`; returns `null` if the document has a `parsererror`
or its root is not an `svg` element in the SVG namespace; otherwise returns `document.importNode(root, true)`.
`null` means the page simply shows no picture (drawings are decorations). The tests make sure this does not happen.

Places: Banish now card picture band (170 px, level 1, red fog background); row thumbnail (56 px, comment's level);
tile picture (64 px, level 3 if BANISHED, else level 1).

### Page structure (`index.html` and `render.ts`)
```
<body>
  <header class="hero">
    cobweb SVG, bat SVG (aria-hidden, inline, no url())
    title row: <span aria-hidden> 真名 (vertical) with <small> title-kanji-gloss below it
               <h1>True Name</h1>  <span aria-hidden> 祓 seal
    <p> tagline   <p> story
    counter (aria-hidden): {total} "review comments" → {now} "to banish now"
    <p id="summary" aria-live="polite"> summary line (spec 3)
    <p> hook
    lantern row (aria-hidden): 9 lanterns in YOKAI_ORDER; <p> lanterns caption
    <ol class="steps"> 4 × <li> <span aria-hidden> 壱..肆 <b> title </b> line
  </header>
  <main>
    <section questions>  step label (aria-hidden) <h2> questions heading <p> questions note
      6 × <fieldset><legend> question
            segmented control: 3 × <label><input type="radio"> answer</label>
            wakes-up: "Wakes up:" + chips (Japanese name aria-hidden + English name)
    <section results>  step label
      <ul> three counters (label + number)
      source note + back-to-sample button (spec 3)
      <section group-1> <h2> "Banish now (n)"  <p> meaning
        copy-all button, <p role="status">, fallback <pre hidden>
        cards
      <details group-2> <summary><h2> heading</h2> meaning</summary> <ul> rows
      <details group-3> same, ordered by orderLeaveItBe
    <section your app>  step label  <h2> how-to heading
      review request (spec 3) + copy button
      paste label, privacy note, paste box, show button, re-check button, problems (spec 3)
      <section id="recheck" tabindex="-1" hidden> step label <h3> Check again
        <p> summary  <ul> tiles  <p> note
  </main>
  <footer>
    <section aria-labelledby="about-heading">   not aria-hidden: screen readers read it
      <h2 id="about-heading"> about-japanese-heading
      <ul> 5 × <li> about text, Japanese runs in <span lang="ja"> (markJapanese)
    </section>
  </footer>
  <div class="scare" aria-hidden="true"></div>
</body>
```
The about section uses `--color-text` and `--color-muted` on `--color-bg`, which the contrast test already covers.
Banish now card:
```
<article class="card yokai-<category>">
  picture band (aria-hidden): drawing level 1
  <span aria-hidden> Japanese name   <h3> yokai name   <span class="badge"> Banish now
  <span aria-hidden class="talisman"> 急急如律令      (watermark: CSS from data-kanji, aria-hidden by nature)
  <p class="card-title"> comment title
  <div class="why"><strong> Why now? </strong> why text</div>
  <h4> What happens?  <p> text
  <h4> What to do     <pre class="request short" id="r<n>"> request
  <button aria-expanded="false" aria-controls="r<n>"> Show the full request
  <button> Copy request   <p role="status">
</article>
```
Ids for `aria-controls` come from a page counter, never from comment ids (spec 3 rule).

Row:
```
<li class="yokai-<category>"><details>
  <summary> thumbnail (aria-hidden) <span aria-hidden> Japanese name <span> yokai name
            <span> title <span> [AI: HIGH] why text </summary>
  <h4> What happens? <p>  <h4> What to do <pre> request (full)  <button> Copy request <p role="status">
</details></li>
```
Tile: `<li class="yokai-<category>">` picture, Japanese name (aria-hidden), name, count text, stamp
(`<span aria-hidden>祓</span> BANISHED` for banished; plain text for the others).

### Redraw (`main.ts`)
`redraw(cause: "answers" | "source")`:
1. `groups = buildCardGroups(shown.comments, answers)`.
2. Counter, summary line, three counters, group headings, lantern row (lit when a category has level-1 cards; badge = count).
3. Banish now cards; when `cause === "answers"`, cards whose comment is not in `lastBanishNow` get the class `arrive`
   (skipped under reduced motion). Then `lastBanishNow` = the new set.
4. Copy-all: hidden when Banish now has fewer than 2 cards; label from `describeCopyAllButton(n)`; the click handler reads the
   current cards, so it always copies the current text. Clears its status and fallback on redraw.
5. Rows for groups 2 and 3 (`<details>` elements of the groups are never replaced, so they stay open or closed).
6. Chips: each fieldset gets the class `awake` when its answer is raising.
7. Check again panel: hidden when `earlier === null`; otherwise filled from `compareBanishNow(earlier, shown.comments, answers)`.
When the panel is newly shown (paste or re-check), focus moves to it and its stamps get the `slam` class once.
Otherwise the focus rules of spec 3 stay (source note after switching, problems after a bad paste).

Redrawing makes about 127 drawings. If the by-hand check finds a redraw slower than about 100 ms, the fallback
is to build rows of a closed group only when it is opened (`toggle` event). Not built unless needed.

### Motion (`src/demo/motion.ts` and `style.css`)
- `reducedMotion()` reads `matchMedia("(prefers-reduced-motion: reduce)").matches` each time it is asked,
  so changing the setting while the page is open takes effect at the next event.
- Eye tracking: one `pointermove` listener; one `requestAnimationFrame` per move at most; for each drawing in view,
  moves its `.pu` groups up to 3 px toward the pointer with `style.transform`. Off under reduced motion.
- First sight: an `IntersectionObserver` (threshold 0.15) on the Banish now card list, disconnected after the
  first hit. Adds `go` to `.scare` (one 0.9 s pulse: opacity 0 → 1 at 30 % → 0), then after 180 ms adds `burst`
  to the cards with 90 ms steps. Until then the cards are hidden with a class that reduced motion overrides.
  Not started under reduced motion.
- Keyframes copied from the mock: sway, blink, twitch, chatter, wag, flail, scratch, pulse, tremble, lunge,
  float, burst, arrive, slam, lantern flicker. Changed: `scare` (one pulse), card picture `flick` replaced by a
  4 s brightness glow between 1 and 0.85, `bolt` period 1.2 s. All animated SVG classes use `transform-box: fill-box`.
- `@media (prefers-reduced-motion: reduce)`: `animation: none !important; transition: none !important` on all
  elements and pseudo-elements, `.scare { display: none }`, hidden cards shown, `scroll-behavior: auto`.

### Look (`style.css`)
- Fonts: `main.ts` imports `@fontsource/shojumaru/400.css` and `@fontsource/yuji-boku/400.css`. Vite bundles the
  files; the Yuji Boku CSS splits the font by `unicode-range`, so the browser downloads only the pieces for the
  characters on the page. Font stacks: `--font-display: "Shojumaru", Georgia, serif`,
  `--font-jp: "Yuji Boku", "Yu Mincho", "Hiragino Mincho ProN", serif`, body stays system sans-serif.
  Checked: `@fontsource/shojumaru` 5.3.0 and `@fontsource/yuji-boku` 5.3.1, both OFL-1.1 (npm registry).
- Answer control: one segmented control, `grid-template-columns: repeat(3, 1fr)`, same height; the chosen part
  has `--color-text` with a 2 px underline (inset shadow), no large fill. Focus outline on the label via `:has(:focus-visible)`.
- Buttons: outlined in `--color-lantern`, filled on hover with `--color-button-text` text.
- Text always sits on solid colours from the table below, except the card body, whose top is the yokai colour mixed
  7 % into `--color-surface-2` (`--card-tint: 7%`); the contrast test computes that mix.
- Unlit lanterns: dim kanji (decoration); English name under each lantern in `--color-muted`.

Colours (`:root`, ratios by the WCAG formula, computed for this design):

| Property | Value | Text on it or use | Lowest ratio |
|---|---|---|---|
| `--color-bg` | `#06060c` | page | |
| `--color-surface` | `#101120` | panels, questions, groups | |
| `--color-surface-2` | `#141528` | cards, tiles | |
| `--color-why-bg` | `#1c1018` | "Why now?" box | |
| `--color-request-bg` | `#05050a` | request and review request boxes | |
| `--color-text` | `#eeeaf6` | main text | 12.88 (on the lightest card tint) |
| `--color-muted` | `#bdb8d6` | notes, meanings, lantern names | 7.98 (on the lightest card tint) |
| `--color-request-text` | `#d9d4ee` | request text | 14.14 on request-bg |
| `--color-now` | `#ff5d4d` | Banish now counter, why heading, talisman frame, BANISHED, STRONGER | 5.93 on surface-2 |
| `--color-soon` | `#f5b942` | Banish soon counter, STILL HERE / WEAKER | 10.19 on surface-2 |
| `--color-leave` | `#7fa89a` | Leave it be counter | 6.83 on surface-2 |
| `--color-mist` | `#9cc5b8` | AI: HIGH mark, NEW | 9.50 on surface-2 |
| `--color-lantern` | `#f2a65a` | button outline and text | 8.89 on surface-2 |
| `--color-button-text` | `#1a1022` | text on hovered buttons | 9.09 on lantern |
| `--color-paper` / `--color-paper-shade` | `#f3e6c4` / `#e6d3a4` | talisman | |
| `--color-paper-ink` | `#a3221a` | talisman text | 5.08 on paper-shade |
| `--color-badge-ink` | `#1a0505` | count badge on lit lanterns | 6.49 on now |
| `--color-focus` | `#ffd166` | focus outline (3:1 needed) | 12.47 on surface-2 |
| `--color-border` | `#6c6a9c` | control borders (3:1 needed) | 3.58 on surface-2 |
| `--color-yokai-secret-exposure` | `#ff6b6b` | Mokumokuren | 5.96 on its card tint |
| `--color-yokai-vulnerability` | `#c792ea` | Nurarihyon | 6.70 on its card tint |
| `--color-yokai-logic-bug` | `#ff9f43` | Amanojaku | 7.89 on its card tint |
| `--color-yokai-no-timeout` | `#4dd0e1` | Rokurokubi | 8.66 on its card tint |
| `--color-yokai-excessive-scraping` | `#a3e635` | Gaki | 10.40 on its card tint |
| `--color-yokai-performance` | `#b0a990` | Nurikabe | 6.89 on its card tint |
| `--color-yokai-outdated-code` | `#d4a373` | Tsukumogami | 7.15 on its card tint |
| `--color-yokai-unclear-naming` | `#e5e7eb` | Noppera-bō | 12.32 on its card tint |
| `--color-yokai-harmless` | `#f9a8d4` | Zashiki-warashi | 8.77 on its card tint |

`--color-moon` is removed (Banish soon now uses `--color-soon`). Thin decorative lines (`--color-line: #24253f`)
are not control borders and are not tested.

### Texts in docs/en/texts.md
- Yokai table: `| category | Yokai | Japanese name | Colour | What happens? |`.
- `## Story` was already in texts.md; the page now shows it (`STORY` in page-texts.ts).
- New sections, each a `| Key | Text |` table read by the text test with the same `section()` helper as spec 3:
  `## Demo page: top of the page`, `## Demo page: why texts` (with a `### Reasons` table `| Question | Reason |`),
  `## Demo page: handing over`, `## Demo page: check again`, and `## Decorations (Japanese)` (`| Key | Text | Where |`).
  They are separate sections so the spec 3 check "every key in the Demo page table has a DEMO_TEXTS entry" stays as it is.

### New texts
Approved by the user and added to docs/en/texts.md, which is the source of truth. The display code takes them
word for word. Constants in `src/display/page-texts.ts` (and `why.ts` for the why texts and reasons):

| texts.md section | Keys | Constant |
|---|---|---|
| Yokai (one per category) | Japanese name, Colour columns | `YOKAI[category].japaneseName`; colour only in `style.css` |
| Demo page: top of the page | counter-total-caption, counter-now-caption, lanterns-caption, step-1-title ... step-4-line, step-label, step-label-two, wakes-up | `TOP_TEXTS` |
| Demo page: why texts | why-heading, why-raised, why-high, why-capped, why-harmless-high, why-harmless, why-moved-up, why-as-rated, ai-high-mark; Reasons Q1 to Q6 | `WHY_TEXTS`, `SHORT_REASONS` |
| Demo page: handing over | show-full-request, show-less, copy-all-button, copy-all-copied, copy-all-intro, copy-all-separator | `HANDOVER_TEXTS` |
| Demo page: check again | recheck-sample-button, recheck-heading, recheck-count, recheck-summary, recheck-none, recheck-note, stamp-banished, stamp-weaker, stamp-stronger, stamp-still-here, stamp-new | `RECHECK_TEXTS` |
| Decorations (Japanese) | title-kanji, seal, talisman, step-numbers | `DECORATIONS` (`step-numbers` split on spaces into 4) |
| Decorations (Japanese), "English meanings" | title-kanji-gloss | `DECORATIONS.titleKanjiGloss` (hidden from screen readers, like 真名) |
| Decorations (Japanese), "English meanings" | about-japanese-heading, about-shinmei, about-harai, about-talisman, about-numbers, about-names | `ABOUT_TEXTS` (read by screen readers) |
| Urgency levels (changed by the user) | level 1 meaning: "Fix before you publish. Left alone, it can hurt your users, your money or your app." | `URGENCY_MEANINGS[1]`, also used by the CLI |

Not used: "Safe to leave" (decision 3), a README font credit (decision 6), singular forms (decision 2).

Example with the sample answers, Rokurokubi (Q4 and Q5 raise it): "You said it connects to other services and
it collects from other websites. That makes this urgent." With Q5 = No: "You said it connects to other services. That makes this urgent."

### Decisions on the open questions
Answered by the user:
1. **Which reviews are compared.** A paste is compared only with an earlier paste; the first paste shows no panel.
   The sample re-check always compares the sample with the after-fix sample.
2. **One comment.** The copy-all button is shown only when Banish now has 2 or more cards. No singular texts are added;
   "1 still need banishing" stays as written.
3. **"Safe to leave".** Not used. Leave it be rows rated high show "AI: HIGH" and the why text unchanged.
4. **More than before.** A fifth stamp, STRONGER, in `--color-now`.
5. **Nothing to compare.** recheck-none replaces recheck-summary when both totals are 0.
6. **README.** Not created in this spec. tasks.md Notes record that the README, when written, names Shojumaru and
   Yuji Boku and their licence, OFL-1.1.
7. **"No web fonts".** Means no fonts from other sites. The font files ship with the page.
## Error Handling
- **Broken after-fix sample.** As for the sample in spec 3: `loadSamples` throws with spec 1's messages, and
  `samples.test.ts` fails first, so it is never published.
- **Bad paste.** As in spec 3: problems shown, cards kept. `shown` and `earlier` do not change, so the check again
  panel stays as it was (Requirement 16.3).
- **Copy fails.** Card: open the full request, show copy-failed, select the request. Copy-all: show copy-failed,
  unhide the fallback `<pre>` with the copy-all text and select it. Row: show copy-failed and select its request.
- **Drawing cannot be parsed.** `createDrawing` returns `null`; the place stays empty. Tests make sure every
  reachable drawing is well formed.
- **Invalid id prefix.** `drawYokai` throws; only page code calls it, with its own counter, so this is a developer error.
- **Fonts not loaded yet or blocked.** The font stacks fall back to system fonts; nothing depends on the font for meaning.
- **Reduced motion turned on while the page is open.** CSS stops animations at once; JS effects check the setting at each event.

## Correctness properties
Generators use the real constants (`SEVERITIES`, `CATEGORIES`, `ANSWERS`, `QUESTION_IDS`) as in spec 2, with
`numRuns` from `src/test-support/num-runs.ts`.

Engine (`src/engine/explain.test.ts`):
1. **Same comments, same levels.** For any comments and answers, `explainComments` returns one item per input in order,
   `comment` is the same object (`===`), and `urgency` equals `assessComments` for that position. _(1.1, 1.2)_
2. **Reasons are exactly the raising questions.** `raisedBy` equals the questions, in Q1..Q6 order, whose answer is
   `Yes` or `Not sure` and whose categories include the comment's category, using a table written out in the test
   from product.md (not imported from `rules.ts`). _(1.3)_
3. **No reasons when every answer is No.** _(1.4)_
4. **Capped exactly as the rules say.** `capped` is true exactly when the category is `harmless` with severity `high` or `medium`,
   or `unclear-naming` / `outdated-code` with severity `high`. _(1.5)_
5. **Not sure equals Yes.** Swapping `Yes` and `Not sure` on any questions gives deep-equal results. _(1.7)_
6. **More Yes never removes a reason.** Changing any answer from `No` to `Yes` gives, for each comment, a `raisedBy`
   that contains the earlier one. _(1.3)_
7. **Deterministic and does not change inputs.** Deeply frozen inputs; two calls and a call on a `structuredClone`
   give deep-equal results. _(1.7)_

Display:
8. **One why case per comment, as in the table.** For any explained comment, `describeWhy(x).case` equals an oracle that
   applies the table rows in order. Level 1 gives only `raised` or `high`. _(2.1)_
9. **Reasons are joined correctly.** For any non-empty list of distinct short reasons, `joinReasons` gives the single item,
   or the first ones joined with ", " followed by " and " and the last; the result contains each reason once, in order. _(2.2)_
10. **No placeholders left.** No why text, copy-all text, tile count or summary contains `{reasons}`, `{severity}`, `{count}`,
    `{n}`, `{before}`, `{after}`, `{banished}` or `{left}`, for any inputs. _(2.6)_
11. **Copy-all is the requests, in order, framed.** For any non-empty list of strings (including `{n}`, `$&`, line breaks),
    `buildCopyAllText` equals the layout above built in the test, and each request appears in it in order. Empty list → `""`. _(3.3)_
12. **Leave it be order.** `orderLeaveItBe` returns a permutation of its input; every high card comes before every other card;
    within each part the input order is kept. _(5.4)_
13. **Comparison counts.** For any two comment lists and answers: `beforeTotal` and `afterTotal` equal the Banish now counts
    from `groupByUrgency(assessComments(...))`; tiles are in `YOKAI_ORDER` and are exactly the categories with a count in
    either list; each stamp is banished, new, weaker, stronger or still-here exactly as the rules say (the five cases do not
    overlap and cover every tile); `banished` equals the sum of `max(0, before - after)`. Comparing a list with itself
    gives only still-here and 0 banished; comparing with `[]` gives only banished and `banished === beforeTotal`;
    comparing `[]` with a list gives only new. `describeRecheckSummary` gives recheck-none exactly when both totals are 0. _(8.3, 8.4, 8.5)_
14. **Drawings are well formed, safe and deterministic.** For every category and every level it can reach, and any valid prefix:
    the text starts with `<svg` and ends with `</svg>`; the same inputs give the same text; every `id="..."` starts with the prefix;
    every `url(#x)` and `href="#x"` points to an id in the same text; two different prefixes give no shared id; it contains no
    `<script`, no `on...=` attribute and no `http` except the SVG namespace; a level above the limit gives the limit's drawing;
    an invalid prefix throws. _(10.1, 10.2, 10.3)_
15. **Yokai order.** `YOKAI_ORDER` is a permutation of `CATEGORIES`; the 9 Japanese names are all different. _(7.4, 11.5)_
16. **spec 3's card properties still hold** with the new fields (existing `cards.test.ts`), and every card's `why` equals
    `describeWhy` of its explanation. _(2.1, 15.6)_
17. **Japanese runs are marked without changing the text.** For any string, joining the parts of `markJapanese` gives the
    string back; no part is empty; two neighbouring parts never have the same `japanese` value; every Japanese part starts and
    ends with a Han, Hiragana or Katakana character; no other part contains one. For about-numbers the first part is
    "壱 弐 参 肆". _(17.3)_

## Testing strategy
- **Engine**: `explain.test.ts` (properties 1–7). The existing `assess.test.ts` and `purity.test.ts` stay unchanged and pass. _(1.6)_
- **Display**: `why.test.ts` (8, 9, 10; one example per case, and the Rokurokubi examples above), `copy-all.test.ts` (10, 11),
  `rows.test.ts` (12), `recheck.test.ts` (10, 13), `yokai-art.test.ts` (14), `cards.test.ts` (16, plus existing tests).
- **Texts** (`texts.test.ts`): every new constant equals its row in texts.md; the Yokai rows have the new columns; each Colour
  cell equals `--color-yokai-<category>` in `style.css`; decorations equal their rows; each new section's keys equal the keys
  of its constant (no missing or extra rows); the Reasons table equals `SHORT_REASONS`; property 15. The existing Yokai row
  check changes to the five-column row. Until this is done, the 9 "YOKAI row ... matches texts.md" tests fail, because
  texts.md already has the new columns. _(15.1, 15.3)_
- **Samples** (`samples.test.ts`): the after-fix sample loads, has 121 comments, equals the sample with exactly the 6 ids removed;
  with the sample answers the comparison gives 6 of 8 banished, 2 left, Nurarihyon weaker 2 → 1, Nurikabe still-here 1 → 1,
  others banished; with Q5 = No, Gaki has no Banish now comment and Banish now has 7. _(9.1, 9.2, 9.5, 9.7, 16.2)_
- **Privacy** (`privacy.test.ts`): style.css has no `http:`, `https:`, `//` or `@import`; index.html keeps its current rules
  (the inline SVGs use no `url(`); `DOMParser` appears only in `demo/drawing.ts`; the forbidden-word scan covers the new files
  automatically. _(13.2, 13.3, 13.4)_
- **Contrast** (`contrast.test.ts`): reads all colours in the table from `:root`; text pairs: text and muted on bg, surface,
  surface-2, why-bg and every card tint; request-text on request-bg; now, soon, leave, mist and lantern on bg, surface and
  surface-2; now on why-bg; every yokai colour on bg, surface, surface-2 and its own card tint; button-text on lantern;
  paper-ink on paper and paper-shade; badge-ink on now. Non-text: focus and border on bg, surface and surface-2. _(14.2, 14.3)_
- **CLI**: `results.test.ts` expects the new meaning of Banish now in its three places (the `NOW_MEANING` constant,
  the `URGENCY_MEANINGS` check and the example output); nothing else in it changes. `load-inputs.test.ts` unchanged. _(15.5)_
- **Japanese runs** (`japanese.test.ts`): property 17. _(17.3)_
- **By hand with Playwright MCP** (final task), `cmd /c "npm run build"` then `cmd /c "npm run preview"` in the background,
  screenshots saved outside the repository, the server stopped afterwards:
  1. First visit: title row, tagline, counter 127 → 8, 6 lit lanterns, steps are visible without scrolling on a laptop screen.
  2. Q5 → No: Gaki leaves Banish now, counter 127 → 7, Rokurokubi's why text loses "it collects from other websites";
     a newly arriving card (Q5 back to Yes) gets one red glow.
  3. Copy one request (clipboard equals the card text), then copy all 8 (clipboard equals `buildCopyAllText`).
  4. Re-check with the sample: panel gets focus; 6 of 8 banished; Nurarihyon WEAKER, Nurikabe STILL HERE, others BANISHED.
  5. Paste `samples/review.json` content: cards shown, no panel; paste `samples/review-after.json` content: panel with
     6 of 8 banished; paste `samples/review.json` again: Nurarihyon STRONGER (1 → 2), Nurikabe STILL HERE, the others NEW;
     then a broken paste:
     problems shown, cards and panel kept.
  6. 390 px and 320 px wide: no sideways scrolling.
  7. Network list: every request goes to the preview address; font files load from it.
  8. Reduced motion emulated: no darkening, no burst, no trembling, no eye movement; everything visible.
  9. Keyboard only: every question, group, row, toggle, copy button, paste control and the re-check button can be reached and used.
     The accessibility snapshot lists the "About the Japanese on this page" heading and its 5 texts, with `lang="ja"` on the Japanese runs,
     and does not list 真名, the gloss, the seal, the talismans or the lanterns.
  10. Redraw time after an answer change, from the Performance panel, noted (fallback in "Redraw" if over about 100 ms).
