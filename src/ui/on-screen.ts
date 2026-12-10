// Every ▾ menu of the bar opens where it fits on the screen (Edvard, 2026-12-10: Copy's menu ran
// off the bottom of a vertical bar, "Picture only" cut). The CSS puts a menu first: above a row,
// below a row at the top, beside a column toward the room (place-css.ts). That guess knows the
// bar's half of the screen, not the menu's height, so once open the menu is measured and slid back
// inside the seen part: up or down along a column, sideways along a row, never past an edge.

import type { Point, Rect } from "../shared/geometry";
import { visibleView } from "../shared/view";

/** The room kept between a menu and the screen's edge, px. */
export const EDGE_ROOM = 8;

/** How far `box` must move to sit inside `view`, EDGE_ROOM from each edge; a box larger than the
 *  view keeps its start (top, left) on the screen. */
export function shiftInto(box: Rect, view: Rect): Point {
  const along = (start: number, size: number, from: number, length: number) =>
    Math.max(from + EDGE_ROOM, Math.min(start, from + length - EDGE_ROOM - size)) - start;
  return { x: along(box.x, box.w, view.x, view.w), y: along(box.y, box.h, view.y, view.h) };
}

/** Slides an open menu into the seen part; call it each time the menu opens or changes size. */
export function keepOnScreen(menu: HTMLElement): void {
  menu.style.translate = "";
  const b = menu.getBoundingClientRect();
  if (b.width === 0 && b.height === 0) return;
  const s = shiftInto({ x: b.left, y: b.top, w: b.width, h: b.height }, visibleView());
  if (s.x !== 0 || s.y !== 0) menu.style.translate = `${s.x}px ${s.y}px`;
}
