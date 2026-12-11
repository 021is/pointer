// The messages between the content script, the service worker and the preview page: take the
// screenshot; show a preview of what Copy would give; hand that preview to the page that asks;
// keep a page's marks through its reload; keep where the bar sits on a site.

import { isSaved } from "../keep/check";
import type { Saved } from "../keep/saved";
import { type Output, isOutput } from "./output";

export type CaptureRequest = { type: "capture" };
export type CaptureReply = { ok: true; dataUrl: string } | { ok: false; error: string };

/** What Copy would give: the picture (a data URL) and/or the text, its cost, and which output. */
export type Preview = { png: string | null; text: string | null; tokens: number; output: Output };
export type PreviewRequest = { type: "preview" } & Preview;
export type PreviewReply = { ok: true } | { ok: false; error: string };
export type PreviewAsk = { type: "preview:get" };

const typeOf = (message: unknown) => (message as { type?: unknown } | null)?.type;

export function isCaptureRequest(message: unknown): message is CaptureRequest {
  return typeOf(message) === "capture";
}

/** A preview from the content script, checked where it enters the service worker. */
export function isPreviewRequest(message: unknown): message is PreviewRequest {
  const m = message as Partial<PreviewRequest> | null;
  return (
    typeOf(message) === "preview" &&
    (m?.png === null || (typeof m?.png === "string" && m.png.startsWith("data:image/png;base64,"))) &&
    (m?.text === null || typeof m?.text === "string") &&
    typeof m?.tokens === "number" &&
    isOutput(m?.output)
  );
}

export function isPreviewAsk(message: unknown): message is PreviewAsk {
  return typeOf(message) === "preview:get";
}

/** Marks kept through a reload, per tab and page (keep/): save them, ask for them, forget them. */
export type KeepRequest =
  | { type: "keep:save"; page: string; saved: Saved }
  | { type: "keep:load"; page: string }
  | { type: "keep:clear"; page: string };
export type KeepReply = { ok: true; saved: Saved | null } | { ok: false; error: string };

/** A keep request from the content script, checked where it enters the service worker. */
export function isKeepRequest(message: unknown): message is KeepRequest {
  const m = message as Partial<{ type: string; page: unknown; saved: unknown }> | null;
  if (typeof m?.page !== "string" || !/^(https?|file):\/\//.test(m.page)) return false;
  if (m.type === "keep:save") return isSaved(m.saved);
  return m.type === "keep:load" || m.type === "keep:clear";
}

/** The bar's top-left in the seen part of the page, CSS px (ui/place.ts). */
export type Spot = { x: number; y: number };
/** Where the bar sits, kept per site: a spot for the wide bar and one for the narrow bar (a phone,
 *  DevTools' device mode), each null where it docks by its own CSS. */
export type BarSpots = { wide: Spot | null; narrow: Spot | null };
/** Which way the bar runs: kept for every site (keep/choices.ts), never per site. */
export type BarDir = "row" | "column";
export const isBarDir = (v: unknown): v is BarDir => v === "row" || v === "column";
/** The bar's whole place, as ui/place.ts holds it. */
export type BarPlace = BarSpots & { dir: BarDir };
export type PlaceRequest = { type: "bar:load"; site: string } | { type: "bar:save"; site: string; place: BarSpots };
export type PlaceReply = { ok: true; place: BarSpots | null } | { ok: false; error: string };

const isSpot = (v: unknown): v is Spot => {
  const s = v as Partial<Spot> | null;
  return typeof s === "object" && s !== null && Number.isFinite(s.x) && Number.isFinite(s.y);
};
export function isBarSpots(v: unknown): v is BarSpots {
  const p = v as Partial<BarSpots> | null;
  return typeof p === "object" && p !== null && (p.wide === null || isSpot(p.wide)) && (p.narrow === null || isSpot(p.narrow));
}

/** A site, the one definition: an origin, or file:// for every local file (a file's own origin is
 *  "null"). siteOf names a page's site; SITE checks one where it enters the worker. */
export const siteOf = (url: URL) => (url.protocol === "file:" ? "file://" : url.origin);
const SITE = /^(https?:\/\/[^/?#\s]+|file:\/\/)$/;

/** A place request from the content script, checked where it enters the service worker. */
export function isPlaceRequest(message: unknown): message is PlaceRequest {
  const m = message as Partial<{ type: string; site: unknown; place: unknown }> | null;
  if (typeof m?.site !== "string" || !SITE.test(m.site)) return false;
  return m.type === "bar:load" || (m.type === "bar:save" && isBarSpots(m.place));
}

/** The icon picker opened: inject Lucide's data (dist/lucide.js) into the asking tab. */
export type IconsLoad = { type: "icons:load" };
export type IconsLoaded = { ok: true } | { ok: false; error: string };

export function isIconsLoad(message: unknown): message is IconsLoad {
  return typeOf(message) === "icons:load";
}
