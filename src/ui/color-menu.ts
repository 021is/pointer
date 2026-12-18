// The colours (Edvard, 2026-12-10, of the vertical bar: "for changing the color it could be also
// one drop down but if vertical opens from the right"). One group holds a button showing the colour
// in use and the three swatches. A horizontal bar and the narrow sheet show the swatches in a row
// and hide that button; a vertical bar shows only the button, and a press on it opens the swatches
// beside the bar, away from the screen's edge (place-css.ts). The keys 1, 2, 3 work either way.
// Esc closes them as it closes the bar's other menus (toolbar.ts, collapse); a swatch on a row
// takes no Esc of its own, so there Esc still closes Pointer.

import { html } from "../shared/html";
import { closeOnOutside } from "../shared/outside";
import { COLORS, type Color } from "../marks/types";
import { keepOnScreen } from "./on-screen";

export type ColorMenuParts = {
  colors: readonly Color[];
  /** A button as the bar makes them, its tip and key set. */
  button: (text: string, key: string, onClick: () => void) => HTMLButtonElement;
  choose: (c: Color) => void;
};

export type ColorMenu = {
  el: HTMLElement;
  update: (c: Color) => void;
  /** Closes the swatches opened from the button; true when they were open. */
  close: () => boolean;
};

const named = (c: Color) => `${c[0]?.toUpperCase()}${c.slice(1)}`;

export function createColorMenu(parts: ColorMenuParts): ColorMenu {
  const el = Object.assign(html("span"), { className: "group colors" });
  const menu = Object.assign(html("span"), { className: "colormenu" });
  menu.setAttribute("role", "group");
  menu.setAttribute("aria-label", "Colours");
  const current = parts.button("Colour: choose another", "1 2 3", () => toggle());
  current.classList.add("swatch", "current");
  current.setAttribute("aria-haspopup", "true");
  current.setAttribute("aria-expanded", "false");

  const swatches = new Map<Color, HTMLButtonElement>();
  parts.colors.forEach((c, i) => {
    const b = parts.button(named(c), String(i + 1), () => {
      close();
      parts.choose(c);
    });
    b.classList.add("swatch");
    b.style.setProperty("--swatch", COLORS[c]);
    swatches.set(c, b);
    menu.append(b);
  });
  el.append(current, menu);

  // Open or not is kept once, in the button's aria-expanded; the CSS reads it (place-css.ts).
  const outside = closeOnOutside(el, () => close());
  function close(): boolean {
    if (current.getAttribute("aria-expanded") !== "true") return false;
    current.setAttribute("aria-expanded", "false");
    outside.unwatch();
    return true;
  }
  function toggle() {
    if (close()) return;
    current.setAttribute("aria-expanded", "true");
    keepOnScreen(menu);
    outside.watch();
    swatches.values().next().value?.focus();
  }
  return {
    el,
    close,
    update(c) {
      current.style.setProperty("--swatch", COLORS[c]);
      for (const [color, b] of swatches) b.setAttribute("aria-pressed", String(color === c));
    },
  };
}
