// @vitest-environment happy-dom
// Every ▾ menu of the bar opens where it fits on the screen (Edvard, 2026-12-10, his picture of the
// vertical bar: Copy's menu ran off the bottom, "Picture only" cut). Where CSS puts it first is only
// the start: once open, it is measured and slid back inside the seen part, in a row or a column.
import { afterEach, describe, expect, it, vi } from "vitest";
import { keepOnScreen, shiftInto } from "../src/ui/on-screen";
import { visibleView } from "../src/shared/view";
import { makeBar } from "./bar";

describe("shiftInto", () => {
  const view = { x: 0, y: 0, w: 400, h: 800 };

  it("leaves a box that fits where it is", () => {
    expect(shiftInto({ x: 50, y: 100, w: 200, h: 200 }, view)).toEqual({ x: 0, y: 0 });
  });

  it("slides a box past the bottom up, and one past the right edge left, 8 px from the edge", () => {
    expect(shiftInto({ x: 300, y: 700, w: 200, h: 200 }, view)).toEqual({ x: -108, y: -108 });
  });

  it("slides a box past the top or the left edge in", () => {
    expect(shiftInto({ x: -30, y: -20, w: 100, h: 100 }, view)).toEqual({ x: 38, y: 28 });
  });

  it("keeps the start of a box larger than the view on the screen", () => {
    expect(shiftInto({ x: 0, y: 100, w: 100, h: 1000 }, view)).toEqual({ x: 8, y: -92 });
  });

  it("counts from the seen part when the page is zoomed or scrolled by a pinch", () => {
    expect(shiftInto({ x: 0, y: 0, w: 100, h: 100 }, { x: 40, y: 60, w: 400, h: 800 })).toEqual({ x: 48, y: 68 });
  });
});

describe("the bar's menus open on the screen", () => {
  afterEach(() => vi.restoreAllMocks());

  /** Every menu measures as running 150 px past the bottom of the seen part. */
  function offTheBottom() {
    const view = visibleView();
    const real = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      if (!this.matches(".menu, .colormenu")) return real.call(this);
      return DOMRect.fromRect({ x: 100, y: view.y + view.h - 50, width: 260, height: 200 });
    });
    return `0px -158px`;
  }

  /** The bar's opener and its menu. */
  function parts(opener: string, menu: string) {
    const tb = makeBar();
    return { opener: tb.el.querySelector(opener) as HTMLButtonElement, menu: tb.el.querySelector(menu) as HTMLElement };
  }

  it.each([
    ["Copy's ▾ menu", ".copygroup button.caret", ".copygroup .menu"],
    ["Pen's ▾ menu", ".drawgroup button.caret", ".drawmenu"],
    ["the colours", ".colors button.current", ".colormenu"],
  ])("%s slides up into the screen", (_, opener, menu) => {
    const want = offTheBottom();
    const p = parts(opener, menu);
    p.opener.click();
    expect(p.menu.style.translate).toBe(want);
  });

  it("a menu that fits is not moved, and a moved one starts again from its place when it opens again", () => {
    const { opener: caret, menu } = parts(".copygroup button.caret", ".copygroup .menu");
    offTheBottom();
    caret.click();
    caret.click();
    vi.restoreAllMocks();
    caret.click();
    expect(menu.style.translate).toBe("");
  });
});

describe("keepOnScreen", () => {
  it("does nothing to a menu that is not shown", () => {
    const menu = document.createElement("div");
    menu.style.translate = "0px -20px";
    keepOnScreen(menu);
    expect(menu.style.translate).toBe("");
  });
});
