// @vitest-environment happy-dom
// picture.ts paints only the strip's own band, never the whole canvas: a gap between packed cuts,
// or a crop with no strip at all, stays transparent, not Pointer's #16141f paper. And a crop
// narrower than the strip's minimum width keeps its own width when there is no strip to print
// (capture/layout.ts). A fake 2D context backed by a real RGBA buffer, so the test reads what
// actually ended up on the canvas, not only the sizes picture() reports.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GAP, packRegions } from "../src/capture/layout";
import { picture } from "../src/capture/picture";
import { STRIP } from "../src/capture/strip";
import type { Cut } from "../src/capture/shots";
import type { Scene } from "../src/marks/svg";

type RGBA = [number, number, number, number];
const TRANSPARENT: RGBA = [0, 0, 0, 0];
const hex = (css: string): RGBA => {
  const n = Number.parseInt(css.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
};

let canvasEl: HTMLCanvasElement | null = null;
let buf: RGBA[][] = [];

function ensure() {
  const w = canvasEl?.width ?? 0;
  const h = canvasEl?.height ?? 0;
  if (buf.length === h && (buf[0]?.length ?? -1) === w) return;
  buf = Array.from({ length: h }, () => Array.from({ length: w }, () => TRANSPARENT));
}

/** Paints a solid rect; a fully transparent colour is a no-op (source-over of an empty image
 *  never erases what is already there, as it would not on a real canvas). */
function paint(x: number, y: number, w: number, h: number, color: RGBA) {
  ensure();
  if (color[3] === 0) return;
  for (let yy = Math.max(0, Math.floor(y)); yy < Math.min(buf.length, y + h); yy++) {
    const row = buf[yy];
    if (row) for (let xx = Math.max(0, Math.floor(x)); xx < Math.min(row.length, x + w); xx++) row[xx] = color;
  }
}

const pixelAt = (x: number, y: number): RGBA => buf[y]?.[x] ?? TRANSPARENT;

beforeEach(() => {
  window.happyDOM.setViewport({ width: 400, height: 800 });
  const ctx = {
    font: "",
    fillStyle: "#000000",
    textBaseline: "",
    imageSmoothingQuality: "",
    globalAlpha: 1,
    measureText: () => ({ width: 8.4 }),
    fillRect(this: { fillStyle: string }, x: number, y: number, w: number, h: number) {
      paint(x, y, w, h, hex(this.fillStyle));
    },
    fillText: () => {},
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    rect: () => {},
    clip: () => {},
    drawImage: (img: { color?: RGBA }, ...args: number[]) => {
      const [dx, dy, dw, dh] = args.length === 8 ? args.slice(4) : args;
      paint(dx ?? 0, dy ?? 0, dw ?? 0, dh ?? 0, img.color ?? [255, 0, 255, 255]);
    },
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    canvasEl = this;
    return ctx as never;
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done: BlobCallback) => done(new Blob(["png"])));
  vi.stubGlobal(
    "Image",
    class {
      src = "";
      color = TRANSPARENT;
      decode = async () => {};
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  canvasEl = null;
  buf = [];
});

const scene: Scene = { pins: [], shapes: [], frames: [] };
/** A 2× screenshot of a 400×800 viewport, tagged with a colour the fake drawImage paints. */
function shot(name: string, color: RGBA): HTMLImageElement & { color: RGBA } {
  const img = document.createElement("img") as HTMLImageElement & { color: RGBA };
  img.alt = name;
  img.color = color;
  Object.defineProperty(img, "naturalWidth", { value: 800 });
  Object.defineProperty(img, "naturalHeight", { value: 1600 });
  return img;
}

describe("picture: the paper is the strip's own band, never the whole canvas", () => {
  it("leaves the room between packed cuts transparent, not Pointer's paper colour", async () => {
    const a: Cut = { shot: shot("A", hex("#204060")), region: { label: "A", rect: { x: 0, y: 0, w: 100, h: 50 } }, scene, pasted: [] };
    const b: Cut = { shot: shot("B", hex("#608020")), region: { label: "B", rect: { x: 0, y: 0, w: 200, h: 100 } }, scene, pasted: [] };
    await picture([a, b], null);
    const packed = packRegions([a.region, b.region], null);
    const [pa, pb] = packed.placed;
    if (!pa || !pb) throw new Error("two regions placed");

    // The cuts themselves still paint their own pixels.
    expect(pixelAt(pa.left + 10, pa.top + 10)).toEqual(hex("#204060"));
    expect(pixelAt(pb.left + 10, pb.top + 10)).toEqual(hex("#608020"));
    // The gap column between A and B: no cut, no mark, no strip reaches here.
    expect(pixelAt(pa.left + pa.size.w + Math.floor(GAP / 2), pa.top + 10)).toEqual(TRANSPARENT);
    // Below A, in the row's own slack height (B is taller): same, nothing paints it.
    expect(pixelAt(pa.left + 10, pa.top + pa.size.h + 10)).toEqual(TRANSPARENT);
  });
});

describe("picture: a narrow crop with no strip keeps its own width", () => {
  it("is not padded to the strip's minimum width when there is no strip to print", async () => {
    const cut: Cut = { shot: shot("solo", hex("#305070")), region: { label: null, rect: { x: 0, y: 0, w: 300, h: 100 } }, scene, pasted: [] };
    const { size } = await picture([cut], "");
    expect(size).toEqual({ w: 300, h: 100 });
    expect(size.w).toBeLessThan(STRIP.minWidth);
    expect(pixelAt(0, 0)).toEqual(hex("#305070"));
    expect(pixelAt(size.w - 1, size.h - 1)).toEqual(hex("#305070"));
  });
});

describe("picture: the band still gets the strip's own paper when there is a real strip", () => {
  it("paints the band under a real strip, and still paints the crop's own colour above it", async () => {
    const cut: Cut = { shot: shot("solo", hex("#305070")), region: { label: null, rect: { x: 0, y: 0, w: 300, h: 100 } }, scene, pasted: [] };
    const { size } = await picture([cut], "Pointer: the words of [1] are not in it.");
    expect(size.h).toBeGreaterThan(100);
    // The crop's own pixels, well above the band.
    expect(pixelAt(10, 10)).toEqual(hex("#305070"));
    // Inside the band row, the strip's own paper, not the crop's colour and not transparent.
    expect(pixelAt(10, size.h - 1)).toEqual(hex(STRIP.paper));
  });
});
