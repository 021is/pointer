// The service worker's side of keeping where the bar sits on a site (ui/place.ts): one key per
// site in chrome.storage.session, as the marks are kept (store.ts): in memory only, never written to
// disk, never synced, gone when Chrome closes. A site, not a tab: the bar stays put on every page
// and tab of it.

import { type PlaceReply, isBarSpots, isPlaceRequest } from "../shared/messages";

const PREFIX = "bar:";

async function answer(message: unknown): Promise<PlaceReply> {
  if (!isPlaceRequest(message)) return { ok: false, error: "a bar message Pointer does not know" };
  const key = `${PREFIX}${message.site}`;
  if (message.type === "bar:save") {
    await chrome.storage.session.set({ [key]: message.place });
    return { ok: true, place: null };
  }
  const value = (await chrome.storage.session.get(key))[key];
  if (value === undefined) return { ok: true, place: null };
  if (!isBarSpots(value)) return { ok: false, error: "the bar's kept place is unreadable" };
  return { ok: true, place: { wide: value.wide, narrow: value.narrow } };
}

export function listenPlace(): void {
  chrome.runtime.onMessage.addListener((message: unknown, sender, reply: (r: PlaceReply) => void) => {
    const type = typeof message === "object" && message !== null ? (message as { type?: unknown }).type : undefined;
    if (!(typeof type === "string" && type.startsWith(PREFIX))) return false;
    if (sender.tab?.id === undefined) {
      reply({ ok: false, error: "asked from outside a tab" });
      return false;
    }
    answer(message).then(reply, (err: unknown) => reply({ ok: false, error: String(err) }));
    return true;
  });
}
