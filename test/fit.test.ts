// What the narrow bar keeps at hand for the seen width (Edvard, 2026-11-24: at a mini tablet's
// ~700 px the full-width bar with five far-apart icons read as broken; in Chrome on a Mac the
// widths are measured, never assumed): Copy and More always, then as many tools as the measured
// widths fit, in priority order, the first that does not fit ending the row; one gap per cell,
// none before a ▾; Text frees the picture tools' room.
import { describe, expect, it } from "vitest";
import { COLUMN_PRIORITY, GAP, type Laid, PRIORITY, ROW_FRAME, Relayout, type Sizes, fitRow, relayout, rowCandidates, seenPart } from "../src/ui/fit";
import { type Part, SHEET, isCaret } from "../src/ui/sheet";
import { NAME_OF, RECORDED } from "./recorded-widths";

/** Each part's width as a recorded narrow-check.mjs run measured it (recorded-widths.ts). */
function of(p: Part): number {
  const w = RECORDED[NAME_OF[p] ?? ""];
  if (w === undefined) throw new Error(`no recorded width for ${p}`);
  return w;
}
const sizes: Sizes = { of, more: RECORDED.More ?? 0, grip: RECORDED.Grip ?? 0, turn: RECORDED.Turn ?? 0 };
const row = (width: number, output: "picture" | "text" = "picture") => {
  const kept = fitRow(width, output, sizes);
  return PRIORITY.filter((p) => kept.has(p));
};

describe("relayout", () => {
  const wide: Laid = { kind: "wide" };
  const phone: Laid = { kind: "narrow", length: 390, output: "picture", dir: "row" };

  it("keeps a layout that is the same as a whole", () => {
    expect(relayout(wide, wide)).toBe(Relayout.KEEP);
    expect(relayout(phone, { ...phone })).toBe(Relayout.KEEP);
  });

  it("closes the sheet and lays out again when the width changes", () => {
    expect(relayout(wide, phone)).toBe(Relayout.CLOSE_AND_ARRANGE);
    expect(relayout(phone, wide)).toBe(Relayout.CLOSE_AND_ARRANGE);
    expect(relayout(phone, { ...phone, length: 700 })).toBe(Relayout.CLOSE_AND_ARRANGE);
    expect(relayout(phone, { ...phone, length: 700, output: "text" })).toBe(Relayout.CLOSE_AND_ARRANGE);
  });

  it("closes the sheet and lays out again when the bar turns", () => {
    expect(relayout(phone, { ...phone, dir: "column" })).toBe(Relayout.CLOSE_AND_ARRANGE);
  });

  it("lays out again with the sheet open when only the output changes", () => {
    expect(relayout(phone, { ...phone, output: "text" })).toBe(Relayout.ARRANGE);
  });
});

describe("the narrow bar's row", () => {
  it("keeps the five quick tools on a phone and adds more as the width grows", () => {
    // The rows scripts/narrow-check.mjs printed in the recorded run, each now 42 px later: Turn's
    // cell and its gap, on the bar always (Edvard, 2026-12-11). A 320 px phone keeps the three
    // quick tools and Copy beside the grip and Turn.
    expect(row(320)).toEqual(["pick", "comment", "draw", "copy"]);
    expect(row(362)).toEqual(["pick", "comment", "draw", "undo", "copy", "copyCaret"]);
    expect(row(402)).toEqual([...row(362), "drawCaret"]);
    expect(row(432)).toEqual([...row(402), "move"]);
    expect(row(472)).toEqual([...row(432), "icon"]);
    expect(row(572)).toEqual([...row(472), "crop", "idea"]);
    expect(row(642)).toEqual([...row(572), "image", "redo"]);
    expect(row(742)).toEqual([...row(642), "page", "clear"]);
  });

  it("never passes the seen width: the grip, Turn, its cells, one gap between cells, none before a ▾, and More", () => {
    for (const w of [320, 360, 390, 430, 530, 600, 700, 767]) {
      const cells = row(w).reduce((sum, p) => sum + of(p) + (isCaret(p) ? 0 : GAP), 0);
      expect(ROW_FRAME + sizes.grip + GAP + sizes.turn + GAP + cells + sizes.more, `${w}`).toBeLessThanOrEqual(w);
    }
  });

  // A column's own cells, as laid out down it: the colour button a cell, Picture | Text two cells.
  const down: Sizes = { ...sizes, of: (p) => (p === "colors" ? 40 : p === "output" ? 80 : of(p)) };

  it("keeps the colour button, Picture | Text and each ▾ under its tool in a column, in its own order", () => {
    const column = fitRow(700, "picture", down, true);
    for (const p of ["colors", "output", "drawCaret", "copyCaret"] as const) expect(column.has(p), p).toBe(true);
    const kept = COLUMN_PRIORITY.filter((p) => column.has(p));
    expect(kept).toEqual(rowCandidates("picture", true).slice(0, kept.length));
  });

  it("fits a short window's column with More at its end: the last tools wait in the sheet", () => {
    const column = fitRow(500, "picture", down, true);
    expect(column.has("copy") && column.has("colors") && column.has("output")).toBe(true);
    expect(column.has("styles")).toBe(false);
    const cells = [...column].reduce((sum, p) => sum + down.of(p) + (isCaret(p) ? 0 : GAP), 0);
    expect(ROW_FRAME + down.grip + GAP + cells + down.more).toBeLessThanOrEqual(500);
  });

  it("shows a column's colour button whatever the tool, but not in Text", () => {
    expect(rowCandidates("picture", true)).toContain("colors");
    expect(rowCandidates("text", true)).not.toContain("colors");
    expect(rowCandidates("text", true)).toContain("output");
  });

  it("measures: a wider name takes more room, so fewer tools fit", () => {
    const wider: Sizes = { of: (p) => of(p) + 10, more: 54, grip: 24, turn: 54 };
    expect(fitRow(390, "picture", wider).size).toBeLessThan(fitRow(390, "picture", sizes).size);
  });

  it("always keeps Copy, however narrow", () => {
    expect([...fitRow(150, "picture", sizes)]).toEqual(["copy"]);
  });

  it("in Text, leaves out what only a picture needs and takes the next ones", () => {
    expect(row(362, "text")).toEqual(["pick", "comment", "undo", "copy", "copyCaret", "move"]);
    expect(row(700, "text").some((p) => ["draw", "drawCaret", "icon", "image", "crop"].includes(p))).toBe(false);
  });

  it("keeps a menu's ▾ only beside its own button", () => {
    for (const w of [320, 390, 430, 530, 600, 700, 767]) {
      const r = row(w);
      if (r.includes("drawCaret")) expect(r).toContain("draw");
      if (r.includes("copyCaret")) expect(r).toContain("copy");
    }
  });

  it("ranks only parts the sheet can also hold, the colours and Picture | Text never in a row", () => {
    const placed = SHEET.flatMap((g) => g.parts);
    expect(PRIORITY.every((p) => placed.includes(p))).toBe(true);
    expect(PRIORITY).not.toContain("colors");
    expect(PRIORITY).not.toContain("output");
  });

  it("ranks every part of a row in a column too, with the colours and Picture | Text", () => {
    expect([...COLUMN_PRIORITY].sort()).toEqual([...PRIORITY, "colors", "output"].sort());
  });

  it("shows the colours only with a tool they colour, and no picture part in Text", () => {
    expect(seenPart("colors", "picture", true)).toBe(true);
    expect(seenPart("colors", "picture", false)).toBe(false);
    expect(seenPart("crop", "text", true)).toBe(false);
    expect(seenPart("idea", "text", false)).toBe(true);
  });
});
