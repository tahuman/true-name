import type { Category } from "../engine/types.js";

export interface YokaiRow {
  readonly name: string;
  /** Shown next to the English name as decoration, hidden from screen readers. */
  readonly japaneseName: string;
  readonly whatHappens: string;
}

// From docs/en/texts.md, section "Yokai (one per category)".
// The Colour column lives only in src/demo/style.css (--color-yokai-<category>).
export const YOKAI: Readonly<Record<Category, YokaiRow>> = {
  "harmless": {
    name: "Zashiki-warashi",
    japaneseName: "座敷わらし",
    whatHappens: "A harmless house spirit. Safe to ignore.",
  },
  "unclear-naming": {
    name: "Noppera-bō",
    japaneseName: "のっぺらぼう",
    whatHappens: "A faceless ghost. Names that tell you nothing.",
  },
  "outdated-code": {
    name: "Tsukumogami",
    japaneseName: "付喪神",
    whatHappens: "Old things that came alive. Outdated or forgotten code.",
  },
  "logic-bug": {
    name: "Amanojaku",
    japaneseName: "天邪鬼",
    whatHappens: "A contrary imp. The app does something other than what you meant.",
  },
  "vulnerability": {
    name: "Nurarihyon",
    japaneseName: "ぬらりひょん",
    whatHappens: "Slips into your house uninvited. Strangers can see your data.",
  },
  "no-timeout": {
    name: "Rokurokubi",
    japaneseName: "ろくろ首",
    whatHappens: "Its neck stretches forever. The app waits forever for a reply and freezes.",
  },
  "secret-exposure": {
    name: "Mokumokuren",
    japaneseName: "目目連",
    whatHappens: "Eyes in the paper screen. Someone can see your keys.",
  },
  "excessive-scraping": {
    name: "Gaki",
    japaneseName: "餓鬼",
    whatHappens: "A hungry ghost. Grabs too much and gets you banned from the site.",
  },
  "performance": {
    name: "Nurikabe",
    japaneseName: "ぬりかべ",
    whatHappens: "An invisible wall. The road gets blocked when more people come.",
  },
};

/**
 * Yokai order: the order of the nine part, the awake part, the asleep line and the check again tiles.
 * Holds every category once, in the order of the "Short yokai lines" table.
 */
export const YOKAI_ORDER: readonly Category[] = [
  "secret-exposure",
  "vulnerability",
  "logic-bug",
  "no-timeout",
  "excessive-scraping",
  "performance",
  "outdated-code",
  "unclear-naming",
  "harmless",
];
