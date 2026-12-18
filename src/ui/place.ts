// Where the bar sits and which way it runs (Edvard, 2026-12-10, S59): the grip drags it anywhere,
// on a phone too; a double tap on the grip puts it back where it docks; the turn button lays it out
// vertical or horizontal. The wide and the narrow bar each keep their own spot, kept per site
// (keep/place-ask.ts); the way is shared, and kept for every site (keep/choices.ts). A spot is clamped into the seen part whenever
// it is applied, so a bar left on a wider screen, or before a resize, is never off this one.
// The bar also says which half of the screen it is in (data-x, data-y) and where its left edge is
// (--bar-x): its menus, tips and sheet open toward the room (place-css.ts).

import type { Rect } from "../shared/geometry";
import { html } from "../shared/html";
import type { BarDir, BarPlace, BarSpots, Spot } from "../shared/messages";
import { visibleView } from "../shared/view";
import { NARROW } from "./compact";
import { icon } from "./icons";

export const DOCKED: BarPlace = { dir: "row", wide: null, narrow: null };
/** Two taps on the grip within this many ms put the bar back. */
export const DOUBLE_TAP = 350;
/** How far a press may move, in px, and still be a tap rather than a drag. */
const SLOP = 6;

type Size = { width: number; height: number };

/** A spot that keeps the whole bar in the seen part (its w, h); a bar bigger than that keeps its
 *  top-left in it. */
export function clampSpot(at: Spot, bar: Size, view: Pick<Rect, "w" | "h">): Spot {
  const keep = (v: number, room: number) => Math.round(Math.max(0, Math.min(room, v)));
  return { x: keep(at.x, view.w - bar.width), y: keep(at.y, view.h - bar.height) };
}

/** The other way. */
export const turned = (p: BarPlace): BarPlace => ({ ...p, dir: p.dir === "row" ? "column" : "row" });

export type Placer = {
  grip: HTMLElement;
  /** Turns the bar the other way and keeps it. */
  turn: () => void;
  /** The spots loaded for this site; the way stays, it is kept for every site (keep/choices.ts). */
  set: (p: BarSpots) => void;
  /** The way kept for every site, set when Pointer opens. */
  setDir: (dir: BarDir) => void;
  /** Sets the bar where its place says, clamped: after a new arrangement, a turn, a resize. */
  apply: () => void;
  /** Applies again only when the seen size changed since the last time (cheap on every render). */
  keepIn: () => void;
  dir: () => BarDir;
};

export function createPlacer(bar: HTMLElement, keep: (p: BarPlace) => void): Placer {
  let place = DOCKED;
  let lastSize = "";
  const kind = () => (window.matchMedia(NARROW).matches ? "narrow" : "wide");

  function apply() {
    const view = visibleView();
    lastSize = `${view.w}x${view.h}`;
    bar.dataset.dir = place.dir;
    const at = place[kind()];
    if (at) {
      const c = clampSpot(at, bar.getBoundingClientRect(), view);
      Object.assign(bar.style, { left: `${view.x + c.x}px`, top: `${view.y + c.y}px`, right: "auto", bottom: "auto", transform: "none" });
      bar.dataset.placed = "";
    } else {
      for (const prop of ["left", "top", "right", "bottom", "transform"]) bar.style.removeProperty(prop);
      delete bar.dataset.placed;
    }
    const r = bar.getBoundingClientRect();
    bar.dataset.x = r.left + r.width / 2 - view.x < view.w / 2 ? "left" : "right";
    bar.dataset.y = r.top + r.height / 2 - view.y < view.h / 2 ? "top" : "bottom";
    bar.style.setProperty("--bar-x", `${Math.round(r.left - view.x)}px`);
  }

  function change(next: BarPlace) {
    place = next;
    apply();
    keep(place);
  }

  const grip = Object.assign(html("span"), { className: "grip" });
  grip.append(icon("mark"));
  grip.dataset.tip = "Pointer by 021 · drag to move the bar, double-tap to put it back";
  let lastTap = Number.NEGATIVE_INFINITY;
  grip.addEventListener("pointerdown", (down) => {
    if (down.button !== 0) return;
    down.preventDefault();
    grip.setPointerCapture?.(down.pointerId);
    const box = bar.getBoundingClientRect();
    const view = visibleView();
    let moved = false;
    const move = (e: PointerEvent) => {
      if (!moved && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < SLOP) return;
      moved = true;
      place = { ...place, [kind()]: { x: e.clientX - (down.clientX - box.left) - view.x, y: e.clientY - (down.clientY - box.top) - view.y } };
      apply();
    };
    const end = (e: PointerEvent) => {
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("pointerup", end);
      grip.removeEventListener("pointercancel", end);
      if (moved) return keep(place);
      if (e.type !== "pointerup") return;
      // Two taps: the bar back where it docks (its way stays).
      if (e.timeStamp - lastTap < DOUBLE_TAP) {
        lastTap = Number.NEGATIVE_INFINITY;
        change({ ...place, [kind()]: null });
      } else lastTap = e.timeStamp;
    };
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", end);
    grip.addEventListener("pointercancel", end);
  });

  return {
    grip,
    turn: () => change(turned(place)),
    set(p) {
      place = { dir: place.dir, wide: p.wide, narrow: p.narrow };
      apply();
    },
    setDir(dir) {
      place = { ...place, dir };
      apply();
    },
    apply,
    keepIn() {
      const view = visibleView();
      if (`${view.w}x${view.h}` !== lastSize) apply();
    },
    dir: () => place.dir,
  };
}
