import type { Category } from "../engine/types.js";

export interface YokaiRow {
  readonly name: string;
  readonly whatHappens: string;
}

// From docs/en/texts.md, section "Yokai (one per category)".
export const YOKAI: Readonly<Record<Category, YokaiRow>> = {
  "harmless": {
    name: "Zashiki-warashi",
    whatHappens: "A harmless house spirit. Safe to ignore.",
  },
  "unclear-naming": {
    name: "Noppera-bō",
    whatHappens: "A faceless ghost. Names that tell you nothing.",
  },
  "outdated-code": {
    name: "Tsukumogami",
    whatHappens: "Old things that came alive. Outdated or forgotten code.",
  },
  "logic-bug": {
    name: "Amanojaku",
    whatHappens: "A contrary imp. The app does something other than what you meant.",
  },
  "vulnerability": {
    name: "Nurarihyon",
    whatHappens: "Slips into your house uninvited. Strangers can see your data.",
  },
  "no-timeout": {
    name: "Rokurokubi",
    whatHappens: "Its neck stretches forever. The app waits forever for a reply and freezes.",
  },
  "secret-exposure": {
    name: "Mokumokuren",
    whatHappens: "Eyes in the paper screen. Someone can see your keys.",
  },
  "excessive-scraping": {
    name: "Gaki",
    whatHappens: "A hungry ghost. Grabs too much and gets you banned from the site.",
  },
  "performance": {
    name: "Nurikabe",
    whatHappens: "An invisible wall. The road gets blocked when more people come.",
  },
};
