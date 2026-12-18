// A page opened from the computer (`file:///…/logo.svg`) has no dev server and no framework to ask,
// and needs none: its own URL is the path an agent must open. This is the one place that turns that
// URL into a source. Pointer never reads or opens the file — it names the path and nothing else.

import type { Source } from "../bundle/types";

/** Runs of escapes (`%20`, `%C3%A9`), each run decoded as one: a character can take several. */
const ESCAPES = /(?:%[0-9A-Fa-f]{2})+/g;

/**
 * The path with its escapes read back, one run at a time. A `%` is a legal character in a file
 * name and the URL keeps it as it stands (`100%.svg`), so decoding the path as a whole throws
 * `URIError` and every element on the page would answer "lookup failed" over one character. A run
 * that is not the escape of anything is kept as the characters it already is.
 */
const readEscapes = (path: string): string =>
  path.replace(ESCAPES, (run) => {
    try {
      return decodeURIComponent(run);
    } catch {
      // The only way `decodeURIComponent` throws is a run that is no character's escape (`%FF`, a
      // half of a surrogate pair): those bytes are the file name's own characters, so they stay.
      return run;
    }
  });

/**
 * The page's own file, when the page was opened from the computer: `file:///home/me/logo.svg` →
 * `/home/me/logo.svg` — the `file://` prefix dropped, the path kept whole (never cut to its last
 * parts, as a path inside a repo is), and `%20` and its like read back as the characters they
 * stand for. Null for every other page, which is every http(s) page.
 */
export function localFileSource(url: string): Source | null {
  if (!URL.canParse(url)) return null;
  const parsed = new URL(url);
  if (parsed.protocol !== "file:") return null;
  const path = readEscapes(parsed.pathname);
  return path && path !== "/" ? { file: path } : null;
}
