// Runs in the page's own world, beside frameworks.ts: the one place that reads Next's dev-build
// route data. Next 16's dev build wraps every route segment in a `SegmentViewNode` whose props name
// that segment's file (it is what the Segment Explorer draws), and the same rows sit in the inline
// `self.__next_f.push(…)` scripts, which stay in the DOM for the life of the page. Both were
// measured in a real Chromium on Next 16.4.5 with React 19.2.3 (docs/server-markup-measurement.md).
// When Next changes any of this, this file breaks and nothing else does.

import type { Source } from "../bundle/types";

type Loose = Record<string, unknown>;

const obj = (v: unknown): Loose | null => (v !== null && typeof v === "object" ? (v as Loose) : null);

/** The component Next wraps each route segment in, in dev builds only. */
const SEGMENT_NODE = "SegmentViewNode";

/**
 * Everything in this file comes off the page — a fiber's props and the inline payload — and ends up
 * in what Pointer pastes into an agent's chat ("route file src/app/(site)/page.tsx"). A page can
 * write whatever it likes there, so only the shape Next itself writes is let through, and anything
 * else is dropped rather than repaired: no newline or control character, no quote, no spaces, no
 * `..` segment, no url, and a length a real path keeps to.
 *
 * One segment of a route path, as Next's own conventions write them: `events`, `(site)` for a route
 * group, `[id]` and `[...slug]` for dynamic ones, `@modal` for a parallel route, `_lib` for a
 * private folder, `(.)photo` for an intercepted one.
 */
const SEGMENT = /^[A-Za-z0-9_.()[\]@~+-]+$/;
/** The files Next writes a segment's path for. */
const ROUTE_FILE = /\.(tsx|ts|jsx|js|mjs|mdx)$/;
const PATH_MAX = 200;

function routePath(value: unknown): string | null {
  if (typeof value !== "string" || !value || value.length > PATH_MAX) return null;
  if (!ROUTE_FILE.test(value)) return null;
  const parts = value.split("/");
  return parts.every((p) => p !== "." && p !== ".." && SEGMENT.test(p)) ? value : null;
}

/** The same, for the folder the route files sit in (`src/app`), which has no file at its end. */
function routeDir(value: string): string | null {
  if (!value || value.length > PATH_MAX || value.includes("node_modules")) return null;
  const parts = value.split("/");
  return parts.every((p) => p !== "." && p !== ".." && SEGMENT.test(p)) ? value : null;
}
/** How far up the fiber tree a segment may sit: a deep page is ~60 fibers from its segment. */
const UP_FIBERS = 120;

function nameOf(type: unknown): string | undefined {
  if (typeof type === "function") {
    const named = type as { displayName?: unknown; name?: unknown };
    const name = typeof named.displayName === "string" ? named.displayName : named.name;
    return typeof name === "string" ? name : undefined;
  }
  const t = obj(type);
  return typeof t?.displayName === "string" ? t.displayName : undefined;
}

/** The nearest route segment above this fiber, as Next's own dev node names its file. */
function fromFiber(fiber: unknown): string | null {
  for (let f = obj(fiber), i = 0; f && i < UP_FIBERS; f = obj(f.return), i++) {
    if (nameOf(f.type) !== SEGMENT_NODE) continue;
    const path = routePath(obj(f.memoizedProps)?.pagePath);
    if (path) return path;
  }
  return null;
}

/** `{"type":"page","pagePath":"(site)/page.tsx"}`, as written in the payload or escaped inside the
 *  inline script that carries it. Only a dev build writes these rows. */
const SEGMENT_ROW_SOURCE = String.raw`\\?"type\\?":\\?"(page|layout|template)\\?",\\?"pagePath\\?":\\?"([^"\\]+)`;
const SEGMENT_ROWS = new RegExp(SEGMENT_ROW_SOURCE, "g");
const ONE_SEGMENT_ROW = new RegExp(SEGMENT_ROW_SOURCE);
/** A path of the app's own code in the payload, which names the folder the route files sit in. */
const APP_DIR = /\[project\]\/([^"'\\\s]*?app)\//g;

/** Everything the page's payload says, already worked out: the route's own page file, the folder
 *  the route files sit in, and which build wrote it. */
type Payload = { route: string | null; dir: string; build: NextPage };

/**
 * The payload the page was sent, still in the DOM: Next inlines it as `self.__next_f.push(…)`.
 * Read and scanned once per page, not once per element.
 *
 * Why: measured in Chromium 161.0.8219.4 on the owner's own Next 16 dev page (466 KB of payload in
 * 3 inline scripts), joining the scripts and running the segment regexes over them cost 2.807 ms
 * every time — 2.5 s of the main thread over a 900-element page, and this is asked for every
 * element that has no line of its own. Reading the scripts once per page brought those 900 asks to
 * 621 ms; working out what they say once as well brought them to 1 ms.
 *
 * How it knows there is something new to read: Next only ever appends payload scripts (streaming
 * writes them as the page arrives, a client-side route change writes more), so how many `<script>`
 * elements the document holds and which one is last say when the payload has changed — count and
 * identity both, so a page that swapped its scripts for as many others is read again. Neither
 * touches any text. A page that rewrote one script in place, keeping every element where it was,
 * would be read as it was; nothing in Next does that.
 */
let readPayload: { scripts: number; last: Element | null; payload: Payload } | null = null;

function payload(): Payload {
  const all = document.getElementsByTagName("script");
  const last = all.item(all.length - 1);
  if (readPayload?.scripts === all.length && readPayload.last === last) return readPayload.payload;
  let text = "";
  for (const s of all) {
    const code = s.src ? "" : (s.textContent ?? "");
    if (code.includes("__next_f.push")) text += code;
  }
  const build: NextPage = !text ? "none" : ONE_SEGMENT_ROW.test(text) ? "dev" : "built";
  const payload: Payload = { route: text ? fromPayload(text) : null, dir: appDir(text), build };
  readPayload = { scripts: all.length, last, payload };
  return payload;
}

/** The folder the route's files sit in (`src/app/`), when the payload itself proves it. Next only
 *  ever says a segment's path from that folder down, so a path is prefixed when the page shows the
 *  prefix and left as Next writes it when it does not: a half-guessed path sends an agent nowhere. */
function appDir(text: string): string {
  for (const [, dir] of text.matchAll(APP_DIR)) {
    const clean = dir ? routeDir(dir) : null;
    if (clean) return `${clean}/`;
  }
  return "";
}

/** The route's own page file, from the payload: the whole route is the region, no element in it. */
function fromPayload(text: string): string | null {
  let page: string | null = null;
  let layout: string | null = null;
  for (const [, kind, written] of text.matchAll(SEGMENT_ROWS)) {
    const path = routePath(written);
    if (!path) continue;
    if (kind === "page") page = path;
    else layout ??= path;
  }
  return page ?? layout;
}

/**
 * The file of the route segment an element sits in, when Next's dev build says so: the nearest
 * segment above its fiber, or — with nothing hydrated yet — the route's own page file from the
 * payload the page still holds. Null wherever Next does not say, which keeps the caller from
 * naming a file the page never named.
 *
 * The answer says which of the two it is. Walked from the element's own fiber it is `route`: this
 * element's segment. Read from the payload it is `page`: the route's page file, true of the route
 * and not proved of this element, which may sit in the layout — so the caller gives it now and
 * never keeps it (types.ts `fromThePayload`, client.ts).
 */
export function routeRegion(fiber: unknown): Source | null {
  const { route, dir } = payload();
  const own = fromFiber(fiber);
  // The payload's page file answers for an element with no fiber at all — the hydration window. A
  // node that HAS a fiber and no segment above it is one the page itself drew outside the route
  // tree (`next-route-announcer`, a portal, a map's own canvas); naming the route's page file there
  // would have the paste say "rendered on the server" about a node React made.
  const path = own ?? (fiber == null ? route : null);
  // Next names a built-in fallback (`__next_builtin__global-error.js`) where the app wrote none:
  // there is no file of the owner's behind it.
  if (!path || path.includes("__next_builtin__")) return null;
  return { file: `${dir}${path}`, region: own ? "route" : "page" };
}

/** Which Next build the page came from, as the payload in the page shows it: a dev build names its
 *  route segments, a built one carries the same rows with no file in them, and any other page has
 *  no payload at all. It is what tells a node with no fiber apart from a page with no framework. */
export type NextPage = "dev" | "built" | "none";

export const nextPage = (): NextPage => payload().build;
