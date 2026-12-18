// Making an element in a page that is not an HTML page.
//
// Pointer is turned on wherever the person is, and that is not always an HTML document. A `.svg`
// opened from the computer — or served as `image/svg+xml` — is an XML document whose root IS the
// `<svg>` element and which has no `<body>` at all. There, `document.createElement("div")` does not
// give an `HTMLDivElement`: it gives a namespace-less `Element` with no `style` property, no
// `attachShadow`, laid out as `display: inline`, and a `<style>` made that way has no `sheet`, so
// its CSS never loads (all four measured in Chromium 161.0.8219.4, S130). That is why Pointer died
// silently on an SVG: the very first line of its own layer, `host.style.cssText = …`, threw.
//
// An element made in the HTML namespace is a real `HTMLElement` in any document, and in an HTML
// page this is exactly what `document.createElement` already does. So everything the content script
// builds goes through `html()`. The extension's own pages (welcome, preview) are HTML by
// definition and keep using the DOM's own call.

const XHTML = "http://www.w3.org/1999/xhtml";

export function html<K extends keyof HTMLElementTagNameMap>(tag: K): HTMLElementTagNameMap[K];
export function html(tag: string): HTMLElement;
export function html(tag: string): HTMLElement {
  // createElementNS types this as HTMLElement for the HTML namespace; the overloads above give each
  // tag its own type back, as document.createElement does. This is the one cast in the file.
  return document.createElementNS(XHTML, tag) as HTMLElement;
}

/**
 * What stands for "the page itself" where an element is wanted: its `<body>`, or the document's
 * root element where there is no body (an SVG document, again). Never null, so no caller has to
 * decide what an idea pin or a restored mark belongs to when a page has no body.
 */
export const pageRoot = (): Element => document.body ?? document.documentElement;
