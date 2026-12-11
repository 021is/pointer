// What the DOM itself says about an element: a selector that finds it, its text, its size and
// its key styles. The framework's view (component, file) comes from source/.

import type { ElementInfo } from "../bundle/types";
import { KEY_PROPS, keyStyles } from "../bundle/key-styles";
import type { Rect } from "../shared/geometry";
import type { Layout } from "../ui/state";
import { containerOf, nameOf, roleOf, stableId, testIdOf } from "./hooks";
import { elementState } from "./page-state";
import { alikeOnPage, whichOf } from "./which";

const PLAIN_CLASS = /^-?[a-zA-Z_][\w-]*$/;
const MAX_DEPTH = 5;
/** The longest element name the test pages may give (test/short-names.test.ts pins it). */
export const NAME_MAX = 60;
/** How many of an element's classes are tried, one at a time, to tell it apart. */
const CLASSES_TRIED = 4;

/** How many elements a selector finds. */
const count = (selector: string) => {
  try {
    return document.querySelectorAll(selector).length;
  } catch {
    return 0; // a selector the browser can't parse finds nothing, so it names nothing
  }
};
const isUnique = (selector: string) => count(selector) === 1;

function part(el: Element): string {
  let s = el.tagName.toLowerCase();
  const classes = [...el.classList].filter((c) => PLAIN_CLASS.test(c)).slice(0, 2);
  if (classes.length) s += `.${classes.map((c) => CSS.escape(c)).join(".")}`;
  const parent = el.parentElement;
  if (parent) {
    const same = [...parent.children].filter((c) => c.tagName === el.tagName);
    if (same.length > 1) s += `:nth-of-type(${same.indexOf(el) + 1})`;
  }
  return s;
}

/** The ways to name one element on its own: its id, its tag, its tag with one of its classes,
 *  each with its place among its siblings of that tag when it has any. */
function variants(el: Element): string[] {
  const tag = el.tagName.toLowerCase();
  const classes = [...el.classList].filter((c) => PLAIN_CLASS.test(c)).slice(0, CLASSES_TRIED);
  const names = [tag, ...classes.map((c) => `${tag}.${CSS.escape(c)}`)];
  const same = el.parentElement ? [...el.parentElement.children].filter((c) => c.tagName === el.tagName) : [];
  const at = same.length > 1 ? names.map((n) => `${n}:nth-of-type(${same.indexOf(el) + 1})`) : [];
  return [...(el.id ? [`#${CSS.escape(el.id)}`] : []), ...names, ...at];
}

/** Of the selectors, the one finding the fewest elements (at least one), then the shortest. */
function narrowest(selectors: readonly string[]): { selector: string; found: number } | null {
  let best: { selector: string; found: number } | null = null;
  for (const selector of selectors) {
    const found = count(selector);
    if (found < 1) continue;
    if (!best || found < best.found || (found === best.found && selector.length < best.selector.length)) best = { selector, found };
  }
  return best;
}

/**
 * A short name: the element's narrowest own name, then, going up, only the ancestors that narrow
 * what it finds, joined as descendants ("li:nth-of-type(4) span.muted"), never every level's
 * classes. Null when it finds more than this element at the top.
 */
function shortSelector(el: Element): string | null {
  let best = narrowest(variants(el));
  let node = el.parentElement;
  // Up to twice the chain's depth: a few queries per level, so a deep page stays quick.
  for (let level = 0; level < 2 * MAX_DEPTH && best && best.found > 1 && node && node !== document.documentElement; level++, node = node.parentElement) {
    const tail = best.selector;
    const up = narrowest(variants(node).map((v) => `${v} ${tail}`));
    if (up && up.found < best.found) best = up;
  }
  return best?.found === 1 ? best.selector : null;
}

/** The shortest selector that finds this element and only it: a test id, an id, a short name, or
 *  failing those the chain of up to five levels. */
export function selectorOf(el: Element): string {
  // Every selector returned is the escaped one that was tested: `#a.b` would find nothing.
  const testId = el.getAttribute("data-testid");
  const byTestId = testId ? `[data-testid="${CSS.escape(testId)}"]` : null;
  if (byTestId && isUnique(byTestId)) return byTestId;
  const byId = el.id ? `#${CSS.escape(el.id)}` : null;
  if (byId && isUnique(byId)) return byId;
  return shortSelector(el) ?? chainOf(el);
}

/** The chain of up to five levels, each with its first two classes and its place. */
function chainOf(el: Element): string {
  const parts: string[] = [];
  for (let node: Element | null = el; node && parts.length < MAX_DEPTH; node = node.parentElement) {
    if (node === document.documentElement) break;
    if (node !== el && node.id && isUnique(`#${CSS.escape(node.id)}`)) {
      parts.unshift(`#${CSS.escape(node.id)}`);
      break;
    }
    parts.unshift(part(node));
    const selector = parts.join(" > ");
    if (isUnique(selector)) return selector;
  }
  return parts.join(" > ");
}

/** "div.card 320×180", for the hover label. */
export function shortName(el: Element, rect: Rect): string {
  const first = [...el.classList].find((c) => PLAIN_CLASS.test(c));
  const name = el.tagName.toLowerCase() + (el.id ? `#${el.id}` : first ? `.${first}` : "");
  return `${name} ${Math.round(rect.w)}×${Math.round(rect.h)}`;
}

export function viewRect(el: Element): Rect {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

/** The page as it is laid out right now: its scroll and every element's box. */
export function liveLayout(): Layout {
  return { scroll: { x: scrollX, y: scrollY }, rectOf: viewRect };
}

function textOf(el: Element): string | undefined {
  const raw = el instanceof HTMLElement ? el.innerText : (el.textContent ?? "");
  const text = raw.slice(0, 200).replace(/\s+/g, " ").trim();
  if (text) return text;
  return el.getAttribute("aria-label") ?? el.getAttribute("alt") ?? el.getAttribute("placeholder") ?? undefined;
}

export function readStyles(el: Element, props: readonly string[]): Record<string, string> {
  const computed = getComputedStyle(el);
  return Object.fromEntries(props.map((p) => [p, computed.getPropertyValue(p)]));
}

export function describeElement(el: Element): ElementInfo {
  const rect = viewRect(el);
  const className = el.getAttribute("class")?.trim();
  return {
    selector: selectorOf(el),
    tag: el.tagName.toLowerCase(),
    text: textOf(el),
    className: className || undefined,
    size: { w: Math.round(rect.w), h: Math.round(rect.h) },
    style: keyStyles(readStyles(el, KEY_PROPS)) || undefined,
    testId: testIdOf(el),
    id: stableId(el.id) ? el.id : undefined,
    role: roleOf(el),
    name: nameOf(el),
    container: containerOf(el),
    which: whichOf(el),
    alike: alikeOnPage(el),
    state: elementState(el),
  };
}
