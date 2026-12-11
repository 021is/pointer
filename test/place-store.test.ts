// Keeping the bar's place, both sides, on a mocked chrome: the worker (place-store.ts) keeps one
// place per site in session storage, refuses a place it can't read and a message from outside a
// tab; the content script (place-ask.ts) says each failure in the console and docks the bar.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadPlace, savePlace } from "../src/keep/place-ask";
import { listenPlace } from "../src/keep/place-store";
import type { BarSpots, PlaceReply } from "../src/shared/messages";

type Sender = { tab?: { id?: number } };
type Listener = (message: unknown, sender: Sender, reply: (r: PlaceReply) => void) => boolean;

const SPOTS: BarSpots = { wide: { x: 40, y: 60 }, narrow: null };

/** The worker, listening on a mocked chrome with an in-memory session store. */
function worker() {
  const kept: Record<string, unknown> = {};
  const listeners: Listener[] = [];
  vi.stubGlobal("chrome", {
    runtime: { onMessage: { addListener: (fn: Listener) => listeners.push(fn) } },
    storage: {
      session: {
        set: async (items: Record<string, unknown>) => void Object.assign(kept, items),
        get: async (key: string) => (key in kept ? { [key]: kept[key] } : {}),
      },
    },
  });
  listenPlace();
  /** A message as Chrome hands it to the worker, from a tab unless said otherwise. */
  const send = (message: unknown, sender: Sender = { tab: { id: 7 } }) =>
    new Promise<PlaceReply | "not mine">((resolve) => {
      const open = listeners.some((fn) => fn(message, sender, resolve));
      if (!open) setTimeout(() => resolve("not mine"));
    });
  return { kept, send };
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the worker keeps the bar's place", () => {
  it("one place per site: every page and tab of a site shares it, another site has its own", async () => {
    const { kept, send } = worker();
    expect(await send({ type: "bar:save", site: "https://a.example", place: SPOTS })).toEqual({ ok: true, place: null });
    expect(kept).toEqual({ "bar:https://a.example": SPOTS });
    expect(await send({ type: "bar:load", site: "https://a.example" }, { tab: { id: 9 } })).toEqual({ ok: true, place: SPOTS });
    expect(await send({ type: "bar:load", site: "https://b.example" })).toEqual({ ok: true, place: null });
  });

  it("refuses a kept place it can't read, so the bar docks", async () => {
    const { kept, send } = worker();
    kept["bar:https://a.example"] = { wide: { x: "left", y: 0 }, narrow: null };
    expect(await send({ type: "bar:load", site: "https://a.example" })).toEqual({ ok: false, error: "the bar's kept place is unreadable" });
  });

  it("refuses a message from outside a tab, and keeps nothing", async () => {
    const { kept, send } = worker();
    expect(await send({ type: "bar:save", site: "https://a.example", place: SPOTS }, {})).toEqual({ ok: false, error: "asked from outside a tab" });
    expect(kept).toEqual({});
  });

  it("leaves every other message to its own listener", async () => {
    const { send } = worker();
    expect(await send({ type: "keep:load" })).toBe("not mine");
  });
});

describe("the content script asks for it", () => {
  const answering = (sendMessage: () => Promise<unknown>) => vi.stubGlobal("chrome", { runtime: { sendMessage } });

  it("gives back a kept place", async () => {
    answering(async () => ({ ok: true, place: SPOTS }));
    expect(await loadPlace("https://a.example")).toEqual(SPOTS);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("says a refusal in the console and docks the bar", async () => {
    answering(async () => ({ ok: false, error: "the bar's kept place is unreadable" }));
    expect(await loadPlace("https://a.example")).toBeNull();
    expect(console.warn).toHaveBeenCalledWith("Pointer: bar:load refused:", "the bar's kept place is unreadable");
  });

  it("hands the worker the spots only: the way is kept for every site, not per site (choices.ts)", async () => {
    const sendMessage = vi.fn(async () => ({ ok: true, place: null }));
    vi.stubGlobal("chrome", { runtime: { sendMessage } });
    savePlace("https://a.example", { dir: "column", ...SPOTS });
    expect(sendMessage).toHaveBeenCalledWith({ type: "bar:save", site: "https://a.example", place: SPOTS });
  });

  it("says a save the worker refused, or never answered", async () => {
    answering(async () => ({ ok: false, error: "asked from outside a tab" }));
    savePlace("https://a.example", { dir: "row", ...SPOTS });
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalledWith("Pointer: bar:save refused:", "asked from outside a tab"));
    answering(async () => undefined);
    savePlace("https://a.example", { dir: "row", ...SPOTS });
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalledWith("Pointer: bar:save refused:", "no answer"));
  });

  it("says a send that could not reach the worker", async () => {
    const lost = new Error("Extension context invalidated.");
    answering(async () => {
      throw lost;
    });
    expect(await loadPlace("https://a.example")).toBeNull();
    expect(console.warn).toHaveBeenCalledWith("Pointer: bar:load could not reach the worker:", lost);
  });
});
