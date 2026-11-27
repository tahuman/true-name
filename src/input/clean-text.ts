/**
 * Quietly fixes small slips around the whole text of an input file:
 * a byte order mark, outer white space and one opening and one closing code fence.
 * Nothing between the fences is changed.
 */
export function cleanText(text: string): string {
  // 1. Remove one leading byte order mark (U+FEFF).
  let result = text.startsWith("\uFEFF") ? text.slice(1) : text;
  // 2. Remove white space at both ends.
  result = result.trim();
  // 3. Remove an opening code fence with an optional language word directly after it.
  result = result.replace(/^`{3,}[A-Za-z0-9_-]*/, "");
  // 4. Remove a closing code fence.
  result = result.replace(/`{3,}$/, "");
  // 5. Remove white space at both ends again.
  return result.trim();
}
