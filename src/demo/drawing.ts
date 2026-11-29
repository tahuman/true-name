// Turns a yokai drawing (SVG text from display/yokai-art.ts) into a page element.
// The text is parsed as SVG, never written into the page as markup.
import { drawYokai } from "../display/yokai-art.js";
import type { Category, Urgency } from "../engine/types.js";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

// Counts drawings made on this page so every drawing gets its own id prefix (d1-, d2-, ...).
let drawingCount = 0;

/**
 * Makes one drawing element for a category at a level.
 * Returns null when the text cannot be read as an SVG drawing: the page then shows no picture.
 */
export function createDrawing(category: Category, level: Urgency): SVGSVGElement | null {
  drawingCount += 1;
  const markup = drawYokai(category, level, `d${drawingCount}-`);
  const parsed = new DOMParser().parseFromString(markup, "image/svg+xml");
  if (parsed.getElementsByTagName("parsererror").length > 0) {
    return null;
  }
  const root = parsed.documentElement;
  if (root.localName !== "svg" || root.namespaceURI !== SVG_NAMESPACE) {
    return null;
  }
  return document.importNode(root, true) as unknown as SVGSVGElement;
}
