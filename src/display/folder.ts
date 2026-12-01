import { QUESTION_IDS } from "../engine/types.js";
import type { QuestionId } from "../engine/types.js";
import type { Evidence, FolderScan } from "../input/folder-scan.js";
import { fill } from "../input/messages.js";
import { EVIDENCE_LABELS, FOLDER_TEXTS, REVIEW_REQUEST } from "./page-texts.js";
import { joinReasons } from "./why.js";

// Texts for the folder help: the review request, the folder result and the hints under the questions.
// Pure: no DOM. All texts come from docs/en/texts.md through page-texts.ts.

/**
 * The review request. With rule files, request-rules goes on its own line just before the last line,
 * so "Output only the JSON." always stays the last line.
 */
export function buildReviewRequest(ruleFiles: readonly string[]): string {
  if (ruleFiles.length === 0) {
    return REVIEW_REQUEST;
  }
  const lines = REVIEW_REQUEST.split("\n");
  const rules = fill(FOLDER_TEXTS.requestRules, { files: joinReasons(ruleFiles) });
  return [...lines.slice(0, -1), rules, ...lines.slice(-1)].join("\n");
}

/** The words of folder-answers-filled that link to the answers part. */
export const ANSWERS_FILLED_LINK = "Check or change them";

/** A text split around one linked part: `before`, then the link text, then `after`. */
export interface LinkedText {
  readonly before: string;
  readonly link: string;
  readonly after: string;
}

/** folder-answers-filled split around its first "Check or change them". */
export function splitAnswersFilled(): LinkedText {
  const text: string = FOLDER_TEXTS.answersFilled;
  const at = text.indexOf(ANSWERS_FILLED_LINK);
  if (at === -1) {
    return { before: text, link: "", after: "" };
  }
  return {
    before: text.slice(0, at),
    link: ANSWERS_FILLED_LINK,
    after: text.slice(at + ANSWERS_FILLED_LINK.length),
  };
}

/**
 * With code: folder-done (or folder-done-one), folder-answers-filled, the unreadable line if any,
 * then rules-found or rules-none.
 * Without code: folder-empty, then the unreadable line if any.
 */
export function describeFolderResult(scan: FolderScan): readonly string[] {
  const unreadable =
    scan.unreadableCount === 0
      ? []
      : [
          scan.unreadableCount === 1
            ? FOLDER_TEXTS.unreadableOne
            : fill(FOLDER_TEXTS.unreadable, { count: String(scan.unreadableCount) }),
        ];
  if (!scan.hasCode) {
    return [FOLDER_TEXTS.empty, ...unreadable];
  }
  const done =
    scan.readCount === 1
      ? fill(FOLDER_TEXTS.doneOne, { name: scan.name })
      : fill(FOLDER_TEXTS.done, { count: String(scan.readCount), name: scan.name });
  const rules =
    scan.ruleFiles.length === 0
      ? FOLDER_TEXTS.rulesNone
      : fill(FOLDER_TEXTS.rulesFound, { files: joinReasons(scan.ruleFiles) });
  return [done, FOLDER_TEXTS.answersFilled, ...unreadable, rules];
}

/** The label of one piece of evidence: a label- text, label-external-call with {host}, or the library name. */
export function describeLabel(evidence: Evidence): string {
  switch (evidence.kind) {
    case "email-field":
      return EVIDENCE_LABELS.emailField;
    case "phone-field":
      return EVIDENCE_LABELS.phoneField;
    case "address-field":
      return EVIDENCE_LABELS.addressField;
    case "password":
      return EVIDENCE_LABELS.password;
    case "deploy":
      return EVIDENCE_LABELS.deploy;
    case "external-call":
      return fill(EVIDENCE_LABELS.externalCall, { host: evidence.name });
    case "library":
      return evidence.name;
  }
}

/** The hint lines per question: one hint-found line per evidence, or hint-none; Q6 always has hint-q6. */
export function describeHints(scan: Pick<FolderScan, "evidence">): Readonly<Record<QuestionId, readonly string[]>> {
  const entries = QUESTION_IDS.map((question): [QuestionId, readonly string[]] => {
    if (question === "Q6") {
      return [question, [FOLDER_TEXTS.hintQ6]];
    }
    const found = scan.evidence[question];
    if (found.length === 0) {
      return [question, [FOLDER_TEXTS.hintNone]];
    }
    return [
      question,
      found.map((item) => fill(FOLDER_TEXTS.hintFound, { label: describeLabel(item), file: item.file })),
    ];
  });
  return Object.fromEntries(entries) as Record<QuestionId, readonly string[]>;
}
