// Tight 1x crops: the picture a default copy gives is the marked parts and their margins, one
// pixel per CSS pixel, and nothing else: no strip's minimum width, no space between parts far
// apart. Measured on a 2x screen at 1440×788 (the screenshot's pixels are brought to CSS pixels
// in picture.ts, test/picture.test.ts), before this change and after.
import { describe, expect, it } from "vitest";
import { markedBoxes } from "../src/capture/copy";
import { costsOf, pictureSize } from "../src/capture/estimate";
import { GAP } from "../src/capture/layout";
import { FRAME_TAB } from "../src/marks/svg";
import { MARGIN, cropsFor, imageTokens } from "../src/shared/geometry";

const viewport = { w: 1440, h: 788 };
const texts = { full: "Pointer · x", beside: "Pointer · x", compact: "Pointer · x", strip: "Pointer · x\n[1] pick · Card" };

describe("two small crops far apart", () => {
  // Two element crops of 220×120 (inflated by 4 to their frames), one top left, one bottom right.
  const frames = [
    { label: "A", rect: { x: 96, y: 96, w: 228, h: 128 } },
    { label: "B", rect: { x: 1096, y: 596, w: 228, h: 128 } },
  ];

  it("the default picture is the two crops, their tabs and one gap: no strip, no empty width", () => {
    const size = pictureSize(frames, null);
    expect(size).toEqual({ w: 228, h: 128 + 128 + 2 * FRAME_TAB + GAP });
    const costs = costsOf(frames, texts);
    expect(costs.image).toBe(imageTokens(size));
    // Before this change the default picture carried the strip: 720×434, ≈417 tokens.
    expect(costs.image).toBe(94);
    expect(costs.picture).toBe(costs.image + Math.ceil(texts.full.length / 3.3));
    expect(costs.printed).toBeGreaterThan(costs.picture);
  });
});

describe("two pins far apart, with no crop frame", () => {
  const marks = [
    { x: 100, y: 100, w: 220, h: 120 },
    { x: 1100, y: 600, w: 220, h: 120 },
  ];

  it("each is cut with its margin, stacked with one gap: the space between them is not drawn", () => {
    const parts = cropsFor(marks, viewport).map((rect) => ({ label: null, rect }));
    expect(parts).toHaveLength(2);
    const size = pictureSize(parts, null);
    expect(size).toEqual({ w: 220 + 2 * MARGIN, h: 2 * (120 + 2 * MARGIN) + GAP });
    // Before this change: one crop around both, 1268×668 brought to 1000×527, ≈703 tokens.
    expect(imageTokens(size)).toBe(106);
  });

  it("a pin's part holds the element it marks, not only its number; a huge element only its number", () => {
    const element = () => ({}) as Element;
    const [logo, join, page, gone] = [element(), element(), element(), element()];
    const boxes = new Map([
      [logo, { x: 24, y: 20, w: 120, h: 32 }],
      [join, { x: 1280, y: 20, w: 96, h: 36 }],
      [page, { x: 0, y: 0, w: 1440, h: 3000 }],
    ]);
    const layout = { scroll: { x: 0, y: 0 }, rectOf: (e: Element) => boxes.get(e) ?? { x: 0, y: 0, w: 0, h: 0 } };
    const comment = (el: Element) => ({ kind: "comment" as const, color: "red" as const, el, at: { x: 30, y: 30 }, note: "" });
    const marked = markedBoxes([comment(logo), comment(join), comment(page), comment(gone)], layout);
    expect(marked).toEqual([boxes.get(logo), boxes.get(join)]);
  });
});
