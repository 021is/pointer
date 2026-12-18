// Never without its words (S71 item 9): a picture whose words are not printed on it says so on its
// strip. Most chats keep only the picture of a picture + text paste (the DanceClub plane's 14:41Z
// paste had marks [1] [2] and no words at all), and Picture only has none by choice.

import { OUTPUT_LABEL, type Output } from "../shared/output";
import type { Bundle } from "./types";

/** A run of this many numbers in a row reads as a range. */
const RANGE_FROM = 3;

/** Each number said: "[1] [2] [5] [9]"; three or more in a row as a range: "[1]–[4] [7]". */
function numbers(ns: number[]): string {
  const runs: number[][] = [];
  for (const n of ns) {
    const run = runs.at(-1);
    if (run && run.at(-1) === n - 1) run.push(n);
    else runs.push([n]);
  }
  return runs.map((run) => (run.length >= RANGE_FROM ? `[${run[0]}]–[${run.at(-1)}]` : run.map((n) => `[${n}]`).join(" "))).join(" ");
}

/** The strip of a picture that does not print its words, or null when nothing numbered has words.
 *  Picture + text already carries the words as text beside the picture, so its own picture names
 *  nothing but the crop and its marks (Edvard, 2026-12-18): only Picture only gets this line. */
export function lostLine(b: Bundle, output: Exclude<Output, "printed" | "text">): string | null {
  if (output === "picture") return null;
  const said = [...new Set([...b.pins.filter((p) => p.note.trim()).map((p) => p.n), ...b.shapeNotes.map((s) => s.n)])].sort((x, y) => x - y);
  if (!said.length) return null;
  const which = numbers(said);
  const printed = `"${OUTPUT_LABEL.printed}"`;
  return `Pointer: picture only, the words of ${which} are not in it. Ask the user what they say, or to copy as ${printed}.`;
}
