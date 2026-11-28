/**
 * Copies text to the clipboard.
 * Returns true after the browser accepted the text. Returns false when the clipboard
 * is not available (for example on a page that is not served over HTTPS or localhost)
 * or the browser refused. Never throws.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    const clipboard: Clipboard | undefined = navigator.clipboard;
    if (clipboard === undefined) {
      return false;
    }
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
