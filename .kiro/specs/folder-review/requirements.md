# Requirements Document

Spec: Review help from your app's folder

## Introduction
This is the sixth spec. Users who cannot program get stuck in two places: how to answer the 6 questions, and how much
of the app to ask their AI to review.

This spec lets the user give the demo page their app's folder. The page looks at the folder inside the browser only and:
- A. finds the project's rule files (for example CLAUDE.md) and adds one sentence to the review request that points
  the AI to them;
- B. fills in the 6 answers, each with a hint under the question that says what was found and in which file.

The page never puts code into the review request, never calls an AI, sends nothing and saves nothing. The results live
in page memory only and are gone after a reload.

All new texts were given by the user and go into docs/en/texts.md word for word (design.md lists them).
No other new texts are written. Library names and web addresses are shown as written in the rule table or the code.

Out of scope: the CLI, any change to `src/engine/`, reading folders on phones and tablets, putting code or file contents
into the review request, and everything under "Out of scope" in product.md.

## Glossary
- **Review comment**, **Answers**, **Engine**, **Demo page**, **Display code**, **Page code**: as in specs 1 to 5.
- **Review request**: the request text in Step 1 that the user gives to their AI (`#review-request`), and the text its copy button copies.
- **Folder part**: the new part of Step 1 with the folder button, the drop place and their texts.
- **Chosen folder**: the folder the user picks with the folder button or drops on the drop place.
- **Folder file**: a file inside the chosen folder, at any depth, named by its path inside the chosen folder with `/` between parts (for example `src/app.ts`).
- **Skipped file**: a folder file whose path matches the skip-by-name list in design.md, or that lies in a skipped folder. The page does not open it and treats it as if it were not there.
- **Read file**: a folder file that is not skipped, has no not-text extension and is 200 KB (204,800 bytes) or smaller. Only read files have their contents looked at.
- **Code file**: a read file whose extension is in the code extension list in design.md.
- **Test file**: a folder file inside a test folder (`test/`, `tests/`, `__tests__/`) or with `.test.` or `.spec.` in its name.
- **Rule file**: a folder file that matches the rule file list in design.md (for example `CLAUDE.md`).
- **Evidence**: one thing found by the rule table that supports answering Yes to a question, with the file where it was found.
- **Label**: the short name of a piece of evidence in a hint: a label- text from docs/en/texts.md, or a library name from the rule table.
- **Hint**: the lines under a question that say what was found (hint-found), that nothing was found (hint-none), or that the page cannot tell (hint-q6).
- **Folder result**: what the page shows after reading a chosen folder: folder-done and a rules line, or folder-empty.
- **Scanner**: the pure functions in `src/input/` that decide which files are read and what is found in them.

## Requirements

### Requirement 1: Choose the app's folder
**User Story:** As a non-engineer who built an app with AI, I want to give the page my app's folder,
so that the page can help me answer the questions and write the review request.

#### Acceptance Criteria
1. WHILE the browser can choose a folder (the file input supports `webkitdirectory`) and its main pointer is fine, THE demo page SHALL show the folder part in Step 1, after howto-heading and before howto-lead and the review request.
2. WHILE the browser cannot choose a folder, or its main pointer is coarse (phones and tablets), THE demo page SHALL keep the folder part hidden.
3. THE folder part SHALL show folder-lead, folder-needs-ai, a button with folder-button, a drop place with folder-drop, folder-privacy and, right after it, folder-browser-note.
4. WHEN the user presses the folder button, THE demo page SHALL open the browser's folder picker.
5. WHEN the user drops one or more items on the drop place, THE demo page SHALL read the first dropped folder.
6. WHEN no dropped item is a folder, THE folder result SHALL show folder-not-folder, and THE answers, hints and review request SHALL stay as they were.
7. WHILE a chosen folder is being read, THE folder result SHALL show folder-reading, THE folder button SHALL be disabled and further drops SHALL be ignored.
8. WHEN a folder is chosen after an earlier one, THE new folder result, review request, answers and hints SHALL replace the earlier ones.
9. THE page code SHALL read the folder files inside the browser only, SHALL keep the results in memory only, and SHALL NOT send, store or log them; a reload SHALL forget them.

### Requirement 2: Which files are read
**User Story:** As a non-engineer, I want the page to stay away from my secrets and from files that are not my code,
so that I can give it my folder without worry and the answers are not misled.

#### Acceptance Criteria
1. THE scanner SHALL treat every folder file on the skip-by-name list in design.md, and every file inside a skipped folder, as a skipped file: its contents SHALL NOT be read, and it SHALL NOT be counted, used as evidence or listed as a rule file.
2. WHEN a dropped folder is read, THE page code SHALL NOT open skipped folders.
3. THE page code SHALL decide from the path alone, before touching the file, that a file is skipped or has a not-text extension, and SHALL then call no function on it that opens or reads it (`File.text()`, `FileEntry.file()` or similar); for a file larger than 200 KB it SHALL NOT call `File.text()` or any other function that reads its contents.
4. THE scanner SHALL NOT read the contents of files with a not-text extension (design.md) or of files larger than 200 KB (204,800 bytes).
5. THE scanner SHALL NOT use test files as evidence, neither their contents nor their names.
6. THE scanner SHALL NOT use packages listed under `devDependencies` in package.json, or in requirements files whose name contains `dev` or `test`, as evidence.
7. THE contents of skipped files, of files with a not-text extension and of files larger than 200 KB SHALL NOT change the result, whatever they contain.
8. THE scanner SHALL give the same result for the same folder files, in whatever order the files are given.
9. THE scanner SHALL be pure functions in `src/input/`: no DOM, no Node.js APIs, no network, no storage, no console, no randomness and no current time.

### Requirement 3: Project rules in the review request
**User Story:** As a non-engineer whose app has rule files for its AI, I want the review request to point my AI to them,
so that the review stays within what my project's rules decide.

#### Acceptance Criteria
1. THE scanner SHALL find as rule files: `CLAUDE.md` and `AGENTS.md` in any folder, `.cursorrules` in any folder, every `.md` file directly inside `.kiro/steering/`, every file inside `.cursor/rules/`, and `.github/copilot-instructions.md`, as listed in design.md.
2. WHEN rule files are found, THE review request SHALL be the current review request with request-rules (with `{files}` filled in) added on its own line just before its last line, so that "Output only the JSON." always stays the last line.
3. WHEN no rule file is found, THE review request SHALL be exactly the current review request.
4. THE `{files}` placeholder SHALL be filled with the paths of the rule files inside the chosen folder, in path order, joined with ", " and with " and " before the last one.
5. WHEN rule files are found, THE folder result SHALL show rules-found with `{files}` filled in the same way; otherwise it SHALL show rules-none.
6. THE review copy button SHALL copy the review request as it is shown at the moment of the click.
7. THE review request SHALL NOT contain any contents of any folder file.

### Requirement 4: Answers and hints
**User Story:** As a non-engineer who is not sure how to answer the questions, I want the page to fill in the answers and show why,
so that I can check each answer and change it if it is wrong.

#### Acceptance Criteria
1. WHEN the scanner finds evidence for one of Q1 to Q5, THE demo page SHALL set that answer to Yes and SHALL show one hint-found line per label under the question, with `{label}` and `{file}` filled in.
2. WHEN the scanner finds no evidence for one of Q1 to Q5, THE demo page SHALL set that answer to Not sure and SHALL show hint-none under the question.
3. THE demo page SHALL always set Q6 to Not sure and show hint-q6 under it; THE scanner SHALL never give evidence for Q6.
4. FOR any folder files whatever (any paths, sizes and contents, including none), THE scanner SHALL NOT give the answer No to any question, and THE demo page SHALL NOT set any answer to No by itself.
5. FOR each question and label, THE hint SHALL name the first file in path order where that label was found; THE hint lines SHALL follow the order of the rule table, and calls to other sites SHALL follow the order of their addresses.
6. THE hints of a question SHALL be shown under the question and SHALL be linked to it for screen readers.
7. WHEN the user changes an answer after a folder was read, THE demo page SHALL keep the hints as they are and SHALL re-sort the cards as it does today.
8. WHEN the answers are filled in, THE demo page SHALL re-sort the cards at once, the same way as when the user changes an answer.

### Requirement 5: Rules for finding evidence
**User Story:** As the developer, I want the finding rules in one data table,
so that they are easy to read, check and extend.

#### Acceptance Criteria
1. THE rules SHALL be kept as data tables in `src/input/`, and design.md SHALL list every rule.
2. THE rules for Q1 SHALL include at least: a login or password check (a password input field, a password check sent by the server, or a password or login library), and a setting for putting the app online (`Dockerfile`, `Procfile`, `vercel.json`, `netlify.toml`, `render.yaml`, `fly.toml`).
3. THE rules for Q2 SHALL include at least: input fields with `type="email"`, `type="tel"`, or a `name` that contains `email`, `phone` or `address`.
4. THE rules for Q3 SHALL include at least the libraries of Stripe, PayPal, Braintree, Square, Adyen and Razorpay.
5. THE rules for Q4 SHALL include at least the libraries of SendGrid, Twilio, Mailgun, Resend, OpenAI, Anthropic, Firebase, Supabase, Auth0 and the AWS SDK, and calls with `fetch` or `axios` to an `https://` address whose host is not this computer (`localhost`, `127.0.0.1`, `[::1]`, `0.0.0.0`).
6. THE rules for Q5 SHALL include at least the libraries Cheerio, Puppeteer, Scrapy and Beautiful Soup.
7. THE label of each kind of evidence SHALL be as in design.md: label-email-field, label-phone-field, label-address-field, label-password, label-deploy, label-external-call with `{host}`, or the library name from the rule table.

### Requirement 6: Folder result
**User Story:** As a non-engineer, I want to see that the page has looked at my folder,
so that I know the answers and the request now come from my app.

#### Acceptance Criteria
1. WHEN the chosen folder has at least one code file, THE folder result SHALL show folder-done with `{count}` (the number of read files) and `{name}` (the chosen folder's name) filled in, or folder-done-one with `{name}` filled in when exactly 1 file was read, followed by rules-found or rules-none.
2. WHEN the chosen folder has no code file, THE folder result SHALL show folder-empty and no rules line, THE review request SHALL be the current review request, THE hints SHALL be removed, and THE answers SHALL stay as they were.
3. WHEN files that should have been read could not be read (the read failed), THE folder result SHALL show folder-unreadable with `{count}` filled in, or folder-unreadable-one when it is 1 file, right after the first line; these files SHALL count as not read.
4. THE folder result SHALL be announced to screen readers when it changes.

### Requirement 7: Texts and boundaries
**User Story:** As the developer, I want the new texts in one place and the rest of the code untouched,
so that the page stays consistent and the change stays small.

#### Acceptance Criteria
1. THE texts in design.md ("Texts") SHALL be added to docs/en/texts.md exactly as listed there, and THE display code SHALL take them word for word from there.
2. THE text test SHALL check every new text against docs/en/texts.md, and every key of the new tables SHALL have a constant.
3. THE page SHALL NOT show any other new text; library names from the rule table and hosts from the code MAY be shown as they are.
4. THE files in `src/engine/` and the non-test files in `src/cli/` SHALL NOT change.
5. THE page code SHALL keep the privacy rules of specs 4 and 5 (no storage, no network requests after loading, no console output, no address changes, all file-derived text inserted as plain text), and THE existing privacy test SHALL pass and scan the new page files.
6. THE code SHALL NOT use the tool name in any file, folder, function, variable or type name.
7. `.kiro/steering/structure.md` SHALL list every new file.

### Requirement 8: Checks
**User Story:** As the developer, I want property tests and a check with a real app folder,
so that the folder help is known to work before it is published.

#### Acceptance Criteria
1. THE tests SHALL check with fast-check that the contents of skipped files, of files with a not-text extension and of files over 200 KB never change the result.
2. THE tests SHALL check with fast-check that a question is Yes only when it has evidence, that every evidence points to a folder file that is neither skipped nor a test file, and that no answer is ever No for any generated input.
3. THE tests SHALL check with fast-check that Q6 is always Not sure with no evidence.
4. THE tests SHALL check with fast-check that the same folder files give the same result, in any order.
5. THE tests SHALL check with fast-check that adding test files or `devDependencies`, whatever they contain, never changes the answers or the hints.
6. THE tests SHALL check each row of the rule table with at least one example.
7. `cmd /c "npm test"` and `cmd /c "npm run build"` SHALL pass.
8. THE final check SHALL run the built page with Playwright MCP, choose `C:\Users\youta\moonlight-bakery`, report the answers and hints as a table, and save a screenshot of the questions right after the folder is read, outside the repository.
9. THE tests SHALL check, with fake files and folder entries whose functions record each call, that the folder reading code never calls a function that opens or reads a skipped file or a file with a not-text extension, never opens a skipped folder, and never reads the contents of a file larger than 200 KB.
