import { ANSWERS_THAT_RAISE, RAISED_BY_QUESTION } from "../engine/rules.js";
import { QUESTION_IDS } from "../engine/types.js";
import type { Answers, Category, QuestionId } from "../engine/types.js";
import { fill } from "../input/messages.js";
import { FLOW_TEXTS, SHORT_ANSWERS, SHORT_YOKAI_LINES } from "./page-texts.js";
import { joinReasons } from "./why.js";
import { YOKAI, YOKAI_ORDER } from "./yokai.js";

// Pure: reads only its arguments and the constant tables. No page, no time, no randomness.

/** One awake yokai, in the order of YOKAI_ORDER. */
export interface AwakeEntry {
  readonly category: Category;
  /** The yokai's English name from YOKAI. */
  readonly name: string;
  /** The category's short line ("Short yokai lines"). */
  readonly shortLine: string;
  /** The waking questions of the category, in the order Q1 to Q6. Never empty. */
  readonly wakingQuestions: readonly QuestionId[];
  /** True when every waking question is answered Not sure. */
  readonly maybe: boolean;
  /** woke-your-answers with {answers} filled in. */
  readonly answersLine: string;
}

export interface AwakeView {
  /** Awake yokai in yokai order. */
  readonly awake: readonly AwakeEntry[];
  /** Asleep categories in yokai order. Never empty: harmless, unclear-naming and outdated-code are always here. */
  readonly asleep: readonly Category[];
  /** asleep-line with {names} filled in. */
  readonly asleepLine: string;
}

/** The waking questions of a category: raising answer (Yes or Not sure) and the category raised by the question. */
export function wakingQuestions(category: Category, answers: Answers): readonly QuestionId[] {
  return QUESTION_IDS.filter(
    (question) =>
      ANSWERS_THAT_RAISE.includes(answers[question]) &&
      RAISED_BY_QUESTION[question].includes(category),
  );
}

/**
 * woke-your-answers with {answers}: the short answers of `questions` joined with " · ",
 * each Not sure answer followed by " " and answer-unsure-mark.
 */
export function describeAnswersLine(questions: readonly QuestionId[], answers: Answers): string {
  const parts = questions.map((question) =>
    answers[question] === "Not sure"
      ? `${SHORT_ANSWERS[question]} ${FLOW_TEXTS.answerUnsureMark}`
      : SHORT_ANSWERS[question],
  );
  return fill(FLOW_TEXTS.wokeYourAnswers, { answers: parts.join(" · ") });
}

/** asleep-line with {names}: the English names of `categories` joined by joinReasons (", " and " and "). */
export function describeAsleepLine(categories: readonly Category[]): string {
  return fill(FLOW_TEXTS.asleepLine, {
    names: joinReasons(categories.map((category) => YOKAI[category].name)),
  });
}

/** The awake part for the answers: walks YOKAI_ORDER once and sorts each category into awake or asleep. */
export function describeAwake(answers: Answers): AwakeView {
  const awake: AwakeEntry[] = [];
  const asleep: Category[] = [];
  for (const category of YOKAI_ORDER) {
    const questions = wakingQuestions(category, answers);
    if (questions.length === 0) {
      asleep.push(category);
      continue;
    }
    awake.push(
      Object.freeze({
        category,
        name: YOKAI[category].name,
        shortLine: SHORT_YOKAI_LINES[category],
        wakingQuestions: Object.freeze([...questions]),
        maybe: questions.every((question) => answers[question] === "Not sure"),
        answersLine: describeAnswersLine(questions, answers),
      }),
    );
  }
  return Object.freeze({
    awake: Object.freeze(awake),
    asleep: Object.freeze(asleep),
    asleepLine: describeAsleepLine(asleep),
  });
}

/** The awake part split for display: yokai woken by a Yes as entries, the others in one line. */
export interface AwakeSplit {
  /** Awake yokai with at least one waking question answered Yes, in yokai order: shown as entries. */
  readonly entries: readonly AwakeEntry[];
  /** Awake yokai whose waking questions are all Not sure, in yokai order. */
  readonly maybe: readonly AwakeEntry[];
  /** awake-maybe-line with {names} (written like the asleep line); "" when `maybe` is empty. */
  readonly maybeLine: string;
}

/** Splits the awake yokai for display only; which yokai are awake, and the engine, do not change. */
export function splitAwake(view: AwakeView): AwakeSplit {
  const entries = view.awake.filter((entry) => !entry.maybe);
  const maybe = view.awake.filter((entry) => entry.maybe);
  return Object.freeze({
    entries: Object.freeze(entries),
    maybe: Object.freeze(maybe),
    maybeLine:
      maybe.length === 0
        ? ""
        : fill(FLOW_TEXTS.awakeMaybeLine, { names: joinReasons(maybe.map((entry) => entry.name)) }),
  });
}
