import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// All paths are found from this test file, whatever the working directory is.
const indexHtmlPath = fileURLToPath(new URL("../../index.html", import.meta.url));
const faviconPath = fileURLToPath(new URL("../../public/favicon.svg", import.meta.url));

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

const HEAD_TAGS: readonly string[] = [
  '<link rel="icon" href="./favicon.svg" type="image/svg+xml" />',
  '<meta property="og:type" content="website" />',
  '<meta property="og:title" content="True Name" />',
  '<meta property="og:description" content="Name the yokai hiding in your AI-built app, and banish only the ones that matter." />',
  '<meta property="og:url" content="https://tahuman.github.io/true-name/" />',
  '<meta property="og:image" content="https://tahuman.github.io/true-name/og-image.png" />',
  '<meta property="og:image:width" content="1200" />',
  '<meta property="og:image:height" content="630" />',
  '<meta name="twitter:card" content="summary_large_image" />',
];

function ogContent(head: string, property: string): string | undefined {
  return new RegExp(`<meta\\s+property="${property}"\\s+content="([^"]*)"`).exec(head)?.[1];
}

describe("index.html icon and link preview tags", () => {
  const html = readFileSync(indexHtmlPath, "utf8");
  const head = /<head>([\s\S]*?)<\/head>/.exec(html)?.[1] ?? "";

  it("has the icon and og tags in <head>", () => {
    for (const tag of HEAD_TAGS) {
      expect(head, tag).toContain(tag);
    }
  });

  it("og:image and og:url start with https://", () => {
    expect(ogContent(head, "og:image")).toMatch(/^https:\/\//);
    expect(ogContent(head, "og:url")).toMatch(/^https:\/\//);
  });
});

describe("public/favicon.svg", () => {
  it("has no href, url( or http other than the SVG namespace", () => {
    const svg = readFileSync(faviconPath, "utf8");
    // The namespace is a name, not an address that is loaded; a standalone SVG needs it to show.
    const rest = svg.split(SVG_NAMESPACE).join("").toLowerCase();
    expect(rest).not.toContain("href");
    expect(rest).not.toContain("url(");
    expect(rest).not.toContain("http");
  });
});
