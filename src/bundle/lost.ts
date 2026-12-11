// Never without its words (S71 item 9): a picture whose words are not printed on it says so on its
// strip. Most chats keep only the picture of a picture + text paste (the DanceClub plane's 14:41Z
// paste had marks [1] [2] and no words at all), and Picture only has none by choice.

import { OUTPUT_LABEL, type Output } from "../shared/output";
import type { Bundle } from "./types";

/** "[1] [2]" for a few, "[1]–[7]" for many. */
function numbers(ns: number[]): string {
  const first = ns[0];
  const last = ns.at(-1);
  return ns.length > 3 ? `[${first}]–[${last}]` : ns.map((n) => `[${n}]`).join(" ");
}

/** The strip of a picture that does not print its words, or null when nothing numbered has words. */
export function lostLine(b: Bundle, output: Exclude<Output, "printed" | "text">): string | null {
  const said = [...b.pins.filter((p) => p.note.trim()).map((p) => p.n), ...b.shapeNotes.map((s) => s.n)].sort((x, y) => x - y);
  if (!said.length) return null;
  const which = numbers(said);
  const printed = `"${OUTPUT_LABEL.printed}"`;
  return output === "image"
    ? `Pointer: picture only, the words of ${which} are not in it. Ask the user what they say, or to copy as ${printed}.`
    : `Pointer: the words of ${which} come as text with this picture. None? Ask the user to copy again as ${printed}.`;
}
