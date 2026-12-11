// Words as a copy prints them: on one line, and cut short with "…" past a length. One home for both,
// used by the find line (pick/hooks.ts), the page's state (pick/page-state.ts) and the bundle's text.

/** On one line: every run of spaces and line breaks one space, none at either end. */
export const flat = (s: string | null | undefined): string => (s ?? "").replace(/\s+/g, " ").trim();

/** On one line, and no longer than `max`: cut with "…" when it is. */
export function clip(s: string | null | undefined, max: number): string {
  const one = flat(s);
  return one.length <= max ? one : `${one.slice(0, max - 1)}…`;
}
