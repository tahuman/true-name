import reviewText from "../../samples/bakery-review-1.json?raw";
import afterFixText from "../../samples/bakery-review-2.json?raw";
import answersText from "../../samples/bakery-answers.json?raw";
import evidenceText from "../../samples/bakery-evidence.json?raw";
import type { Answers, QuestionId, ReviewComment } from "../engine/types.js";
import { parseAnswers } from "../input/answers.js";
import { parseComments } from "../input/comments.js";
import type { Evidence, EvidenceKind } from "../input/folder-scan.js";
import { describeFileProblems } from "../input/messages.js";

/** The example files (Moonlight Bakery) after reading and checking. */
export interface Samples {
  /** The example review (samples/bakery-review-1.json). */
  readonly comments: readonly ReviewComment[];
  /** The example answers (samples/bakery-answers.json). */
  readonly answers: Answers;
  /** The example after-fix review (samples/bakery-review-2.json). */
  readonly afterFix: readonly ReviewComment[];
  /** The example evidence (samples/bakery-evidence.json), with `question` set and Q6 empty. */
  readonly evidence: Readonly<Record<QuestionId, readonly Evidence[]>>;
}

/** Every evidence kind. A Record, so the compiler fails if EvidenceKind gets a kind this list lacks. */
const KNOWN_KINDS: Readonly<Record<EvidenceKind, true>> = {
  "email-field": true,
  "phone-field": true,
  "address-field": true,
  password: true,
  deploy: true,
  library: true,
  "external-call": true,
};

/** The questions the example evidence file holds. Q6 never has evidence. */
const EVIDENCE_QUESTIONS = ["Q1", "Q2", "Q3", "Q4", "Q5"] as const satisfies readonly QuestionId[];

const ITEM_KEYS = ["file", "kind", "name"] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactlyKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const own = Object.keys(value).sort();
  const wanted = [...keys].sort();
  return own.length === wanted.length && own.every((key, i) => key === wanted[i]);
}

function isKnownKind(value: unknown): value is EvidenceKind {
  return typeof value === "string" && Object.hasOwn(KNOWN_KINDS, value);
}

/**
 * Reads the example evidence: an object with exactly the keys Q1 to Q5, each a list of
 * { kind, name, file } with a known kind and text values. Returns null for anything else.
 */
export function parseExampleEvidence(text: string): Readonly<Record<QuestionId, readonly Evidence[]>> | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isPlainObject(data) || !hasExactlyKeys(data, EVIDENCE_QUESTIONS)) return null;

  const result: Record<QuestionId, readonly Evidence[]> = { Q1: [], Q2: [], Q3: [], Q4: [], Q5: [], Q6: [] };
  for (const question of EVIDENCE_QUESTIONS) {
    const list = data[question];
    if (!Array.isArray(list)) return null;
    const items: Evidence[] = [];
    for (const item of list) {
      if (!isPlainObject(item) || !hasExactlyKeys(item, ITEM_KEYS)) return null;
      const { kind, name, file } = item;
      if (!isKnownKind(kind) || typeof name !== "string" || typeof file !== "string") return null;
      items.push(Object.freeze({ question, kind, name, file }));
    }
    result[question] = Object.freeze(items);
  }
  return Object.freeze(result);
}

/**
 * Reads and checks the four example files bundled at build time.
 * Throws an Error that lists the problems if any file is not valid.
 * This is a developer error only; the sample tests make sure it never ships.
 */
export function loadSamples(): Samples {
  const comments = parseComments(reviewText);
  const answers = parseAnswers(answersText);
  const afterFix = parseComments(afterFixText);
  const evidence = parseExampleEvidence(evidenceText);
  if (!comments.ok || !answers.ok || !afterFix.ok || evidence === null) {
    const lines = [
      ...(comments.ok ? [] : describeFileProblems("samples/bakery-review-1.json", "comments", comments.problems)),
      ...(answers.ok ? [] : describeFileProblems("samples/bakery-answers.json", "answers", answers.problems)),
      ...(afterFix.ok ? [] : describeFileProblems("samples/bakery-review-2.json", "comments", afterFix.problems)),
      ...(evidence !== null ? [] : ["samples/bakery-evidence.json is not valid example evidence."]),
    ];
    throw new Error(lines.join("\n"));
  }
  return { comments: comments.value, answers: answers.value, afterFix: afterFix.value, evidence };
}
