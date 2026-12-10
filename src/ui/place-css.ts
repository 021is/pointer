// The bar's ways and places (place.ts): a column docks at the right edge, half way down; a moved bar
// sits where its inline left/top say. Its menus, tips and sheet open toward the room, by the half of
// the screen the bar is in (data-x, data-y): below a row at the top, beside a column. The grip takes
// a finger's drag without scrolling the page (touch-action), and on a phone it is a narrow segment
// at the row's start, like a ▾; Turn waits in the sheet's head, across from Exit.

import { NARROW } from "./compact";
import { CELL } from "./narrow-css";

const MENUS = ".drawmenu, .copygroup .menu";
const col = (x: string) => `.bar[data-dir="column"]${x}`;
const each = (prefix: string, list: string) => list.split(", ").map((s) => `${prefix} ${s}`).join(", ");

export const PLACE_CSS = `
.bar .grip { touch-action: none; }
${col("")} { flex-direction: column; left: auto; right: 22px; top: 50%; bottom: auto; transform: translateY(-50%); }
${col(" .group")}, ${col(" .switch")} { flex-direction: column; padding: 5px 0; margin: 0; }
${col(" .group + .group::before")}, ${col(" .group + .switch::before")} { left: 7px; right: 7px; top: -3px; bottom: auto; width: auto; height: 1px; }
${col(" .copygroup")} { margin: 4px 0 0; }
.bar[data-dir="row"][data-y="top"] [data-tip]:hover::before { bottom: auto; top: calc(100% + 10px); }
${each('.bar[data-dir="row"][data-y="top"]', MENUS)} { bottom: auto; top: calc(100% + 10px); }
${col(" [data-tip]:hover::before")} { bottom: auto; top: 50%; transform: translateY(-50%); }
${col('[data-x="left"] [data-tip]:hover::before')} { left: calc(100% + 10px); right: auto; }
${col('[data-x="right"] [data-tip]:hover::before')} { right: calc(100% + 10px); left: auto; }
${each(col(""), MENUS)} { bottom: auto; top: 0; }
${each(col('[data-y="bottom"]'), MENUS)} { top: auto; bottom: 0; }
${each(col('[data-x="left"]'), MENUS)} { left: calc(100% + 10px); right: auto; }
${each(col('[data-x="right"]'), MENUS)} { right: calc(100% + 10px); left: auto; }
@media ${NARROW} {
  .bar > .grip { box-sizing: border-box; width: 24px; height: ${CELL}px; border-radius: 10px; }
  .bar > .grip .icon { width: 18px; height: 18px; }
  ${col("")} { left: calc(var(--view-left, 0px) + var(--view-width, 100vw) - 6px); right: auto;
    top: calc(var(--view-top, 0px) + var(--view-height, 100vh) / 2); transform: translate(-100%, -50%);
    max-width: none; max-height: calc(var(--view-height, 100vh) - 8px); padding: 3px 4px; }
  ${col(" > .grip")} { width: ${CELL}px; height: 24px; }
  ${each(col(""), MENUS)} { width: 260px; max-width: none; margin: 0; }
  .bar .sheet-head button.turn { position: absolute; left: 0; top: 0; z-index: 1; height: 44px; padding: 0 12px 0 10px; gap: 6px; color: #a9a3c8; }
  .bar .sheet-head button.turn::after { content: attr(data-name); font: 600 10.5px/1 ui-sans-serif, system-ui, sans-serif; }
  /* A moved row's sheet: centred on the screen, not on the bar, so a bar in a corner keeps it on it. */
  .bar[data-dir="row"][data-placed] .sheet { left: calc(var(--view-width, 100vw) / 2 - var(--bar-x, 0px)); }
  .bar[data-dir="row"][data-y="top"] .sheet { bottom: auto; top: calc(100% + 8px); }
  /* A column's sheet: beside it, toward the room, as wide as that room allows. */
  ${col(" .sheet")} { bottom: auto; top: 0; transform: translateY(var(--drag, 0px)); }
  ${col('[data-y="bottom"] .sheet')} { top: auto; bottom: 0; }
  ${col('[data-x="left"] .sheet')} { left: calc(100% + 8px); right: auto;
    width: min(360px, calc(var(--view-width, 100vw) - var(--bar-x, 0px) - 100% - 14px)); }
  ${col('[data-x="right"] .sheet')} { right: calc(100% + 8px); left: auto; width: min(360px, calc(var(--bar-x, 0px) - 14px)); }
}
`;
