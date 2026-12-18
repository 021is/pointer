# What a dev build really exposes for server-rendered markup

Measured 2026-12-18 in a real Chromium, before any code of S129 was written, because the spec rests
on a claim about live pages. `scripts/server-markup-check.mjs` repeats it.

## What it was measured with

| | |
|---|---|
| Browser | Google Chrome for Testing 161.0.8219.4 (Playwright's `chromium-1260`), Linux aarch64 |
| Driver | `playwright-core` 1.60.0, headless, 1440×900 |
| Pointer | this repo at 1.4.1, `dist/probe.js`, asked element by element over its own event protocol |

Pages, all unauthenticated:

| Page | Build | Versions |
|---|---|---|
| `localhost:3300/` and `/dance` (DanceClub web) | Next dev, Turbopack, app router | Next 16.4.5, React 19.2.3 |
| `localhost:4400/` (DanceClub team) | Next dev, Turbopack, app router | Next 16.4.5, React 19.2.3 |
| `localhost:3000/` (same app) | Next **production** (`output: standalone`) | Next 16.4.5, React 19.2.3 |
| `localhost:5173/` (this repo's `demo/`) | Vite dev, client-rendered SPA | Vite 7.3.7, React 19.2.9 |
| `localhost:8731/` | a plain HTML file, no framework | — |

## The finding, in one line

**Server-rendered markup does carry a React fiber — about half a second after the DOM is ready.**
The fiberless page the spec describes is real, but it is a *window*, not a steady state: it lasts
from first paint until React hydrates, and inside it *every* element answers nothing.

## The counts

Each row: elements asked, and what Pointer's probe answered, first right after the `load` event,
then after hydration had landed.

| Page | At `load` | After hydration |
|---|---|---|
| web `/` | 102 elements, **0 fibers**, 102 × `silent` | 103 elements, 101 fibers, **102 × `found`** (1 `unknown`) |
| web `/dance` | 480 elements, **0 fibers**, 480 × `silent` | 898 elements, 875 fibers, **897 × `found`** (1 `unknown`) |
| team `/` | 42 elements, 40 fibers, 40 × `found` | 47 elements, 45 fibers, 46 × `found` |
| web production | 102 elements, 101 fibers, 102 × `unknown: no dev info on the element (production build?)` | the same |
| demo (Vite) | 82 elements, 81 fibers, 81 × `found`, 1 × `silent` (the `#root` container, outside React's tree) | the same |
| plain HTML | 6 elements, 0 fibers, 6 × `silent` | the same |

The elements that still have no fiber after hydration are not React's: Mapbox's own canvas and
controls, `nextjs-portal`, `next-route-announcer`. Pointer already answers for them by walking up to
the nearest ancestor that has one (`fiberNear`, `src/source/frameworks.ts`), which names the file
that rendered the widget — the right file to open.

The tower's 2026-12-18 measurement — 650 elements, 0 fibers, only `__reactContainer$` — matches the
`load`-time column exactly, including the lone container marker. It measured the window.

## How long the window is

Time from navigation to the first fiber on a body element, cold dev routes:

| Page | DOM ready | First fiber |
|---|---|---|
| web `/mission` (first compile) | 20073 ms | 20822 ms |
| web `/` | 12378 ms | 12857 ms |
| team `/` | 2373 ms | 2757 ms |

So the dev server takes seconds to answer, and hydration follows ~400–800 ms later. A person reading
the page and then pointing is past it; a probe that fires at load, or right after a reload, is inside
it.

**And an answer from inside the window was kept for good** — as Pointer stood when this was measured,
before S129: `src/source/client.ts` cached the answer per element in a `WeakMap` with no way back, so
an element asked once during the window said nothing for the rest of the page's life, while an element
first asked later named its file. That is exactly the mixed screen the owner reported — a row naming
`add-host.tsx:29` beside markup naming nothing. Since S129 only an answer that named a file of the
element's own is kept: silence, a reason and a route file read from the payload are all asked again.

## What else the page holds, rung by rung

**React's server debug info is not in the page.** The RSC payload carries 437 debug rows, and every
one of them is a reference (`1:D"$6"`, `4c:D"$59"`) to a row id that is never sent on this stream:
React 19.2 / Next 16 keep server component stacks on a separate debug channel the client asks for on
demand. Nothing in `self.__next_f` names a server component's file or line. A rung built on it would
be built on nothing.

**Next's route segments are in the page, twice over.** Next 16's dev build wraps every segment in a
`SegmentViewNode` (`next/dist/next-devtools/userspace/app/segment-explorer-node.js`) whose props name
the segment and its file:

- In the payload: `{"type":"layout","pagePath":"(site)/layout.tsx"}`, `{"type":"page","pagePath":"(site)/page.tsx"}`, also `layout.tsx`, `not-found.tsx`, `error.tsx`.
- In the hydrated fiber tree, as the nearest such ancestor of any element. Measured on web `/`:
  `h1` → `page (site)/page.tsx`; `header`, `footer`, `main` → `layout (site)/layout.tsx`; `html`,
  `body` → `layout layout.tsx`. That is per element, not per page.

`pagePath` is relative to the app folder. The payload's own client references carry the prefix
(`[project]/src/app/error.tsx`), and `src/app/(site)/page.tsx` is the real path in that repo.

**`self.__next_f` is drained by the time an extension can read it** (length 0 at DOM ready already),
but the rows stay in the DOM as the two inline `self.__next_f.push(...)` scripts (474 KB on web `/`),
readable at any moment with no fetch and no permission.

**Page-level signs that a page is React while a node is not**, measured inside the window:
`__reactContainer$…` on `nextjs-portal` (the dev overlay's own root, hydrated first), `window.next.version`
= `16.4.5`. After hydration, `document` itself carries `__reactContainer$`. The plain page has none of
them. `__REACT_DEVTOOLS_GLOBAL_HOOK__` is no sign: any browser with React DevTools installed has it
on every page.

**`/__nextjs_source-map?filename=…`** already works and is what `src/source/resolve.ts` uses today for
the `rsc://React/Server/…` frames; nothing new was needed there.

## What this changes in the build

Best-proved rung first, each behind one function:

1. **The fiber's own source** — today's path, untouched. It is the rung that answers 99 % of a
   hydrated dev page.
2. **The page is React but this node has no fiber yet** — the window. Say so and ask again rather
   than answering nothing, and never keep a `silent`/`unknown` answer as if it were final.
3. **A fiber with no source of its own** — the nearest `SegmentViewNode` ancestor's file, region
   level, no line.
4. **Neither, on a React page** — the route's own segment file from the inline payload, region
   level, no line; and when even that is missing, one sentence saying why.
5. **No framework at all** — silent, as today.

The ladder the spec asked for is the same ladder; the measurement moved which rung carries the weight.

## What one element costs, measured after the review asked (2026-12-18)

Chromium 161.0.8219.4, headful, the owner's own Next 16.4.5 dev page at `localhost:3300`: 466 KB of
payload in 3 inline `self.__next_f.push(…)` scripts, 268 elements. The probe's own
`routeRegion`/`nextPage`, bundled for measurement only and called 900 times — one call is what one
element asked about costs when it has no line of its own:

| what the payload read does | 900 calls | one call |
| --- | --- | --- |
| joined and scanned for every call (as reviewed) | 2526 ms | 2.807 ms |
| the scripts joined once per page | 621 ms | 0.690 ms |
| joined **and** worked out once per page (shipped) | 1 ms | 0.001 ms |

The page is read again as soon as the number of `<script>` elements changes or the last one is
another element — Next appends a payload script when it streams and when the route changes, and
neither check touches any text. A test holds the "once per page" part by counting how often a
script's own text is read (`test/server-region.test.ts`).
