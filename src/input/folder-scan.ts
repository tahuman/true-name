import type { Answer, Answers, QuestionId } from "../engine/types.js";
import {
  CALL_FUNCTIONS,
  CODE_EXTENSIONS,
  DEPLOY_FILES,
  EVIDENCE_RULES,
  FIELD_RULES,
  FIELD_TAGS,
  LOCAL_HOSTS,
  MAX_READ_BYTES,
  MAX_TAG_LENGTH,
  NOT_TEXT_EXTENSIONS,
  PACKAGE_JSON_KEY,
  PASSWORD_FIELD_TYPE,
  REQUIREMENTS_FILE,
  RULE_FILE_NAMES,
  RULE_FILE_PATHS,
  RULE_FOLDER_ANY_DEPTH,
  RULE_FOLDER_DIRECT,
  SERVER_PASSWORD_MARK,
  SKIPPED_EXACT_NAMES,
  SKIPPED_FOLDERS,
  SKIPPED_NAME_ENDINGS,
  SKIPPED_NAME_STARTS,
  SKIPPED_NAME_WORDS,
  TEST_FOLDERS,
  TEST_NAME_MARKS,
} from "./folder-rules.js";
import type { CodeGroup, EvidenceKind } from "./folder-rules.js";

export type { EvidenceKind } from "./folder-rules.js";

// Looks at the files of an app's folder and finds the project's rule files and the evidence for the 6 questions.
// Pure: no DOM, no Node.js APIs, no storage, no randomness, no current time. The rules are in folder-rules.ts.

/** One folder file. `text` is used only for files that `readsContents` accepts; it is ignored for any other file. */
export interface FolderFile {
  /** Path inside the chosen folder, parts joined with "/", for example "src/app.ts". */
  readonly path: string;
  /** Size in bytes. */
  readonly size: number;
  /** The contents, when the file was read. Missing when it was not read or the read failed. */
  readonly text?: string;
}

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
  /** Files that should have been read (not skipped, text extension, small enough) but have no text. */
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

/** ASCII lower case, so names compare the same way on every machine and in every language setting. */
function lower(text: string): string {
  return text.replace(/[A-Z]/g, (letter) => String.fromCharCode(letter.charCodeAt(0) + 32));
}

function partsOf(path: string): readonly string[] {
  return path.split("/");
}

function lastPart(path: string): string {
  const parts = partsOf(path);
  return parts[parts.length - 1] ?? "";
}

/** True when a folder or file name is skipped by name (.env, keys, secret, credential). */
function nameIsSkipped(name: string): boolean {
  const low = lower(name);
  return (
    SKIPPED_EXACT_NAMES.includes(low) ||
    SKIPPED_NAME_STARTS.some((start) => low.startsWith(start)) ||
    SKIPPED_NAME_ENDINGS.some((ending) => low.endsWith(ending)) ||
    SKIPPED_NAME_WORDS.some((word) => low.includes(word))
  );
}

function folderNameIsSkipped(name: string): boolean {
  return SKIPPED_FOLDERS.includes(lower(name)) || nameIsSkipped(name);
}

/**
 * Splits a path from the browser ("app/src/a.ts" or "/app/src/a.ts", "\" allowed) into the chosen folder's name
 * and the path inside it. Null when there is no part after the folder name.
 */
export function splitFolderPath(fullPath: string): { readonly folder: string; readonly path: string } | null {
  const parts = fullPath.replaceAll("\\", "/").split("/").filter((part) => part !== "");
  const folder = parts[0];
  if (folder === undefined || parts.length < 2) {
    return null;
  }
  return { folder, path: parts.slice(1).join("/") };
}

/** True when a folder inside the chosen folder (for example "src/node_modules") must not be opened. */
export function skipsFolder(folderPath: string): boolean {
  return partsOf(folderPath).some(folderNameIsSkipped);
}

/** True when a file is a skipped file: its name is skipped, or it lies inside a skipped folder. */
export function isSkipped(path: string): boolean {
  const parts = partsOf(path);
  return parts.slice(0, -1).some(folderNameIsSkipped) || nameIsSkipped(lastPart(path));
}

/** The extension in lower case, or "" when there is none (".gitignore" has none). */
function extensionOf(path: string): string {
  const name = lastPart(path);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? lower(name.slice(dot + 1)) : "";
}

/** True when the file's extension says it is not text (an image, a font, a compressed file, a PDF and so on). */
export function hasNotTextExtension(path: string): boolean {
  return NOT_TEXT_EXTENSIONS.includes(extensionOf(path));
}

/** True when the page should read the file's contents: not skipped, a text extension, at most 204,800 bytes. */
export function readsContents(path: string, size: number): boolean {
  return !isSkipped(path) && !hasNotTextExtension(path) && size >= 0 && size <= MAX_READ_BYTES;
}

function codeGroupOf(path: string): CodeGroup | null {
  const extension = extensionOf(path);
  for (const [group, extensions] of Object.entries(CODE_EXTENSIONS) as [CodeGroup, readonly string[]][]) {
    if (extensions.includes(extension)) {
      return group;
    }
  }
  return null;
}

function isTestFile(path: string): boolean {
  const parts = partsOf(path).map(lower);
  const name = parts[parts.length - 1] ?? "";
  return parts.slice(0, -1).some((part) => TEST_FOLDERS.includes(part)) || TEST_NAME_MARKS.some((mark) => name.includes(mark));
}

function isRuleFile(path: string): boolean {
  const parts = partsOf(path).map(lower);
  const count = parts.length;
  const name = parts[count - 1] ?? "";
  if (RULE_FILE_NAMES.includes(name) || RULE_FILE_PATHS.includes(parts.join("/"))) {
    return true;
  }
  const anyDepth = RULE_FOLDER_ANY_DEPTH.some(([first, second]) =>
    parts.some((part, index) => part === first && parts[index + 1] === second && index + 1 < count - 1),
  );
  const direct = RULE_FOLDER_DIRECT.some(
    ({ folder: [first, second], extension }) =>
      count >= 3 && parts[count - 3] === first && parts[count - 2] === second && extensionOf(path) === extension,
  );
  return anyDepth || direct;
}

// ---------- Packages ----------

/** The package of an import path: "@scope/name" for scoped paths, otherwise the part before the first "/". */
function packageOfImport(spec: string): string | null {
  if (spec.startsWith(".") || spec.startsWith("/")) {
    return null;
  }
  const parts = spec.split("/");
  const name = spec.startsWith("@") ? (parts.length >= 2 ? `${parts[0]}/${parts[1]}` : "") : (parts[0] ?? "");
  return name === "" || name === "@" ? null : lower(name);
}

const SCRIPT_IMPORTS: readonly RegExp[] = [
  /\bfrom\s*(["'])([^"'\n]+)\1/g,
  /\bimport\s*(["'])([^"'\n]+)\1/g,
  /\bimport\s*\(\s*(["'])([^"'\n]+)\1/g,
  /\brequire\s*\(\s*(["'])([^"'\n]+)\1/g,
];

function packagesInScript(text: string): string[] {
  const found: string[] = [];
  for (const pattern of SCRIPT_IMPORTS) {
    for (const match of text.matchAll(pattern)) {
      const name = packageOfImport(match[2] ?? "");
      if (name !== null) {
        found.push(name);
      }
    }
  }
  return found;
}

function packagesInPython(text: string): string[] {
  const found: string[] = [];
  for (const line of text.split("\n")) {
    const plain = /^\s*import\s+([\w.]+(?:\s*,\s*[\w.]+)*)/.exec(line);
    const from = /^\s*from\s+([\w.]+)\s+import\b/.exec(line);
    const modules = plain !== null ? (plain[1] ?? "").split(",") : from !== null ? [from[1] ?? ""] : [];
    for (const module of modules) {
      const name = lower(module.trim().split(".")[0] ?? "");
      if (name !== "") {
        found.push(name);
      }
    }
  }
  return found;
}

function packagesInPackageJson(text: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [];
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return [];
  }
  const dependencies: unknown = Object.hasOwn(parsed, PACKAGE_JSON_KEY)
    ? (parsed as Record<string, unknown>)[PACKAGE_JSON_KEY]
    : undefined;
  if (typeof dependencies !== "object" || dependencies === null || Array.isArray(dependencies)) {
    return [];
  }
  return Object.keys(dependencies).map(lower);
}

function packagesInRequirements(text: string): string[] {
  const found: string[] = [];
  for (const line of text.split("\n")) {
    const match = /^\s*([A-Za-z0-9][A-Za-z0-9._-]*)/.exec(line);
    if (match !== null) {
      found.push(lower(match[1] ?? ""));
    }
  }
  return found;
}

function isRequirementsFile(path: string): boolean {
  const name = lower(lastPart(path));
  return (
    name.startsWith(REQUIREMENTS_FILE.start) &&
    extensionOf(path) === REQUIREMENTS_FILE.extension &&
    !REQUIREMENTS_FILE.skipWords.some((word) => name.includes(word))
  );
}

function packageMatches(found: string, pattern: string): boolean {
  if (pattern.endsWith("/*")) {
    const scope = pattern.slice(0, -1);
    return found.startsWith(scope) && found.length > scope.length;
  }
  return found === pattern;
}

// ---------- Input fields ----------

interface Field {
  readonly type: string;
  readonly name: string;
}

const FIELD_START = new RegExp(`<(?:${FIELD_TAGS.join("|")})\\b`, "gi");
const FIELD_ATTRIBUTE = /(?<=\s)(type|name)\s*=\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`|\{\s*(["'`])([^"'`]*)\5\s*\})/gi;

/** The rest of a tag after its name: up to the first ">" outside quote marks and braces, at most MAX_TAG_LENGTH. */
function tagBody(text: string, start: number): string {
  let quote = "";
  let depth = 0;
  const limit = Math.min(text.length, start + MAX_TAG_LENGTH);
  for (let index = start; index < limit; index += 1) {
    const char = text[index];
    if (quote !== "") {
      if (char === quote) {
        quote = "";
      }
    } else if (char === "\"" || char === "'" || char === "`") {
      quote = char;
    } else if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth = Math.max(0, depth - 1);
    } else if (char === ">" && depth === 0) {
      return text.slice(start, index);
    }
  }
  return text.slice(start, limit);
}

function fieldsIn(text: string): Field[] {
  const fields: Field[] = [];
  for (const match of text.matchAll(FIELD_START)) {
    const body = tagBody(text, (match.index ?? 0) + match[0].length);
    const values = new Map<string, string>();
    for (const attribute of body.matchAll(FIELD_ATTRIBUTE)) {
      const key = lower(attribute[1] ?? "");
      if (!values.has(key)) {
        values.set(key, lower(attribute[2] ?? attribute[3] ?? attribute[4] ?? attribute[6] ?? ""));
      }
    }
    fields.push({ type: values.get("type") ?? "", name: values.get("name") ?? "" });
  }
  return fields;
}

// ---------- Calls to other sites ----------

const CALL_PATTERN = new RegExp(
  `(?<![\\w$])(?:${[...CALL_FUNCTIONS]
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replaceAll(".", "\\."))
    .join("|")})\\s*\\(\\s*["'\`]https://(\\[[^\\]]*\\]|[^/:?#"'\`\\s]*)`,
  "g",
);

function hostsCalled(text: string): string[] {
  const hosts: string[] = [];
  for (const match of text.matchAll(CALL_PATTERN)) {
    const host = lower(match[1] ?? "");
    if (host !== "" && !/[${}]/.test(host) && !LOCAL_HOSTS.includes(host)) {
      hosts.push(host);
    }
  }
  return hosts;
}

// ---------- The scan ----------

/** The place of an evidence item in the hint order: its row in EVIDENCE_RULES. */
function ruleIndex(evidence: Evidence): number {
  return EVIDENCE_RULES.findIndex(
    (row) =>
      row.question === evidence.question &&
      row.kind === evidence.kind &&
      (row.kind !== "library" || row.name === evidence.name),
  );
}

function byPath(a: FolderFile, b: FolderFile): number {
  return a.path < b.path ? -1 : a.path > b.path ? 1 : 0;
}

/** Looks at the folder files. Pure, and the order of `files` does not matter. Paths are expected to be unique. */
export function scanFolder(name: string, files: readonly FolderFile[]): FolderScan {
  const kept = files.filter((file) => !isSkipped(file.path)).sort(byPath);
  const toRead = kept.filter((file) => readsContents(file.path, file.size));
  const read = toRead.filter((file): file is FolderFile & { readonly text: string } => typeof file.text === "string");

  const found = new Map<string, Evidence>();
  const add = (question: QuestionId, kind: EvidenceKind, evidenceName: string, file: string): void => {
    const key = `${question}\u0000${kind}\u0000${evidenceName}`;
    if (!found.has(key)) {
      found.set(key, { question, kind, name: evidenceName, file });
    }
  };
  const addPackages = (packages: readonly string[], file: string): void => {
    for (const row of EVIDENCE_RULES) {
      if (row.packages.some((pattern) => packages.some((used) => packageMatches(used, pattern)))) {
        add(row.question, row.kind, row.name, file);
      }
    }
  };

  // Files are visited in path order, so the first file that holds a piece of evidence is the one kept.
  for (const file of kept) {
    if (isTestFile(file.path)) {
      continue;
    }
    if (DEPLOY_FILES.includes(lower(lastPart(file.path)))) {
      add("Q1", "deploy", "", file.path);
    }
    if (!readsContents(file.path, file.size) || typeof file.text !== "string") {
      continue;
    }
    const text = file.text;
    const fileName = lower(lastPart(file.path));
    const group = codeGroupOf(file.path);
    if (fileName === "package.json") {
      addPackages(packagesInPackageJson(text), file.path);
    }
    if (isRequirementsFile(file.path)) {
      addPackages(packagesInRequirements(text), file.path);
    }
    if (group === "script") {
      addPackages(packagesInScript(text), file.path);
    }
    if (group === "python") {
      addPackages(packagesInPython(text), file.path);
    }
    if (group !== null) {
      for (const field of fieldsIn(text)) {
        if (field.type === PASSWORD_FIELD_TYPE) {
          add("Q1", "password", "", file.path);
        }
        const fieldRule = FIELD_RULES.find(
          (row) => row.types.includes(field.type) || row.nameWords.some((word) => field.name.includes(word)),
        );
        if (fieldRule !== undefined) {
          add("Q2", fieldRule.kind, "", file.path);
        }
      }
      if (lower(text).includes(SERVER_PASSWORD_MARK)) {
        add("Q1", "password", "", file.path);
      }
    }
    if (group === "script" || group === "page") {
      for (const host of hostsCalled(text)) {
        add("Q4", "external-call", host, file.path);
      }
    }
  }

  const all = [...found.values()];
  const listFor = (question: QuestionId): readonly Evidence[] =>
    all
      .filter((item) => item.question === question)
      .sort((a, b) => ruleIndex(a) - ruleIndex(b) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const evidence: Record<QuestionId, readonly Evidence[]> = {
    Q1: listFor("Q1"),
    Q2: listFor("Q2"),
    Q3: listFor("Q3"),
    Q4: listFor("Q4"),
    Q5: listFor("Q5"),
    Q6: listFor("Q6"),
  };
  // Yes only with evidence; otherwise Not sure. Never No, and Q6 is always Not sure.
  const answerFor = (question: QuestionId): Answer =>
    question !== "Q6" && evidence[question].length > 0 ? "Yes" : "Not sure";
  const answers: Answers = {
    Q1: answerFor("Q1"),
    Q2: answerFor("Q2"),
    Q3: answerFor("Q3"),
    Q4: answerFor("Q4"),
    Q5: answerFor("Q5"),
    Q6: answerFor("Q6"),
  };

  return {
    name,
    readCount: read.length,
    unreadableCount: toRead.length - read.length,
    hasCode: read.some((file) => codeGroupOf(file.path) !== null),
    ruleFiles: kept.filter((file) => isRuleFile(file.path)).map((file) => file.path),
    evidence,
    answers,
  };
}
