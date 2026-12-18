// The find line: for each mark, every way the page offers to find it in the code, surest first,
// on one line. The file and line of the app's own component (never a library primitive such as a
// button, badge or icon first: the agent needs the card that renders it), then a test id or an
// id, the role and accessible name, the words to search for, the part of the page it sits in,
// and the CSS selector last. Any site, any framework: what a production build does not offer is
// left out, and the rest still finds it. Pure.

import type { ComponentInfo, ElementInfo, Source } from "./types";

/**
 * A file that is a library's or a design system's, not a feature's. A bare `ui/` is not enough:
 * feature folders keep their own components in `feature/x/ui/`; only `components/ui/` (shadcn)
 * and `packages/ui/` are shared parts.
 */
const PRIMITIVE_PATH = /(^|\/)((node_modules|primitives?|design-system|base-components?)|(components|packages)\/ui)\//i;
/** A component name that says only what kind of thing it is. */
const PRIMITIVE_NAME =
  /^(Button|IconButton|Badge|Icon|Svg|Text|Typography|Heading|Box|Stack|[HV]Stack|Flex|Grid|Container|Link|Image|Img|Avatar|Tooltip|Chip|Tag|Label|Input|Pill|Spinner|Separator|Divider|Slot|Primitive\w*|Card|Paper|Surface)$/;

export const isPrimitive = (name: string | undefined, file?: string) => (!!name && PRIMITIVE_NAME.test(name)) || (!!file && PRIMITIVE_PATH.test(file));

const WORDS_MAX = 60;

export function formatSource(s: Source): string {
  // A region is a whole route segment's file: there is no line of the element in it to print.
  if ("region" in s) return s.file;
  if (s.line === undefined) return s.file;
  return s.column === undefined ? `${s.file}:${s.line}` : `${s.file}:${s.line}:${s.column}`;
}

export const fileOnly = (s: Source): string => formatSource({ ...s, file: s.file.split("/").pop() ?? s.file });

/**
 * The owner's words for a region-level answer, the tower's and placed verbatim (S129, 2026-12-18):
 * the file first, because that is what an agent opens, and the why in the same breath, so nobody
 * reads it as a line number that went missing.
 */
const routeFilePart = (file: string) => `route file ${file} (no line: rendered on the server)`;

const quoted = (s: string) => {
  const flat = s.replace(/\s+/g, " ").trim();
  return `"${flat.length <= WORDS_MAX ? flat : `${flat.slice(0, WORDS_MAX - 1)}…`}"`;
};

/**
 * Where the code is, the app's own first: "SideCard src/SideCard.tsx:93 › Button button.tsx:70"
 * when the element is a primitive's and the file that uses it is known; the component's own file
 * when it is the app's; with no file, the nearest component of the app's by name. Null with none.
 */
export function codePart(c: ComponentInfo): string | null {
  const [own, ...owners] = c.chain;
  const w = c.where;
  const app = owners.find((n) => !isPrimitive(n));
  if (w.kind !== "found") return app || (own && !isPrimitive(own)) ? `component ${own && !isPrimitive(own) ? own : app}` : null;
  if ("region" in w.source) {
    const who = own && !isPrimitive(own) ? `component ${own} · ` : "";
    return `${who}${routeFilePart(w.source.file)}`;
  }
  // A page opened from the computer: the file is the page itself, with no component to name beside
  // it (S130).
  if (!own && c.framework === "none") return formatSource(w.source);
  const name = own ?? "its component";
  if (!isPrimitive(own, w.source.file)) {
    const used = w.usedAt && !isPrimitive(undefined, w.usedAt.file) ? `, used in ${fileOnly(w.usedAt)}` : "";
    return `${name} ${formatSource(w.source)}${used}`;
  }
  // A primitive: the file that renders it leads, the primitive's own file after.
  if (w.usedAt && !isPrimitive(undefined, w.usedAt.file)) return `${owners[0] ?? app ?? "its parent"} ${formatSource(w.usedAt)} › ${name} ${fileOnly(w.source)}`;
  return app ? `in ${app} › ${name} ${fileOnly(w.source)}` : `${name} ${formatSource(w.source)}`;
}

/** Every way to find the element, surest first; `full` keeps the selector even when a file is known. */
export function findParts(c: ComponentInfo, el: ElementInfo, full: boolean): string[] {
  const code = codePart(c);
  const name = el.name ? quoted(el.name) : "";
  const state = el.state ? ` (${el.state})` : "";
  // A role finds an element only with its name ("button "Join""); "article" alone says nothing.
  const role = el.role && name ? `${el.role} ${name}${state}` : state.trim();
  const text = el.text ? quoted(el.text) : "";
  const words = text && text !== name ? `words ${text}` : !role && name ? `words ${name}` : "";
  const sameAsTestId = !!el.testId && el.selector.startsWith("[data-");
  const css = (!code || full) && !sameAsTestId ? `css ${el.selector}` : "";
  // "2nd of 3 in "X"" already names the part it sits in when that is the list's own title.
  const within = el.container && !el.which?.endsWith(`in ${el.container}`) ? `in ${el.container}` : "";
  // Reach: said only when the page shows more alike than the list "2nd of 3" already counts.
  const reach = el.alike && !el.which?.includes(` of ${el.alike}`) ? `${el.alike} alike on this page` : "";
  const parts = [code, el.testId ?? "", el.id ? `id "${el.id}"` : "", role, words, within, el.which ?? "", reach, css];
  return parts.filter((p): p is string => !!p);
}

/** The find line as printed under a mark. */
export const findLine = (c: ComponentInfo, el: ElementInfo, full = false) => `   find: ${findParts(c, el, full).join(" · ")}`;
