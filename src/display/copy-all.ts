import { fill } from "../input/messages.js";
import { HANDOVER_TEXTS } from "./page-texts.js";

/**
 * The text copied by the copy-all button: copy-all-intro, an empty line, then for each
 * request its copy-all-separator line followed by the request, with an empty line between
 * requests. An empty list gives "". Request texts are inserted as written; the placeholder
 * fill runs only over the intro and the separators, never over a request.
 */
export function buildCopyAllText(requests: readonly string[]): string {
  const count = requests.length;
  if (count === 0) {
    return "";
  }
  const intro = fill(HANDOVER_TEXTS.copyAllIntro, { count: `${count}` });
  const blocks = requests.map((request, index) => {
    const separator = fill(HANDOVER_TEXTS.copyAllSeparator, { n: `${index + 1}`, count: `${count}` });
    return `${separator}\n${request}`;
  });
  return `${intro}\n\n${blocks.join("\n\n")}`;
}

/** Label of the copy-all button, with the number of requests at Banish now. */
export function describeCopyAllButton(count: number): string {
  return fill(HANDOVER_TEXTS.copyAllButton, { count: `${count}` });
}

/** Message shown after copy-all worked, with the number of requests at Banish now. */
export function describeCopyAllCopied(count: number): string {
  return fill(HANDOVER_TEXTS.copyAllCopied, { count: `${count}` });
}
