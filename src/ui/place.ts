// Where the bar sits and which way it runs (Edvard, 2026-12-10, S59): the grip drags it anywhere,
// on a phone too; a double tap on the grip puts it back where it docks; the turn button lays it out
// vertical or horizontal. The wide and the narrow bar each keep their own spot, the way is shared,
// and all of it is kept per site (keep/place-ask.ts). A spot is clamped into the seen part whenever
// it is applied, so a bar left on a wider screen, or before a resize, is never off this one.
// The bar also says which half of the screen it is in (data-x, data-y) and where its left edge is
// (--bar-x): its menus, tips and sheet open toward the room (place-css.ts).

import type { BarPlace, Spot } from "../shared/messages";
import { NARROW } from "./compact";
import { icon } from "./icons";

export const DOCKED: BarPlace = { dir: "row", wide: null, narrow: null };
/** Two taps on the grip within this many ms put the bar back. */
export const DOUBLE_TAP = 350;
/** How far a press may move, in px, and still be a tap rather than a drag. */
const SLOP = 6;

type Size = { width: number; height: number };
type View = Size & { left: number; top: number };

/** The seen part of the page (the visual viewport: a pinch shows less of it). */
function seen(): View {
  const v = window.visualViewport;
  return v ? { left: v.offsetLeft, top: v.offsetTop, width: v.width, height: v.height } : { left: 0, top: 0, width: innerWidth, height: innerHeight };
}

/** A spot that keeps the whole bar in view; a bar bigger than the view keeps its top-left in it. */
export function clampSpot(at: Spot, bar: Size, view: Size): Spot {
  const keep = (v: number, room: number) => Math.round(Math.max(0, Math.min(room, v)));
  return { x: keep(at.x, view.width - bar.width), y: keep(at.y, view.height - bar.height) };
}

/** The other way. */
export const turned = (p: BarPlace): BarPlace => ({ ...p, dir: p.dir === "row" ? "column" : "row" });

export type Placer = {
  grip: HTMLElement;
  /** Turns the bar the other way and keeps it. */
  turn: () => void;
  /** The place loaded for this site. */
  set: (p: BarPlace) => void;
  /** Sets the bar where its place says, clamped: after a new arrangement, a turn, a resize. */
  apply: () => void;
  /** Applies again only when the seen size changed since the last time (cheap on every render). */
  keepIn: () => void;
  dir: () => BarPlace["dir"];
};

export function createPlacer(bar: HTMLElement, keep: (p: BarPlace) => void): Placer {
  let place = DOCKED;
  let lastSize = "";
  const kind = () => (window.matchMedia(NARROW).matches ? "narrow" : "wide");

  function apply() {
    const view = seen();
    lastSize = `${view.width}x${view.height}`;
    bar.dataset.dir = place.dir;
    const at = place[kind()];
    if (at) {
      const c = clampSpot(at, bar.getBoundingClientRect(), view);
      Object.assign(bar.style, { left: `${view.left + c.x}px`, top: `${view.top + c.y}px`, right: "auto", bottom: "auto", transform: "none" });
      bar.dataset.placed = "";
    } else {
      for (const prop of ["left", "top", "right", "bottom", "transform"]) bar.style.removeProperty(prop);
      delete bar.dataset.placed;
    }
    const r = bar.getBoundingClientRect();
    bar.dataset.x = r.left + r.width / 2 - view.left < view.width / 2 ? "left" : "right";
    bar.dataset.y = r.top + r.height / 2 - view.top < view.height / 2 ? "top" : "bottom";
    bar.style.setProperty("--bar-x", `${Math.round(r.left - view.left)}px`);
  }

  function change(next: BarPlace) {
    place = next;
    apply();
    keep(place);
  }

  const grip = Object.assign(document.createElement("span"), { className: "grip" });
  grip.append(icon("mark"));
  grip.dataset.tip = "Pointer by 021 · drag to move the bar, double-tap to put it back";
  let lastTap = Number.NEGATIVE_INFINITY;
  grip.addEventListener("pointerdown", (down) => {
    if (down.button !== 0) return;
    down.preventDefault();
    grip.setPointerCapture?.(down.pointerId);
    const box = bar.getBoundingClientRect();
    const view = seen();
    let moved = false;
    const move = (e: PointerEvent) => {
      if (!moved && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < SLOP) return;
      moved = true;
      place = { ...place, [kind()]: { x: e.clientX - (down.clientX - box.left) - view.left, y: e.clientY - (down.clientY - box.top) - view.top } };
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
      place = p;
      apply();
    },
    apply,
    keepIn() {
      const view = seen();
      if (`${view.width}x${view.height}` !== lastSize) apply();
    },
    dir: () => place.dir,
  };
}
