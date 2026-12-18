// A picture whose words are not on it names the marks that have words (S71 item 9): every number
// said is one of them, a range only for numbers in a row, so [1]–[9] never claims [3] to [8].
import { describe, expect, it } from "vitest";
import { lostLine } from "../src/bundle/lost";
import type { Bundle, PinInfo } from "../src/bundle/types";

const pin = (n: number): PinInfo => ({
  n,
  kind: "comment",
  component: { framework: "react", chain: ["Row"], where: { kind: "unknown", why: "no source map" } },
  el: { selector: `li:nth-of-type(${n})`, tag: "li", size: { w: 100, h: 20 } },
  changes: [],
  note: `note ${n}`,
});
const bundle = (ns: number[]): Bundle => ({
  url: "http://localhost:3000/",
  viewport: { w: 1440, h: 900 },
  crops: [],
  pins: ns.map(pin),
  shapeNotes: [],
  drawings: { arrows: 0, boxes: 0, ellipses: 0, pens: 0, texts: [], pasted: 0 },
  image: { w: 400, h: 300 },
});

/** The marks the line names, as it writes them. */
const named = (ns: number[]) => lostLine(bundle(ns), "image")?.match(/the words of (.+) are not in it/)?.[1];

describe("the marks a picture-only copy names", () => {
  it("lists marks apart one by one, never a range over the ones between", () => {
    expect(named([1, 2, 5, 9])).toBe("[1] [2] [5] [9]");
  });

  it("gives a range only to numbers in a row", () => {
    expect(named([1, 2, 3, 4, 5, 6, 7])).toBe("[1]–[7]");
    expect(named([1, 2, 3, 4, 7])).toBe("[1]–[4] [7]");
    expect(named([2, 3])).toBe("[2] [3]");
  });
});

describe("Picture + text", () => {
  it("names nothing: the words already travel beside the picture as text", () => {
    expect(lostLine(bundle([1, 2]), "picture")).toBeNull();
  });
});
