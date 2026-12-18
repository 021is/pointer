// Where each part of the picture goes: the regions (the crop frames, each captured in view by
// shots.ts, or the parts around the marks), each frame's letter tab above it, packed so the
// picture has the least empty room: empty room is dark on screen and costs tokens all the same
// (an image costs by its area). The text strip (Picture with text on it) goes at the bottom, all
// inside what Claude reads at full size. A part is never scaled up; the letter tabs keep the order
// readable wherever a frame lands. Pure.

import { FRAME_TAB } from "../marks/svg";
import { type Rect, type Size, outputSize } from "../shared/geometry";
import { STRIP, stripHeight } from "./strip";

/** A part of the screen to show: a crop frame (label "A") or a part around marks (no label). */
export type Region = { label: string | null; rect: Rect };

/** A region in the picture: its image size, its left, its top, and the height of its tab band above. */
export type Placed = { region: Region; size: Size; left: number; top: number; tab: number };

export const GAP = 10;

/**
 * Claude scales down an image over ~1568 px on its long edge or ~1.15 megapixels, and the strip's
 * text would shrink with it. The picture stays inside both; the regions give way, never the text.
 */
export const BUDGET = { edge: 1568, area: 1_150_000 } as const;

/** The picture: its size, each region placed, and where the parts end and the strip begins. */
export type Packing = { width: number; height: number; placed: Placed[]; bottom: number };

/** A region at a scale: its image and its tab band above, w × h together. */
type Box = { region: Region; size: Size; tab: number; w: number; h: number };
/** Where each box's top-left goes (its tab band's top), and the parts' whole size. */
type Arrangement = { kind: "column" | "rows" | "columns"; spots: { x: number; y: number }[]; w: number; h: number };

function boxesAt(regions: readonly Region[], scale: number): Box[] {
  return regions.map((region) => {
    const full = outputSize(region.rect);
    const size = { w: Math.max(1, Math.round(full.w * scale)), h: Math.max(1, Math.round(full.h * scale)) };
    // The tab is drawn by the same SVG as the frame, so it scales with the region.
    const tab = region.label ? Math.round((FRAME_TAB * size.w) / Math.max(1, region.rect.w)) : 0;
    return { region, size, tab, w: size.w, h: size.h + tab };
  });
}

/** Each box under the one before. */
function column(boxes: readonly Box[]): Arrangement {
  const spots = [];
  let y = 0;
  for (const b of boxes) {
    spots.push({ x: 0, y });
    y += b.h + GAP;
  }
  return { kind: "column", spots, w: Math.max(1, ...boxes.map((b) => b.w)), h: Math.max(0, y - GAP) };
}

/** In reading order, left to right, a new row when the next box would pass `width`. */
function rows(boxes: readonly Box[], width: number): Arrangement {
  const spots = [];
  let x = 0;
  let y = 0;
  let row = 0;
  let w = 1;
  for (const b of boxes) {
    if (x > 0 && x + b.w > width) {
      y += row + GAP;
      x = 0;
      row = 0;
    }
    spots.push({ x, y });
    x += b.w + GAP;
    row = Math.max(row, b.h);
    w = Math.max(w, x - GAP);
  }
  return { kind: "rows", spots, w, h: y + row };
}

/** `count` columns, each next box (in reading order) into the shortest so far, the leftmost on a
 *  tie; each column as wide as its widest box. */
function columns(boxes: readonly Box[], count: number): Arrangement {
  const heights: number[] = Array(count).fill(-GAP);
  const widths: number[] = Array(count).fill(0);
  const at = boxes.map((b) => {
    const col = heights.indexOf(Math.min(...heights));
    const y = (heights[col] ?? 0) + GAP;
    heights[col] = y + b.h;
    widths[col] = Math.max(widths[col] ?? 0, b.w);
    return { col, y };
  });
  const lefts = widths.map((_, c) => widths.slice(0, c).reduce((sum, w) => sum + w + GAP, 0));
  return {
    kind: "columns",
    spots: at.map(({ col, y }) => ({ x: lefts[col] ?? 0, y })),
    w: widths.reduce((sum, w) => sum + w, 0) + GAP * (count - 1),
    h: Math.max(...heights),
  };
}

/** Every packing tried: the column, two and three columns, and rows at each width a run of
 *  boxes side by side makes, so every way the rows can break is among them. */
function arrangements(boxes: readonly Box[]): Arrangement[] {
  const out = [column(boxes)];
  for (let count = 2; count <= Math.min(3, boxes.length); count++) out.push(columns(boxes, count));
  const widths = new Set<number>();
  for (let i = 0; i < boxes.length; i++) {
    let run = -GAP;
    for (const b of boxes.slice(i)) {
      run += b.w + GAP;
      if (run > BUDGET.edge) break;
      widths.add(run);
    }
  }
  for (const width of widths) out.push(rows(boxes, width));
  return out;
}

const area = (p: Packing) => p.width * p.height;
/** The column reads top to bottom like the page: another packing wins only when it saves more
 *  than this share of the picture, so parts alike in size stay stacked for a gap's few pixels. */
const COLUMN_EDGE = 0.05;

/**
 * The packing with the least room, the strip under it: at full size when one fits the budget,
 * else the regions shrunk in 10% steps until one does (or they reach a fifth of their size).
 * `linesFor(width)` is how many strip lines the text wraps to at a width; null means no strip.
 */
export function packRegions(regions: readonly Region[], linesFor: ((width: number) => number) | null): Packing {
  const wrapped = new Map<number, number>();
  const linesAt = (width: number) => {
    if (!linesFor) return 0;
    const known = wrapped.get(width);
    if (known !== undefined) return known;
    const lines = linesFor(width);
    wrapped.set(width, lines);
    return lines;
  };
  for (let scale = 1; ; scale *= 0.9) {
    const boxes = boxesAt(regions, scale);
    let best: { packing: Packing; cost: number } | null = null;
    let smallest: Packing | null = null;
    for (const a of arrangements(boxes)) {
      const hasStrip = linesFor ? linesAt(a.w) > 0 : false;
      const width = hasStrip ? Math.max(a.w, STRIP.minWidth) : a.w;
      const height = a.h + stripHeight(linesAt(width));
      const placed = boxes.map((b, i) => {
        const spot = a.spots[i] ?? { x: 0, y: 0 };
        return { region: b.region, size: b.size, left: spot.x, top: spot.y + b.tab, tab: b.tab };
      });
      const p = { width, height, placed, bottom: a.h };
      const cost = a.kind === "column" ? area(p) * (1 - COLUMN_EDGE) : area(p);
      const fits = width <= BUDGET.edge && height <= BUDGET.edge && area(p) <= BUDGET.area;
      if (fits && (!best || cost < best.cost)) best = { packing: p, cost };
      if (!smallest || area(p) < area(smallest)) smallest = p;
    }
    if (best) return best.packing;
    if (scale < 0.2 && smallest) return smallest;
  }
}
