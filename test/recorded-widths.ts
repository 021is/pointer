// The narrow row's cell widths as Chromium lays them out, copied from a recorded run of
// scripts/narrow-check.mjs (its line "row cell widths seen"), run ending 2026-12-10T11:21Z, headless
// Chromium (Playwright's headless shell for the pinned playwright-core), Linux, the demo app, on
// branch flight/TF561-pointer-review-fixes with the slimmer row (40 px cells, 20 px ▾). The grip
// has no name in the row: its width is the ▾'s (src/ui/place-css.ts). A new row style is recorded
// again by running the script and copying that line here.

/** Each row cell's width by its name (data-name), in CSS px. */
export const RECORDED: Readonly<Record<string, number>> = {
  Pick: 40,
  Comment: 40,
  Pen: 40,
  Undo: 40,
  Copy: 40,
  More: 40,
  Grip: 20,
  Close: 40,
  Options: 20,
  Shapes: 20,
  Move: 40,
  Idea: 40,
  Redo: 40,
  Crop: 40,
  Icon: 40,
  Page: 40,
  Clear: 40,
  Image: 40,
  Styles: 40,
  // Not in that run (Turn was in the sheet's head then); a row cell like the others, checked in
  // Chromium at 390 on 2026-12-11.
  Turn: 40,
};

/** A part's name in the row (data-name), for the tests that speak in parts. */
export const NAME_OF: Readonly<Record<string, string>> = {
  pick: "Pick",
  comment: "Comment",
  draw: "Pen",
  drawCaret: "Shapes",
  undo: "Undo",
  copy: "Copy",
  copyCaret: "Options",
  move: "Move",
  idea: "Idea",
  redo: "Redo",
  crop: "Crop",
  icon: "Icon",
  page: "Page",
  clear: "Clear",
  image: "Image",
  styles: "Styles",
};
