// Pointer's state and the pure steps from it to a Scene (what svg.ts draws).

import type { DrawingSummary, ShapeNote } from "../bundle/types";
import type { Frame, Scene, ScenePin } from "../marks/svg";
import {
  type Color,
  type Crop,
  type Mark,
  type Pasted,
  type Pin,
  type Shape,
  cropLabel,
  isCrop,
  isPasted,
  isPin,
  isShape,
} from "../marks/types";
import type { Point, Rect } from "../shared/geometry";
import { boundsOf, dragRect, inflate } from "../shared/geometry";
import { DEFAULT_GUIDE } from "../shared/guide";
import { DEFAULT_OUTPUT, type Output } from "../shared/output";
import { shiftLine } from "../draw/gap";
import { drift, shifted } from "../marks/follow";

export type Tool =
  | "page"
  | "move"
  | "pick"
  | "comment"
  | "idea"
  | "crop"
  | "pen"
  | "arrow"
  | "box"
  | "ellipse"
  | "gap"
  | "text"
  /** Click a spot, then choose an icon in the picker that opens there (Edvard, 2026-11-23). */
  | "icon";

export type State = {
  tool: Tool;
  color: Color;
  marks: Mark[];
  /** The shape being drawn right now, in page coordinates. */
  draft: Shape | null;
  /** The crop frame being dragged right now, in page coordinates. */
  framing: Rect | null;
  hover: { el: Element; label: string } | null;
  /** What Copy gives, chosen in Copy's menu (shared/output.ts). */
  output: Output;
  /** Start fresh after a copy (the marks come back with Undo). */
  clearAfterCopy: boolean;
  /** Print "how to read a Pointer copy" under the task (shared/guide.ts). */
  guide: boolean;
};

/** Copy's on/off rows, set from its menu. */
export type CopyOption = "clearAfterCopy" | "guide";

/** Comment is the first tool: click anywhere and say what you want (Edvard: "the most intuitive"). */
export function initialState(): State {
  return {
    tool: "comment",
    color: "red",
    marks: [],
    draft: null,
    framing: null,
    hover: null,
    output: DEFAULT_OUTPUT,
    clearAfterCopy: false,
    guide: DEFAULT_GUIDE,
  };
}

/** Nothing on the page yet: Copy then has nothing to say beyond a plain screenshot. */
export const isEmpty = (marks: readonly Mark[]) => marks.length === 0;

export const pinsOf = (marks: readonly Mark[]): Pin[] => marks.filter(isPin);
export const shapesOf = (marks: readonly Mark[]): Shape[] => marks.filter(isShape);
export const cropsOf = (marks: readonly Mark[]): Crop[] => marks.filter(isCrop);
export const pastedOf = (marks: readonly Mark[]): Pasted[] => marks.filter(isPasted);

/** A box or an ellipse, the shapes that take a note (Edvard, 2026-11-19). */
export type Framed = Extract<Shape, { kind: "box" | "ellipse" }>;
const isFramed = (s: Shape): s is Framed => s.kind === "box" || s.kind === "ellipse";

/** The boxes and ellipses with a note: numbered after the pins, "[5] box: make this one card". */
export const notedOf = (marks: readonly Mark[]): Framed[] => shapesOf(marks).filter((s): s is Framed => isFramed(s) && !!s.note?.trim());

/** The noted shapes as the text names them, numbered after the `pins` pins. */
export const shapeNotesOf = (marks: readonly Mark[], pins: number): ShapeNote[] =>
  notedOf(marks).map((s, i) => ({ n: pins + i + 1, kind: s.kind, note: s.note?.trim() ?? "" }));

/** The topmost box or ellipse whose area holds a page point: a double-click there types on it. */
export function framedAt(marks: readonly Mark[], p: Point): Framed | undefined {
  return shapesOf(marks).findLast((s): s is Framed => isFramed(s) && p.x >= s.rect.x && p.x <= s.rect.x + s.rect.w && p.y >= s.rect.y && p.y <= s.rect.y + s.rect.h);
}

/** Picking and cropping both hover elements, walk them with the arrows and take them with Enter. */
export const targetsElements = (tool: Tool) => tool === "pick" || tool === "crop";

/** A shape moved by (dx, dy): page ↔ viewport coordinates. */
export function moveShape(s: Shape, dx: number, dy: number): Shape {
  const p = (q: Point): Point => ({ x: q.x + dx, y: q.y + dy });
  switch (s.kind) {
    case "pen":
      return { ...s, points: s.points.map(p) };
    case "arrow":
      return { ...s, from: p(s.from), to: p(s.to) };
    case "box":
    case "ellipse":
      return { ...s, rect: { ...s.rect, x: s.rect.x + dx, y: s.rect.y + dy } };
    case "text":
      return { ...s, at: p(s.at) };
  }
}

/** The box a shape covers, for the picture's crop. Text is measured roughly (no DOM here). */
export function shapeBox(s: Shape): Rect {
  switch (s.kind) {
    case "pen":
      return boundsOf(s.points) ?? { x: 0, y: 0, w: 0, h: 0 };
    case "arrow":
      return inflate(dragRect(s.from, s.to, false), 10);
    case "box":
    case "ellipse": {
      // A note is written under its shape: the picture holds it too.
      const lines = s.note?.trim() ? s.note.trim().split("\n") : [];
      if (!lines.length) return s.rect;
      const longest = Math.max(...lines.map((l) => l.length));
      return { ...s.rect, w: Math.max(s.rect.w, longest * 8.5), h: s.rect.h + 8 + lines.length * 19 };
    }
    case "text": {
      const lines = s.text.split("\n");
      const longest = Math.max(...lines.map((l) => l.length));
      return { x: s.at.x, y: s.at.y, w: longest * 11, h: lines.length * 22 };
    }
  }
}

export type Layout = {
  /** The page's scroll, to turn page coordinates into viewport ones. */
  scroll: Point;
  /** An element's box in the viewport, right now. */
  rectOf: (el: Element) => Rect;
};

/** Pins as drawn: a pick's badge sits on its element's top-left corner and follows it; a gap's
 *  line stays where it was measured, its badge beside the label. */
export function scenePins(marks: readonly Mark[], layout: Layout): ScenePin[] {
  const pins = pinsOf(marks).map((pin, i) => scenePin(pin, i + 1, layout));
  // A box's or an ellipse's note is numbered after the pins, its badge on the shape's corner.
  const noted = notedOf(marks).map(
    (s, i): ScenePin => ({ n: pins.length + i + 1, color: s.color, badge: { x: s.rect.x - layout.scroll.x, y: s.rect.y - layout.scroll.y }, look: "pin" }),
  );
  return [...pins, ...noted];
}

function scenePin(pin: Pin, n: number, layout: Layout): ScenePin {
  // Its element may have moved without the window (a chat that scrolls on its own): drawn there.
  const d = drift(pin, layout);
  const at = shifted(pin.at, d);
  const badge = { x: at.x - layout.scroll.x, y: at.y - layout.scroll.y };
  switch (pin.kind) {
    case "pick": {
      const outline = layout.rectOf(pin.el);
      return { n, color: pin.color, badge: { x: outline.x, y: outline.y }, outline, look: "pin" };
    }
    case "comment":
      return { n, color: pin.color, badge, look: "pin" };
    case "idea":
      return { n, color: pin.color, badge, look: "idea" };
    case "gap":
      return { n, color: pin.color, badge, look: "gap", line: shiftLine(pin.line, d.x - layout.scroll.x, d.y - layout.scroll.y) };
    case "icon":
      // The badge sits on the icon's top-right corner, clear of the drawing.
      return { n, color: pin.color, badge: { x: badge.x + pin.size, y: badge.y }, look: "icon", icon: { svg: pin.svg, at: badge, size: pin.size } };
  }
}

/** Crop frames in the viewport: a component's box (with 4px of air), or the dragged rectangle. */
export function sceneFrames(marks: readonly Mark[], layout: Layout): Frame[] {
  return cropsOf(marks).map((c, i) => ({
    label: cropLabel(i),
    rect: c.el?.isConnected
      ? inflate(layout.rectOf(c.el), 4)
      : { ...c.rect, x: c.rect.x - layout.scroll.x, y: c.rect.y - layout.scroll.y },
  }));
}

/**
 * What the overlay shows: marks, the draft, the frames. Picking or cropping dims all but the
 * hovered element; otherwise frames dim what lies outside them.
 */
export function liveScene(state: State, layout: Layout): Scene {
  const toView = (s: Shape) => moveShape(s, -layout.scroll.x, -layout.scroll.y);
  const shapes = shapesOf(state.marks).map(toView);
  if (state.draft) shapes.push(toView(state.draft));
  const pins = scenePins(state.marks, layout);
  const frames = sceneFrames(state.marks, layout);
  if (state.framing) {
    const f = state.framing;
    frames.push({ label: "", rect: { ...f, x: f.x - layout.scroll.x, y: f.y - layout.scroll.y } });
  }
  if (targetsElements(state.tool) && state.hover) {
    const rect = layout.rectOf(state.hover.el);
    return { shapes, pins, frames, dim: { holes: [rect], alpha: 0.45 }, hover: { rect, label: state.hover.label } };
  }
  return frames.length ? { shapes, pins, frames, dim: { holes: frames.map((f) => f.rect), alpha: 0.35 } } : { shapes, pins };
}

/** What the picture shows: the marks, with a light dim around picked elements. */
export function pictureScene(state: State, layout: Layout): Scene {
  const shapes = shapesOf(state.marks).map((s) => moveShape(s, -layout.scroll.x, -layout.scroll.y));
  const pins = scenePins(state.marks, layout);
  const holes = pins.flatMap((p) => (p.outline ? [p.outline] : []));
  return holes.length ? { shapes, pins, dim: { holes, alpha: 0.3 } } : { shapes, pins };
}

/** Every box the picture must hold, in viewport coordinates. */
export function pictureBoxes(scene: Scene): Rect[] {
  const badges = scene.pins.map((p) => ({ x: p.badge.x - 14, y: p.badge.y - 14, w: 28, h: 28 }));
  const outlines = scene.pins.flatMap((p) => (p.outline ? [p.outline] : []));
  return [...scene.shapes.map(shapeBox), ...outlines, ...badges];
}

export function summarize(marks: readonly Mark[]): DrawingSummary {
  const shapes = shapesOf(marks);
  const count = (k: Shape["kind"]) => shapes.filter((s) => s.kind === k).length;
  return {
    arrows: count("arrow"),
    boxes: count("box"),
    ellipses: count("ellipse"),
    pens: count("pen"),
    texts: shapes.flatMap((s) => (s.kind === "text" ? [s.text] : [])),
    pasted: pastedOf(marks).length,
  };
}

/** Pasted images as they lie on screen now (viewport coordinates). */
export function laidOf(marks: readonly Mark[], layout: Layout): { img: HTMLImageElement; rect: Rect; opacity: number }[] {
  return pastedOf(marks).map((p) => ({
    img: p.img,
    rect: { ...p.rect, x: p.rect.x - layout.scroll.x, y: p.rect.y - layout.scroll.y },
    opacity: p.opacity,
  }));
}

/** Copy's choice decides: a picture (with or without its text), or text only. */
export function wantsImage(state: State): boolean {
  return state.output !== "text";
}

/** I flips between the picture and the text (the other pictures are chosen in the menu). */
export const otherOutput = (o: Output): Output => (o === "text" ? DEFAULT_OUTPUT : "text");

/** Every tool says whether it only makes sense in a picture: a new tool must choose. */
const PICTURE_ONLY: Record<Tool, boolean> = {
  page: false,
  move: false,
  pick: false,
  comment: false,
  idea: false,
  crop: true,
  pen: true,
  arrow: true,
  box: true,
  ellipse: true,
  // A gap's text names both elements and the pixels: it says enough without a picture.
  gap: false,
  text: true,
  icon: true,
};

/** Tools that only make sense in a picture; the bar hides them in Text. */
export const pictureOnly = (tool: Tool) => PICTURE_ONLY[tool];
/** A tool this version knows: a kept one is checked before it is used (keep/choices.ts). */
export const isTool = (v: unknown): v is Tool => typeof v === "string" && Object.hasOwn(PICTURE_ONLY, v);

export type Mode = { tool: Tool; output: Output };

/** Choosing a tool: one that only works in a picture switches Text back to Picture. */
export function chooseTool(mode: Mode, tool: Tool): Mode {
  return { tool, output: pictureOnly(tool) && mode.output === "text" ? DEFAULT_OUTPUT : mode.output };
}

/** An image pasted or added: Move at once, whatever the tool, so the next drag moves it (Edvard,
 *  2026-11-19: "I could be on comment"). Comment and the drawing tools let no press reach it. */
export const afterPaste = (mode: Mode): Mode => chooseTool(mode, "move");

/** Switching the output: Text puts a picture-only tool down for pick. */
export function chooseOutput(mode: Mode, output: Output): Mode {
  return { output, tool: output === "text" && pictureOnly(mode.tool) ? "pick" : mode.tool };
}
