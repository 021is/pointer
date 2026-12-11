// Which one of several alike (S71 item 4): a mark on the 2nd of three alike rows says "2nd of 3 in
// "Upcoming events"", so the agent changes the row the user meant, not the first its search finds.

import { containerOf } from "./hooks";

/** How far up a row or card that holds the element is looked for. */
const WHICH_UP = 5;
/** More alike than this is a long list, not "which one": its words tell it apart. */
const WHICH_MAX = 200;

export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const end = teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${end}`;
}

/** Siblings alike: same tag and same classes. */
const alike = (a: Element, b: Element) => a.tagName === b.tagName && a.className === b.className;

/**
 * Reach (S71 item 6): how many elements alike (same tag and classes) the whole page shows, 2 or
 * more. The page cannot see how many places in the code use a component; the agent counts those
 * itself, and asks the user "everywhere, or only here?" before it changes a shared one.
 */
export function alikeOnPage(el: Element): number | undefined {
  if (!el.className || typeof el.className !== "string") return undefined;
  const n = [...el.ownerDocument.getElementsByTagName(el.tagName)].filter((o) => alike(o, el)).length;
  return n >= 2 ? n : undefined;
}

/** "2nd of 3 in "Upcoming events"" for the nearest row, card or item it sits in that has twins. */
export function whichOf(el: Element): string | undefined {
  let item: Element | null = el;
  for (let i = 0; item?.parentElement && item.parentElement !== el.ownerDocument.body && i < WHICH_UP; item = item.parentElement, i++) {
    const self: Element = item;
    const twins = [...item.parentElement.children].filter((c) => alike(c, self));
    if (twins.length < 2 || twins.length > WHICH_MAX) continue;
    const title = containerOf(item);
    return `${ordinal(twins.indexOf(item) + 1)} of ${twins.length}${title ? ` in ${title}` : ""}`;
  }
  return undefined;
}
