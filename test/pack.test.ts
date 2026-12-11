// The parts packed so the picture has the least empty room, which is dark on screen and costs
// tokens all the same: the column, rows in reading order, or two or three columns, whichever leaves
// the least, inside Claude's full-size budget, never scaled up. Measured on two real pastes.
import { describe, expect, it } from "vitest";
import { BUDGET, GAP, type Packing, type Region, packRegions } from "../src/capture/layout";
import { FRAME_TAB as TAB } from "../src/marks/svg";

const part = (w: number, h: number): Region => ({ label: null, rect: { x: 0, y: 0, w, h } });
const frame = (label: string, w: number, h: number): Region => ({ label, rect: { x: 0, y: 0, w, h } });

/** The room in the parts' area no part or tab covers. */
const empty = (p: Packing) => p.width * p.bottom - p.placed.reduce((sum, q) => sum + q.size.w * (q.size.h + q.tab), 0);

/** Today's column: every part under the one before, as wide as the widest. */
function columnEmpty(regions: readonly Region[]): number {
  const boxes = regions.map((r) => ({ w: r.rect.w, h: r.rect.h + (r.label ? TAB : 0) }));
  const width = Math.max(...boxes.map((b) => b.w));
  const height = boxes.reduce((sum, b) => sum + b.h, 0) + GAP * (boxes.length - 1);
  return width * height - boxes.reduce((sum, b) => sum + b.w * b.h, 0);
}

/** No two parts overlap, tabs included. */
function overlaps(p: Packing): boolean {
  const boxes = p.placed.map((q) => ({ x: q.left, y: q.top - q.tab, w: q.size.w, h: q.size.h + q.tab }));
  return boxes.some((a, i) => boxes.some((b, j) => i < j && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h));
}

describe("his first paste: a small part above a wide one", () => {
  const regions = [part(62, 42), part(350, 48)];

  it("puts them side by side, in reading order, with almost no empty room", () => {
    const p = packRegions(regions, null);
    expect(p.placed.map((q) => [q.left, q.top])).toEqual([
      [0, 0],
      [62 + GAP, 0],
    ]);
    expect(empty(p)).toBeLessThan(columnEmpty(regions) / 10);
    expect(empty(p) / (p.width * p.bottom)).toBeLessThan(0.1);
  });
});

describe("his second paste: six frames A to F, one of them tall, one tiny", () => {
  const regions = [frame("A", 425, 85), frame("B", 425, 418), frame("C", 402, 45), frame("D", 75, 35), frame("E", 393, 36), frame("F", 522, 75)];

  it("leaves much less empty room than the column, every frame whole and none on another", () => {
    const p = packRegions(regions, null);
    expect(empty(p)).toBeLessThan(columnEmpty(regions) * 0.8);
    expect(p.placed.map((q) => q.size)).toEqual(regions.map((r) => ({ w: r.rect.w, h: r.rect.h })));
    expect(overlaps(p)).toBe(false);
  });

  it("with the text printed under it, two columns win: B alone beside A, C, D, E and F in order", () => {
    const p = packRegions(regions, () => 12);
    // Column one is as wide as F, its widest; each frame's top is under its letter tab.
    expect(p.placed.map((q) => [q.region.label, q.left, q.top])).toEqual([
      ["A", 0, TAB],
      ["B", 522 + GAP, TAB],
      ["C", 0, TAB + 85 + GAP + TAB],
      ["D", 0, 2 * (TAB + GAP) + 85 + 45 + TAB],
      ["E", 0, 3 * (TAB + GAP) + 85 + 45 + 35 + TAB],
      ["F", 0, 4 * (TAB + GAP) + 85 + 45 + 35 + 36 + TAB],
    ]);
    expect(p.width).toBe(522 + GAP + 425);
    expect(p.bottom).toBe(TAB + 418);
  });

  it("with the text printed under it, still inside what Claude reads at full size", () => {
    const p = packRegions(regions, () => 12);
    expect(p.width).toBeLessThanOrEqual(BUDGET.edge);
    expect(p.height).toBeLessThanOrEqual(BUDGET.edge);
    expect(p.width * p.height).toBeLessThanOrEqual(BUDGET.area);
    expect(overlaps(p)).toBe(false);
  });
});

describe("the packing's rules", () => {
  it("one part is the part alone", () => {
    const p = packRegions([part(300, 100)], null);
    expect(p).toMatchObject({ width: 300, height: 100, bottom: 100 });
  });

  it("never scales a part up, and keeps the column for parts alike in size", () => {
    const p = packRegions([part(400, 300), part(400, 300)], null);
    expect(p.placed.map((q) => q.size)).toEqual([
      { w: 400, h: 300 },
      { w: 400, h: 300 },
    ]);
    expect(p.placed.map((q) => [q.left, q.top])).toEqual([
      [0, 0],
      [0, 300 + GAP],
    ]);
  });

  it("three columns win for one tall part and six short ones: each next part into the shortest column", () => {
    const p = packRegions([part(100, 600), ...Array.from({ length: 6 }, () => part(100, 190))], null);
    const [x1, x2] = [100 + GAP, 2 * (100 + GAP)];
    expect(p.placed.map((q) => [q.left, q.top])).toEqual([
      [0, 0],
      [x1, 0],
      [x2, 0],
      [x1, 190 + GAP],
      [x2, 190 + GAP],
      [x1, 2 * (190 + GAP)],
      [x2, 2 * (190 + GAP)],
    ]);
    expect(p).toMatchObject({ width: 3 * 100 + 2 * GAP, height: 600 });
  });

  it("parts that fit side by side at full size are not shrunk to fit a column", () => {
    // Stacked, three 600-tall parts pass the 1568 px edge; in one row (1520 × 600) they fit as they are.
    const p = packRegions([part(500, 600), part(500, 600), part(500, 600)], null);
    expect(p.placed.map((q) => q.size.h)).toEqual([600, 600, 600]);
    expect(p).toMatchObject({ width: 1520, height: 600 });
  });
});
