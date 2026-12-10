// The content script's side of keeping where the bar sits (ui/place.ts): asked for once when
// Pointer opens on a site, handed to the worker (place-store.ts) whenever the bar is moved, turned
// or put back. A place the worker can't give back leaves the bar where it docks: no error to say.

import { type BarPlace, type PlaceReply, type PlaceRequest, isBarPlace } from "../shared/messages";

/** This site: its origin, or file:// for every local file (a file's own origin is "null"). */
export const siteOf = (url: URL) => (url.protocol === "file:" ? "file://" : url.origin);

async function ask(request: PlaceRequest): Promise<PlaceReply | undefined> {
  try {
    return (await chrome.runtime.sendMessage(request)) as PlaceReply | undefined;
  } catch (err) {
    console.warn("Pointer: the bar's place was not kept:", err);
    return undefined;
  }
}

export async function loadPlace(site: string): Promise<BarPlace | null> {
  const reply = await ask({ type: "bar:load", site });
  return reply?.ok && isBarPlace(reply.place) ? reply.place : null;
}

export function savePlace(site: string, place: BarPlace): void {
  void ask({ type: "bar:save", site, place });
}
