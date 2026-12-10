// @vitest-environment happy-dom
// The colours (Edvard, 2026-12-10: "one drop down" on the vertical bar): one button with the colour
// in use, its swatches opened from it; a swatch chosen closes them; a press outside closes them and
// does nothing else; the bar's Esc (collapse) closes them first. A vertical bar keeps the button in
// its row whatever the tool.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COLORS } from "../src/marks/types";
import { createColorMenu } from "../src/ui/color-menu";
import { initialState } from "../src/ui/state";
import { NO_PICK, inRow, layOutCells, makeBar } from "./bar";

function menu(choose = vi.fn()) {
  const button = (text: string, key: string, onClick: () => void) => {
    const b = Object.assign(document.createElement("button"), { type: "button" });
    b.setAttribute("aria-label", `${text} (${key})`);
    b.addEventListener("click", onClick);
    return b;
  };
  const m = createColorMenu({ colors: ["red", "blue", "yellow"], button, choose });
  document.body.append(m.el);
  return { m, choose, current: m.el.querySelector<HTMLButtonElement>("button.current") as HTMLButtonElement };
}
const swatches = (el: HTMLElement) => [...el.querySelectorAll<HTMLButtonElement>(".colormenu button.swatch")];
const isOpen = (el: HTMLElement) => el.dataset.open !== undefined;

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("the colour menu", () => {
  it("shows the colour in use on its button and presses that swatch", () => {
    const { m, current } = menu();
    m.update("blue");
    expect(current.style.getPropertyValue("--swatch")).toBe(COLORS.blue);
    expect(swatches(m.el).map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "true", "false"]);
  });

  it("opens from its button, and a swatch chosen colours and closes it", () => {
    const { m, choose, current } = menu();
    current.click();
    expect(isOpen(m.el)).toBe(true);
    expect(current.getAttribute("aria-expanded")).toBe("true");
    swatches(m.el)[2]?.click();
    expect(choose).toHaveBeenCalledWith("yellow");
    expect(isOpen(m.el)).toBe(false);
    expect(current.getAttribute("aria-expanded")).toBe("false");
  });

  it("closes on a second press of its button and on a press outside, which does nothing else", () => {
    const { m, current } = menu();
    current.click();
    current.click();
    expect(isOpen(m.el)).toBe(false);
    current.click();
    const page = document.body.appendChild(document.createElement("div"));
    const reached = vi.fn();
    page.addEventListener("pointerdown", reached);
    page.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
    expect(isOpen(m.el)).toBe(false);
    expect(reached).not.toHaveBeenCalled();
  });

  it("says whether close closed anything", () => {
    const { m, current } = menu();
    expect(m.close()).toBe(false);
    current.click();
    expect(m.close()).toBe(true);
  });
});

describe("the colours on the bar", () => {
  beforeEach(layOutCells);

  it("is closed by the bar's Esc before anything else", () => {
    const tb = makeBar();
    tb.el.querySelector<HTMLButtonElement>(".colors button.current")?.click();
    expect(tb.collapse()).toBe(true);
    expect(tb.el.querySelector<HTMLElement>(".colors")?.dataset.open).toBeUndefined();
  });

  it("stays in a vertical bar's row whatever the tool, on a wide screen too", () => {
    window.happyDOM.setViewport({ width: 1440, height: 900 });
    const tb = makeBar();
    tb.el.querySelector<HTMLButtonElement>("button.turn")?.click();
    expect(tb.el.dataset.dir).toBe("column");
    tb.update({ ...initialState(), tool: "comment" }, NO_PICK);
    expect(tb.el.querySelector(":scope > .colors")).not.toBeNull();
    // The compact bar's frame: its sheet beside it, Turn in the sheet's head, not in the column.
    expect(tb.el.querySelector(":scope > .sheet")).not.toBeNull();
    expect(tb.el.querySelector(".sheet-head button.turn")).not.toBeNull();
    expect(inRow(tb)).toContain("Copy");
  });
});
