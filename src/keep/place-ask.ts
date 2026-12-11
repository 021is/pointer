// The content script's side of keeping where the bar sits (ui/place.ts): asked for once when
// Pointer opens on a site, handed to the worker (place-store.ts) whenever the bar is moved, turned
// or put back. Its way is kept for every site as well (choices.ts). A place the worker can't keep or give back leaves the bar where it docks, so the
// person is not stopped; each failure is said in the console, with what failed.

import { type BarPlace, type PlaceReply, type PlaceRequest, isBarPlace } from "../shared/messages";
import { dirChoice } from "./choices";

/** The worker's answer, or null with a warning when the send fails or the worker refuses. */
async function ask(request: PlaceRequest): Promise<PlaceReply | null> {
  let reply: PlaceReply | undefined;
  try {
    reply = (await chrome.runtime.sendMessage(request)) as PlaceReply | undefined;
  } catch (err) {
    console.warn(`Pointer: ${request.type} could not reach the worker:`, err);
    return null;
  }
  if (!reply?.ok) {
    console.warn(`Pointer: ${request.type} refused:`, reply?.error ?? "no answer");
    return null;
  }
  return reply;
}

export async function loadPlace(site: string): Promise<BarPlace | null> {
  const reply = await ask({ type: "bar:load", site });
  return reply?.ok && isBarPlace(reply.place) ? reply.place : null;
}

export function savePlace(site: string, place: BarPlace): void {
  void ask({ type: "bar:save", site, place });
  dirChoice.keep(place.dir);
}
