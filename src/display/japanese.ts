/** One piece of a text: either a run of Japanese script or everything between such runs. */
export interface TextPart {
  readonly text: string;
  readonly japanese: boolean;
}

// One or more characters of the Han, Hiragana or Katakana script (which includes "々"), or the long-vowel
// mark "ー", with plain spaces between two such runs kept inside the run ("壱 弐 参 肆" is one part).
// Script, not Script_Extensions: the extensions would also count shared marks such as the middle dot "·".
const JAPANESE_CHAR = String.raw`[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\u30FC]`;
const JAPANESE_RUN = new RegExp(`${JAPANESE_CHAR}+(?: +${JAPANESE_CHAR}+)*`, "gu");

/**
 * Splits a text into Japanese runs and the parts between them, in order.
 * Joining the parts gives the text back. Empty parts are left out. Pure.
 */
export function markJapanese(text: string): readonly TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(JAPANESE_RUN)) {
    const start = match.index ?? 0;
    if (start > last) {
      parts.push({ text: text.slice(last, start), japanese: false });
    }
    parts.push({ text: match[0], japanese: true });
    last = start + match[0].length;
  }
  if (last < text.length) {
    parts.push({ text: text.slice(last), japanese: false });
  }
  return parts;
}
