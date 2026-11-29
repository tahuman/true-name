# Demo page redesign: brief for spec 4

Reference mock: `docs/mock/true-name-mock.html` (open it in a browser).
The mock is plain HTML and JavaScript and only shows the look and the flow. Build the real thing on the
existing code (`src/engine/`, `src/input/`, `src/display/`, `src/demo/`) and follow the steering rules.
Texts marked ✱ in the mock are drafts. Add them to `docs/en/texts.md` only after the user approves them.

## Why this spec
The current page shows results but leaves users asking "so what?". It does not say why a card is urgent,
what to do next, or whether the fix worked. It also looks like a plain dark page, not like yokai or Halloween.

The tool's role: **check, translate and hand over**. Fixing is the AI's job. So the new features are all
about explaining, handing over and checking again. There is no "mark as done" button: a yokai counts as
banished only when a new review no longer shows it.

## New features
1. **Why now?** Each card says why it has its urgency, using the user's answers.
   - Raised by answers: "Why now? You said {reasons}. That makes this urgent."
   - Banish now without any answer raising it: "Why now? The AI rated it high, and it can hurt your users or your money."
   - Capped (`unclear-naming`, `outdated-code` rated high): "The AI rated this high, but it cannot hurt your users or your money, so it can wait."
   - `harmless` rated high: "The AI rated this high, but it is only about how the code looks. It cannot hurt anyone."
   - `harmless` otherwise: "Only about how the code looks. It cannot hurt anyone."
   - Moved up to Banish soon: "Moved up: you said {reasons}."
   - Otherwise: "The AI rated it {severity}. None of your answers make it more urgent."
   - `{reasons}` joins the short reason of every question answered Yes or Not sure that raises this category:
     Q1 "other people use it", Q2 "it takes personal details", Q3 "it handles money",
     Q4 "it connects to other services", Q5 "it collects from other websites", Q6 "many people may use it".
     Join with ", " and " and " before the last one.
   - The engine needs a pure function that returns which questions raised a comment and whether the cap applied,
     next to the existing urgency. Add property tests: the reasons are exactly the Yes/Not sure questions whose
     categories include the comment's category; no reasons when every answer is No.
2. **Copy all requests.** One button above Banish now copies every Banish now request as one text:
   "Please fix these {count} problems in my app, one at a time, in this order. After each one, explain what you
   changed in simple words, then go on to the next." followed by "--- {n} of {count} ---" and each request.
3. **Check again.** When the user shows a new review (paste, or the sample re-check button), compare it with the
   one shown before, by yokai at Banish now: "At Banish now: {before} → {after}".
   Stamps: BANISHED (after is 0), WEAKER (fewer), STILL HERE (same), NEW (before was 0).
   Summary: "{banished} of {before} banished. {left} still need banishing."
   Note under it: "Compared by yokai, not line by line, because your AI words each review differently."
   Keep the previous review in memory only. Nothing is saved.
4. **Sample re-check.** Add `samples/review-after.json`: the sample review with R-009, R-021, R-034, R-047,
   R-062 and R-093 fixed (121 comments). A button "Try a re-check with the sample" shows it and the comparison:
   6 of 8 banished, Nurarihyon WEAKER (2 → 1), Nurikabe STILL HERE (1 → 1).
5. **Wakes up.** Under each question, chips show the yokai that a "Yes" wakes up (from the question-to-category
   table). Chips light up when the answer is Yes or Not sure.
6. **Shorter cards.** The request shows its first lines with a fade, and "Show the full request" opens it.
7. **Steps.** Under the hero, 4 steps: Ask your AI / Answer 6 questions / Banish the urgent ones / Check again.

## Look
- Not a moon-viewing night: no moon, no floating ghosts. The yokai feel comes from a night-parade lantern row
  and from one colour per yokai.
- Default: near-black background, neutral text, muted borders. Colour appears only where it carries meaning.
- Yokai colours (identity): kanji, card top border, kanji watermark, question chips, re-check tiles.
  secret-exposure #ff6b6b, vulnerability #c792ea, logic-bug #ff9f43, no-timeout #4dd0e1,
  excessive-scraping #a3e635, performance #b0a990, outdated-code #d4a373, unclear-naming #e5e7eb, harmless #f9a8d4.
- Urgency colours (judgement): Banish now #ff5d4d (counter, "Why now?" box, talisman text, BANISHED stamp),
  Banish soon #f5b942, Leave it be #7fa89a.
- Hero: big serif title with 真名 above it, the "127 → 8" counter, then a row of 9 paper lanterns (chochin), one per
  yokai, with its Japanese name written vertically. A lantern is lit in its yokai colour, with a count badge, when that
  yokai is at Banish now; the others stay dark. It updates when answers change. Caption:
  "A lantern lights up for each yokai you need to banish now." Decoration only (`aria-hidden`); the counts are
  also in text elsewhere.
- Lettering does most of the work:
  - Display font: **Shojumaru** (Japanese-style brush Latin) for the title, headings, yokai names and big numbers.
    Body text stays in the system sans-serif for reading.
  - Japanese font: **Yuji Boku** (brush calligraphy) for every kanji and kana: 真名, yokai names, lanterns,
    step numbers, talismans, stamps.
  - Both are OFL-1.1. Install `@fontsource/shojumaru` and `@fontsource/yuji-boku` and import them in the page code,
    so Vite bundles the font files with the page (self-hosted, no request to other sites; Yuji Boku loads only the
    pieces the page uses). Credit both fonts and the OFL in the README.
  - The privacy test currently forbids `url(` in style.css. Change it to forbid outside addresses
    (`http:`, `https:`, `//`) instead, and keep checking that the built page requests nothing from other sites.
- Yokai and Halloween touches (all decoration, `aria-hidden`):
  - Title row: 真名 written vertically in red brush, "True Name", and a red seal (hanko) with 祓.
  - A thin cobweb in the top right corner and a few small bat silhouettes near the title.
  - Steps numbered 壱 弐 参 肆 in red brush.
  - Each Banish now card has a paper talisman (ofuda) with 急急如律令 in red brush, slightly tilted,
    in the top right corner. The English badge "BANISH NOW" sits next to the yokai name.
  - The BANISHED stamp reads "祓 BANISHED".
  - A faint paper (washi) grain on the page and cards.
- Yokai names in Japanese (kanji or kana) next to the English name, as decoration (`aria-hidden`):
  座敷わらし, のっぺらぼう, 付喪神, 天邪鬼, ぬらりひょん, ろくろ首, 目目連, 餓鬼, ぬりかべ.
  Add them and the colours to the Yokai table in texts.md as new columns. Shown in Yuji Boku.
- Cards: kanji in the yokai colour with a faint glow, kanji watermark, paper talisman tag "BANISH NOW",
  the "Why now?" box.
- Three counters (Banish now / Banish soon / Leave it be) in the urgency colours.
- Banish soon and Leave it be: compact rows (yokai, title, reason). In Leave it be, the comments the AI rated high
  come first, with an "AI: HIGH" mark and "Safe to leave", to show the point of the filtering.
- Answer buttons: one segmented control, three equal widths, same height everywhere. The chosen answer is
  white text with an underline, not a large coloured fill.
- Buttons: outlined, filled only on hover. Avoid large areas of strong colour.
- Re-check: BANISHED stamp slams in. Lit lanterns flicker slightly. Turn off all motion under `prefers-reduced-motion`.
- Keep the contrast test and update it for the new colours: every yokai and urgency colour used as text must reach
  4.5:1 on the background it sits on.

## Yokai drawings
- Original drawings in `docs/mock/yokai-art.js`: `YokaiArt.svg(category, level)` returns an SVG string.
  Level 3 is calm and sleepy, level 2 is uneasy, level 1 is scary (red eyes, fangs, red will-o'-wisps).
  `harmless` has only level 3; `unclear-naming` and `outdated-code` stop at level 2, matching the engine's caps.
  See all of them in `docs/mock/yokai-gallery.html`.
- Move the drawing code into `src/display/` as a pure function and type it. It must stay free of DOM and
  network use. Add tests: every category returns SVG for each level it can reach, and the same input gives the
  same output (the id prefix must be deterministic, for example based on category and level).
- Inserting the SVG needs care because the page uses `textContent` everywhere: build the SVG with DOM methods,
  or parse the fixed SVG string with `DOMParser` and append it. Never insert review text into the SVG.
- Where they appear:
  - Banish now cards: a 170 px picture band at the top of the card, level 1, with the red fog background.
  - Banish soon and Leave it be rows: a 56 px thumbnail at the comment's level.
  - Check again tiles: BANISHED yokai show level 3 (they fall asleep); the others show level 1.
- Not Mizuki Shigeru's designs: Nurikabe is a plain stone wall with no face or limbs. Do not change that.
- Motion (flicker, tremble, floating wisps) stops under `prefers-reduced-motion`.

## Motion and fear
- Eyes follow the pointer: the pupils of the visible drawings move up to 3 px toward the pointer
  (pupil groups have the class `pu`). Use one `requestAnimationFrame` per pointer move.
- Will-o'-wisps float up and down. Banish now drawings tremble and, every few seconds, lunge toward the viewer.
  Hovering a Banish now card makes its yokai lean in and glow.
- Banish now yokai are alive (CSS animations on classes inside the SVG, all with `transform-box: fill-box`):
  `yk-body` sways and bounces, `yk-eye` blinks (Mokumokuren's eyes blink in a ripple), `yk-brow` twitches,
  `yk-mouth` chatters its teeth, `yk-tongue` wags (Rokurokubi), `yk-arm-l` / `yk-arm-r` flail (Gaki),
  `yk-claw` scratches (Mokumokuren), `yk-bolt` flickers (Amanojaku), `yk-crack` pulses (Nurikabe).
  Their wisps float faster. Copy the keyframes from the mock.
- First sight of Banish now: when the Banish now cards first scroll into view, the screen darkens for a moment with a
  red vignette, then the cards burst in one after another. Only once per page load.
- A yokai that newly reaches Banish now after an answer changes arrives with a red flash and a short shake.
- With `prefers-reduced-motion`, none of this happens: no flash, no burst, no tracking, no trembling; cards are simply shown.
- The flash must not strobe: one dark pulse, no repeated flashing (safe for people sensitive to flashing light).

## Keep
- Everything stays in the browser. No storage, no network, no web fonts.
- All screen texts come from texts.md, word for word.
- The existing tests keep passing.

## Check with Playwright MCP, by user scenario (screenshots outside the repository)
1. First visit: can you tell what the tool does from the top of the page?
2. Change answers: Q5 to No moves Gaki out of Banish now, and the "Why now?" texts change.
3. Hand over: copy one request, then copy all 8.
4. Check again with the sample: 6 of 8 banished, stamps shown.
5. Paste your own review: success, then a broken paste (problems shown, cards kept).
6. Phone width (390 px): no sideways scrolling.
