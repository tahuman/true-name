import type { QuestionId } from "../engine/types.js";

export type CommentField = "id" | "title" | "detail" | "file" | "severity" | "category";

/** Identifies a comment in messages. position counts from 1. */
export interface CommentRef {
  readonly position: number;
  readonly id?: string;
}

export type CommentsProblem =
  | { readonly kind: "comments-not-json" }
  | { readonly kind: "comments-not-list" }
  | { readonly kind: "comment-not-object"; readonly comment: CommentRef }
  | { readonly kind: "field-missing"; readonly comment: CommentRef; readonly field: CommentField }
  | { readonly kind: "field-not-text"; readonly comment: CommentRef; readonly field: CommentField }
  | { readonly kind: "field-empty"; readonly comment: CommentRef; readonly field: CommentField }
  | { readonly kind: "severity-invalid"; readonly comment: CommentRef; readonly value: string }
  | { readonly kind: "category-invalid"; readonly comment: CommentRef; readonly value: string };

export type AnswersProblem =
  | { readonly kind: "answers-not-json" }
  | { readonly kind: "answers-not-object" }
  | { readonly kind: "answer-missing"; readonly question: QuestionId }
  | { readonly kind: "answer-invalid"; readonly question: QuestionId; readonly value: string }
  | { readonly kind: "answer-twice"; readonly question: QuestionId }
  | { readonly kind: "question-unknown"; readonly key: string };

export type FileProblem =
  | { readonly kind: "file-not-found" }
  | { readonly kind: "file-unreadable" };

export type LoadProblem = CommentsProblem | AnswersProblem | FileProblem;
