// What the narrow bar keeps at hand (Edvard, 2026-11-24, at a mini tablet's ~700 px: the bar
// stretched across with five icons far apart read as broken). The bar is as wide as its tools and
// centred; it holds the grip (place.ts), Turn, Copy and More always, and as many others as the seen width
// has room for, in the order of PRIORITY; the sheet lists the rest (sheet.ts). A phone keeps Pick,
// Comment, Draw, Undo and Copy (a 320 px one too, beside the grip, since the slimmer cells); a wider screen
// adds Copy's and Draw's menus, then Move, Icon, Crop, Idea, Image, ... A vertical bar, on any
// screen (Edvard, 2026-12-10: "I can't see the all tools when is vertical"), is this compact bar
// run down the seen height, in COLUMN_PRIORITY's order, with More at its end.
// Each cell is as wide as its name needs (Edvard, 2026-11-24, in Chrome on a Mac: "Comment" ran
// past its cell), so the widths are measured, never assumed: layout.ts measures each cell as laid
// out, toolbar.ts reads the seen width, and this only takes both and says what fits. Pure.

import type { Output } from "../shared/output";
import { type Part, isCaret } from "./sheet";

/** The space between two cells of the row; a menu's ▾ sits against its tool, with no gap. Slim
 *  (Edvard, 2026-12-10: "in mobile it should get more compact and slimmer, horizontally or
 *  vertically"). */
export const GAP = 2;
/** The bar's margin either side of the seen length and its padding all round (narrow-css.ts sets
 *  both from here). */
export const BAR_MARGIN = 4;
export const BAR_PAD = 2;
/** The room before the 021 mark, at the bar's start (Edvard, 2026-12-10: "where our logo is add
 *  some padding on top or left"): place-css.ts sets it as the grip's margin. */
export const GRIP_SPACE = 4;
/** Around the row's cells: both margins, both paddings, the bar's 1 px border and the mark's room. */
export const ROW_FRAME = 2 * BAR_MARGIN + 2 * BAR_PAD + 2 * 1 + GRIP_SPACE;

/** Each part's length along the bar as laid out (a split button's tool without its ▾), More's, the
 *  grip's and Turn's: the frame of the row, always in it. */
export type Sizes = { of: (p: Part) => number; more: number; grip: number; turn: number };

/** What a horizontal bar keeps first. Its colours and Picture | Text stay in the sheet: they change
 *  with the tool, and Copy's menu names the output too. */
export const PRIORITY: readonly Part[] = [
  "pick",
  "comment",
  "draw",
  "undo",
  "copy",
  "copyCaret",
  "drawCaret",
  "move",
  "icon",
  "crop",
  "idea",
  "image",
  "redo",
  "page",
  "clear",
  "styles",
];

/** What a vertical bar keeps first (Edvard, 2026-12-10: "make the switching between image and text
 *  like toggle but vertically", "for changing the color it could be also one drop down"): the
 *  row's order, with the colour button right after Draw and Picture | Text right after Copy; each ▾
 *  a short segment under its tool. */
const JOINS_A_COLUMN_AFTER: Readonly<Partial<Record<Part, Part>>> = { draw: "colors", copy: "output" };
export const COLUMN_PRIORITY: readonly Part[] = PRIORITY.flatMap((p) => {
  const joins = JOINS_A_COLUMN_AFTER[p];
  return joins ? [p, joins] : [p];
});

/** The parts a picture needs: Text hides them (Gap stays on its key, its text says enough). */
const PICTURE: ReadonlySet<Part> = new Set<Part>(["draw", "drawCaret", "icon", "image", "crop", "colors"]);

/** Whether a part shows at all: not a picture's in Text, the colours only with a tool they colour. */
export function seenPart(p: Part, output: Output, colors: boolean): boolean {
  if (output === "text" && PICTURE.has(p)) return false;
  return p !== "colors" || colors;
}

/** The parts the row may hold, in its priority's order: what shows for the output. A column's
 *  colour button stays whatever the tool (a cell that came and went would leave a hole or push
 *  More off the screen); the keys 1, 2, 3 colour with every tool. */
export const rowCandidates = (output: Output, column = false): Part[] =>
  (column ? COLUMN_PRIORITY : PRIORITY).filter((p) => seenPart(p, output, column));

/** The parts the bar keeps for a seen length (its width, or a column's height): the grip, Turn,
 *  Copy and More always, then as many of the candidates as fit, in their order (the first that does not fit
 *  ends the row, so a later small one never jumps ahead). A cell takes its length and one gap; a ▾
 *  only its length, against its tool. */
export function fitRow(viewLength: number, output: Output, size: Sizes, column = false): ReadonlySet<Part> {
  const take = (p: Part) => size.of(p) + (isCaret(p) ? 0 : GAP);
  let room = viewLength - ROW_FRAME - size.grip - GAP - size.turn - GAP - size.more - size.of("copy") - GAP;
  const row = new Set<Part>(["copy"]);
  for (const p of rowCandidates(output, column).filter((part) => part !== "copy")) {
    if (take(p) > room) break;
    room -= take(p);
    row.add(p);
  }
  return row;
}

/** How the bar is laid out: the wide bar's groups, or the narrow row for a seen length (width, or
 *  height for a column), an output and a way. */
export type Laid = { kind: "wide" } | { kind: "narrow"; length: number; output: Output; dir: "row" | "column" };

/** What a new layout asks of the bar. */
export const Relayout = { KEEP: "keep", ARRANGE: "arrange", CLOSE_AND_ARRANGE: "close and arrange" } as const;
export type Relayout = (typeof Relayout)[keyof typeof Relayout];

/** Nothing when the layout is the same; a new arrangement with the sheet closed when the length or
 *  the way changed (wide ↔ narrow, another narrow length, a turn); a new arrangement with the sheet
 *  left open when only the output changed (Picture | Text is pressed in the sheet). */
export function relayout(was: Laid, now: Laid): Relayout {
  if (was.kind === "wide" && now.kind === "wide") return Relayout.KEEP;
  if (was.kind === "wide" || now.kind === "wide" || was.length !== now.length || was.dir !== now.dir) return Relayout.CLOSE_AND_ARRANGE;
  return was.output === now.output ? Relayout.KEEP : Relayout.ARRANGE;
}
