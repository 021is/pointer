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
/** How far up the fiber tree a segment may sit: a deep page is ~60 fibers from its segment. */
const UP_FIBERS = 120;

function nameOf(type: unknown): string | undefined {
  if (typeof type === "function") {
    const named = type as unknown as { displayName?: unknown; name?: unknown };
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
    const path = obj(f.memoizedProps)?.pagePath;
    if (typeof path === "string" && path) return path;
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

/** The payload the page was sent, still in the DOM: Next inlines it as `self.__next_f.push(…)`. */
function payloadText(): string {
  const scripts = [...document.querySelectorAll("script")].filter(
    (s) => !s.src && s.textContent?.includes("__next_f.push"),
  );
  return scripts.map((s) => s.textContent ?? "").join("");
}

/** The folder the route's files sit in (`src/app/`), when the payload itself proves it. Next only
 *  ever says a segment's path from that folder down, so a path is prefixed when the page shows the
 *  prefix and left as Next writes it when it does not: a half-guessed path sends an agent nowhere. */
function appDir(text: string): string {
  for (const [, dir] of text.matchAll(APP_DIR)) {
    if (dir && !dir.includes("node_modules")) return `${dir}/`;
  }
  return "";
}

/** The route's own page file, from the payload: the whole route is the region, no element in it. */
function fromPayload(text: string): string | null {
  let page: string | null = null;
  let layout: string | null = null;
  for (const [, kind, path] of text.matchAll(SEGMENT_ROWS)) {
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
  // Read fresh, never remembered: a remembered payload would outlive the route it describes, and
  // this is asked about one element at a time, only where the fiber had no file of its own.
  const text = payloadText();
  const own = fromFiber(fiber);
  const path = own ?? (text ? fromPayload(text) : null);
  // Next names a built-in fallback (`__next_builtin__global-error.js`) where the app wrote none:
  // there is no file of the owner's behind it.
  if (!path || path.includes("__next_builtin__")) return null;
  return { file: `${appDir(text)}${path}`, region: own ? "route" : "page" };
}

/** Which Next build the page came from, as the payload in the page shows it: a dev build names its
 *  route segments, a built one carries the same rows with no file in them, and any other page has
 *  no payload at all. It is what tells a node with no fiber apart from a page with no framework. */
export type NextPage = "dev" | "built" | "none";

export function nextPage(): NextPage {
  const text = payloadText();
  if (!text) return "none";
  return ONE_SEGMENT_ROW.test(text) ? "dev" : "built";
}
