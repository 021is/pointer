// The compact bar: on a narrow viewport (a phone or a small tablet in DevTools' device mode, a
// narrow window) and, on any screen, the vertical bar (place-css.ts): compact.ts, fit.ts, sheet.ts.
// A row docked to the bottom edge, centred and as wide as its tools; above it, while More is open,
// the tool sheet: at most 45% of the seen height, three named groups of 48 px cells, each named
// under its icon (the sheet has the room). One "selected" look, the current tool's violet; Picture
// | Text and Styles show their state quietly.
// Edvard, 2026-11-24, in Chrome on a Mac: the row is icons only, every cell a square with one even
// gap, each name in its aria-label and, for a mouse, in a tooltip; a split button (Pen ▾, Copy ▾)
// is one control, its ▾ a narrow segment behind a hairline; Copy is the one strong action: a calm
// teal pill the shape of the other cells, never the tool's violet. Edvard, 2026-12-10: "it should
// get more compact and slimmer, horizontally or vertically": 40 px cells, 2 px gaps and padding.

import { NARROW } from "./compact";
import { BAR_MARGIN, BAR_PAD, GAP } from "./fit";

/** A row cell: a square icon button, a 40 px target. */
export const CELL = 40;
/** A split button's ▾: narrower than its tool, as tall as it. */
export const CARET = 20;
/** Copy's pill and its hover: teal, apart from the selected tool's violet; the white icon on it is
 *  4.2:1 (on the hover 3.3:1), and the pill on the bar's darkest glass (#12101c) about 4.5:1
 *  (test/compact.test.ts computes all three). */
export const COPY_FILL = "#0f8b7d";
export const COPY_HOVER = "#12a090";
/** A sheet cell's least width. */
const SHEET_CELL = 48;

/** A sheet cell's name under its icon; no extra letter spacing. */
const LABEL = "content: attr(data-name); font: 600 10.5px/1 ui-sans-serif, system-ui, sans-serif; letter-spacing: 0;";

/** The compact bar's rules, for the bar the selector `b` names. */
const compact = (b: string) => `
  /* The row, laid out in the seen part (shared/view.ts): a page wider than the phone widens the layout. */
  ${b} { left: calc(var(--view-left, 0px) + var(--view-width, 100vw) / 2); right: auto; width: max-content;
    max-width: calc(var(--view-width, 100vw) - ${2 * BAR_MARGIN}px); top: calc(var(--view-top, 0px) + var(--view-height, 100vh) - 6px);
    bottom: auto; transform: translate(-50%, -100%); flex-wrap: nowrap; justify-content: center; gap: ${GAP}px; padding: ${BAR_PAD}px;
    border-radius: 14px; touch-action: manipulation; }
  /* Each cell keeps its own length: fit.ts measures them and lets only what fits into the row (the
     buttons' own rules set it again below: their all: unset outranks this one). */
  ${b} > * { flex: none; }
  ${b} .group, ${b} .switch { padding: 0; margin: 0; gap: 0; }
  ${b} .group + .group::before, ${b} .group + .switch::before { display: none; }
  ${b} .more-toggle { display: inline-flex; }
  /* A cell: its icon only, centred in a square. */
  ${b} > button, ${b} > .drawgroup > button.draw, ${b} > .copygroup > button.copy, ${b} > .colors > button.current {
    box-sizing: border-box; width: ${CELL}px; min-width: ${CELL}px; height: ${CELL}px; padding: 0; gap: 0; flex: none; }
  ${b} > button .icon, ${b} > .drawgroup > button .icon, ${b} > .copygroup > button .icon { width: 20px; height: 20px; }
  ${b} > .copygroup > button.copy .label, ${b} .copy .mode { display: none; }
  /* A name for a mouse: the tooltip above its cell, kept on the screen at a row's ends (a column's
     sit beside it: place-css.ts). */
  ${b} .sheet [data-tip]:hover::before { display: none; }
  ${b} [data-tip]:hover::before { max-width: 220px; white-space: normal; text-align: center; line-height: 1.3; }
  ${b}:not([data-dir="column"]) > :first-child[data-tip]:hover::before, ${b}:not([data-dir="column"]) > :first-child [data-tip]:hover::before { left: 0; transform: none; }
  ${b}:not([data-dir="column"]) > .more-toggle[data-tip]:hover::before, ${b}:not([data-dir="column"]) > .copygroup [data-tip]:hover::before { left: auto; right: 0; transform: none; }
  /* A split button: one control, its ▾ a narrow segment as long as its tool, a hairline between. */
  ${b} > .drawgroup > button.caret, ${b} > .copygroup > button.caret {
    box-sizing: border-box; width: ${CARET}px; min-width: ${CARET}px; height: ${CELL}px; padding: 0; flex: none; font-size: 10px; }
  ${b} > .drawgroup:has(> .caret), ${b} > .copygroup:has(> .caret) { border-radius: 10px; }
  ${b} > .drawgroup:has(> .caret) > button.draw, ${b} > .copygroup:has(> .caret) > button.copy { border-radius: 10px 0 0 10px; }
  ${b} > .drawgroup > button.caret, ${b} > .copygroup > button.caret { border-radius: 0 10px 10px 0; }
  ${b} > .drawgroup:not(:has(> .caret)) > button.draw, ${b} > .copygroup:not(:has(> .caret)) > button.copy { border-radius: 10px; }
  /* Pen ▾: quiet, one faint shape. */
  ${b} > .drawgroup:has(> .caret) { background: rgba(255, 255, 255, 0.05); }
  ${b} > .drawgroup > button.caret { border-left: 1px solid rgba(255, 255, 255, 0.12); color: #9d95c4; }
  /* Copy ▾: the one strong action, one teal pill, a white icon, its ▾ behind a white hairline. */
  ${b} .copygroup { margin-left: 0; }
  ${b} > .copygroup > button.copy, ${b} > .copygroup > button.caret {
    color: #fff; background: ${COPY_FILL}; box-shadow: none; font-weight: 700; }
  ${b} > .copygroup > button.caret { border-left: 1px solid rgba(255, 255, 255, 0.35); }
  ${b} > .copygroup > button.copy:hover, ${b} > .copygroup > button.caret:hover { color: #fff; background: ${COPY_HOVER}; }
  ${b} > .copygroup > button.copy.flash { color: #0b3d22; background: #c9f5dc; }
  ${b} .drawgroup, ${b} .copygroup { position: static; }
  ${b} .drawmenu, ${b} .copygroup .menu { left: 0; right: 0; width: auto; max-width: 360px; margin: 0 auto; bottom: calc(100% + 8px); }
  ${b} .menu .item { height: 44px; }
  ${b} button[data-state][aria-pressed="true"] { color: #fff; background: rgba(255, 255, 255, 0.16); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.2); }

  /* The sheet: above the row, centred on it, the page still seen above. A drag down anywhere but
     a button closes it (compact.ts); Mark and Edit scroll inside it only when a short screen needs
     that, Send stays at the bottom. */
  ${b} .sheet { position: absolute; left: 50%; bottom: calc(100% + 8px); width: min(calc(var(--view-width, 100vw) - 12px), 480px);
    max-height: calc(var(--view-height, 100vh) * 0.45); display: flex; flex-direction: column; gap: 4px; padding: 0 4px 6px;
    border-radius: 18px; transform: translate(-50%, var(--drag, 0px)); transition: transform .18s ease-out; touch-action: none;
    animation: sheet-rise .16s ease-out;
    /* Opaque: a blur inside the bar's own blurs nothing, and the page must not show through the words. */
    background: linear-gradient(180deg, #242035, #14121f); border: 1px solid rgba(255, 255, 255, 0.1);
    box-shadow: 0 18px 50px rgba(5, 3, 15, 0.55), 0 2px 6px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.07); }
  ${b}:not([data-more="open"]) .sheet { display: none; }
  ${b}[data-dragging] .sheet { transition: none; }
  ${b} .sheet-head { position: relative; flex: none; height: 30px; cursor: grab; }
  ${b} .sheet-head .handle { position: absolute; left: 50%; top: 9px; width: 40px; height: 5px; margin-left: -20px;
    border-radius: 3px; background: rgba(255, 255, 255, 0.32); }
  /* Exit, beside the handle: Pointer away; muted, red on hover as on the wide bar. */
  ${b} .sheet-head button.close { position: absolute; right: 0; top: 0; z-index: 1; height: 44px; padding: 0 12px 0 10px; color: #a9a3c8; }
  ${b} .sheet-head button.close::after { ${LABEL} }
  ${b} .sheet-body { display: flex; flex-direction: column; gap: 6px; min-height: 0; flex: 0 1 auto; overflow-y: auto;
    overscroll-behavior: contain; touch-action: pan-y; }
  ${b} .sheet-group { display: flex; flex-direction: column; gap: 2px; flex: none; }
  ${b} .sheet-group[hidden] { display: none; }
  ${b} .sheet-title { padding: 0 8px; color: rgba(236, 233, 251, 0.66); font: 700 10.5px/14px ui-sans-serif, system-ui, sans-serif;
    letter-spacing: 0.08em; text-transform: uppercase; }
  ${b} .sheet .cells { display: grid; grid-template-columns: repeat(auto-fill, minmax(${SHEET_CELL}px, 1fr)); }
  ${b} .sheet .cells button { height: 48px; min-width: 44px; flex-direction: column; gap: 3px; }
  ${b} .sheet .cells button[data-name]:not(.swatch):not(:has(.label))::after { ${LABEL} }
  /* A menu's ▾ on its own: ▾ as its icon, its name under it. */
  ${b} .sheet .cells > button.caret { border-radius: 10px; color: #c9c3e6; }
  ${b} .sheet .cells > button.caret .label { display: grid; place-items: center; width: 18px; height: 18px; font-size: 15px; line-height: 1; }
  ${b} .sheet .cells > button.caret::after { ${LABEL} }
  ${b} .sheet .drawgroup, ${b} .sheet .copygroup { display: flex; }
  /* The colours: small swatches, only while Pen or Icon is the tool (toolbar.ts). */
  ${b} .sheet .colors { grid-column: span 3; }
  ${b} .sheet .colormenu { display: grid; grid-template-columns: repeat(3, minmax(44px, 1fr)); }
  ${b} .sheet button.swatch { height: 44px; }
  ${b} .sheet button.swatch::after { width: 18px; height: 18px; }
  ${b}[data-colors="hidden"] .sheet .colors { display: none !important; }
  /* Send: Picture | Text quiet beside Copy's options. */
  ${b} .sheet [data-group="send"] .cells { display: flex; align-items: center; gap: 6px; }
  ${b} .sheet .switch { padding: 2px; }
  ${b} .sheet .switch button { min-width: 52px; height: 44px; padding: 0 6px; font-size: 10.5px; }
  ${b} .sheet .switch button[aria-pressed="true"] { color: #fff; background: rgba(255, 255, 255, 0.16); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.2); }
  ${b} .sheet [data-group="send"] .cells > button.caret { width: ${SHEET_CELL + 16}px; }
`;

export const NARROW_CSS = `
.bar .more-toggle { display: none; }
@media (hover: none) { .bar [data-tip]:hover::before { display: none; } }
@media ${NARROW} {
${compact(".bar")}
  /* The icon picker: a sheet just above the bar, the spot still marked by its ring. */
  .iconpicker { left: calc(var(--view-left, 0px) + 8px) !important; right: auto !important; bottom: auto !important;
    top: calc(var(--view-top, 0px) + var(--view-height, 100vh) - 68px) !important; transform: translateY(-100%);
    width: calc(var(--view-width, 100vw) - 16px); max-width: none; }
  .iconpicker .more { width: auto; }
  .iconpicker .grid { max-height: calc(var(--view-height, 100vh) * 0.3); }
  .iconpicker .quick { flex-wrap: wrap; }
  .iconpicker .icon-result, .iconpicker .more-button { width: 44px; height: 44px; }
  .iconpicker .more-button { width: auto; }
}
${compact('.bar[data-dir="column"]')}
@keyframes sheet-rise { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .bar .sheet { transition: none; animation: none; } }
`;
