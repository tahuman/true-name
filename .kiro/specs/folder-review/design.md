# Design: Review help from your app's folder

## Overview
The user chooses their app's folder in Step 1. The page then:

1. lists the folder files (from the file input or from the dropped folder) in `src/demo/folder.ts`;
2. asks the scanner which files to open (`src/input/folder-scan.ts`, pure), and reads only those as text;
3. gives the paths, sizes and texts to the scanner, which returns the rule files, the evidence per question and the answers;
4. turns that result into texts with `src/display/folder.ts` (pure): the folder result, the review request and the hints;
5. sets the answers, the hints and the review request, and redraws the cards as after an answer change.

Nothing leaves the page. The engine, the input checks for review and answer files, and the CLI do not change.

### Decisions (confirmed by the user)
- The rule list lives in this spec's design.md (section "Finding rules" below). docs/ja/design.md is not changed.
- The request-rules sentence goes on its own line just before the last line of the review request, so
  "Output only the JSON." always stays the last line and the AI is less likely to answer with anything but JSON.
- `{files}` uses the same joining as the why texts: ", " and " and " before the last one (`joinReasons` in `src/display/why.ts`).
- `{count}` in folder-done is the number of read files (all text files that were opened), not only code files.
- The folder part sits after howto-heading and before howto-lead, so howto-lead ("Give this request to your AI.") stays right above the request.
- With no code file, folder-empty is shown, the hints are removed and the request goes back to the current text; the answers are not changed.
- Small additions to the user's minimum lists, all on the safe side: `__tests__/` as a test folder; `id_ed25519`, `id_ecdsa`, `id_dsa` next to `id_rsa`; `[::1]` and `0.0.0.0` next to `localhost` and `127.0.0.1`; a few login and password libraries for Q1 (table below); `boto3` for the AWS SDK.

## Architecture
```
src/demo/main.ts ──> src/demo/folder.ts ──> src/input/folder-scan.ts ──> src/input/folder-rules.ts
      │                                                │
      │                                                └──> src/engine/types.ts (types only)
      ├──> src/display/folder.ts ──> src/display/page-texts.ts, src/display/why.ts (joinReasons),
      │                              src/input/messages.ts (fill), src/input/folder-scan.ts (types only)
      └──> src/demo/render.ts (hints under the questions, setting the answers, copy button with a getter)
```
- `src/input/folder-rules.ts` (new): the finding rules as data (tables and constants; two small private builders for the rows).
- `src/input/folder-scan.ts` (new): pure functions. Imports only `./folder-rules.js` and types from `../engine/types.js`.
- `src/display/folder.ts` (new): pure, no DOM. Texts come from `src/display/page-texts.ts`.
- `src/demo/folder.ts` (new): the only code that touches `File`, `FileList` and dropped folder entries.
- The dependency directions of structure.md stay: `demo → input`, `demo → display`, `display → input`, `input → engine` (types only).
- `src/engine/` and the non-test files of `src/cli/` do not change.

## Data Models

### Scanner types (`src/input/folder-scan.ts`)
```ts
/** One folder file. `text` is given only for files that `readsContents` accepts; it is ignored for any other file. */
export interface FolderFile {
  /** Path inside the chosen folder, parts joined with "/", for example "src/app.ts". */
  readonly path: string;
  /** Size in bytes. */
  readonly size: number;
  readonly text?: string;
}

export type EvidenceKind =
  | "email-field" | "phone-field" | "address-field"
  | "password" | "deploy" | "library" | "external-call";

export interface Evidence {
  readonly question: QuestionId;
  readonly kind: EvidenceKind;
  /** The library name for "library", the host for "external-call", "" otherwise. */
  readonly name: string;
  /** The first file in path order where this was found. */
  readonly file: string;
}

export interface FolderScan {
  /** The chosen folder's name. */
  readonly name: string;
  /** The number of read files (files whose contents were looked at). */
  readonly readCount: number;
  /** Files that should have been read (not skipped, text extension, ≤ 204,800 bytes) but have no text. */
  readonly unreadableCount: number;
  /** True when at least one read file is a code file. */
  readonly hasCode: boolean;
  /** Rule file paths in path order. */
  readonly ruleFiles: readonly string[];
  /** Evidence per question in hint order. Q6 is always empty. */
  readonly evidence: Readonly<Record<QuestionId, readonly Evidence[]>>;
  /** Yes for Q1 to Q5 with evidence, Not sure for every other question. Never No. */
  readonly answers: Answers;
}
```
Path order is plain code-unit order (`a < b`), not a locale order, so the result is the same on every machine.
All name checks (folders, files, extensions, package names, hosts) ignore ASCII case.

### Page memory (`src/demo/main.ts`)
- `folderScan: FolderScan | null`: the last folder result with code, or null (page opened, or the last folder had no code).
- The review request shown is `buildReviewRequest(folderScan?.ruleFiles ?? [])`.
- Hints are drawn from `folderScan`; no hints while it is null.

## Components and Interfaces

### `src/input/folder-scan.ts`
```ts
/** Splits a path from the browser ("app/src/a.ts" or "/app/src/a.ts", "\" allowed) into the folder name and the
 *  path inside it. Null when there is no part after the folder name. */
export function splitFolderPath(fullPath: string): { readonly folder: string; readonly path: string } | null;
/** True when a folder path inside the chosen folder (for example "src/node_modules") must not be opened. */
export function skipsFolder(folderPath: string): boolean;
/** True when a file path is a skipped file (skipped name, or inside a skipped folder). */
export function isSkipped(path: string): boolean;
/** True when the file's extension says it is not text (decided from the path alone). */
export function hasNotTextExtension(path: string): boolean;
/** True when the page should read the file's contents: not skipped, no not-text extension, size ≤ 204,800. */
export function readsContents(path: string, size: number): boolean;
/** Looks at the folder files. Pure and order-independent. Paths are expected to be unique. */
export function scanFolder(name: string, files: readonly FolderFile[]): FolderScan;
```
`scanFolder` steps:
1. Drop skipped files. Sort the rest by path.
2. Rule files: every remaining file that matches the rule file list (by path only).
3. Read files: remaining files where `readsContents` is true and `text` is given. `readCount` is their number;
   `hasCode` is true when one of them has a code extension.
4. Evidence: for each remaining file that is not a test file, apply the name rules (deploy files); for each read file
   that is not a test file, apply the content rules that fit its kind (table "Where each rule looks").
5. Keep one evidence per question, kind and name, with the first file in path order. Order per question: the order of
   the rule table (rows below, top to bottom), then external calls by host in code-unit order.
6. Answers: Q1 to Q5 are Yes when they have evidence, otherwise Not sure. Q6 is Not sure.

### `src/display/folder.ts`
```ts
/** The review request; with rule files, the request-rules line goes on its own line before the last line. */
export function buildReviewRequest(ruleFiles: readonly string[]): string;
/**
 * With code: [folder-done or folder-done-one, (folder-unreadable or folder-unreadable-one), rules-found or rules-none].
 * Without code: [folder-empty, (folder-unreadable or folder-unreadable-one)].
 * The unreadable line is there only when unreadableCount > 0.
 */
export function describeFolderResult(scan: FolderScan): readonly string[];
/** The label of one piece of evidence: a label- text, label-external-call with {host}, or the library name. */
export function describeLabel(evidence: Evidence): string;
/** The hint lines per question: hint-found lines, or hint-none for Q1 to Q5, and hint-q6 for Q6. */
export function describeHints(scan: FolderScan): Readonly<Record<QuestionId, readonly string[]>>;
```
`{files}` is `joinReasons(ruleFiles)`. All placeholders are filled with `fill` from `src/input/messages.ts`.
This file must not contain the words on the privacy test's list (for example the name of the browser's network call),
not even in comments, because the privacy test scans `src/display/`.

### `src/display/page-texts.ts`
- `FOLDER_TEXTS = { lead, needsAi, button, drop, privacy, browserNote, reading, notFolder, done, doneOne, empty,
  unreadable, unreadableOne, rulesFound, rulesNone, requestRules, hintFound, hintNone, hintQ6 }`.
- `EVIDENCE_LABELS = { emailField, phoneField, addressField, password, deploy, externalCall }`.

### `src/demo/folder.ts` (new)
```ts
/** A file as the page sees it: a picked File, or the File behind a dropped file entry. Only these members are used. */
export interface PickedFile {
  readonly webkitRelativePath: string;
  readonly size: number;
  text(): Promise<string>;
}
export interface ChosenFolder { readonly name: string; readonly files: readonly FolderFile[] }

/** True when this browser can choose a folder and its main pointer is fine. */
export function canChooseFolder(): boolean;
/** The folder files of a folder picked with the file input, with the texts of the files to read. */
export function readPickedFolder(files: ArrayLike<PickedFile>): Promise<ChosenFolder>;
/** The folder files of the first dropped folder, walking only into folders that `skipsFolder` allows. Null if no folder. */
export function readDroppedFolder(entries: readonly FileSystemEntry[]): Promise<ChosenFolder | null>;
```
- `canChooseFolder`: `"webkitdirectory" in HTMLInputElement.prototype` and `matchMedia("(pointer: fine)").matches`.
- Picked files: the path comes from `webkitRelativePath` through `splitFolderPath`. `isSkipped(path)` and the
  not-text check are decided from the path first; for those files nothing else is touched (not even `size`).
  Then `readsContents(path, size)` decides whether `text()` is called.
- Dropped entries: for a file entry, the path is checked first; `entry.file()` is called only when the path is not
  skipped and has no not-text extension, and `text()` only when the size is ≤ 204,800 too. A skipped folder is never
  opened (`createReader` is not called). The walk calls `readEntries` until it returns an empty batch.
  The entries are taken (`webkitGetAsEntry`) in the drop event, before any await.
- A read that fails (`text()` or `file()` rejects or calls its error callback) leaves the file without `text`;
  `scanFolder` counts it in `unreadableCount`.
- Files are read one after another. Nothing is kept after the scan except what `scanFolder` returns.
- Entries are told apart by `isFile` and `isDirectory`, not by `instanceof`, so tests can use plain fake objects.

### `src/demo/render.ts`
- `renderQuestions` adds an empty `<ul class="hints" id="hints-Qn" hidden>` after `.wakes` in each question and sets
  `aria-describedby="hints-Qn"` on the fieldset.
- `renderHints(container, hints | null)` (new): fills or empties each list with `<li>` items as plain text and
  hides empty lists.
- `setAnswers(container, answers)` (new): checks the radio buttons that match `answers`, then calls `updateAwake`.
  The questions are not rebuilt.
- `wireCopyButton` takes the text as a function, called at each click (`getText: () => string`).
  Existing callers pass `() => text`.

### `index.html`
Inside `#howto`, after `<h2 id="howto-heading">` and before `<p id="howto-lead">`:
```html
<div id="folder" hidden>
  <p id="folder-lead"></p>
  <p id="folder-needs-ai"></p>
  <div id="folder-drop" class="folder-drop">
    <button id="folder-button" type="button"></button>
    <input id="folder-input" type="file" webkitdirectory multiple hidden />
    <p id="folder-drop-text"></p>
  </div>
  <p id="folder-privacy"></p>
  <p id="folder-browser-note"></p>
  <div id="folder-result" role="status"></div>
</div>
```
folder-browser-note sits right after folder-privacy, close to the button, so the browser's "upload" question
does not surprise the user.

### `src/demo/main.ts`
- Shows `#folder` only when `canChooseFolder()`; fills the static texts.
- The folder button calls `folderInput.click()`. The input's `change` and the drop place's `drop` both go to one
  `useFolder(result)` step; `dragover` calls `preventDefault` so the drop is allowed.
- While reading: `#folder-result` shows folder-reading, `folderButton.disabled = true`, and a `busy` flag makes drops
  do nothing; the button and the flag are reset in `finally`.
- A drop with no folder: `#folder-result` shows folder-not-folder; answers, hints and request stay.
- `useFolder`: `scan = scanFolder(name, files)`; `#folder-result` gets one `<p>` per line of `describeFolderResult(scan)`.
  - With code: `folderScan = scan`, `answers = scan.answers`, `setAnswers`, `renderHints(describeHints(scan))`,
    `#review-request` gets `buildReviewRequest(scan.ruleFiles)`, then `redraw("answers")`.
  - Without code: `folderScan = null`, `renderHints(null)`, `#review-request` gets `buildReviewRequest([])`; answers unchanged.
- The input's value is cleared after each use, so picking the same folder again works.
- The answer change listener stays as it is; it does not touch the hints.

### `src/demo/style.css`
- `#folder`, `.folder-drop` (dashed border; a `dragging` class while something is dragged over), `.hints`.
- Only colours that already have contrast pairs on the page background.

## Finding rules
All of these live in `src/input/folder-rules.ts`. Names are compared ignoring ASCII case.

### Skip by name (never opened, never counted)
| What | Rule |
|---|---|
| Skipped folders (any depth) | `data`, `uploads`, `backups`, `logs`, `node_modules`, `vendor`, `.venv`, `.git`, `dist`, `build`, `.next`, `coverage` |
| Folders and files with these words in the name | `secret`, `credential` |
| Environment files | `.env`, and names starting with `.env.` (for example `.env.local`, `.env.example`) |
| Key files | names ending in `.pem` or `.key`; names starting with `id_rsa`, `id_ed25519`, `id_ecdsa`, `id_dsa` |

### Not-text extensions (never read; the name rules still apply)
| Kind | Extensions |
|---|---|
| Images | png, jpg, jpeg, gif, webp, bmp, ico, svg, avif, tif, tiff, heic, psd |
| Fonts | woff, woff2, ttf, otf, eot |
| Compressed and packages | zip, gz, tgz, bz2, xz, 7z, rar, tar, jar, war, apk, ipa, dmg, iso |
| Documents | pdf, doc, docx, xls, xlsx, ppt, pptx |
| Audio and video | mp3, mp4, m4a, wav, ogg, flac, webm, mov, avi, mkv |
| Programs and data | exe, dll, so, dylib, bin, wasm, class, o, a, lib, pyc, sqlite, sqlite3, db |

Files over 204,800 bytes are not read either.

### Code extensions (for `hasCode` and for where the content rules look)
| Group | Extensions |
|---|---|
| Script | js, jsx, ts, tsx, mjs, cjs, vue, svelte, astro |
| Page | html, htm |
| Python | py |
| Templates | ejs, hbs, erb, jinja, j2, njk, twig, liquid |
| Other code | rb, php, go, java, kt, swift, dart, cs, rs |

### Test files (never evidence)
- A folder part named `test`, `tests` or `__tests__`.
- A file name containing `.test.` or `.spec.`.

### Rule files (by path only)
| Rule file | Matches |
|---|---|
| Claude Code | `CLAUDE.md` in any folder |
| Agents | `AGENTS.md` in any folder |
| Cursor | `.cursorrules` in any folder; every file inside a `.cursor/rules/` folder, at any depth below it |
| Kiro | every `.md` file directly inside a `.kiro/steering/` folder |
| GitHub Copilot | `.github/copilot-instructions.md` |

### Where each rule looks
| Rule | Files |
|---|---|
| Deploy file names | every file that is not skipped and not a test file (name only) |
| package.json | read files named `package.json`: the keys of `dependencies` only (JSON that cannot be read gives nothing) |
| requirements files | read files named `requirements*.txt` whose name has neither `dev` nor `test`: the package name at the start of each line, before any of `=<>!~[; ` and `#` |
| JavaScript imports | read script files: `from "x"`, `import "x"`, `import("x")`, `require("x")` (single or double quotes). The package is `@scope/name` for scoped names, otherwise the part before the first `/`. Paths starting with `.` or `/` are ignored |
| Python imports | read `.py` files: lines `import x` (also `import x, y`) and `from x import`; the package is the part before the first `.` |
| Input fields | read code files (any group) |
| Password check sent by the server | read code files: the text `WWW-Authenticate` |
| Calls to other sites | read script and page files |

A library matches when a found package equals one of its package names, or, for a name written `@scope/*`, when it is in that scope.

### Q1: Will anyone other than you use this app?
| Evidence | Kind | Label | Rule |
|---|---|---|---|
| Password input field | password | label-password | an input field (below) with `type` `password` |
| Password check sent by the server | password | label-password | `WWW-Authenticate` in a code file |
| Password libraries | password | label-password | bcrypt, bcryptjs, argon2, @node-rs/argon2, @node-rs/bcrypt, passlib, argon2-cffi |
| NextAuth.js | library | NextAuth.js | next-auth, @auth/* |
| Passport | library | Passport | passport, passport-local |
| Clerk | library | Clerk | @clerk/* |
| Flask-Login | library | Flask-Login | flask-login, flask_login |
| Putting the app online | deploy | label-deploy | a file named `Dockerfile`, `Procfile`, `vercel.json`, `netlify.toml`, `render.yaml` or `fly.toml` |

### Q2: Does it ask people to enter their name, email address, home address or phone number?
| Evidence | Kind | Label | Rule |
|---|---|---|---|
| Email field | email-field | label-email-field | an input field with `type` `email`, or whose `name` contains `email` |
| Phone number field | phone-field | label-phone-field | an input field with `type` `tel`, or whose `name` contains `phone` (and not `email`) |
| Address field | address-field | label-address-field | an input field whose `name` contains `address` (and neither `email` nor `phone`) |

An input field is a tag that starts with `<input`, `<textarea` or `<select` (any case, so JSX and Vue count) and ends at
the first `>` outside quote marks and braces (at most 2,000 characters). `type` and `name` are attributes written
`type="x"`, `type='x'`, `` type=`x` `` or `type={"x"}` (the same for `name`); `data-name` and similar do not count.
Each field gives at most one kind: email first, then phone, then address (so `email_address` is an email field).

### Q3: Does it receive or send money?
| Evidence | Kind | Label | Package names |
|---|---|---|---|
| Stripe | library | Stripe | stripe, @stripe/* |
| PayPal | library | PayPal | @paypal/*, paypal-rest-sdk, paypalrestsdk, paypal-checkout-sdk, paypalcheckoutsdk |
| Braintree | library | Braintree | braintree, braintree-web |
| Square | library | Square | square, squareup, @square/* |
| Adyen | library | Adyen | adyen, @adyen/* |
| Razorpay | library | Razorpay | razorpay |

### Q4: Does it connect to other services?
| Evidence | Kind | Label | Package names |
|---|---|---|---|
| SendGrid | library | SendGrid | sendgrid, @sendgrid/* |
| Twilio | library | Twilio | twilio |
| Mailgun | library | Mailgun | mailgun, mailgun.js, mailgun-js |
| Resend | library | Resend | resend |
| OpenAI | library | OpenAI | openai, @openai/* |
| Anthropic | library | Anthropic | anthropic, @anthropic-ai/* |
| Firebase | library | Firebase | firebase, firebase-admin, firebase_admin, @firebase/* |
| Supabase | library | Supabase | supabase, @supabase/* |
| Auth0 | library | Auth0 | auth0, auth0-js, auth0-python, @auth0/* |
| AWS SDK | library | AWS SDK | aws-sdk, @aws-sdk/*, boto3 |
| Call to another site | external-call | label-external-call | `fetch(`, `axios(` or `axios.get(` (also post, put, patch, delete, head, options, request) whose first argument is a string starting with `https://`. The host is the text after `https://` up to the first `/`, `:`, `?`, `#` or quote mark; a host with `$` or `{` (a filled-in address) does not count; `localhost`, `127.0.0.1`, `[::1]` and `0.0.0.0` do not count |

### Q5: Does it automatically collect information from other websites?
| Evidence | Kind | Label | Package names |
|---|---|---|---|
| Cheerio | library | Cheerio | cheerio |
| Puppeteer | library | Puppeteer | puppeteer, puppeteer-core |
| Scrapy | library | Scrapy | scrapy |
| Beautiful Soup | library | Beautiful Soup | beautifulsoup4, bs4 |

### Q6: Do you expect hundreds of people or more to use it?
No rules. Always Not sure with hint-q6.

### Texts
Added to docs/en/texts.md word for word as the user gave them, in two new sections after "Demo page: check again"
(the labels have their own section, because the text test reads the first `| Key | Text |` table of a section).
The placeholder notes are written in the style of the other sections. No other text is added.

```markdown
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
```

## Error Handling
- A file that cannot be read (the read fails): it gets no text, so it is not a read file; it is counted in
  `unreadableCount` and the folder result shows folder-unreadable or folder-unreadable-one.
- package.json that is not valid JSON: no evidence from it; the rest of the scan goes on.
- A drop with no folder: folder-not-folder; nothing else changes. A picker closed without a choice: nothing changes.
- A picked folder with no files at all: `scanFolder` gets no files, so folder-empty is shown. The name is "" then;
  folder-empty does not use it.
- Duplicate paths cannot come from the browser. `scanFolder` expects unique paths; tests give unique paths.
- The scanner has no failure cases: any path, size and text gives a result.

## Correctness properties
1. **Skipped contents do not matter** (2.1, 2.3, 2.6, 8.1): for any folder files, changing the `text` of every file
   for which `readsContents` is false (skipped, not-text extension, over 204,800 bytes) gives an equal `FolderScan`.
   Removing every skipped file also gives an equal `FolderScan`.
2. **Yes only with evidence, never No** (4.1, 4.2, 4.4, 8.2): for any folder files (including none, and any text), for Q1 to Q5 the answer is Yes
   exactly when the evidence list is non-empty, otherwise Not sure; no answer is No; every evidence `file` is the path
   of a given file that is neither skipped nor a test file, and for content evidence that file is a read file.
3. **Q6** (4.3, 8.3): for any folder files, Q6 is Not sure and its evidence list is empty.
4. **Same input, same result** (2.7, 8.4): `scanFolder` called twice on the same files, and on any reordering of
   them, gives deeply equal results.
5. **Tests and dev packages do not matter** (2.4, 2.5, 8.5): adding test files with any text (including rule-table
   triggers), or adding any packages under `devDependencies` of a package.json, leaves `answers` and `evidence` equal.
6. **Rule files and request** (3.1, 3.2, 3.3, 3.4, 3.7): `ruleFiles` is exactly the given non-skipped paths that match
   the rule file list, in path order; `buildReviewRequest([])` equals `REVIEW_REQUEST`; for a non-empty list it is the
   lines of `REVIEW_REQUEST` with request-rules (`{files}` as `joinReasons(list)`) inserted before the last line, and
   its last line is always "Output only the JSON."; it never contains any file `text`.
7. **Hints** (4.1, 4.2, 4.3, 4.5): for any scan, each of Q1 to Q5 has one hint-found line per evidence (in evidence
   order) or exactly hint-none; Q6 has exactly hint-q6; no line contains `{` or `}`.
8. **One evidence per label** (4.5): no two evidence items of a question have the same kind and name, and each names
   the first file in path order that holds it.
9. **Rule rows** (5.2, 5.3, 5.4, 5.5, 5.6, 8.6): every row of the finding rules has at least one example that gives
   the expected question, kind, name and file, and examples for what does not count (for example `fetch("https://localhost/x")`,
   a host with `${`, `data-name="email"`, `devDependencies`, a `tests/` file).
10. **Folder result** (6.1, 6.2, 6.3): for any scan, the first line is folder-done-one exactly when there is code and
   1 read file, folder-done for code and more, folder-empty without code; an unreadable line follows exactly when
   `unreadableCount > 0` (folder-unreadable-one for 1); a rules line ends the list exactly when there is code.
11. **Skipped files are never touched** (2.2, 2.3, 8.9): for any generated picked files and dropped folder trees,
   the fake objects of skipped files and files with a not-text extension get no call at all (`text`, `file`, and for
   picked files not even a read of `size`), skipped folders get no `createReader` call, and files over 204,800 bytes
   get no `text` call; every other file is read once.

## Testing strategy
- `src/input/folder-scan.test.ts` (new): properties 1 to 6 and 8 with fast-check and `pbtParams()`.
  Generators build folder files from parts: path parts (normal names, skipped folder names, test folder names,
  rule file names, deploy file names), extensions (code, text, not-text), sizes around 204,800, and texts built from
  random text plus snippets taken from the rule tables (package imports, `package.json` with dependencies and
  devDependencies, input fields, `WWW-Authenticate`, calls to https hosts), so that both Yes and Not sure are reached.
  Unique paths are generated with `fc.uniqueArray` by path.
- `src/input/folder-rules.test.ts` (new): property 9, one example per table row (table-driven), and the "does not
  count" examples. One example is a small server file written in the test with the same kinds of lines as the bakery
  app (an `<input type="tel" name="phone">` in a template string, `'WWW-Authenticate': 'Basic ...'` and
  `fetch('https://api.sendgrid.com/v3/mail/send')`), expecting Q1 Yes, Q2 Yes, Q3 Not sure, Q4 Yes, Q5 Not sure, Q6 Not sure.
- `src/input/folder-purity.test.ts` (new): `folder-scan.ts` and `folder-rules.ts` import only from `./` files in
  `src/input/` and `../engine/types.js`, and do not use `document`, `window`, `navigator`, `localStorage`,
  `sessionStorage`, `indexedDB`, `console`, `process`, `require(`, `XMLHttpRequest`, `Math.random` or `Date`;
  `folder-scan.ts` contains no network call (the word for it appears only as data in `folder-rules.ts`).
- `src/display/folder.test.ts` (new): properties 6, 7 and 10, and examples for 0, 1, 2 and 3 rule files.
- `src/demo/folder.test.ts` (new): property 11 with fast-check, using fake files and fake entries (plain objects
  with getters and functions that record calls), plus examples: a drop of a single file gives null; a read that
  fails leaves the file without text.
- `src/display/texts.test.ts`: the new key tables with `describeKeyTable` against the new section in docs/en/texts.md.
- `src/demo/privacy.test.ts`: unchanged; it lists `src/demo/` and `src/display/`, so it scans the new files.
- `src/demo/contrast.test.ts`: any new colour pair is added there.
- Final check (by hand, Playwright MCP, built page):
  1. `cmd /c "npm run build"`, then `cmd /c "npm run preview"` in the background.
  2. Open http://localhost:4173/ at a desktop size; the folder part is shown.
  3. Set `C:\Users\youta\moonlight-bakery` on `#folder-input` with Playwright's own file setting (a folder path),
     so the page gets the folder as the picker would give it.
  4. Check the folder result, the review request, the 6 answers and the hints; expected:
     folder-done with 5 files (`.gitignore`, `README.md`, `server.js`, `start.bat`, `style.css`; `.env` and
     `.env.example` are skipped), rules-none, and:

     | Q | Answer | Hint |
     |---|---|---|
     | Q1 | Yes | Found a password check in server.js. |
     | Q2 | Yes | Found a phone number field in server.js. |
     | Q3 | Not sure | Nothing found in the code. Answer No only if you are sure. |
     | Q4 | Yes | Found a call to api.sendgrid.com in server.js. |
     | Q5 | Not sure | Nothing found in the code. Answer No only if you are sure. |
     | Q6 | Not sure | True Name cannot tell this from the code. Please answer it yourself. |
  5. Change one answer and check the hints stay.
  6. Check with the network list that the page made no request after loading.
  7. Screenshot of the questions with hints right after the folder is read, saved outside the repository.
  8. Stop the preview server.
