// What a page offers anyone to find an element by, with or without a dev build: a test id, its
// role and accessible name, and the heading, landmark or dialog it sits in. An agent searches
// the code for these when no file is known (a production site), and they tell which one was
// meant when a file is.

import { clip, flat } from "../shared/text";

const TEST_IDS = ["data-testid", "data-test-id", "data-test", "data-cy", "data-qa"] as const;
const NAME_MAX = 60;
/** How far up a test id or a container is looked for. */
const UP = 3;
const CONTAINER_UP = 8;

/** The words as shown: a <br> or a block apart is a space, not glued ("Progressive<br>JavaScript"). */
const shown = (el: Element | null | undefined) => flat(el instanceof HTMLElement ? el.innerText : el?.textContent);

/** A test id on the element or close above it, with the attribute it is in. */
export function testIdOf(el: Element): string | undefined {
  let node: Element | null = el;
  for (let i = 0; node && i <= UP; node = node.parentElement, i++) {
    for (const attr of TEST_IDS) {
      const v = flat(node.getAttribute(attr));
      if (v) return i === 0 ? `${attr}="${v}"` : `${attr}="${v}" (around it)`;
    }
  }
  return undefined;
}

/** An id a build made up (React's :r1:, Radix's, long numbers or hashes) finds nothing in code. */
export const stableId = (id: string) => !!id && !/^:|^(radix|headlessui|mui|chakra|react-aria)[-_]|\d{3,}|^[a-f0-9-]{12,}$/i.test(id);

const IMPLICIT: Record<string, string> = {
  button: "button",
  a: "link",
  select: "combobox",
  textarea: "textbox",
  img: "img",
  nav: "navigation",
  main: "main",
  aside: "complementary",
  form: "form",
  dialog: "dialog",
  li: "listitem",
  ul: "list",
  ol: "list",
  table: "table",
  tr: "row",
  h1: "heading",
  h2: "heading",
  h3: "heading",
  h4: "heading",
  h5: "heading",
  h6: "heading",
  summary: "button",
  label: "label",
};
const INPUT: Record<string, string> = { checkbox: "checkbox", radio: "radio", range: "slider", button: "button", submit: "button", search: "searchbox" };

/** Its ARIA role: the one written, else the one its tag carries. */
export function roleOf(el: Element): string | undefined {
  const written = flat(el.getAttribute("role")).split(" ")[0];
  if (written) return written;
  // localName, not the tag name lowered: in an SVG document a tag keeps its own case
  // (linearGradient, clipPath), and lowering it would name something that is not there.
  const tag = el.localName;
  if (tag === "input") return INPUT[(el.getAttribute("type") ?? "text").toLowerCase()] ?? "textbox";
  if (tag === "a" && !el.hasAttribute("href")) return undefined;
  return IMPLICIT[tag];
}

/** The fields a <label> names, by its `for` or by wrapping them (meter, output and progress too,
 *  rarely marked; left out). */
const labelled = (el: Element): el is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLButtonElement =>
  el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement || el instanceof HTMLButtonElement;

/** The name it was given rather than its words: aria-label, aria-labelledby, its <label>, alt, title. */
export function labelOf(el: Element): string {
  const by = el.getAttribute("aria-labelledby");
  const byIds = by
    ? by
        .split(/\s+/)
        .map((id) => shown(el.ownerDocument.getElementById(id)))
        .join(" ")
    : "";
  const label = labelled(el) ? shown(el.labels?.[0]) : "";
  // In an SVG the name is a <title> child, not a title attribute: it is what the browser shows and
  // what a screen reader says, and often the only word a drawing gives (S130).
  const svgTitle = el instanceof SVGElement ? shown([...el.children].find((c) => c.localName === "title")) : "";
  return flat(el.getAttribute("aria-label")) || flat(byIds) || label || flat(el.getAttribute("alt")) || svgTitle || flat(el.getAttribute("title"));
}

/** Its accessible name, the way a screen reader would say it, short: a label, then its words. */
export function nameOf(el: Element): string | undefined {
  const words = labelOf(el) || shown(el) || flat(el.getAttribute("placeholder"));
  return words ? clip(words, NAME_MAX) : undefined;
}

const HEADING = "h1,h2,h3,h4,h5,h6,[role=heading],legend,caption,figcaption";
const LANDMARK: Record<string, string> = { dialog: "dialog", nav: "navigation", aside: "sidebar", form: "form", header: "header", footer: "footer" };

/** The child of `top` that holds `node`. */
const branchOf = (node: Element, top: Element): Element => {
  let b = node;
  while (b.parentElement && b.parentElement !== top) b = b.parentElement;
  return b;
};

/**
 * Whether heading `h`, found inside `top`, is the title of the part `el` sits in: it comes before
 * `el`, is neither `el` nor holds it, and is not the title of a sibling alike to `el`'s own branch
 * (the next card's title is that card's, not ours).
 */
function headsOver(h: Element, el: Element, top: Element): boolean {
  if (h === el || h.contains(el) || el.contains(h)) return false;
  if (!(h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) return false;
  const theirs = branchOf(h, top);
  const ours = branchOf(el, top);
  return theirs === h || theirs.tagName !== ours.tagName;
}

/** The heading of the part it sits in ("Upcoming events"), or a named dialog, landmark or region;
 *  the nearest one going up. */
export function containerOf(el: Element): string | undefined {
  let node = el.parentElement;
  for (let i = 0; node && node !== el.ownerDocument.body && i < CONTAINER_UP; node = node.parentElement, i++) {
    const role = roleOf(node);
    const kind = LANDMARK[node.tagName.toLowerCase()] ?? (role === "dialog" || role === "alertdialog" ? "dialog" : role === "region" ? "region" : null);
    const label = flat(node.getAttribute("aria-label"));
    if (kind && label) return `${kind} "${clip(label, NAME_MAX)}"`;
    const heading = [...node.querySelectorAll(HEADING)].find((h) => headsOver(h, el, node as Element));
    const words = clip(shown(heading), NAME_MAX);
    if (words) return kind ? `${kind} "${words}"` : `"${words}"`;
    if (kind === "dialog") return "a dialog";
  }
  return undefined;
}
