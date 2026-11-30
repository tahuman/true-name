import type { QuestionId } from "../engine/types.js";

// The rules for looking at an app's folder, as data only.
// The list in .kiro/specs/folder-review/design.md ("Finding rules") describes every entry.
// All names here are lower case; the scanner compares names ignoring ASCII case.

/** Files larger than this many bytes are not read. */
export const MAX_READ_BYTES = 204_800;

// ---------- Skip by name: never opened, never counted ----------

/** Folders that are skipped at any depth. */
export const SKIPPED_FOLDERS: readonly string[] = [
  "data", "uploads", "backups", "logs", "node_modules", "vendor",
  ".venv", ".git", "dist", "build", ".next", "coverage",
];

/** A folder or file whose name contains one of these words is skipped. */
export const SKIPPED_NAME_WORDS: readonly string[] = ["secret", "credential"];

/** A folder or file with exactly this name is skipped. */
export const SKIPPED_EXACT_NAMES: readonly string[] = [".env"];

/** A folder or file whose name starts with one of these is skipped. */
export const SKIPPED_NAME_STARTS: readonly string[] = [".env.", "id_rsa", "id_ed25519", "id_ecdsa", "id_dsa"];

/** A folder or file whose name ends with one of these is skipped. */
export const SKIPPED_NAME_ENDINGS: readonly string[] = [".pem", ".key"];

// ---------- Extensions ----------

/** Files with these extensions are never read (images, fonts, compressed files, documents, media, programs, data). */
export const NOT_TEXT_EXTENSIONS: readonly string[] = [
  "png", "jpg", "jpeg", "gif", "webp", "bmp", "ico", "svg", "avif", "tif", "tiff", "heic", "psd",
  "woff", "woff2", "ttf", "otf", "eot",
  "zip", "gz", "tgz", "bz2", "xz", "7z", "rar", "tar", "jar", "war", "apk", "ipa", "dmg", "iso",
  "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx",
  "mp3", "mp4", "m4a", "wav", "ogg", "flac", "webm", "mov", "avi", "mkv",
  "exe", "dll", "so", "dylib", "bin", "wasm", "class", "o", "a", "lib", "pyc", "sqlite", "sqlite3", "db",
];

export type CodeGroup = "script" | "page" | "python" | "template" | "other";

/** Code extensions by group. A folder with at least one read code file has code. */
export const CODE_EXTENSIONS: Readonly<Record<CodeGroup, readonly string[]>> = {
  script: ["js", "jsx", "ts", "tsx", "mjs", "cjs", "vue", "svelte", "astro"],
  page: ["html", "htm"],
  python: ["py"],
  template: ["ejs", "hbs", "erb", "jinja", "j2", "njk", "twig", "liquid"],
  other: ["rb", "php", "go", "java", "kt", "swift", "dart", "cs", "rs"],
};

// ---------- Test files: never evidence ----------

/** A file inside a folder with one of these names is a test file. */
export const TEST_FOLDERS: readonly string[] = ["test", "tests", "__tests__"];

/** A file whose name contains one of these is a test file. */
export const TEST_NAME_MARKS: readonly string[] = [".test.", ".spec."];

// ---------- Rule files ----------

/** Rule files found by name in any folder. */
export const RULE_FILE_NAMES: readonly string[] = ["claude.md", "agents.md", ".cursorrules"];

/** Every file at any depth inside a folder with these two parts in a row is a rule file. */
export const RULE_FOLDER_ANY_DEPTH: readonly (readonly [string, string])[] = [[".cursor", "rules"]];

/** Every file with this extension directly inside a folder with these two parts in a row is a rule file. */
export const RULE_FOLDER_DIRECT: readonly { readonly folder: readonly [string, string]; readonly extension: string }[] = [
  { folder: [".kiro", "steering"], extension: "md" },
];

/** Rule files found by their whole path inside the chosen folder. */
export const RULE_FILE_PATHS: readonly string[] = [".github/copilot-instructions.md"];

// ---------- Evidence ----------

export type EvidenceKind =
  | "email-field"
  | "phone-field"
  | "address-field"
  | "password"
  | "deploy"
  | "library"
  | "external-call";

/**
 * One row of the finding rules. The order of this list is the order of the hints.
 * `name` is the library name shown in the hint for "library", and "" for the other kinds.
 * `packages` are the package names that count for "library" and "password" (`@scope/*` means every package in the scope).
 */
export interface EvidenceRule {
  readonly question: QuestionId;
  readonly kind: EvidenceKind;
  readonly name: string;
  readonly packages: readonly string[];
}

function rule(question: QuestionId, kind: EvidenceKind, name = "", packages: readonly string[] = []): EvidenceRule {
  return { question, kind, name, packages };
}

function library(question: QuestionId, name: string, packages: readonly string[]): EvidenceRule {
  return rule(question, "library", name, packages);
}

export const EVIDENCE_RULES: readonly EvidenceRule[] = [
  // Q1: a password check (an input field, a check sent by the server, or a library), login libraries, putting the app online.
  rule("Q1", "password", "", [
    "bcrypt", "bcryptjs", "argon2", "@node-rs/argon2", "@node-rs/bcrypt", "passlib", "argon2-cffi",
  ]),
  library("Q1", "NextAuth.js", ["next-auth", "@auth/*"]),
  library("Q1", "Passport", ["passport", "passport-local"]),
  library("Q1", "Clerk", ["@clerk/*"]),
  library("Q1", "Flask-Login", ["flask-login", "flask_login"]),
  rule("Q1", "deploy"),
  // Q2: input fields for personal details.
  rule("Q2", "email-field"),
  rule("Q2", "phone-field"),
  rule("Q2", "address-field"),
  // Q3: payments.
  library("Q3", "Stripe", ["stripe", "@stripe/*"]),
  library("Q3", "PayPal", ["@paypal/*", "paypal-rest-sdk", "paypalrestsdk", "paypal-checkout-sdk", "paypalcheckoutsdk"]),
  library("Q3", "Braintree", ["braintree", "braintree-web"]),
  library("Q3", "Square", ["square", "squareup", "@square/*"]),
  library("Q3", "Adyen", ["adyen", "@adyen/*"]),
  library("Q3", "Razorpay", ["razorpay"]),
  // Q4: other services, then calls to other sites (in host order).
  library("Q4", "SendGrid", ["sendgrid", "@sendgrid/*"]),
  library("Q4", "Twilio", ["twilio"]),
  library("Q4", "Mailgun", ["mailgun", "mailgun.js", "mailgun-js"]),
  library("Q4", "Resend", ["resend"]),
  library("Q4", "OpenAI", ["openai", "@openai/*"]),
  library("Q4", "Anthropic", ["anthropic", "@anthropic-ai/*"]),
  library("Q4", "Firebase", ["firebase", "firebase-admin", "firebase_admin", "@firebase/*"]),
  library("Q4", "Supabase", ["supabase", "@supabase/*"]),
  library("Q4", "Auth0", ["auth0", "auth0-js", "auth0-python", "@auth0/*"]),
  library("Q4", "AWS SDK", ["aws-sdk", "@aws-sdk/*", "boto3"]),
  rule("Q4", "external-call"),
  // Q5: collecting from other websites.
  library("Q5", "Cheerio", ["cheerio"]),
  library("Q5", "Puppeteer", ["puppeteer", "puppeteer-core"]),
  library("Q5", "Scrapy", ["scrapy"]),
  library("Q5", "Beautiful Soup", ["beautifulsoup4", "bs4"]),
  // Q6: no rules; the code cannot tell how many people will use the app.
];

/** File names that are settings for putting the app online (Q1). */
export const DEPLOY_FILES: readonly string[] = [
  "dockerfile", "procfile", "vercel.json", "netlify.toml", "render.yaml", "fly.toml",
];

/** The input field type that is a password check (Q1). */
export const PASSWORD_FIELD_TYPE = "password";

/** A password check sent by the server (Q1): this header name anywhere in a read code file. */
export const SERVER_PASSWORD_MARK = "www-authenticate";

/** Input field tags. */
export const FIELD_TAGS: readonly string[] = ["input", "textarea", "select"];

/** At most this many characters of a tag are looked at. */
export const MAX_TAG_LENGTH = 2_000;

/** Field rules for Q2, in the order they are tried; the first that matches decides the kind. */
export const FIELD_RULES: readonly {
  readonly kind: "email-field" | "phone-field" | "address-field";
  readonly types: readonly string[];
  readonly nameWords: readonly string[];
}[] = [
  { kind: "email-field", types: ["email"], nameWords: ["email"] },
  { kind: "phone-field", types: ["tel"], nameWords: ["phone"] },
  { kind: "address-field", types: [], nameWords: ["address"] },
];

/** Functions whose first argument, when it is an https:// address, is a call to another site (Q4). */
export const CALL_FUNCTIONS: readonly string[] = [
  "fetch",
  "axios",
  "axios.get", "axios.post", "axios.put", "axios.patch", "axios.delete", "axios.head", "axios.options", "axios.request",
];

/** Hosts that are this computer, not another site. */
export const LOCAL_HOSTS: readonly string[] = ["localhost", "127.0.0.1", "[::1]", "0.0.0.0"];

/** The package.json key whose packages count. `devDependencies` and the others are not read. */
export const PACKAGE_JSON_KEY = "dependencies";

/** Requirements files: names starting with this and ending with .txt; names with a skipped word do not count. */
export const REQUIREMENTS_FILE = { start: "requirements", extension: "txt", skipWords: ["dev", "test"] } as const;
