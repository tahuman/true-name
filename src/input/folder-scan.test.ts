import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { QUESTION_IDS } from "../engine/types.js";
import { pbtParams } from "../test-support/num-runs.js";
import { isSkipped, readsContents, scanFolder } from "./folder-scan.js";
import type { FolderFile, FolderScan } from "./folder-scan.js";

// Property tests for the folder scanner (design.md, "Correctness properties" 1 to 5 and 8).

const FOLDER_PARTS = [
  "src", "app", "lib", "components", "pages", "node_modules", "dist", "data", "vendor", "secrets",
  "test", "tests", "__tests__", ".kiro", "steering", ".cursor", "rules", ".github",
];
const FILE_NAMES = [
  "index.js", "app.ts", "form.html", "view.ejs", "main.py", "package.json", "requirements.txt",
  "requirements-dev.txt", "README.md", "Dockerfile", "vercel.json", "CLAUDE.md", "AGENTS.md", ".cursorrules",
  "product.md", "copilot-instructions.md", ".env", ".env.local", "server.key", "id_rsa", "credentials.json",
  "logo.png", "guide.pdf", "font.woff2", "a.test.js", "b.spec.ts", "style.css",
];

/** Lines that trigger the finding rules, so that both Yes and Not sure are reached. */
const SNIPPETS = [
  'import Stripe from "stripe";',
  "const t = require('twilio');",
  'import "@supabase/supabase-js";',
  "import cheerio from 'cheerio';",
  "from bs4 import BeautifulSoup",
  "import openai",
  "scrapy==2.11",
  "boto3>=1",
  '{ "dependencies": { "braintree": "1" }, "devDependencies": { "puppeteer": "1" } }',
  '{ "dependencies": {}, "devDependencies": { "stripe": "1" } }',
  '<input type="email" name="mail">',
  "<input type='tel'>",
  '<textarea name="home_address"></textarea>',
  '<input type="password">',
  "res.setHeader('WWW-Authenticate', 'Basic');",
  'fetch("https://api.example.com/x")',
  "axios.get('https://news.example.org/feed')",
  'fetch("https://localhost:3000/x")',
];

const pathArb = fc
  .tuple(fc.array(fc.constantFrom(...FOLDER_PARTS), { maxLength: 3 }), fc.constantFrom(...FILE_NAMES))
  .map(([folders, name]) => [...folders, name].join("/"));

const textArb = fc
  .array(fc.oneof(fc.constantFrom(...SNIPPETS), fc.string({ maxLength: 20 })), { maxLength: 5 })
  .map((lines) => lines.join("\n"));

const sizeArb = fc.oneof(fc.nat({ max: 5_000 }), fc.integer({ min: 204_790, max: 204_810 }));

const fileArb: fc.Arbitrary<FolderFile> = fc
  .record({ path: pathArb, size: sizeArb, text: fc.option(textArb, { nil: undefined }) })
  .map(({ path, size, text }) => (text === undefined ? { path, size } : { path, size, text }));

const filesArb = fc.uniqueArray(fileArb, { selector: (file) => file.path, maxLength: 12 });

function scan(files: readonly FolderFile[]): FolderScan {
  return scanFolder("app", files);
}

function isTestPath(path: string): boolean {
  const parts = path.toLowerCase().split("/");
  const name = parts[parts.length - 1] ?? "";
  return parts.slice(0, -1).some((part) => ["test", "tests", "__tests__"].includes(part)) || /\.(test|spec)\./.test(name);
}

function isReadFile(file: FolderFile): boolean {
  return readsContents(file.path, file.size) && typeof file.text === "string";
}

describe("property 1: files that are not read do not matter (2.1, 2.4, 2.7, 8.1)", () => {
  it("any text in skipped, not-text and too large files gives the same scan", () => {
    fc.assert(
      fc.property(filesArb, fc.array(fc.option(textArb, { nil: undefined }), { minLength: 12, maxLength: 12 }), (files, texts) => {
        const changed = files.map((file, index): FolderFile => {
          if (readsContents(file.path, file.size)) {
            return file;
          }
          const text = texts[index];
          return text === undefined ? { path: file.path, size: file.size } : { path: file.path, size: file.size, text };
        });
        expect(scan(changed)).toEqual(scan(files));
      }),
      pbtParams(),
    );
  });

  it("removing every skipped file gives the same scan", () => {
    fc.assert(
      fc.property(filesArb, (files) => {
        expect(scan(files.filter((file) => !isSkipped(file.path)))).toEqual(scan(files));
      }),
      pbtParams(),
    );
  });
});

describe("property 2: Yes only with evidence, never No (4.1, 4.2, 4.4, 8.2)", () => {
  it("for any files", () => {
    fc.assert(
      fc.property(filesArb, (files) => {
        const result = scan(files);
        const byPath = new Map(files.map((file) => [file.path, file]));
        for (const question of QUESTION_IDS) {
          const answer = result.answers[question];
          expect(answer).not.toBe("No");
          expect(answer).toBe(question !== "Q6" && result.evidence[question].length > 0 ? "Yes" : "Not sure");
          for (const item of result.evidence[question]) {
            expect(item.question).toBe(question);
            const source = byPath.get(item.file);
            expect(source).toBeDefined();
            expect(isSkipped(item.file)).toBe(false);
            expect(isTestPath(item.file)).toBe(false);
            if (item.kind !== "deploy" && source !== undefined) {
              expect(isReadFile(source)).toBe(true);
            }
          }
        }
      }),
      pbtParams(),
    );
  });

  it("with no files at all, every answer is Not sure", () => {
    expect(Object.values(scan([]).answers)).toEqual(Array(6).fill("Not sure"));
  });

  // Both answers are reached for every question from Q1 to Q5, with fixed files instead of chance.
  // (This used to count what 300 random cases happened to give. A Q3 Yes needs a payment library in a read code
  // file, which the generators make in about 1.2 % of cases, so about 3 runs in 100 saw no Q3 Yes and failed,
  // for example with seed 4; Q5 failed the same way, for example with seed 94. The scanner was right.)
  const ONE_FILE_PER_QUESTION: readonly (readonly ["Q1" | "Q2" | "Q3" | "Q4" | "Q5", FolderFile])[] = [
    ["Q1", { path: "src/form.html", size: 30, text: '<input type="password">' }],
    ["Q2", { path: "src/signup.html", size: 30, text: '<input type="email" name="mail">' }],
    ["Q3", { path: "src/pay.js", size: 30, text: 'import Stripe from "stripe";' }],
    ["Q4", { path: "src/call.js", size: 40, text: 'fetch("https://api.example.com/x")' }],
    ["Q5", { path: "src/collect.js", size: 40, text: "import cheerio from 'cheerio';" }],
  ];

  it.each(ONE_FILE_PER_QUESTION.map(([question, file]) => [question, file] as const))(
    "%s: one read code file with its finding gives Yes, and the files of the other questions give Not sure",
    (question, file) => {
      expect(scan([file]).answers[question]).toBe("Yes");
      const others = ONE_FILE_PER_QUESTION.filter(([other]) => other !== question).map(([, otherFile]) => otherFile);
      expect(scan(others).answers[question]).toBe("Not sure");
    },
  );
});

describe("property 3: Q6 is always Not sure (4.3, 8.3)", () => {
  it("for any files", () => {
    fc.assert(
      fc.property(filesArb, (files) => {
        const result = scan(files);
        expect(result.answers.Q6).toBe("Not sure");
        expect(result.evidence.Q6).toEqual([]);
      }),
      pbtParams(),
    );
  });
});

describe("property 4: same files, same scan (2.8, 8.4)", () => {
  it("in any order", () => {
    fc.assert(
      fc.property(
        filesArb.chain((files) =>
          fc.tuple(fc.constant(files), fc.shuffledSubarray(files, { minLength: files.length, maxLength: files.length })),
        ),
        ([files, shuffled]) => {
          const first = scan(files);
          expect(scan(files)).toEqual(first);
          expect(scan(shuffled)).toEqual(first);
        },
      ),
      pbtParams(),
    );
  });
});

describe("property 5: test files and dev packages do not matter (2.5, 2.6, 8.5)", () => {
  // Test files in a test folder (any name, also Dockerfile and package.json) or with .test. or .spec. in the name.
  const extraTestFiles = fc.array(
    fc.tuple(
      fc.constantFrom(
        (i: number) => `tests/extra-${i}/app.js`,
        (i: number) => `tests/extra-${i}/Dockerfile`,
        (i: number) => `src/__tests__/extra-${i}/package.json`,
        (i: number) => `test/extra-${i}/form.html`,
        (i: number) => `src/extra-${i}.test.js`,
        (i: number) => `web/extra-${i}.spec.py`,
      ),
      textArb,
    ),
    { maxLength: 4 },
  );

  it("adding test files with any text leaves answers and evidence equal", () => {
    fc.assert(
      fc.property(filesArb, extraTestFiles, (files, extras) => {
        const added = extras.map(([pathOf, text], index): FolderFile => ({ path: pathOf(index), size: text.length, text }));
        const before = scan(files);
        const after = scan([...files, ...added]);
        expect(after.answers).toEqual(before.answers);
        expect(after.evidence).toEqual(before.evidence);
      }),
      pbtParams(),
    );
  });

  it("adding a package.json whose packages are all devDependencies leaves answers and evidence equal", () => {
    const names = fc.array(fc.constantFrom("stripe", "openai", "cheerio", "next-auth", "@sendgrid/mail", "bcrypt", "x"), { maxLength: 6 });
    fc.assert(
      fc.property(filesArb, names, (files, packages) => {
        const text = JSON.stringify({ dependencies: {}, devDependencies: Object.fromEntries(packages.map((name) => [name, "1"])) });
        const before = scan(files);
        const after = scan([...files, { path: "extra-dev/package.json", size: text.length, text }]);
        expect(after.answers).toEqual(before.answers);
        expect(after.evidence).toEqual(before.evidence);
      }),
      pbtParams(),
    );
  });
});

describe("property 8: one evidence per label, from the first file that holds it (4.5)", () => {
  it("the folder's evidence is what the files give one by one, each with the first file in path order", () => {
    fc.assert(
      fc.property(filesArb, (files) => {
        const result = scan(files);
        const sorted = [...files].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
        for (const question of QUESTION_IDS) {
          const labels = result.evidence[question].map((item) => `${item.kind} ${item.name}`);
          expect(new Set(labels).size).toBe(labels.length);
          const expected = new Map<string, string>();
          for (const file of sorted) {
            for (const item of scan([file]).evidence[question]) {
              const label = `${item.kind} ${item.name}`;
              if (!expected.has(label)) {
                expected.set(label, file.path);
              }
            }
          }
          expect(new Map(result.evidence[question].map((item) => [`${item.kind} ${item.name}`, item.file]))).toEqual(expected);
        }
      }),
      pbtParams(),
    );
  });

  it("rule files are given, not skipped and in path order", () => {
    fc.assert(
      fc.property(filesArb, (files) => {
        const { ruleFiles } = scan(files);
        expect([...ruleFiles].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))).toEqual(ruleFiles);
        for (const path of ruleFiles) {
          expect(files.some((file) => file.path === path)).toBe(true);
          expect(isSkipped(path)).toBe(false);
        }
      }),
      pbtParams(),
    );
  });
});
