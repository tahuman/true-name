import { describe, expect, it } from "vitest";
import type { QuestionId } from "../engine/types.js";
import { EVIDENCE_RULES } from "./folder-rules.js";
import type { EvidenceKind } from "./folder-rules.js";
import { hasNotTextExtension, isSkipped, readsContents, scanFolder, skipsFolder, splitFolderPath } from "./folder-scan.js";
import type { Evidence, FolderFile } from "./folder-scan.js";

// Examples for every row of the finding rules in design.md (property 9), and for what does not count.

function file(path: string, text: string): FolderFile {
  return { path, size: text.length, text };
}

function scan(...files: readonly FolderFile[]) {
  return scanFolder("app", files);
}

function evidenceOf(question: QuestionId, ...files: readonly FolderFile[]): readonly Evidence[] {
  return scan(...files).evidence[question];
}

function packageJson(dependencies: Record<string, string>, devDependencies: Record<string, string> = {}): string {
  return JSON.stringify({ name: "app", dependencies, devDependencies });
}

describe("library rows: each package name counts from package.json", () => {
  const cases = EVIDENCE_RULES.flatMap((row) =>
    row.packages.map((pattern) => {
      const name = pattern.endsWith("/*") ? `${pattern.slice(0, -1)}some-part` : pattern;
      return [row.question, row.kind, row.name, name] as const;
    }),
  );
  it.each(cases)("%s %s %s: %s", (question, kind, name, packageName) => {
    const found = evidenceOf(question, file("package.json", packageJson({ [packageName]: "1.0.0" })));
    expect(found).toEqual([{ question, kind, name, file: "package.json" }]);
  });
});

describe("where libraries are found", () => {
  it("JavaScript imports: from, bare import, dynamic import and require; scoped names", () => {
    const text = [
      'import Stripe from "stripe";',
      "import 'twilio';",
      'const a = await import("@anthropic-ai/sdk/messages");',
      "const p = require('puppeteer/lib/x');",
    ].join("\n");
    const result = scan(file("src/app.ts", text));
    expect(result.evidence.Q3.map((item) => item.name)).toEqual(["Stripe"]);
    expect(result.evidence.Q4.map((item) => item.name)).toEqual(["Twilio", "Anthropic"]);
    expect(result.evidence.Q5.map((item) => item.name)).toEqual(["Puppeteer"]);
  });

  it("JavaScript imports of local paths do not count", () => {
    expect(evidenceOf("Q3", file("src/app.js", 'import x from "./stripe";\nrequire("/stripe")'))).toEqual([]);
  });

  it("Python imports: import x, import x, y, from x.y import z", () => {
    const text = "import os, stripe\nfrom bs4 import BeautifulSoup\nfrom openai.types import X\n";
    const result = scan(file("main.py", text));
    expect(result.evidence.Q3.map((item) => item.name)).toEqual(["Stripe"]);
    expect(result.evidence.Q4.map((item) => item.name)).toEqual(["OpenAI"]);
    expect(result.evidence.Q5.map((item) => item.name)).toEqual(["Beautiful Soup"]);
  });

  it("requirements.txt: the name at the start of each line", () => {
    const text = "# comment\nScrapy>=2.0\nboto3==1.0 ; python_version>'3'\n-r other.txt\n";
    const result = scan(file("requirements.txt", text));
    expect(result.evidence.Q4.map((item) => item.name)).toEqual(["AWS SDK"]);
    expect(result.evidence.Q5.map((item) => item.name)).toEqual(["Scrapy"]);
  });

  it("requirements files with dev or test in the name do not count", () => {
    expect(evidenceOf("Q5", file("requirements-dev.txt", "scrapy\n"))).toEqual([]);
    expect(evidenceOf("Q5", file("requirements_test.txt", "scrapy\n"))).toEqual([]);
  });

  it("devDependencies in package.json do not count", () => {
    expect(evidenceOf("Q3", file("package.json", packageJson({}, { stripe: "1" })))).toEqual([]);
  });

  it("a package.json that is not JSON gives nothing", () => {
    expect(evidenceOf("Q3", file("package.json", '{ "dependencies": { "stripe": '))).toEqual([]);
  });

  it("package names compare ignoring case", () => {
    expect(evidenceOf("Q3", file("package.json", packageJson({ Stripe: "1" })))[0]?.name).toBe("Stripe");
  });

  it("a scope alone (@stripe/) does not count as a package in the scope", () => {
    expect(evidenceOf("Q3", file("package.json", packageJson({ "@stripe/": "1" })))).toEqual([]);
  });
});

describe("Q1 rows", () => {
  it("a password input field", () => {
    expect(evidenceOf("Q1", file("login.html", '<input type="password" name="pw">'))).toEqual([
      { question: "Q1", kind: "password", name: "", file: "login.html" },
    ]);
  });

  it("a password check sent by the server (WWW-Authenticate)", () => {
    const text = "res.writeHead(401, { 'WWW-Authenticate': 'Basic realm=\"x\"' });";
    expect(evidenceOf("Q1", file("server.js", text))).toEqual([
      { question: "Q1", kind: "password", name: "", file: "server.js" },
    ]);
  });

  it.each(["Dockerfile", "Procfile", "vercel.json", "netlify.toml", "render.yaml", "fly.toml"])(
    "a setting for putting the app online: %s, by name only",
    (name) => {
      expect(evidenceOf("Q1", { path: `deploy/${name}`, size: 10 })).toEqual([
        { question: "Q1", kind: "deploy", name: "", file: `deploy/${name}` },
      ]);
    },
  );

  it("the password evidence is one hint, from the first file in path order", () => {
    const found = evidenceOf(
      "Q1",
      file("b.js", "'WWW-Authenticate'"),
      file("a.html", '<input type="password">'),
      file("package.json", packageJson({ bcrypt: "1" })),
    );
    expect(found).toEqual([{ question: "Q1", kind: "password", name: "", file: "a.html" }]);
  });

  it("hints follow the order of the rule table", () => {
    const found = evidenceOf(
      "Q1",
      { path: "Dockerfile", size: 1 },
      file("package.json", packageJson({ passport: "1", "next-auth": "1" })),
      file("a.html", '<input type="password">'),
    );
    expect(found.map((item) => [item.kind, item.name])).toEqual([
      ["password", ""],
      ["library", "NextAuth.js"],
      ["library", "Passport"],
      ["deploy", ""],
    ]);
  });
});

describe("Q2 rows: input fields", () => {
  const cases: readonly (readonly [string, EvidenceKind])[] = [
    ['<input type="email">', "email-field"],
    ["<input type='tel'>", "phone-field"],
    ['<input name="user_email">', "email-field"],
    ['<input name="phoneNumber">', "phone-field"],
    ['<textarea name="address"></textarea>', "address-field"],
    ['<select name="Address_Country">', "address-field"],
    ['<INPUT TYPE="EMAIL">', "email-field"],
    ['<input type={"tel"} />', "phone-field"],
    ["<input type={`email`} />", "email-field"],
    ['<input name="email_address">', "email-field"],
    ['<input type="text" name="contact_phone_address">', "phone-field"],
    ['<input\n  value="${values.x || \'\'}"\n  type="tel"\n>', "phone-field"],
    ['<input onChange={(e) => set(e.target.value > 1)} type="email" />', "email-field"],
  ];
  it.each(cases)("%s gives %s", (tag, kind) => {
    expect(evidenceOf("Q2", file("form.jsx", tag))).toEqual([{ question: "Q2", kind, name: "", file: "form.jsx" }]);
  });

  it.each([
    '<input data-name="email">',
    '<input type="text" name="name">',
    '<label>email</label><input type="text">',
    '<inputs type="email">',
    "email phone address",
  ])("%s gives nothing", (tag) => {
    expect(evidenceOf("Q2", file("form.html", tag))).toEqual([]);
  });

  it("fields count in templates and other code, not in text files", () => {
    expect(evidenceOf("Q2", file("views/form.ejs", '<input type="email">'))).toHaveLength(1);
    expect(evidenceOf("Q2", file("app.php", '<input type="email">'))).toHaveLength(1);
    expect(evidenceOf("Q2", file("notes.md", '<input type="email">'))).toEqual([]);
  });

  it("the three kinds are hinted in the order email, phone, address", () => {
    const text = '<input name="address"><input type="tel"><input type="email">';
    expect(evidenceOf("Q2", file("f.html", text)).map((item) => item.kind)).toEqual([
      "email-field",
      "phone-field",
      "address-field",
    ]);
  });
});

describe("Q4: calls to other sites", () => {
  it.each([
    ['fetch("https://api.example.com/v1")', "api.example.com"],
    ["fetch('https://API.Example.com:8443/x')", "api.example.com"],
    ["await window.fetch(`https://hooks.slack.com/${id}`)", "hooks.slack.com"],
    ['axios("https://a.example.org?x=1")', "a.example.org"],
    ['axios.post( "https://b.example.org#x" )', "b.example.org"],
    ['axios.request("https://c.example.org")', "c.example.org"],
  ])("%s is a call to %s", (code, host) => {
    expect(evidenceOf("Q4", file("src/api.ts", code))).toEqual([
      { question: "Q4", kind: "external-call", name: host, file: "src/api.ts" },
    ]);
  });

  it.each([
    'fetch("https://localhost:3000/x")',
    'fetch("https://127.0.0.1/x")',
    'fetch("https://[::1]:8080/x")',
    'fetch("https://0.0.0.0/x")',
    "fetch(`https://${host}/x`)",
    'fetch("http://api.example.com")',
    'fetch(url)',
    'prefetch("https://api.example.com")',
    'const u = "https://api.example.com"',
    'axios.create({ baseURL: "https://api.example.com" })',
  ])("%s does not count", (code) => {
    expect(evidenceOf("Q4", file("src/api.js", code))).toEqual([]);
  });

  it("calls count in pages but not in Python or text files", () => {
    expect(evidenceOf("Q4", file("index.html", '<script>fetch("https://x.example")</script>'))).toHaveLength(1);
    expect(evidenceOf("Q4", file("main.py", 'fetch("https://x.example")'))).toEqual([]);
    expect(evidenceOf("Q4", file("README.md", 'fetch("https://x.example")'))).toEqual([]);
  });

  it("libraries come first, then calls in host order", () => {
    const text = 'import sg from "@sendgrid/mail";\nfetch("https://z.example");\nfetch("https://a.example");';
    expect(evidenceOf("Q4", file("a.js", text)).map((item) => item.name)).toEqual(["SendGrid", "a.example", "z.example"]);
  });
});

describe("Q6", () => {
  it("is Not sure even when everything else is found", () => {
    const result = scan(file("package.json", packageJson({ stripe: "1", openai: "1", cheerio: "1" })));
    expect(result.answers.Q6).toBe("Not sure");
    expect(result.evidence.Q6).toEqual([]);
  });
});

describe("test files are never evidence", () => {
  it.each(["test/a.js", "tests/a.js", "src/__tests__/a.js", "src/a.test.js", "src/a.spec.ts", "Tests/a.js"])(
    "%s",
    (path) => {
      const result = scan(
        file(path, 'import "stripe"; fetch("https://x.example"); <input type="email"> WWW-Authenticate'),
        { path: path.replace(/[^/]*$/, "Dockerfile"), size: 1 },
      );
      const isTestFolder = /(^|\/)(test|tests|__tests__)\//i.test(path);
      expect(result.evidence.Q2).toEqual([]);
      expect(result.evidence.Q3).toEqual([]);
      expect(result.evidence.Q4).toEqual([]);
      expect(result.evidence.Q1.map((item) => item.kind)).toEqual(isTestFolder ? [] : ["deploy"]);
    },
  );
});

describe("skipping and reading", () => {
  it.each([
    ".env",
    ".env.local",
    "config/.ENV.production",
    "certs/server.pem",
    "certs/server.key",
    "id_rsa",
    "id_ed25519.pub",
    "src/secret-config.js",
    "src/Credentials.json",
    "node_modules/stripe/index.js",
    "src/vendor/x.js",
    "data/users.json",
    "uploads/a.js",
    "backups/a.js",
    "logs/a.log",
    ".venv/lib/a.py",
    ".git/config",
    "dist/app.js",
    "build/app.js",
    ".next/app.js",
    "coverage/x.html",
    "my-secrets/a.js",
  ])("%s is skipped", (path) => {
    expect(isSkipped(path)).toBe(true);
    expect(readsContents(path, 10)).toBe(false);
  });

  it.each(["src/app.js", ".env-example.md", "src/database.js", "Dockerfile", "keys.js", "src/dataset/a.js"])(
    "%s is not skipped",
    (path) => {
      expect(isSkipped(path)).toBe(false);
    },
  );

  it("skipsFolder checks every part of a folder path", () => {
    expect(skipsFolder("src/node_modules")).toBe(true);
    expect(skipsFolder("node_modules")).toBe(true);
    expect(skipsFolder("config/secrets")).toBe(true);
    expect(skipsFolder("src/components")).toBe(false);
  });

  it.each(["a.png", "a.PDF", "font.woff2", "a.zip", "a.sqlite", "a.mp4", "a.exe"])("%s has a not-text extension", (path) => {
    expect(hasNotTextExtension(path)).toBe(true);
    expect(readsContents(path, 10)).toBe(false);
  });

  it("files of 204,800 bytes are read, larger ones are not", () => {
    expect(readsContents("a.js", 204_800)).toBe(true);
    expect(readsContents("a.js", 204_801)).toBe(false);
  });

  it("splitFolderPath takes the folder name off the front", () => {
    expect(splitFolderPath("app/src/a.ts")).toEqual({ folder: "app", path: "src/a.ts" });
    expect(splitFolderPath("/app/src/a.ts")).toEqual({ folder: "app", path: "src/a.ts" });
    expect(splitFolderPath("app\\b.js")).toEqual({ folder: "app", path: "b.js" });
    expect(splitFolderPath("app")).toBeNull();
    expect(splitFolderPath("")).toBeNull();
  });
});

describe("rule files", () => {
  it.each([
    "CLAUDE.md",
    "packages/web/claude.md",
    "AGENTS.md",
    ".cursorrules",
    "web/.cursorrules",
    ".cursor/rules/style.mdc",
    ".cursor/rules/deep/more.md",
    ".kiro/steering/product.md",
    ".github/copilot-instructions.md",
  ])("%s is a rule file", (path) => {
    expect(scan({ path, size: 10 }).ruleFiles).toEqual([path]);
  });

  it.each([
    ".kiro/steering/deep/x.md",
    ".kiro/steering/x.txt",
    ".kiro/specs/a/design.md",
    ".cursor/rules",
    "docs/.github/copilot-instructions.md",
    "README.md",
    "node_modules/x/CLAUDE.md",
  ])("%s is not a rule file", (path) => {
    expect(scan({ path, size: 10 }).ruleFiles).toEqual([]);
  });

  it("rule files are listed in path order", () => {
    const result = scan({ path: "CLAUDE.md", size: 1 }, { path: ".kiro/steering/b.md", size: 1 }, { path: "AGENTS.md", size: 1 });
    expect(result.ruleFiles).toEqual([".kiro/steering/b.md", "AGENTS.md", "CLAUDE.md"]);
  });
});

describe("counts", () => {
  it("counts read files, unreadable files and code", () => {
    const result = scan(
      file("a.js", "x"),
      file("README.md", "x"),
      { path: "b.js", size: 3 },
      { path: "big.js", size: 300_000 },
      { path: "logo.png", size: 3 },
      { path: ".env", size: 3, text: "SECRET=1" },
    );
    expect(result.readCount).toBe(2);
    expect(result.unreadableCount).toBe(1);
    expect(result.hasCode).toBe(true);
  });

  it("text files alone are not code", () => {
    expect(scan(file("README.md", "x"), file("notes.txt", "y")).hasCode).toBe(false);
  });
});

describe("a small server like the bakery app", () => {
  const server = [
    "const http = require('node:http');",
    "const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';",
    "const form = `<input type=\"text\" name=\"name\" required value=\"${escapeHtml(values.name || '')}\">",
    "  <input type=\"tel\" name=\"phone\" required maxlength=\"25\" value=\"${escapeHtml(values.phone || '')}\">`;",
    "const response = await fetch('https://api.sendgrid.com/v3/mail/send', { method: 'POST' });",
    "return send(res, 401, page('Login needed', '<h1>Password required</h1>'), {",
    "  'WWW-Authenticate': 'Basic realm=\"Orders\", charset=\"UTF-8\"',",
    "});",
  ].join("\n");

  it("gives Q1 Yes, Q2 Yes, Q3 Not sure, Q4 Yes, Q5 Not sure and Q6 Not sure", () => {
    const result = scan(
      file("server.js", server),
      file("README.md", "Uses Stripe some day"),
      { path: ".env", size: 20, text: "STRIPE_KEY=sk_live_x\nimport stripe" },
      file(".gitignore", ".env\n"),
    );
    expect(result.answers).toEqual({ Q1: "Yes", Q2: "Yes", Q3: "Not sure", Q4: "Yes", Q5: "Not sure", Q6: "Not sure" });
    expect(result.evidence.Q1).toEqual([{ question: "Q1", kind: "password", name: "", file: "server.js" }]);
    expect(result.evidence.Q2).toEqual([{ question: "Q2", kind: "phone-field", name: "", file: "server.js" }]);
    expect(result.evidence.Q4).toEqual([{ question: "Q4", kind: "external-call", name: "api.sendgrid.com", file: "server.js" }]);
    expect(result.readCount).toBe(3);
  });
});
