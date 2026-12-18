// @vitest-environment happy-dom
// S130: Pointer is injected into whatever document the person is on, and a .svg opened from the
// computer is an XML document — no <body>, and `document.createElement` there gives a namespace-less
// Element with no `style`, no `attachShadow` and a <style> whose CSS never loads (measured in
// Chromium 161.0.8219.4; the facts are written down in src/shared/html.ts's own header).
// Everything the content script
// builds goes through html(), which names the HTML namespace, and nothing asks for `document.body`
// without a fallback. These cases hold the two facts the browser proved.
//
// What they cannot hold: happy-dom knows only HTML documents, so the namespace cases below pass
// whether html() is right or wrong. The bar on a real XML document is checked where it can be —
// `scripts/svg-document-check.mjs`, in Chromium, run by CI (.github/workflows/check.yml). Against
// the build from before that fix it fails, naming the cause.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { html, pageRoot } from "../src/shared/html";

const XHTML = "http://www.w3.org/1999/xhtml";

describe("the element Pointer builds", () => {
  it("is made in the HTML namespace, whatever document it lands in", () => {
    expect(html("div").namespaceURI).toBe(XHTML);
    expect(html("style").namespaceURI).toBe(XHTML);
    // A custom tag too: the overlay host itself is <pointer-overlay>.
    expect(html("pointer-overlay").namespaceURI).toBe(XHTML);
  });

  it("is a real HTMLElement, so it has the style and the shadow root the layer needs", () => {
    const host = html("pointer-overlay");
    expect(host).toBeInstanceOf(window.HTMLElement);
    host.style.cssText = "position:fixed";
    expect(host.style.position).toBe("fixed");
    expect(typeof host.attachShadow).toBe("function");
  });

  it("keeps each tag's own type, as document.createElement does", () => {
    const canvas = html("canvas");
    expect(typeof canvas.getContext).toBe("function");
    expect(html("input").type).toBe("text");
  });
});

/** Every .ts under src/, with its path, read from disk. */
function sources(dir = "src"): { path: string; text: string }[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sources(path);
    return e.isFile() && path.endsWith(".ts") ? [{ path, text: readFileSync(path, "utf8") }] : [];
  });
}

// The guard, because the browser cannot be asked in here: happy-dom's document is an HTML document,
// so `document.createElement` passes the cases above even unfixed. What a test CAN hold is that no
// file the content script reaches calls it: in an XML document that call is the bug, every time.
describe("no element is built with the DOM's own call", () => {
  // welcome.ts and preview.ts are the extension's own pages, which are HTML by definition;
  // html.ts names the call in the comment that explains why the rest may not use it.
  const OWN_PAGES = ["src/welcome.ts", "src/preview.ts", "src/shared/html.ts"];

  it("is true of every file the content script reaches", () => {
    const guilty = sources()
      .filter((f) => !OWN_PAGES.includes(f.path))
      .filter((f) => f.text.includes("document.createElement("))
      .map((f) => f.path);
    expect(guilty).toEqual([]);
  });
});

describe("what stands for the page itself", () => {
  it("is the body where there is one", () => {
    expect(pageRoot()).toBe(document.body);
  });

  it("is the document's root where there is no body, so a pin is never left with nothing", () => {
    const body = document.body;
    body.remove();
    try {
      expect(document.body).toBeNull();
      expect(pageRoot()).toBe(document.documentElement);
    } finally {
      document.documentElement.append(body);
    }
  });
});
