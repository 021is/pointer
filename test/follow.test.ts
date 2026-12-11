// A mark follows its element, and each frame of the picture draws only the marks it holds. The
// case a person met: an idea on a message in a chat that scrolls inside the page, two crop frames
// A and B on two messages; each frame's shot scrolls the chat (not the window) to centre its
// message, so A and B lie at the same place on screen in their own shots. A pin kept only in page
// coordinates stayed at that place and was drawn in both.
import { describe, expect, it } from "vitest";
import { heldIn } from "../src/capture/shots";
import { cornerOf, drift, rebase } from "../src/marks/follow";
import type { Pin } from "../src/marks/types";
import type { Rect } from "../src/shared/geometry";
import { pictureScene, scenePins } from "../src/ui/state";

const connected = () => ({ isConnected: true }) as Element;

/** The chat's messages as laid out with the chat scrolled to `top` (window not scrolled):
 *  message i is 60 px tall, the chat's view starts 100 px down the screen. */
function chatAt(top: number, messages: readonly Element[]) {
  const boxes = new Map(messages.map((m, i) => [m, { x: 20, y: 100 + i * 60 - top, w: 400, h: 54 }]));
  return { scroll: { x: 0, y: 0 }, rectOf: (el: Element) => boxes.get(el) ?? { x: 0, y: 0, w: 0, h: 0 } };
}

const messages = Array.from({ length: 30 }, connected);
const [ten, twenty] = [messages[10] as Element, messages[20] as Element];

/** An idea placed on message 20 while the chat showed it at its centre (scrolled to 1000). */
function ideaOnTwenty(): Pin {
  const placed = chatAt(1000, messages);
  return { kind: "idea", color: "red", el: twenty, at: { x: 120, y: 330 }, anchor: cornerOf(twenty, placed), note: "" };
}

describe("a pin follows its element when only a box of its own scrolls", () => {
  it("its number moves as far as its message, the window still", () => {
    const pin = ideaOnTwenty();
    const scrolledOn = chatAt(1280, messages);
    expect(drift(pin, scrolledOn)).toEqual({ x: 0, y: -280 });
    expect(scenePins([pin], scrolledOn)[0]?.badge).toEqual({ x: 120, y: 50 });
  });

  it("with its element gone or not laid out it stays where it was set", () => {
    const pin = ideaOnTwenty();
    expect(drift({ ...pin, el: { isConnected: false } as Element }, chatAt(1280, messages))).toEqual({ x: 0, y: 0 });
    expect(drift(pin, { scroll: { x: 0, y: 0 }, rectOf: () => ({ x: 0, y: 0, w: 0, h: 0 }) })).toEqual({ x: 0, y: 0 });
    expect(drift({ ...pin, anchor: null }, chatAt(1280, messages))).toEqual({ x: 0, y: 0 });
  });

  it("rebase folds the move into its point: drawn at the same place, now with no drift", () => {
    const pin = ideaOnTwenty();
    const now = chatAt(1280, messages);
    const before = scenePins([pin], now)[0]?.badge;
    rebase(pin, now);
    expect(pin.at).toEqual({ x: 120, y: 50 });
    expect(drift(pin, now)).toEqual({ x: 0, y: 0 });
    expect(scenePins([pin], now)[0]?.badge).toEqual(before);
  });

  it("a gap's measure moves with its first element too", () => {
    const placed = chatAt(1000, messages);
    const line = { axis: "y" as const, from: { x: 100, y: 354 }, to: { x: 100, y: 360 }, px: 6 };
    const gap: Pin = { kind: "gap", color: "red", el: twenty, other: messages[21] as Element, line, at: { x: 82, y: 357 }, anchor: cornerOf(twenty, placed), note: "" };
    const drawn = scenePins([gap], chatAt(1100, messages))[0];
    expect(drawn?.badge).toEqual({ x: 82, y: 257 });
    expect(drawn?.look === "gap" && drawn.line.from).toEqual({ x: 100, y: 254 });
  });
});

describe("each frame draws only the marks it holds", () => {
  /** What the shot of one frame draws: the chat scrolled so its message is centred (as
   *  scrollIntoView does), the scene read there, the frame's rect cut from it. */
  function shotOf(el: Element, pin: Pin) {
    const index = messages.indexOf(el);
    const layout = chatAt(index * 60 - 250 + 27, messages);
    const rect: Rect = layout.rectOf(el);
    return heldIn(pictureScene({ marks: [pin] } as never, layout), rect).pins.map((p) => p.n);
  }

  it("an idea on message 20, frames on messages 10 and 20: [1] only in the frame of 20", () => {
    const pin = ideaOnTwenty();
    expect(shotOf(ten, pin)).toEqual([]);
    expect(shotOf(twenty, pin)).toEqual([1]);
  });

  it("a pick is drawn in each frame its element's box reaches", () => {
    const scene = { shapes: [], pins: [{ n: 1, color: "red" as const, badge: { x: 0, y: 0 }, outline: { x: 0, y: 0, w: 400, h: 400 }, look: "pin" as const }] };
    expect(heldIn(scene, { x: 100, y: 300, w: 50, h: 50 }).pins).toHaveLength(1);
    expect(heldIn(scene, { x: 500, y: 300, w: 50, h: 50 }).pins).toHaveLength(0);
  });
});
