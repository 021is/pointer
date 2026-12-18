// What the agent gets, as data. format.ts turns it into the few lines that are pasted.

/**
 * Where the code is, when the page's dev build tells us: a spot in a file, or — for markup the
 * server rendered, which leaves no line of its own — the file of the whole route segment it sits
 * in. A region has no `line` field at all, so no caller can print a line it does not have.
 *
 * The two regions differ in what was proved, not in how they read: `route` was walked from this
 * element's own fiber, so it is this element's segment; `page` is the route's own page file, read
 * from the payload the page holds while nothing has hydrated yet — the truth about the route, and
 * only a fair guess about an element, which may sit in the layout instead.
 */
export type Source = { file: string; line?: number; column?: number } | { file: string; region: "route" | "page" };

export type Framework = "react" | "vue" | "svelte" | "angular" | "none";

/**
 * Where the code is: found (with, for a shared component such as button.tsx, the next file up
 * that uses it), unknown with the reason said plainly, or nothing to say (no framework at all).
 */
export type Where =
  | { kind: "found"; source: Source; usedAt?: Source }
  | { kind: "unknown"; why: string }
  | { kind: "silent" };

/** What the page's own scripts say about an element (read in the page's world, see source/). */
export type ComponentInfo = {
  framework: Framework;
  /** The component and its owners, innermost first: ["ProfileCard", "EventList", "EventsPage"]. */
  chain: string[];
  where: Where;
};

/**
 * Whether this answer is the route's page file read from the payload rather than the element's own
 * segment: a fair answer to give now and a wrong one to keep, because the element's own segment
 * appears the moment it hydrates. The one place that decides what is cached reads this (client.ts).
 */
export const fromThePayload = (where: Where): boolean => where.kind === "found" && "region" in where.source && where.source.region === "page";

export const unknown = (why: string): ComponentInfo => ({
  framework: "none",
  chain: [],
  where: { kind: "unknown", why },
});

export type ElementInfo = {
  selector: string;
  tag: string;
  text?: string;
  /** The class attribute as written, kept only when there is no source to open. */
  className?: string;
  size: { w: number; h: number };
  /** The key computed styles, already one line (key-styles.ts). */
  style?: string;
  /** What any page offers to find it by (pick/hooks.ts): `data-testid="join"`, its id when a
   *  person wrote it, its ARIA role and accessible name, the heading or landmark it sits in. */
  testId?: string;
  id?: string;
  role?: string;
  name?: string;
  container?: string;
  /** Which one of several alike rows or cards (pick/which.ts): `2nd of 3 in "Upcoming events"`. */
  which?: string;
  /** Reach: how many alike (same tag and classes) the page shows, 2 or more (pick/which.ts). */
  alike?: number;
  /** Its own state in words (pick/page-state.ts): "disabled", "selected, open". */
  state?: string;
};

type PinBaseInfo = {
  n: number;
  component: ComponentInfo;
  el: ElementInfo;
  /** The style panel's edits, one per line ("font-size 15px → 17px"). */
  changes: string[];
  note: string;
};

/** A pin, as read at Copy; a gap also names its second element and what it measured. */
export type PinInfo =
  | (PinBaseInfo & { kind: "pick" | "comment" | "idea" })
  | (PinBaseInfo & { kind: "gap"; px: number; axis: "x" | "y"; other: { component: ComponentInfo; el: ElementInfo } })
  | (PinBaseInfo & { kind: "icon"; name: string });

export type DrawingSummary = {
  arrows: number;
  boxes: number;
  ellipses: number;
  pens: number;
  texts: string[];
  /** Images Edvard pasted onto the page: references, not the page itself. */
  pasted: number;
};

/** How a crop shows in the picture: whole (Pointer scrolls one out of view into it, then back),
 *  its top left part (larger than the screen), or not at all: gone (its element left the page while
 *  copying) or unseen (on the page, but its scroll did not bring it into view). */
export type CropShown = "whole" | "part" | "gone" | "unseen";

/** A crop frame: a component (with its component info) or a dragged rectangle. */
export type CropInfo = {
  label: string;
  component: ComponentInfo | null;
  size: { w: number; h: number };
  shown: CropShown;
};

export type Bundle = {
  url: string;
  viewport: { w: number; h: number };
  crops: CropInfo[];
  pins: PinInfo[];
  /** Boxes and ellipses with a note typed on them, numbered after the pins. */
  shapeNotes: ShapeNote[];
  drawings: DrawingSummary;
  /** The picture's size in pixels, or null when the bundle is text only. */
  image: { w: number; h: number } | null;
  /** The page's state when copied (pick/page-state.ts): its theme, a dialog or menu left open. */
  page?: string[];
  /** Print "how to read a Pointer copy" under the task (shared/guide.ts). */
  guide?: boolean;
};

export type ShapeNote = { n: number; kind: "box" | "ellipse"; note: string };
