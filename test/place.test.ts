// @vitest-environment happy-dom
// Where the bar sits and which way it runs (S59, place.ts): the grip drags it and keeps the spot, a
// double tap puts it back, Turn lays it out vertical, a spot is clamped into the view when applied
// (a resize), and the place is kept per site through the worker (messages.ts, place-ask.ts).
import { afterEach, describe, expect, it, vi } from "vitest";
import { type BarPlace, type BarSpots, isPlaceRequest, siteOf } from "../src/shared/messages";
import { DOCKED, clampSpot, createPlacer, turned } from "../src/ui/place";

const BAR = { width: 600, height: 44 };

function makePlacer() {
  const keep = vi.fn<(p: BarPlace) => void>();
  const bar = document.createElement("div");
  // happy-dom lays nothing out: the bar is 600 × 44 wherever its inline left/top put it.
  bar.getBoundingClientRect = () => {
    const left = Number.parseFloat(bar.style.left) || 0;
    const top = Number.parseFloat(bar.style.top) || 0;
    return { ...BAR, left, top, x: left, y: top, right: left + BAR.width, bottom: top + BAR.height, toJSON: () => ({}) } as DOMRect;
  };
  const placer = createPlacer(bar, keep);
  bar.append(placer.grip);
  document.body.append(bar);
  return { bar, placer, keep, grip: placer.grip };
}

const press = (el: Element, type: string, x: number, y: number) =>
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, clientX: x, clientY: y }));

afterEach(() => document.body.replaceChildren());

describe("clampSpot", () => {
  it("keeps the whole bar in the view", () => {
    expect(clampSpot({ x: 900, y: -20 }, BAR, { w: 1024, h: 768 })).toEqual({ x: 424, y: 0 });
    expect(clampSpot({ x: 100, y: 900 }, BAR, { w: 1024, h: 768 })).toEqual({ x: 100, y: 724 });
  });

  it("keeps a bar wider than the view at its left edge", () => {
    expect(clampSpot({ x: 50, y: 10 }, BAR, { w: 390, h: 844 })).toEqual({ x: 0, y: 10 });
  });
});

describe("the grip", () => {
  it("drags the bar and keeps where it was left", () => {
    const { bar, grip, keep } = makePlacer();
    press(grip, "pointerdown", 10, 10);
    press(grip, "pointermove", 110, 210);
    press(grip, "pointerup", 110, 210);
    expect(bar.style.left).toBe("100px");
    expect(bar.style.top).toBe("200px");
    expect(bar.dataset.placed).toBe("");
    expect(keep).toHaveBeenCalledWith({ dir: "row", wide: { x: 100, y: 200 }, narrow: null });
  });

  it("never drags the bar off the screen", () => {
    const { bar, grip } = makePlacer();
    press(grip, "pointerdown", 10, 10);
    press(grip, "pointermove", 5000, -400);
    expect(bar.style.left).toBe(`${innerWidth - BAR.width}px`);
    expect(bar.style.top).toBe("0px");
  });

  it("puts the bar back on a double tap, and keeps that", () => {
    const { bar, grip, keep, placer } = makePlacer();
    placer.set({ wide: { x: 40, y: 40 }, narrow: null });
    expect(bar.style.left).toBe("40px");
    for (let i = 0; i < 2; i++) {
      press(grip, "pointerdown", 50, 50);
      press(grip, "pointerup", 50, 50);
    }
    expect(bar.style.left).toBe("");
    expect(bar.dataset.placed).toBeUndefined();
    expect(keep).toHaveBeenLastCalledWith(DOCKED);
  });
});

describe("the place", () => {
  it("turns the bar vertical and back, and keeps the way", () => {
    const { bar, placer, keep } = makePlacer();
    placer.turn();
    expect(bar.dataset.dir).toBe("column");
    expect(keep).toHaveBeenLastCalledWith({ ...DOCKED, dir: "column" });
    expect(turned(turned(DOCKED))).toEqual(DOCKED);
  });

  it("takes a site's kept spots but keeps the way, which is kept for every site", () => {
    const { bar, placer } = makePlacer();
    placer.setDir("column");
    // A place kept per site before the way moved to choices.ts still carries one: it is not taken.
    placer.set({ dir: "row", wide: { x: 40, y: 40 }, narrow: null } as BarSpots);
    expect(bar.dataset.dir).toBe("column");
    expect(bar.style.left).toBe("40px");
    placer.setDir("row");
    expect(bar.dataset.dir).toBe("row");
    expect(bar.style.left).toBe("40px");
  });

  it("clamps a kept spot from a wider screen into this one", () => {
    const { bar, placer } = makePlacer();
    placer.set({ wide: { x: 3000, y: 2000 }, narrow: null });
    expect(bar.style.left).toBe(`${innerWidth - BAR.width}px`);
    expect(bar.style.top).toBe(`${innerHeight - BAR.height}px`);
    expect(bar.dataset.x).toBe("right");
    expect(bar.dataset.y).toBe("bottom");
  });
});

describe("kept per site", () => {
  it("names a site by its origin, every local file as one", () => {
    expect(siteOf(new URL("https://airport.021.is/x?focus=1#a"))).toBe("https://airport.021.is");
    expect(siteOf(new URL("file:///home/me/page.html"))).toBe("file://");
  });

  it("lets only a site and a well-formed place into the worker", () => {
    const place: BarSpots = { wide: { x: 1, y: 2 }, narrow: null };
    expect(isPlaceRequest({ type: "bar:save", site: "https://a.example", place })).toBe(true);
    expect(isPlaceRequest({ type: "bar:load", site: "file://" })).toBe(true);
    expect(isPlaceRequest({ type: "bar:load", site: "https://a.example/path" })).toBe(false);
    expect(isPlaceRequest({ type: "bar:save", site: "https://a.example", place: { ...place, narrow: "up" } })).toBe(false);
    expect(isPlaceRequest({ type: "bar:save", site: "https://a.example", place: { ...place, wide: { x: Number.NaN, y: 0 } } })).toBe(false);
  });
});
