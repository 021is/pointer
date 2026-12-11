// A pin follows its element. A comment's, an idea's, a gap's and an icon's point is kept in page
// coordinates, which only the window's scroll moves; a chat, a list or a panel that scrolls on its
// own moves its element and not the window, and so does content added above it. Each pin keeps
// where its element's corner was when its point was set (`anchor`), and is drawn as far from
// there as the element has moved since: at its element, in the live overlay and in each shot of
// the picture, whatever scrolled between them. Pure: the page is read through `Where`.

import type { Point, Rect } from "../shared/geometry";
import type { Pin } from "./types";

/** The page as it is laid out now: the window's scroll and an element's box in the viewport. */
export type Where = { scroll: Point; rectOf: (el: Element) => Rect };

const NONE: Point = { x: 0, y: 0 };

/** An element's top-left corner on the page now; null when it is gone or not laid out (no size):
 *  then nothing is known of how it moved, and its pin stays where it is. */
export function cornerOf(el: Element, where: Where): Point | null {
  if (!el.isConnected) return null;
  const r = where.rectOf(el);
  if (r.w === 0 && r.h === 0) return null;
  return { x: r.x + where.scroll.x, y: r.y + where.scroll.y };
}

/** How far a pin's element has moved on the page since its point was set. */
export function drift(pin: Pick<Pin, "el" | "anchor">, where: Where): Point {
  if (!pin.anchor) return NONE;
  const now = cornerOf(pin.el, where);
  return now ? { x: now.x - pin.anchor.x, y: now.y - pin.anchor.y } : NONE;
}

/** A page point moved by a drift. */
export const shifted = (p: Point, d: Point): Point => ({ x: p.x + d.x, y: p.y + d.y });

/** The pin's point folded to where it is drawn now, and its anchor read again: before its element
 *  changes (an icon moved onto another), so it stays where the person sees it. */
export function rebase(pin: Pin, where: Where): void {
  const d = drift(pin, where);
  pin.at = shifted(pin.at, d);
  if (pin.kind === "gap") {
    pin.line = { ...pin.line, from: shifted(pin.line.from, d), to: shifted(pin.line.to, d) };
  }
  pin.anchor = cornerOf(pin.el, where);
}
