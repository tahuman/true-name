import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pbtParams } from "../test-support/num-runs.js";
import { markJapanese } from "./japanese.js";
import { ABOUT_TEXTS } from "./page-texts.js";

// The same character class as japanese.ts, written out again so the test does not borrow it.
const JAPANESE_CHAR = /^[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー]$/u;
const ANY_JAPANESE_CHAR = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー]/u;

function firstChar(text: string): string {
  return [...text][0] ?? "";
}

function lastChar(text: string): string {
  const chars = [...text];
  return chars[chars.length - 1] ?? "";
}

// Text built from pieces that are likely to meet at the edges of Japanese runs:
// kanji, kana, the long-vowel mark, spaces, ideographic space, Latin with macrons, punctuation, an emoji.
const PIECES = [
  "真名", "祓", "急急如律令", "壱", "弐", "ぬらりひょん", "ラーメン", "々", "ー",
  " ", "  ", "\u3000", "\n", "shinmei", "kyū", "·", "(", ")", "\"", ":", ".", "a", "1", "🦊", "",
];
const mixedText = fc.array(fc.constantFrom(...PIECES), { maxLength: 20 }).map((pieces) => pieces.join(""));
const anyText = fc.oneof(mixedText, fc.string({ unit: "binary", maxLength: 40 }));

describe("markJapanese (property 17)", () => {
  it("gives the text back when the parts are joined", () => {
    fc.assert(
      fc.property(anyText, (text) => {
        expect(markJapanese(text).map((part) => part.text).join("")).toBe(text);
      }),
      pbtParams(),
    );
  });

  it("never gives an empty part, and neighbouring parts always differ in kind", () => {
    fc.assert(
      fc.property(anyText, (text) => {
        const parts = markJapanese(text);
        for (const part of parts) {
          expect(part.text).not.toBe("");
        }
        for (let i = 1; i < parts.length; i++) {
          expect(parts[i]?.japanese).not.toBe(parts[i - 1]?.japanese);
        }
      }),
      pbtParams(),
    );
  });

  it("starts and ends every Japanese part with Japanese script, and keeps it out of the other parts", () => {
    fc.assert(
      fc.property(anyText, (text) => {
        for (const part of markJapanese(text)) {
          if (part.japanese) {
            expect(firstChar(part.text)).toMatch(JAPANESE_CHAR);
            expect(lastChar(part.text)).toMatch(JAPANESE_CHAR);
          } else {
            expect(part.text).not.toMatch(ANY_JAPANESE_CHAR);
          }
        }
      }),
      pbtParams(),
    );
  });

  it("is the same for the same text", () => {
    fc.assert(
      fc.property(anyText, (text) => {
        expect(markJapanese(text)).toEqual(markJapanese(text));
      }),
      pbtParams(),
    );
  });
});

describe("markJapanese on the about texts", () => {
  it("keeps the four old numbers together as one Japanese part", () => {
    expect(markJapanese(ABOUT_TEXTS.numbers)[0]).toEqual({ text: "壱 弐 参 肆", japanese: true });
  });

  it("marks the Japanese at the start of each explanation and nothing else", () => {
    const japaneseOf = (text: string): string[] =>
      markJapanese(text).filter((part) => part.japanese).map((part) => part.text);
    expect(japaneseOf(ABOUT_TEXTS.shinmei)).toEqual(["真名"]);
    expect(japaneseOf(ABOUT_TEXTS.harai)).toEqual(["祓"]);
    expect(japaneseOf(ABOUT_TEXTS.talisman)).toEqual(["急急如律令"]);
    expect(japaneseOf(ABOUT_TEXTS.numbers)).toEqual(["壱 弐 参 肆"]);
    expect(japaneseOf(ABOUT_TEXTS.names)).toEqual([]);
    expect(japaneseOf(ABOUT_TEXTS.heading)).toEqual([]);
  });

  it("leaves romanised words such as kyū and the middle dot as English", () => {
    expect(markJapanese("kyū · ō")).toEqual([{ text: "kyū · ō", japanese: false }]);
  });

  it("gives no parts for an empty text", () => {
    expect(markJapanese("")).toEqual([]);
  });
});
