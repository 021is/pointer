// The bar's ways and places (place.ts): a column docks at the right edge, half way down; a moved bar
// sits where its inline left/top say. A column is always the compact bar (narrow-css.ts, fit.ts),
// on any screen: icons only, each ▾ a short segment under its tool, Picture | Text a two-icon toggle,
// the colours one button. Its menus, tips and sheet open toward the room, by the half of the screen
// the bar is in (data-x, data-y): below a row at the top, beside a column (Edvard, 2026-12-10: "if
// vertical opens from the right same for other ones"); once open, a menu is slid inside the screen
// (on-screen.ts). The grip takes a finger's drag without
// scrolling the page (touch-action), with room before it, and on a compact bar it is a narrow
// segment at the row's start, like a ▾; Turn waits in the sheet's head, across from Exit.

import { NARROW } from "./compact";
import { GRIP_SPACE } from "./fit";
import { CARET, CELL } from "./narrow-css";

const MENUS = ".drawmenu, .copygroup .menu, .colormenu";
const col = (x: string) => `.bar[data-dir="column"]${x}`;
const each = (prefix: string, list: string) => list.split(", ").map((s) => `${prefix} ${s}`).join(", ");
/** A narrow segment at the compact bar's start, room before it. */
const COMPACT_GRIP = `box-sizing: border-box; width: ${CARET}px; height: ${CELL}px; border-radius: 10px; margin: 0 0 0 ${GRIP_SPACE}px;`;

export const PLACE_CSS = `
.bar .grip { touch-action: none; margin-left: ${GRIP_SPACE}px; }
/* Turn in the compact bar's sheet head (a phone's, a column's), across from Exit. */
.bar .sheet-head button.turn { position: absolute; left: 0; top: 0; z-index: 1; height: 44px; padding: 0 12px 0 10px; gap: 6px; color: #a9a3c8; }
.bar .sheet-head button.turn::after { content: attr(data-name); font: 600 10.5px/1 ui-sans-serif, system-ui, sans-serif; }
.bar[data-dir="row"][data-y="top"] [data-tip]:hover::before { bottom: auto; top: calc(100% + 10px); }
${each('.bar[data-dir="row"][data-y="top"]', MENUS)} { bottom: auto; top: calc(100% + 10px); }
@media ${NARROW} {
  .bar > .grip { ${COMPACT_GRIP} }
  .bar > .grip .icon { width: 18px; height: 18px; }
  /* A moved row's sheet: centred on the screen, not on the bar, so a bar in a corner keeps it on it. */
  .bar[data-dir="row"][data-placed] .sheet { left: calc(var(--view-width, 100vw) / 2 - var(--bar-x, 0px)); }
  .bar[data-dir="row"][data-y="top"] .sheet { bottom: auto; top: calc(100% + 8px); }
}

/* The column: docked at the right edge, half way down, as tall as its tools and never taller than
   the seen height (fit.ts keeps what fits, More holds the rest). */
${col("")} { flex-direction: column; left: calc(var(--view-left, 0px) + var(--view-width, 100vw) - 6px); right: auto;
  top: calc(var(--view-top, 0px) + var(--view-height, 100vh) / 2); bottom: auto; transform: translate(-100%, -50%);
  max-width: none; max-height: calc(var(--view-height, 100vh) - 8px); }
${col(" > .grip")} { ${COMPACT_GRIP} width: ${CELL}px; height: ${CARET}px; margin: ${GRIP_SPACE}px 0 0; }
${col(" > .grip .icon")} { width: 18px; height: 18px; }
/* A split button down the column: its tool, then its ▾ as a short segment under it. */
${col(" > .drawgroup")}, ${col(" > .copygroup")} { flex-direction: column; }
${col(" > .drawgroup > button.caret")}, ${col(" > .copygroup > button.caret")} { width: ${CELL}px; min-width: ${CELL}px; height: ${CARET}px;
  border-left: 0; border-radius: 0 0 10px 10px; }
${col(" > .drawgroup > button.caret")} { border-top: 1px solid rgba(255, 255, 255, 0.12); }
${col(" > .copygroup > button.caret")} { border-top: 1px solid rgba(255, 255, 255, 0.35); }
${col(" > .drawgroup:has(> .caret) > button.draw")}, ${col(" > .copygroup:has(> .caret) > button.copy")} { border-radius: 10px 10px 0 0; }
/* Picture | Text: a two-icon toggle, one above the other. */
${col(" > .switch")} { flex-direction: column; border-radius: 10px; }
${col(" > .switch button")} { box-sizing: border-box; width: ${CELL}px; min-width: ${CELL}px; height: ${CELL}px; padding: 0; gap: 0; border-radius: 8px; }
${col(" > .switch button .label")} { display: none; }
/* Quiet when pressed, as in the sheet: the violet is the tool in use, never the output. */
${col(" > .switch button[aria-pressed=\"true\"]")} { color: #fff; background: rgba(255, 255, 255, 0.16); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.2); }
/* The colours: the one in use as a button; its swatches open beside the column. */
${col(" > .colors")} { position: relative; }
${col(" > .colors > button.current")} { display: inline-flex; }
${col(" > .colors > button.current::after")} { width: 16px; height: 16px; }
${col(' > .colors:not(:has(> button.current[aria-expanded="true"])) > .colormenu')} { display: none; }
${col(" > .colors > .colormenu")} { position: absolute; display: flex; flex-direction: column; gap: 2px; padding: 4px; z-index: 2;
  background: #120f1d; border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 12px; box-shadow: 0 18px 44px rgba(5, 3, 15, 0.6); }
${col(" > .colors > .colormenu button.swatch")} { width: ${CELL}px; height: ${CELL}px; }
/* Tips and menus beside the column, toward the room; a menu beside its own button. */
${col(" > .drawgroup")}, ${col(" > .copygroup")} { position: relative; }
${col(" [data-tip]:hover::before")} { bottom: auto; top: 50%; transform: translateY(-50%); width: max-content; }
${col(' > .colors > button.current[aria-expanded="true"][data-tip]:hover::before')} { display: none; }
${col('[data-x="left"] [data-tip]:hover::before')} { left: calc(100% + 10px); right: auto; }
${col('[data-x="right"] [data-tip]:hover::before')} { right: calc(100% + 10px); left: auto; }
${each(col(""), MENUS)} { bottom: auto; top: 0; width: 260px; max-width: none; margin: 0; }
${col(" > .colors > .colormenu")} { width: auto; }
${each(col('[data-y="bottom"]'), MENUS)} { top: auto; bottom: 0; }
${each(col('[data-x="left"]'), MENUS)} { left: calc(100% + 10px); right: auto; }
${each(col('[data-x="right"]'), MENUS)} { right: calc(100% + 10px); left: auto; }
/* A column's sheet: beside it, toward the room, as wide as that room allows. */
${col(" .sheet")} { bottom: auto; top: 0; transform: translateY(var(--drag, 0px)); }
${col('[data-y="bottom"] .sheet')} { top: auto; bottom: 0; }
${col('[data-x="left"] .sheet')} { left: calc(100% + 8px); right: auto;
  width: min(360px, calc(var(--view-width, 100vw) - var(--bar-x, 0px) - 100% - 14px)); }
${col('[data-x="right"] .sheet')} { right: calc(100% + 8px); left: auto; width: min(360px, calc(var(--bar-x, 0px) - 14px)); }
`;
